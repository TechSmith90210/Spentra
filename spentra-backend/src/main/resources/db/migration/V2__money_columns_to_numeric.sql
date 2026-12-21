-- Store monetary amounts as exact decimals instead of binary floating point.
-- Existing values are rounded to two decimal places by the type change.
ALTER TABLE expenses ALTER COLUMN amount SET DATA TYPE NUMERIC(19, 2);
ALTER TABLE budgets ALTER COLUMN amount_limit SET DATA TYPE NUMERIC(19, 2);
ALTER TABLE ai_summaries ALTER COLUMN total_spent SET DATA TYPE NUMERIC(19, 2);
