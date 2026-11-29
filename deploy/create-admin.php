<?php

require '/var/www/html/SCHOOlar/api/config/database.php';

$email = $argv[1] ?? '';
$password = rtrim(stream_get_contents(STDIN), "\r\n");
if (!filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($email) > 150 || strlen($password) < 16) {
    fwrite(STDERR, "Supply a valid email and a password of at least 16 characters on stdin.\n");
    exit(1);
}

$name = 'SCHOOlar Admin';
$hash = password_hash($password, PASSWORD_DEFAULT);
$student = $conn->prepare("SELECT 1 FROM users WHERE email = ?");
$student->bind_param('s', $email);
$student->execute();
if ($student->get_result()->fetch_row()) {
    fwrite(STDERR, "That email already belongs to a student account.\n");
    exit(1);
}
$student->close();
$statement = $conn->prepare("INSERT INTO admins (full_name, email, password_hash) VALUES (?, ?, ?)");
$statement->bind_param('sss', $name, $email, $hash);
$statement->execute();
echo "Administrator created.\n";
