<?php

function eligibilityCheck($key, $label, $status, $profile, $requirement, $detail)
{
    return compact("key", "label", "status", "profile", "requirement", "detail");
}

function checkEligibilityRange($key, $label, $value, $min, $max, $format)
{
    if ($min !== null && $max !== null) {
        $requirement = $format($min) . " to " . $format($max);
    } elseif ($min !== null) {
        $requirement = "At least " . $format($min);
    } else {
        $requirement = "Up to " . $format($max);
    }

    if (!is_numeric($value)) {
        return eligibilityCheck($key, $label, "missing", "Not provided", $requirement, "Add this information to your profile.");
    }

    $value = (float)$value;
    if ($min !== null && $value < $min) {
        return eligibilityCheck($key, $label, "not_met", $format($value), $requirement, "Your saved value is below the minimum.");
    }
    if ($max !== null && $value > $max) {
        $detail = $key === "income"
            ? "Your annual family income exceeds the limit by " . $format(round($value - $max, 2)) . "."
            : "Your saved value is above the maximum.";
        return eligibilityCheck($key, $label, "not_met", $format($value), $requirement, $detail);
    }

    return eligibilityCheck($key, $label, "met", $format($value), $requirement, "Your saved value meets this requirement.");
}

function checkEligibilityChoice($key, $label, $value, $accepted)
{
    $requirement = implode(", ", $accepted);
    if ($value === null || $value === "") {
        return eligibilityCheck($key, $label, "missing", "Not provided", $requirement, "Add this information to your profile.");
    }

    $matches = in_array($value, $accepted, true);
    if ($key === "course" && !$matches) {
        foreach ($accepted as $entry) {
            if (preg_match("/" . preg_quote($entry, "/") . "/iu", $value) === 1) {
                $matches = true;
                break;
            }
        }
    }

    $detail = $matches ? "Your saved profile matches an accepted option." : "Your saved profile does not match any accepted option.";
    return eligibilityCheck($key, $label, $matches ? "met" : "not_met", $value, $requirement, $detail);
}

function checkEligibilityResidency($profile, $scholarship)
{
    $barangay = $scholarship["barangay_code"];
    $municipality = $scholarship["municipality_code"];
    if (!$barangay && !$municipality) {
        return eligibilityCheck("residency", "Residency", "needs_review", "Saved profile", "Location not specified", "Confirm the required location with the scholarship provider.");
    }

    $field = $barangay ? "barangay" : "municipality";
    $target = $barangay ?: $municipality;
    $value = $profile[$field];
    $requirement = $barangay
        ? ($scholarship["barangay_name"] ?: "Barangay code " . $target)
        : ($scholarship["municipality_name"] ?: "Municipality code " . $target);
    if (!$value) {
        return eligibilityCheck("residency", "Residency", "missing", "Not provided", $requirement, "Add your saved address to your profile.");
    }

    $matches = $value === $target;
    $location = ucfirst($field) . " code " . $value;
    $detail = $matches ? "Your saved address is in the required area." : "Your saved address is outside the required area.";
    return eligibilityCheck("residency", "Residency", $matches ? "met" : "not_met", $location, $requirement, $detail);
}

function evaluateEligibility($profile, $scholarship)
{
    $criteria = $scholarship["criteria"];
    $checks = [];
    $numeric = [
        ["gwa", "General weighted average (GWA)", $criteria["min_gwa"], $criteria["max_gwa"], fn ($value) => number_format($value, 2)],
        ["income", "Annual family income", null, $criteria["max_annual_income"], fn ($value) => "₱" . number_format($value, $value == floor($value) ? 0 : 2)],
        ["age", "Age", $criteria["min_age"], $criteria["max_age"], fn ($value) => (int)$value . ((int)$value === 1 ? " year" : " years")]
    ];
    foreach ($numeric as [$key, $label, $min, $max, $format]) {
        if ($min !== null || $max !== null) {
            $checks[] = checkEligibilityRange($key, $label, $profile[$key], $min, $max, $format);
        }
    }

    if ($criteria["year_levels"]) {
        $checks[] = checkEligibilityChoice("year", "Year level", $profile["year"], $criteria["year_levels"]);
    }
    if ($criteria["course_scope"]) {
        $checks[] = checkEligibilityChoice("course", "Course", $profile["course"], $criteria["course_scope"]);
    }
    if ($criteria["residency_required"]) {
        $checks[] = checkEligibilityResidency($profile, $scholarship);
    }

    $statuses = array_column($checks, "status");
    $status = match (true) {
        in_array("not_met", $statuses, true) => "not_eligible",
        in_array("needs_review", $statuses, true) => "criteria_unavailable",
        in_array("missing", $statuses, true) => "incomplete",
        $checks === [] => "criteria_unavailable",
        default => "eligible",
    };

    return compact("status", "checks");
}
