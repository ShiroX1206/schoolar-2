-- Apply after split-admin-accounts.sql. Existing criteria remain unchanged.
-- A duplicate scholarship_id causes the migration to stop for review.
ALTER TABLE eligibility_criteria
  ADD UNIQUE INDEX IF NOT EXISTS uq_eligibility_scholarship (scholarship_id),
  ADD COLUMN IF NOT EXISTS updated_by_admin_id INT,
  ADD CONSTRAINT fk_eligibility_updated_by_admin
    FOREIGN KEY IF NOT EXISTS (updated_by_admin_id) REFERENCES admins(id) ON DELETE SET NULL;
