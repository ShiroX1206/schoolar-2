-- Narrows the DOST-SEI course scope.
-- The old keyword "Science" matched almost every "Bachelor of Science in ..."
-- course (Nursing, Criminology, etc.), so the course check passed for nearly
-- everyone. These keywords are specific enough to be meaningful.
-- Run this once in phpMyAdmin ONLY if you already imported the seed file
-- (or added DOST-SEI) before this change.

USE schoolar_db;

UPDATE eligibility_criteria ec
JOIN scholarships s ON s.id = ec.scholarship_id
SET ec.course_scope = '["Information Technology","Computer Science","Engineering","Agriculture","Marine Biology"]'
WHERE s.name = 'DOST-SEI Scholarship';
