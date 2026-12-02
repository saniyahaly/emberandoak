# Table reservations

## Migration review

Review [0003_table_reservations.sql](drizzle/0003_table_reservations.sql) before
applying it to Neon. It creates an enum, two tables, indexes, foreign keys and
two GiST exclusion constraints. It enables PostgreSQL's `btree_gist` extension
if needed. The migration contains no inserts, updates, deletes, or alterations
of existing tables. Reservations reference the existing user ID. A user with
reservation history cannot be deleted while those references exist.

After explicit approval, verify that the preceding migrations are recorded
as applied on the intended Neon branch before running `npx drizzle-kit migrate`.
Drizzle applies every pending migration, so a branch with pending earlier
migrations needs separate review. Use the SQL migration workflow to preserve
the exclusion constraints.

## Local use

- Administrator. Open `http://localhost:3000/admin/reservations` and add the
  actual table numbers and capacities. Tables start empty after migration.
- Customer. Sign in and open `http://localhost:3000/reservations`. Choose a date
  and party size, check available times, then request a booking. Pending
  requests hold their table until cancelled. Customers can cancel their own
  pending or confirmed bookings up until the start time.
- Administrators confirm upcoming pending bookings, cancel bookings, and
  manage table numbers, capacity and active status. Inactivating a table
  removes it from future assignment and preserves reservations already made.

Scheduling uses Asia/Karachi (PKT), with 30-minute start intervals from
noon and service ending at 10 p.m. The default duration is 90 minutes.
Set the optional server environment variable `RESERVATION_DURATION_MINUTES`
to a whole number from 15 to 600 to change the duration of future bookings.
Existing bookings retain their original start and end instants.

## Future food pre-orders

Use the reservation UUID as the order's future foreign key. The customer
history API returns each booking's ID, status and start time, so the ordering
interface can present a dated list of the signed-in customer's eligible
reservations and require a selection when several qualify. The future order
mutation should verify the chosen reservation belongs to the current
customer and is still eligible before using its ID.
