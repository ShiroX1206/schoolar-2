<?php
// Helpers for the "Remember me" feature on the student login.
//
// How it works (and why it is safe):
//  - The password is never saved. Passwords only exist as hashes in the users table.
//  - When a student logs in with "Remember me" ticked, we make two random values:
//      selector  = used to find the saved login in the database
//      validator = a secret that only the browser knows
//  - The browser cookie holds "selector:validator".
//  - The database holds the selector and a SHA-256 HASH of the validator,
//    so even someone who can read the database cannot rebuild the cookie.
//  - The cookie is HttpOnly (JavaScript cannot read it) and lasts 30 days.
//  - Logging out, or resetting the password, deletes the saved logins.
//  - Only student accounts can be remembered. Admin logins never are.

define("REMEMBER_COOKIE_NAME", "schoolar_remember");
define("REMEMBER_COOKIE_PATH", "/SCHOOlar/");
define("REMEMBER_DAYS", 30);

// Sends the remember cookie to the browser.
function setRememberCookie($value, $expiresAt)
{
    $isHttps = !empty($_SERVER["HTTPS"]) && $_SERVER["HTTPS"] !== "off";

    setcookie(REMEMBER_COOKIE_NAME, $value, array(
        "expires" => $expiresAt,
        "path" => REMEMBER_COOKIE_PATH,
        "secure" => $isHttps,
        "httponly" => true,
        "samesite" => "Lax"
    ));
}

// Tells the browser to delete the remember cookie.
function removeRememberCookie()
{
    setRememberCookie("", time() - 3600);
    unset($_COOKIE[REMEMBER_COOKIE_NAME]);
}

// Reads the cookie and checks that it has the right shape.
// Returns array(selector, validator), or null if there is no usable cookie.
function readRememberCookie()
{
    if (!isset($_COOKIE[REMEMBER_COOKIE_NAME]) || !is_string($_COOKIE[REMEMBER_COOKIE_NAME])) {
        return null;
    }

    $parts = explode(":", $_COOKIE[REMEMBER_COOKIE_NAME]);

    if (count($parts) !== 2) {
        return null;
    }

    $selector = $parts[0];
    $validator = $parts[1];

    if (strlen($selector) !== 18 || !ctype_xdigit($selector)) {
        return null;
    }

    if (strlen($validator) !== 64 || !ctype_xdigit($validator)) {
        return null;
    }

    return array("selector" => $selector, "validator" => $validator);
}

// Saves a new "remember me" login for this student and sets the cookie.
// Returns true on success. If it fails, the student is still logged in
// for this browser session, they just will not be remembered.
function createRememberToken($conn, $userId)
{
    try {
        // Housekeeping: remove saved logins that have already expired.
        $conn->query("DELETE FROM remember_tokens WHERE expires_at < NOW()");

        $selector = bin2hex(random_bytes(9));
        $validator = bin2hex(random_bytes(32));
        $validatorHash = hash("sha256", $validator);
        $days = REMEMBER_DAYS;

        $stmt = $conn->prepare("INSERT INTO remember_tokens (user_id, selector, token_hash, expires_at) VALUES (?, ?, ?, DATE_ADD(NOW(), INTERVAL ? DAY))");

        if ($stmt === false) {
            return false;
        }

        $stmt->bind_param("issi", $userId, $selector, $validatorHash, $days);
        $saved = $stmt->execute();
        $stmt->close();

        if (!$saved) {
            return false;
        }

        setRememberCookie($selector . ":" . $validator, time() + (REMEMBER_DAYS * 86400));
        return true;
    } catch (Exception $error) {
        return false;
    }
}

// Deletes one saved login by its row id.
function deleteRememberTokenById($conn, $tokenId)
{
    $stmt = $conn->prepare("DELETE FROM remember_tokens WHERE id = ?");

    if ($stmt === false) {
        return;
    }

    $stmt->bind_param("i", $tokenId);
    $stmt->execute();
    $stmt->close();
}

// Forgets the "remember me" login of THIS browser (used by login and logout).
function forgetThisBrowser($conn)
{
    $cookie = readRememberCookie();

    if ($cookie !== null) {
        try {
            $stmt = $conn->prepare("DELETE FROM remember_tokens WHERE selector = ?");

            if ($stmt !== false) {
                $stmt->bind_param("s", $cookie["selector"]);
                $stmt->execute();
                $stmt->close();
            }
        } catch (Exception $error) {
            // If the table is missing there is nothing to delete.
        }
    }

    if (isset($_COOKIE[REMEMBER_COOKIE_NAME])) {
        removeRememberCookie();
    }
}

// Forgets the "remember me" logins of EVERY browser of one student
// (used after a password reset, so old devices must log in again).
function forgetAllBrowsersOfUser($conn, $userId)
{
    $stmt = $conn->prepare("DELETE FROM remember_tokens WHERE user_id = ?");
    $stmt->bind_param("i", $userId);
    $stmt->execute();
    $stmt->close();
}

// If the student has no active session but has a valid remember cookie,
// log them in again. Returns true if the student is logged in afterwards.
function restoreRememberedLogin($conn)
{
    if (isset($_SESSION["user_id"])) {
        return true;
    }

    $cookie = readRememberCookie();

    if ($cookie === null) {
        // A broken cookie is useless, so remove it.
        if (isset($_COOKIE[REMEMBER_COOKIE_NAME])) {
            removeRememberCookie();
        }
        return false;
    }

    try {
        $stmt = $conn->prepare("SELECT t.id, t.user_id, t.token_hash, u.role FROM remember_tokens t JOIN users u ON u.id = t.user_id WHERE t.selector = ? AND t.expires_at > NOW() LIMIT 1");

        if ($stmt === false) {
            return false;
        }

        $stmt->bind_param("s", $cookie["selector"]);
        $stmt->execute();
        $saved = $stmt->get_result()->fetch_assoc();
        $stmt->close();

        // Unknown or expired: remove the cookie.
        if (!$saved) {
            removeRememberCookie();
            return false;
        }

        // Compare the hash of the cookie's secret with the saved hash.
        // hash_equals() is a safe comparison that cannot be timed.
        $givenHash = hash("sha256", $cookie["validator"]);

        if (!hash_equals($saved["token_hash"], $givenHash)) {
            // Right selector, wrong secret: the cookie was tampered with.
            deleteRememberTokenById($conn, (int)$saved["id"]);
            removeRememberCookie();
            return false;
        }

        // Only student accounts can be remembered.
        if ($saved["role"] !== "user") {
            return false;
        }

        // Valid. Start a fresh session id and log the student in.
        if (session_status() === PHP_SESSION_ACTIVE) {
            session_regenerate_id(true);
        }

        $_SESSION["user_id"] = (int)$saved["user_id"];
        $_SESSION["role"] = $saved["role"];
        return true;
    } catch (Exception $error) {
        return false;
    }
}
