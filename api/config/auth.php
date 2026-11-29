<?php
// This file checks whether the current user is logged in.

session_start();

function getSessionAccount($conn)
{
    if (!isset($_SESSION["user_id"])) {
        return null;
    }

    $sql = match ($_SESSION["role"] ?? null) {
        "admin" => "SELECT id, full_name, email, 'admin' AS role FROM admins WHERE id = ?",
        "user" => "SELECT id, full_name, email, 'user' AS role FROM users WHERE id = ?",
        default => null
    };
    if ($sql === null) {
        return null;
    }

    $id = (int)$_SESSION["user_id"];
    $statement = $conn->prepare($sql);
    $statement->bind_param("i", $id);
    $statement->execute();
    $account = $statement->get_result()->fetch_assoc();
    $statement->close();
    return $account;
}

function requireAccountRole($conn, $role, $error)
{
    if (!isset($_SESSION["user_id"])) {
        sendResponse(array("error" => "Login required."), 401);
    }
    if (($_SESSION["role"] ?? null) !== $role) {
        sendResponse(array("error" => $error), 403);
    }
    if (getSessionAccount($conn) === null) {
        $_SESSION = array();
        session_destroy();
        sendResponse(array("error" => "Login required."), 401);
    }
}

function requireAdmin($conn)
{
    requireAccountRole($conn, "admin", "Admin login required.");
}

function requireUser($conn)
{
    requireAccountRole($conn, "user", "User login required.");
}
?>
