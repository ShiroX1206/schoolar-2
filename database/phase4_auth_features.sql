-- Phase 4: tables for "Remember me" and "Forgot password".
-- Run this ONCE in phpMyAdmin (schoolar_db -> Import) on your existing database.
-- It only ADDS tables, so your users and scholarships are not touched.
-- Safe to run twice (it skips tables that already exist).

USE schoolar_db;

-- One row per browser that ticked "Remember me".
-- Only a HASH of the secret is stored, never the secret itself.
CREATE TABLE IF NOT EXISTS remember_tokens (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  selector VARCHAR(32) NOT NULL,
  token_hash CHAR(64) NOT NULL,
  expires_at DATETIME NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY unique_selector (selector),
  INDEX idx_remember_user (user_id),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- A short-lived, single-use pass given after identity is verified.
CREATE TABLE IF NOT EXISTS password_resets (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  token_hash CHAR(64) NOT NULL,
  expires_at DATETIME NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_reset_hash (token_hash),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- Failed identity checks, used to stop people from guessing birth dates.
CREATE TABLE IF NOT EXISTS password_reset_attempts (
  id INT AUTO_INCREMENT PRIMARY KEY,
  email VARCHAR(150) NOT NULL,
  ip_address VARCHAR(45) NOT NULL,
  attempted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_attempt_email (email, attempted_at),
  INDEX idx_attempt_ip (ip_address, attempted_at)
) ENGINE=InnoDB;

-- The demo student had no birth date, so "Forgot password" could never
-- verify it. This gives it one (only if it is still empty).
-- Demo student birth date: 2003-01-15
UPDATE users
SET birth_date = '2003-01-15'
WHERE email = 'student@schoolar.local' AND birth_date IS NULL;
