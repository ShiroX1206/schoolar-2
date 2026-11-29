<?php
// This file connects SCHOOlar to the MySQL database.

$host = getenv("DB_HOST") ?: "localhost";
$database = getenv("DB_NAME") ?: "schoolar_db";
$username = getenv("DB_USER") ?: "root";
$password = getenv("DB_PASSWORD") ?: "";

if (getenv("SCHOOLAR_SECURE_COOKIES") === "true") {
    ini_set("session.cookie_secure", "1");
}

try {
    $conn = new mysqli($host, $username, $password, $database);
    $conn->set_charset("utf8mb4");
} catch (mysqli_sql_exception $error) {
    error_log("SCHOOlar database connection failed: " . $error->getMessage());
    http_response_code(500);
    header("Content-Type: application/json");
    echo json_encode(array("error" => "Database connection failed."));
    exit;
}
?>
