<?php
require_once __DIR__ . "/../config/database.php";
require_once __DIR__ . "/../config/response.php";
require_once __DIR__ . "/../config/remember.php";
session_start();

// Logging out must also forget the saved login in this browser,
// otherwise the next page load would silently log the student back in.
forgetThisBrowser($conn);

$_SESSION = array();

if (ini_get("session.use_cookies")) {
    $params = session_get_cookie_params();
    setcookie(session_name(), "", time() - 42000, $params["path"], $params["domain"], $params["secure"], $params["httponly"]);
}

session_destroy();

sendResponse(array("success" => true));
?>
