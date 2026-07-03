-- Migration 006: Fix wallet_transactions CHECK constraints
-- 1. Add 'under_review' and 'cancelled' to status allowed values
-- 2. Add 'admin_credit' and 'admin_debit' to type allowed values

ALTER TABLE wallet_transactions
  DROP CONSTRAINT wallet_transactions_status_check,
  ADD CONSTRAINT wallet_transactions_status_check
    CHECK (status = ANY (ARRAY[
      'pending','completed','failed','under_review','cancelled'
    ]));

ALTER TABLE wallet_transactions
  DROP CONSTRAINT wallet_transactions_type_check,
  ADD CONSTRAINT wallet_transactions_type_check
    CHECK (type = ANY (ARRAY[
      'deposit','withdrawal','prize','refund','fee','subscription','social_task',
      'admin_credit','admin_debit'
    ]));
