-- Existing profile and scholarship data are unaffected by this migration.
CREATE TABLE IF NOT EXISTS eligibility_results (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  scholarship_id INT NOT NULL,
  status ENUM('eligible', 'not_eligible', 'incomplete', 'criteria_unavailable') NOT NULL,
  checks_json JSON NOT NULL,
  checked_at DATETIME(6) NOT NULL,
  UNIQUE KEY uq_eligibility_result_student_scholarship (user_id, scholarship_id),
  KEY idx_eligibility_result_recent (checked_at, id),
  KEY idx_eligibility_result_scholarship_recent (scholarship_id, checked_at, id),
  CONSTRAINT fk_eligibility_result_student FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_eligibility_result_scholarship FOREIGN KEY (scholarship_id) REFERENCES scholarships(id) ON DELETE CASCADE
) ENGINE=InnoDB;
