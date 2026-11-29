<?php
// Step 2 of "Forgot password": choose a new password.
//
// This only works with the reset token from step 1 (forgot-verify.php).
// The token works once and expires after 15 minutes.
// The new password is saved as a hash, never as plain text.

require_once __DIR__ . "/../config/response.php";
if (getenv("SCHOOLAR_DISABLE_BIRTHDATE_RESET") === "true") {
    sendResponse(array("error" => "Online password recovery is unavailable. Contact your SCHOOlar administrator."), 403);
}
require_once __DIR__ . "/../config/database.php";
require_once __DIR__ . "/../config/remember.php";

$data = json_decode(file_get_contents("php://input"), true);

if (!is_array($data)) {
    $data = array();
}

$resetToken = isset($data["reset_token"]) && is_string($data["reset_token"]) ? trim($data["reset_token"]) : "";
$newPassword = isset($data["new_password"]) && is_string($data["new_password"]) ? $data["new_password"] : "";
$confirmPassword = isset($data["confirm_password"]) && is_string($data["confirm_password"]) ? $data["confirm_password"] : "";

if ($resetToken === "" || $newPassword === "" || $confirmPassword === "") {
    sendResponse(array("error" => "Please fill in both password boxes."), 400);
}

// Same rule as registration: at least 8 characters.
if (strlen($newPassword) < 8) {
    sendResponse(array("error" => "Password must be at least 8 characters."), 400);
}

if ($newPassword !== $confirmPassword) {
    sendResponse(array("error" => "The two passwords do not match."), 400);
}

try {
    // Find the reset pass. We compare hashes, so the real token is never stored.
    $tokenHash = hash("sha256", $resetToken);

    $stmt = $conn->prepare("SELECT id, user_id FROM password_resets WHERE token_hash = ? AND expires_at > NOW() LIMIT 1");
    $stmt->bind_param("s", $tokenHash);
    $stmt->execute();
    $reset = $stmt->get_result()->fetch_assoc();
    $stmt->close();

    if (!$reset) {
        sendResponse(array("error" => "This reset session has expired. Please start again."), 400);
    }

    $userId = (int)$reset["user_id"];
    $newHash = password_hash($newPassword, PASSWORD_DEFAULT);

    // Do all the changes together, so either everything is saved or nothing is.
    $conn->begin_transaction();

    $stmt = $conn->prepare("UPDATE users SET password_hash = ? WHERE id = ?");
    $stmt->bind_param("si", $newHash, $userId);
    $stmt->execute();
    $stmt->close();

    // The reset pass has been used, so delete it.
    $stmt = $conn->prepare("DELETE FROM password_resets WHERE user_id = ?");
    $stmt->bind_param("i", $userId);
    $stmt->execute();
    $stmt->close();

    // Anyone who was "remembered" with the old password must log in again.
    forgetAllBrowsersOfUser($conn, $userId);

    $conn->commit();

    sendResponse(array(
        "success" => true,
        "message" => "Your password has been changed. You can now log in with your new password."
    ));
} catch (Exception $error) {
    try {
        $conn->rollback();
    } catch (Exception $rollbackError) {
        // Nothing to undo.
    }

    sendResponse(array("error" => "Could not reset the password. Please try again."), 500);
}
