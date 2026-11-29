-- Run with the application offline after taking a database backup.
-- Preserve administrator IDs and passwords so scholarship authorship and login survive.
CREATE TABLE IF NOT EXISTS admins (
  id INT AUTO_INCREMENT PRIMARY KEY,
  full_name VARCHAR(150) NOT NULL,
  email VARCHAR(150) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

DROP PROCEDURE IF EXISTS schoolar_split_admin_accounts;
DELIMITER $$
CREATE PROCEDURE schoolar_split_admin_accounts()
BEGIN
  DECLARE old_creator_fk VARCHAR(64);

  IF EXISTS (
    SELECT 1 FROM users
    WHERE role = 'admin' AND (
      birth_date IS NOT NULL OR municipality_code IS NOT NULL OR
      barangay_code IS NOT NULL OR school_id IS NOT NULL OR course_id IS NOT NULL OR
      year_level IS NOT NULL OR gwa IS NOT NULL OR annual_family_income IS NOT NULL OR
      profile_photo IS NOT NULL
    )
  ) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Admin accounts have student profile data that needs review';
  END IF;

  IF EXISTS (
    SELECT 1 FROM (
      SELECT user_id FROM saved_scholarships
      UNION ALL SELECT user_id FROM viewed_scholarships
      UNION ALL SELECT user_id FROM notifications
      UNION ALL SELECT user_id FROM remember_tokens
      UNION ALL SELECT user_id FROM password_resets
    ) AS student_data JOIN users u ON u.id = student_data.user_id
    WHERE u.role = 'admin'
  ) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Admin accounts have student records that need review';
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.KEY_COLUMN_USAGE
    WHERE TABLE_SCHEMA = DATABASE() AND REFERENCED_TABLE_NAME = 'users'
      AND TABLE_NAME NOT IN ('saved_scholarships', 'viewed_scholarships', 'notifications',
                             'remember_tokens', 'password_resets', 'scholarships')
  ) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'An additional table references users';
  END IF;

  SET old_creator_fk = (
    SELECT CONSTRAINT_NAME FROM information_schema.KEY_COLUMN_USAGE
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'scholarships'
      AND COLUMN_NAME = 'created_by' AND REFERENCED_TABLE_NAME = 'users'
  );
  IF old_creator_fk IS NOT NULL AND EXISTS (
    SELECT 1 FROM scholarships s
    JOIN users u ON u.id = s.created_by
    WHERE u.role <> 'admin'
  ) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Scholarship authorship includes a student account';
  END IF;

  INSERT INTO admins (id, full_name, email, password_hash, created_at, updated_at)
  SELECT u.id, u.full_name, u.email, u.password_hash, u.created_at, u.updated_at
  FROM users u LEFT JOIN admins a ON a.id = u.id
  WHERE u.role = 'admin' AND a.id IS NULL;

  IF EXISTS (
    SELECT 1 FROM users u LEFT JOIN admins a ON a.id = u.id
    WHERE u.role = 'admin' AND (
      a.id IS NULL OR BINARY a.full_name <> BINARY u.full_name OR
      BINARY a.email <> BINARY u.email OR BINARY a.password_hash <> BINARY u.password_hash OR
      NOT (a.created_at <=> u.created_at) OR NOT (a.updated_at <=> u.updated_at)
    )
  ) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Existing administrator rows differ from the original accounts';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.KEY_COLUMN_USAGE
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'scholarships'
      AND COLUMN_NAME = 'created_by' AND REFERENCED_TABLE_NAME = 'admins'
  ) THEN
    ALTER TABLE scholarships ADD CONSTRAINT fk_scholarships_created_by_admin
      FOREIGN KEY (created_by) REFERENCES admins(id) ON DELETE SET NULL;
  END IF;

  IF old_creator_fk IS NOT NULL THEN
    SET @drop_creator_fk = CONCAT('ALTER TABLE scholarships DROP FOREIGN KEY `',
      REPLACE(old_creator_fk, '`', '``'), '`');
    PREPARE drop_creator_fk FROM @drop_creator_fk;
    EXECUTE drop_creator_fk;
    DEALLOCATE PREPARE drop_creator_fk;
  END IF;

  DELETE FROM users WHERE role = 'admin';
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.TABLE_CONSTRAINTS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users'
      AND CONSTRAINT_NAME = 'chk_users_student_role'
  ) THEN
    ALTER TABLE users ADD CONSTRAINT chk_users_student_role CHECK (role = 'user');
  END IF;
END$$
DELIMITER ;

CALL schoolar_split_admin_accounts();
DROP PROCEDURE schoolar_split_admin_accounts;
