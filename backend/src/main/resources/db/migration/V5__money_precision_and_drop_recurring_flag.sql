-- Hourly rates are money: store them exactly instead of as binary floating point.
ALTER TABLE app_users ALTER COLUMN hourly_rate TYPE NUMERIC(10, 2) USING ROUND(hourly_rate::numeric, 2);

-- The "Monthly Recurring" flag was saved but never acted on; no recurring billing exists.
ALTER TABLE invoices DROP COLUMN IF EXISTS is_recurring;
