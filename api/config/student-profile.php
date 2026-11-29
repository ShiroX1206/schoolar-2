<?php

function getProfile($conn, $userId)
{
    $stmt = $conn->prepare(
        "SELECT u.id, u.full_name, u.email, u.birth_date, u.municipality_code, u.barangay_code,
                u.school_id, u.course_id, u.year_level, u.gwa, u.annual_family_income,
                s.name AS school_name, c.name AS course_name, photo.user_id IS NOT NULL AS has_photo
         FROM users u
         LEFT JOIN schools s ON s.id = u.school_id
         LEFT JOIN courses c ON c.id = u.course_id
         LEFT JOIN student_profile_photos photo ON photo.user_id = u.id
         WHERE u.id = ? LIMIT 1"
    );
    $stmt->bind_param("i", $userId);
    $stmt->execute();
    $profile = $stmt->get_result()->fetch_assoc();
    $stmt->close();

    if (!$profile) {
        return null;
    }

    $age = null;

    if (!empty($profile["birth_date"])) {
        $zone = new DateTimeZone("Asia/Manila");
        $birthDate = DateTimeImmutable::createFromFormat("!Y-m-d", $profile["birth_date"], $zone);
        $today = new DateTimeImmutable("today", $zone);
        if ($birthDate && $birthDate->format("Y-m-d") === $profile["birth_date"] && $birthDate <= $today) {
            $age = $birthDate->diff($today)->y;
        }
    }

    return array(
        "id" => (int)$profile["id"],
        "name" => $profile["full_name"],
        "has_photo" => (bool)$profile["has_photo"],
        "email" => $profile["email"],
        "birth_date" => $profile["birth_date"],
        "age" => $age,
        "municipality" => $profile["municipality_code"],
        "barangay" => $profile["barangay_code"],
        "school" => $profile["school_id"],
        "course" => $profile["course_id"],
        "year" => $profile["year_level"],
        "gwa" => $profile["gwa"],
        "income" => $profile["annual_family_income"],
        "school_name" => $profile["school_name"],
        "course_name" => $profile["course_name"]
    );
}
