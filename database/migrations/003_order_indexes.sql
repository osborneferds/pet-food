-- Add an index for customer order history and operations reporting.
CREATE INDEX IF NOT EXISTS order_items_order_idx ON order_items(order_id);

-- Keep order phone/address snapshots on the order itself; changes to a customer
-- profile or saved address must not rewrite a historical delivery destination.
