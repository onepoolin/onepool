-- Add source column to tickets (tracks base vs bonus tickets)
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS source TEXT NOT NULL DEFAULT 'base';

-- Add unique index on ticket_number to prevent duplicate tickets
CREATE UNIQUE INDEX IF NOT EXISTS tickets_ticket_number_unique ON tickets(ticket_number);

-- Expand wallet_transactions type check to include social_task
ALTER TABLE wallet_transactions 
  DROP CONSTRAINT IF EXISTS wallet_transactions_type_check,
  ADD CONSTRAINT wallet_transactions_type_check 
    CHECK (type = ANY (ARRAY['deposit','withdrawal','prize','refund','fee','subscription','social_task']));
