-- 002_admin_role.sql
-- Add role column to users for student vs admin permissions

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS role TEXT NOT NULL DEFAULT 'student'
  CHECK (role IN ('student', 'admin'));
