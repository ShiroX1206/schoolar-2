<?php
require_once __DIR__ . "/../config/database.php";
require_once __DIR__ . "/../config/response.php";
require_once __DIR__ . "/../config/remember.php";
session_start();

$data = json_decode(file_get_contents("php://input"), true);

if (!is_array($data)) {
    $data = array();
}

$email = trim(isset($data["email"]) ? $data["email"] : "");
$password = isset($data["password"]) ? $data["password"] : "";
$requiredRole = isset($data["role"]) ? $data["role"] : "";

if ($email === "" || $password === "") {
    sendResponse(array("error" => "Email and password are required."), 400);
}

if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
    sendResponse(array("error" => "Please enter a valid email address."), 400);
}

$stmt = $conn->prepare("SELECT id, full_name, email, password_hash, 'user' AS role FROM users WHERE email = ? UNION ALL SELECT id, full_name, email, password_hash, 'admin' AS role FROM admins WHERE email = ?");
$stmt->bind_param("ss", $email, $email);
$stmt->execute();
$accounts = $stmt->get_result()->fetch_all(MYSQLI_ASSOC);
$stmt->close();

$user = null;
$wrongPortal = false;
foreach ($accounts as $account) {
    if (!password_verify($password, $account["password_hash"])) {
        continue;
    }
    if ($requiredRole !== "" && $account["role"] !== $requiredRole) {
        $wrongPortal = true;
        continue;
    }
    $user = $account;
    break;
}
if ($user === null) {
    if ($wrongPortal) {
        sendResponse(array("error" => "This account cannot use this login page."), 403);
    }
    sendResponse(array("error" => "Invalid email or password."), 401);
}

session_regenerate_id(true);
$_SESSION["user_id"] = (int)$user["id"];
$_SESSION["role"] = $user["role"];

// A fresh login always replaces any remembered login from this browser.
// Only student accounts can be remembered; admin logins never are.
forgetThisBrowser($conn);

if ($user["role"] === "user" && !empty($data["remember"])) {
    createRememberToken($conn, (int)$user["id"]);
}

sendResponse(array(
    "success" => true,
    "user_id" => (int)$user["id"],
    "full_name" => $user["full_name"],
    "email" => $user["email"],
    "role" => $user["role"]
));
?>
