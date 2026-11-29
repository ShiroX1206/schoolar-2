<?php
require_once __DIR__ . "/../config/database.php";
require_once __DIR__ . "/../config/response.php";
require_once __DIR__ . "/../config/auth.php";

requireAdmin($conn);
if ($_SERVER["REQUEST_METHOD"] !== "GET") {
    header("Allow: GET");
    sendResponse(["error" => "Method not allowed."], 405);
}

function positiveId($value)
{
    return filter_var($value, FILTER_VALIDATE_INT, ["options" => ["min_range" => 1, "max_range" => 2147483647]]);
}

function formatEligibilityResult($row, $withChecks = false)
{
    $checks = json_decode($row["checks_json"], true, 512, JSON_THROW_ON_ERROR);
    $record = [
        "id" => (int)$row["id"],
        "student_name" => $row["student_name"],
        "scholarship_name" => $row["scholarship_name"],
        "status" => $row["status"],
        "checked_at" => str_replace(" ", "T", substr($row["checked_at"], 0, 19)) . "Z"
    ];
    if ($withChecks) {
        $record["checks"] = $checks;
    } else {
        $record["met_checks"] = count(array_filter($checks, fn ($check) => $check["status"] === "met"));
        $record["total_checks"] = count($checks);
    }
    return $record;
}

$select = "SELECT e.id, u.full_name AS student_name, s.name AS scholarship_name,
                 e.status, e.checks_json, e.checked_at
           FROM eligibility_results e
           JOIN users u ON u.id = e.user_id
           JOIN scholarships s ON s.id = e.scholarship_id";

if (isset($_GET["result"])) {
    $id = positiveId($_GET["result"]);
    if ($id === false) {
        sendResponse(["error" => "Invalid eligibility result."], 400);
    }
    $statement = $conn->prepare($select . " WHERE e.id = ?");
    $statement->bind_param("i", $id);
    $statement->execute();
    $row = $statement->get_result()->fetch_assoc();
    $statement->close();
    if (!$row) {
        sendResponse(["error" => "This eligibility result is unavailable."], 404);
    }
    sendResponse(formatEligibilityResult($row, true));
}

$page = positiveId($_GET["page"] ?? 1);
$scholarship = ($_GET["scholarship"] ?? "") === "" ? null : positiveId($_GET["scholarship"]);
if ($page === false || $page > 100000 || $scholarship === false) {
    sendResponse(["error" => "Invalid scholarship filter or page."], 400);
}

$pageSize = 20;
$limit = $pageSize + 1;
$offset = ($page - 1) * $pageSize;
$order = " ORDER BY e.checked_at DESC, e.id DESC LIMIT ? OFFSET ?";
if ($scholarship === null) {
    $statement = $conn->prepare($select . $order);
    $statement->bind_param("ii", $limit, $offset);
} else {
    $statement = $conn->prepare($select . " WHERE e.scholarship_id = ?" . $order);
    $statement->bind_param("iii", $scholarship, $limit, $offset);
}

$statement->execute();
$rows = $statement->get_result()->fetch_all(MYSQLI_ASSOC);
$statement->close();
$scholarships = $conn->query("SELECT id, name FROM scholarships ORDER BY name, id")->fetch_all(MYSQLI_ASSOC);
sendResponse([
    "scholarships" => $scholarships,
    "items" => array_map("formatEligibilityResult", array_slice($rows, 0, $pageSize)),
    "page" => $page,
    "has_more" => count($rows) > $pageSize
]);
