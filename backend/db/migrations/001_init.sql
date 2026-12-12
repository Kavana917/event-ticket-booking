CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE TABLE IF NOT EXISTS users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name text NOT NULL,
  email text NOT NULL UNIQUE, password_hash text NOT NULL,
  role text NOT NULL DEFAULT 'user' CHECK (role IN ('user','admin')),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), event_code text NOT NULL,
  name text NOT NULL, venue text NOT NULL,
  category text NOT NULL CHECK(category IN ('concert','conference','sports','theatre')),
  starts_at timestamptz NOT NULL, ticket_price integer NOT NULL CHECK(ticket_price >= 0),
  seats_available integer NOT NULL CHECK(seats_available >= 0), created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS events_code_ci_unique ON events(lower(trim(event_code)));
CREATE TABLE IF NOT EXISTS bookings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES users(id),
  event_id uuid NOT NULL REFERENCES events(id), tickets integer NOT NULL CHECK(tickets > 0),
  total_price integer NOT NULL CHECK(total_price >= 0), booked_at timestamptz NOT NULL DEFAULT now(),
  status text NOT NULL DEFAULT 'confirmed' CHECK(status IN ('confirmed','cancelled'))
);
CREATE INDEX IF NOT EXISTS bookings_user_idx ON bookings(user_id, booked_at DESC);
