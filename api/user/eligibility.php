<?php
require_once __DIR__ . "/../config/database.php";
require_once __DIR__ . "/../config/response.php";
require_once __DIR__ . "/../config/auth.php";
require_once __DIR__ . "/../config/student-profile.php";
require_once __DIR__ . "/../scholarships/helpers.php";
require_once __DIR__ . "/../scholarships/eligibility.php";

requireUser($conn);
$method = $_SERVER["REQUEST_METHOD"];
$recordCheck = $method === "POST";
if ($method !== "GET" && !$recordCheck) {
    header("Allow: GET, POST");
    sendResponse(["error" => "Method not allowed."], 405);
}
if ($recordCheck && strtolower(trim(explode(";", $_SERVER["CONTENT_TYPE"] ?? "", 2)[0])) !== "application/json") {
    sendResponse(["error" => "This check requires a JSON request."], 415);
}

if ($recordCheck) {
    $conn->begin_transaction();
}

if (isset($_GET["id"])) {
    $id = filter_var($_GET["id"], FILTER_VALIDATE_INT, ["options" => ["min_range" => 1]]);
    if ($id === false) {
        sendResponse(["error" => "Invalid scholarship."], 400);
    }
} else {
    $first = $conn->query("SELECT id FROM scholarships WHERE status = 'available' ORDER BY deadline IS NULL, deadline, updated_at DESC, id LIMIT 1")->fetch_assoc();
    $id = (int)($first["id"] ?? 0);
}

$scholarship = $id ? getScholarshipById($conn, $id) : null;
if (!$scholarship || $scholarship["status"] !== "available") {
    sendResponse(["error" => "This scholarship is unavailable."], 404);
}

$studentId = (int)$_SESSION["user_id"];
$saved = getProfile($conn, $studentId);
if (!$saved) {
    sendResponse(["error" => "Your saved profile is unavailable."], 404);
}

$profile = [
    "name" => $saved["name"],
    "has_photo" => $saved["has_photo"],
    "age" => $saved["age"],
    "school" => $saved["school_name"],
    "course" => $saved["course_name"],
    "year" => $saved["year"],
    "gwa" => $saved["gwa"] === null ? null : (float)$saved["gwa"],
    "income" => $saved["income"] === null ? null : (float)$saved["income"],
    "municipality" => $saved["municipality"],
    "barangay" => $saved["barangay"]
];

$result = evaluateEligibility($profile, $scholarship);
if ($recordCheck) {
    try {
        $checks = json_encode($result["checks"], JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE);
        $statement = $conn->prepare(
            "INSERT INTO eligibility_results (user_id, scholarship_id, status, checks_json, checked_at)
             VALUES (?, ?, ?, ?, UTC_TIMESTAMP(6))
             ON DUPLICATE KEY UPDATE status = VALUES(status),
                 checks_json = VALUES(checks_json), checked_at = VALUES(checked_at)"
        );
        $statement->bind_param("iiss", $studentId, $id, $result["status"], $checks);
        $statement->execute();
        $statement->close();
        $conn->commit();
    } catch (Throwable $error) {
        $conn->rollback();
        error_log("Schoolar eligibility save failed: " . $error->getCode());
        sendResponse(["error" => "Could not save your eligibility result. Please try again."], 500);
    }
}

sendResponse([
    "scholarship" => array_intersect_key($scholarship, array_flip(["id", "name", "provider", "requirements"])),
    "profile" => $profile,
    "result" => $result
]);
