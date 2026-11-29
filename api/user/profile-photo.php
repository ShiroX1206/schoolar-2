<?php
require_once __DIR__ . "/../config/database.php";
require_once __DIR__ . "/../config/response.php";
require_once __DIR__ . "/../config/auth.php";

requireUser($conn);
$userId = (int)$_SESSION["user_id"];
session_write_close();
$method = $_SERVER["REQUEST_METHOD"];

if ($method === "GET") {
    header("Cache-Control: private, no-store, max-age=0");
    $stmt = $conn->prepare("SELECT image FROM student_profile_photos WHERE user_id = ?");
    $stmt->bind_param("i", $userId);
    $stmt->execute();
    $photo = $stmt->get_result()->fetch_assoc();
    $stmt->close();

    if (!$photo) {
        sendResponse(["error" => "No profile photo saved."], 404);
    }

    header("Content-Type: image/jpeg");
    header("X-Content-Type-Options: nosniff");
    header("Cross-Origin-Resource-Policy: same-origin");
    header("Content-Security-Policy: default-src 'none'; sandbox");
    echo $photo["image"];
    exit;
}

if ($method === "PUT") {
    if (strtolower(trim($_SERVER["CONTENT_TYPE"] ?? "")) !== "image/jpeg") {
        sendResponse(["error" => "Send a JPEG profile photo."], 415);
    }

    $maxBytes = 512 * 1024;
    $image = file_get_contents("php://input", false, null, 0, $maxBytes + 1);
    if ($image === false || strlen($image) > $maxBytes) {
        sendResponse(["error" => "The processed photo must be 512 KB or smaller."], 413);
    }

    $info = $image !== "" ? @getimagesizefromstring($image) : false;
    if (!$info || $info[2] !== IMAGETYPE_JPEG || min($info[0], $info[1]) < 1 || max($info[0], $info[1]) > 512) {
        sendResponse(["error" => "Choose a valid photo and try again."], 422);
    }

    $stmt = $conn->prepare(
        "INSERT INTO student_profile_photos (user_id, image) VALUES (?, ?)
         ON DUPLICATE KEY UPDATE image = VALUES(image)"
    );
    $stmt->bind_param("is", $userId, $image);
    $stmt->execute();
    sendResponse(["success" => true]);
}

if ($method === "DELETE") {
    $stmt = $conn->prepare("DELETE FROM student_profile_photos WHERE user_id = ?");
    $stmt->bind_param("i", $userId);
    $stmt->execute();
    sendResponse(["success" => true]);
}

header("Allow: GET, PUT, DELETE");
sendResponse(["error" => "Method not allowed."], 405);
