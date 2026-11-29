CREATE TABLE IF NOT EXISTS student_profile_photos (
  user_id INT PRIMARY KEY,
  image MEDIUMBLOB NOT NULL,
  CONSTRAINT fk_student_profile_photo_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;
