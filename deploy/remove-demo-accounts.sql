USE schoolar_db;

DELETE FROM admins WHERE email = 'admin@schoolar.local';
DELETE FROM users WHERE email = 'student@schoolar.local';
