# Food pre-orders

## Migration approval

Review the [complete SQL](drizzle/0004_food_orders.sql) before applying it to Neon.
It creates the order status enum, customer carts, orders, order items, their
constraints and indexes, and a reservation cancellation trigger. The trigger
is installed on the existing reservations table and fires only on future
status updates to cancelled. Applying the SQL does not backfill orders, change
existing rows, remove earlier constraints, or create sample records.

After explicit approval, confirm the target Neon branch and that migrations
through 0003 are applied before running `npx drizzle-kit migrate`. Keep the
handwritten trigger in the SQL migration. Use the source migration workflow
instead of schema push.

## Local workflow

- Customers browse `http://localhost:3000/menu`, manage dishes at
  `http://localhost:3000/cart`, explicitly select a confirmed reservation at
  `http://localhost:3000/checkout` and check `http://localhost:3000/orders`.
- Administrators manage pre-orders at `http://localhost:3000/admin/orders`.
  Waiters view and complete eligible orders at `http://localhost:3000/waiter`.
- Checkout accepts an owned confirmed reservation until that reservation's
  end time. It verifies the cart revision, checks current menu prices and
  availability, snapshots line prices and names, and clears the cart in the
  same transaction. An identical retry for that revision returns the same
  reference. The total shown is payable at the restaurant.
- A pending order becomes expired as soon as the reservation ends. Read
  queries derive this from the PostgreSQL clock and staff mutations recheck
  the deadline. Expiration works without an in-memory timer or scheduled job.
  Reservation cancellation closes pending orders in the same transaction and
  preserves orders that were already completed.
- Staff may complete pending orders. Administrators may also edit or cancel
  pending orders and remove cancelled erroneous orders from the order list
  after confirmation. Removal retains a tombstone and the original request
  key. Completed orders are protected from editing, cancellation and removal.
- Menu deletion clears the optional menu-item reference and retains the
  original dish name and price. Administrator edits deliberately reprice
  the submitted dishes from the current menu and recalculate the total.
