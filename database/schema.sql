CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'customer' CHECK (role IN ('customer', 'admin')),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(160) NOT NULL,
  category VARCHAR(30) NOT NULL CHECK (category IN ('Dogs', 'Cats', 'Birds', 'Other')),
  description TEXT NOT NULL DEFAULT '',
  price_cents INTEGER NOT NULL CHECK (price_cents > 0),
  cost_cents INTEGER NOT NULL DEFAULT 0 CHECK (cost_cents >= 0),
  stock_quantity INTEGER NOT NULL DEFAULT 0 CHECK (stock_quantity >= 0),
  image_url TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_name VARCHAR(160) NOT NULL,
  email VARCHAR(254) NOT NULL,
  phone VARCHAR(30) NOT NULL,
  address TEXT NOT NULL,
  city VARCHAR(100) NOT NULL,
  province VARCHAR(100) NOT NULL,
  postal_code VARCHAR(12) NOT NULL,
  payment_method VARCHAR(10) NOT NULL CHECK (payment_method IN ('COD', 'GCASH', 'CARD')),
  payment_status VARCHAR(20) NOT NULL DEFAULT 'unpaid' CHECK (payment_status IN ('unpaid', 'pending', 'paid', 'failed', 'refunded')),
  order_status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (order_status IN ('pending', 'confirmed', 'packed', 'shipped', 'delivered', 'cancelled')),
  subtotal_cents INTEGER NOT NULL DEFAULT 0 CHECK (subtotal_cents >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id UUID REFERENCES products(id),
  product_name VARCHAR(160) NOT NULL,
  unit_price_cents INTEGER NOT NULL CHECK (unit_price_cents >= 0),
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  line_total_cents INTEGER NOT NULL CHECK (line_total_cents >= 0)
);

CREATE TABLE IF NOT EXISTS inventory_movements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES products(id),
  quantity_delta INTEGER NOT NULL,
  reason TEXT NOT NULL,
  order_id UUID REFERENCES orders(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_products_active_category ON products(is_active, category);
CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_email ON orders(email);

CREATE OR REPLACE FUNCTION create_store_order(
  p_items JSONB,
  p_customer_name TEXT,
  p_email TEXT,
  p_phone TEXT,
  p_address TEXT,
  p_city TEXT,
  p_province TEXT,
  p_postal_code TEXT,
  p_payment_method TEXT
) RETURNS UUID
LANGUAGE plpgsql
AS $$
DECLARE
  v_order_id UUID;
  v_total BIGINT;
  v_item RECORD;
BEGIN
  IF jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'Order must contain at least one item.' USING ERRCODE = 'P0001';
  END IF;

  FOR v_item IN
    SELECT product_id, SUM(quantity)::INTEGER AS quantity
    FROM jsonb_to_recordset(p_items) AS x(product_id UUID, quantity INTEGER)
    GROUP BY product_id
  LOOP
    UPDATE products
       SET stock_quantity = stock_quantity - v_item.quantity,
           updated_at = NOW()
     WHERE id = v_item.product_id
       AND is_active = TRUE
       AND stock_quantity >= v_item.quantity;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'One or more products are unavailable or out of stock.' USING ERRCODE = 'P0001';
    END IF;
  END LOOP;

  SELECT SUM(p.price_cents::BIGINT * x.quantity)
    INTO v_total
    FROM jsonb_to_recordset(p_items) AS x(product_id UUID, quantity INTEGER)
    JOIN products p ON p.id = x.product_id;

  IF v_total IS NULL OR v_total > 2000000000 THEN
    RAISE EXCEPTION 'Order total is invalid.' USING ERRCODE = 'P0001';
  END IF;

  INSERT INTO orders (
    customer_name, email, phone, address, city, province, postal_code,
    payment_method, payment_status, subtotal_cents
  ) VALUES (
    p_customer_name, lower(p_email), p_phone, p_address, p_city, p_province, p_postal_code,
    p_payment_method, CASE WHEN p_payment_method = 'COD' THEN 'unpaid' ELSE 'pending' END, v_total::INTEGER
  ) RETURNING id INTO v_order_id;

  INSERT INTO order_items (order_id, product_id, product_name, unit_price_cents, quantity, line_total_cents)
  SELECT v_order_id, p.id, p.name, p.price_cents, x.quantity, p.price_cents * x.quantity
    FROM jsonb_to_recordset(p_items) AS x(product_id UUID, quantity INTEGER)
    JOIN products p ON p.id = x.product_id;

  INSERT INTO inventory_movements (product_id, quantity_delta, reason, order_id)
  SELECT x.product_id, -x.quantity, 'Customer order', v_order_id
    FROM jsonb_to_recordset(p_items) AS x(product_id UUID, quantity INTEGER);

  RETURN v_order_id;
END;
$$;