-- Rename Razorpay-specific columns to generic payment columns for Cashfree migration.

ALTER TABLE users RENAME COLUMN razorpay_order_id TO payment_order_id;
ALTER TABLE users RENAME COLUMN razorpay_payment_id TO payment_id;
