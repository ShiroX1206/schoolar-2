<?php
require_once __DIR__ . "/../config/database.php";
require_once __DIR__ . "/../config/response.php";
require_once __DIR__ . "/../config/remember.php";
require_once __DIR__ . "/../config/auth.php";

// If the session expired but this browser has a valid "remember me"
// cookie, this logs the student back in before we answer the request.
restoreRememberedLogin($conn);

if (!isset($_SESSION["user_id"])) {
    sendResponse(array("authenticated" => false), 401);
}

$user = getSessionAccount($conn);

if (!$user) {
    $_SESSION = array();
    session_destroy();
    sendResponse(array("authenticated" => false), 401);
}

sendResponse(array(
    "authenticated" => true,
    "user_id" => (int)$user["id"],
    "full_name" => $user["full_name"],
    "email" => $user["email"],
    "role" => $user["role"]
));
?>
