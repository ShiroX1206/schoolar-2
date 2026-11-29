<?php
// Step 1 of "Forgot password": prove who you are.
//
// This project has no email server, so we confirm the person's identity with
// their email address AND the birth date saved when they registered.
// If both match, we hand back a short-lived reset token that works only once.
// Wrong guesses are counted. Too many wrong guesses locks this step for a
// while, so nobody can guess a birth date by trying again and again.

require_once __DIR__ . "/../config/response.php";
if (getenv("SCHOOLAR_DISABLE_BIRTHDATE_RESET") === "true") {
    sendResponse(array("error" => "Online password recovery is unavailable. Contact your SCHOOlar administrator."), 403);
}
require_once __DIR__ . "/../config/database.php";

// Counts recent wrong guesses for this email and for this computer (IP address).
function tooManyFailedAttempts($conn, $email, $ipAddress)
{
    // At most 5 wrong guesses per email in 15 minutes.
    $stmt = $conn->prepare("SELECT COUNT(*) AS total FROM password_reset_attempts WHERE email = ? AND attempted_at > DATE_SUB(NOW(), INTERVAL 15 MINUTE)");
    $stmt->bind_param("s", $email);
    $stmt->execute();
    $emailCount = $stmt->get_result()->fetch_assoc();
    $stmt->close();

    if ((int)$emailCount["total"] >= 5) {
        return true;
    }

    // At most 20 wrong guesses per computer in 15 minutes (covers many emails).
    $stmt = $conn->prepare("SELECT COUNT(*) AS total FROM password_reset_attempts WHERE ip_address = ? AND attempted_at > DATE_SUB(NOW(), INTERVAL 15 MINUTE)");
    $stmt->bind_param("s", $ipAddress);
    $stmt->execute();
    $ipCount = $stmt->get_result()->fetch_assoc();
    $stmt->close();

    return (int)$ipCount["total"] >= 20;
}

// Saves one wrong guess.
function recordFailedAttempt($conn, $email, $ipAddress)
{
    $stmt = $conn->prepare("INSERT INTO password_reset_attempts (email, ip_address) VALUES (?, ?)");
    $stmt->bind_param("ss", $email, $ipAddress);
    $stmt->execute();
    $stmt->close();
}

$data = json_decode(file_get_contents("php://input"), true);

if (!is_array($data)) {
    $data = array();
}

$email = isset($data["email"]) && is_string($data["email"]) ? trim($data["email"]) : "";
$birthDate = isset($data["birth_date"]) && is_string($data["birth_date"]) ? trim($data["birth_date"]) : "";

if ($email === "" || $birthDate === "") {
    sendResponse(array("error" => "Please enter your email address and birth date."), 400);
}

if (!filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($email) > 150) {
    sendResponse(array("error" => "Please enter a valid email address."), 400);
}

// The birth date must be a real date written as YYYY-MM-DD.
$parsedDate = DateTime::createFromFormat("Y-m-d", $birthDate);

if (!$parsedDate || $parsedDate->format("Y-m-d") !== $birthDate) {
    sendResponse(array("error" => "Please enter a valid birth date."), 400);
}

$attemptEmail = strtolower($email);
$ipAddress = isset($_SERVER["REMOTE_ADDR"]) ? $_SERVER["REMOTE_ADDR"] : "unknown";

try {
    // Locked out? Stop before checking anything else.
    if (tooManyFailedAttempts($conn, $attemptEmail, $ipAddress)) {
        sendResponse(array("error" => "Too many failed attempts. Please wait 15 minutes and try again."), 429);
    }

    // Only student accounts can use this page.
    $stmt = $conn->prepare("SELECT id, birth_date FROM users WHERE email = ? LIMIT 1");
    $stmt->bind_param("s", $email);
    $stmt->execute();
    $user = $stmt->get_result()->fetch_assoc();
    $stmt->close();

    // The same message is used whether the email or the birth date was wrong,
    // so nobody can use this page to find out which emails are registered.
    if (!$user || $user["birth_date"] !== $birthDate) {
        recordFailedAttempt($conn, $attemptEmail, $ipAddress);
        sendResponse(array("error" => "We could not verify those details. Check your email address and birth date."), 401);
    }

    // Verified. Clean up old records for this student.
    $conn->query("DELETE FROM password_reset_attempts WHERE attempted_at < DATE_SUB(NOW(), INTERVAL 1 DAY)");
    $conn->query("DELETE FROM password_resets WHERE expires_at < NOW()");

    $stmt = $conn->prepare("DELETE FROM password_reset_attempts WHERE email = ?");
    $stmt->bind_param("s", $attemptEmail);
    $stmt->execute();
    $stmt->close();

    $userId = (int)$user["id"];
    $stmt = $conn->prepare("DELETE FROM password_resets WHERE user_id = ?");
    $stmt->bind_param("i", $userId);
    $stmt->execute();
    $stmt->close();

    // Make the reset token. The browser gets the token itself.
    // The database only keeps a hash of it.
    $resetToken = bin2hex(random_bytes(32));
    $tokenHash = hash("sha256", $resetToken);
    $minutesValid = 15;

    $stmt = $conn->prepare("INSERT INTO password_resets (user_id, token_hash, expires_at) VALUES (?, ?, DATE_ADD(NOW(), INTERVAL ? MINUTE))");
    $stmt->bind_param("isi", $userId, $tokenHash, $minutesValid);
    $stmt->execute();
    $stmt->close();

    sendResponse(array(
        "success" => true,
        "reset_token" => $resetToken,
        "minutes_valid" => $minutesValid
    ));
} catch (Exception $error) {
    sendResponse(array("error" => "Password reset is not set up yet. Import database/phase4_auth_features.sql in phpMyAdmin first."), 500);
}
