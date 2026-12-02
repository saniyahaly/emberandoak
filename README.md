# Ember & Oak

Ember & Oak is a Pakistani restaurant website with table reservations, reservation-linked food pre-orders, and separate customer and staff workspaces. The menu includes 18 dishes across five categories, with prices in PKR and locally served WebP images.

- [Live website on Vercel](https://emberandoak-snowy.vercel.app)
- [Public GitHub repository](https://github.com/saniyahaly/emberandoak)

## Stack

Next.js App Router, React, TypeScript, Tailwind CSS v4, Better Auth, Drizzle ORM, and PostgreSQL on Neon. The project uses Node.js **24.x** and npm's committed lockfile.

## Implemented features

- Public menu with category filters, availability, vegetarian labels, featured dishes, and local food images.
- Customer accounts, separate staff sign-in, and server-side role checks. Password recovery supports expiring, single-use tokens and session revocation.
- Table availability, booking requests, reservation history, cancellation, and protection against overlapping reservations.
- Customer carts and reservation-linked pre-orders with server-calculated prices, duplicate-submission protection, and order history.
- Administrator tools for restaurant operations and a waiter workspace for completing eligible orders.

## Roles

| Role | Access |
| --- | --- |
| Guest | Browse the menu and featured dishes. Register a customer account or use the appropriate sign-in page. |
| Customer | Request and cancel eligible reservations, maintain a private cart, and pre-order for a confirmed reservation. View reservation and order history. Payment is due at the restaurant. |
| Administrator | Manage menu items and categories, tables, reservations, orders and waiter accounts. Suspend waiters or revoke their sessions as needed. |
| Waiter | Review service orders and complete eligible pending orders during their confirmed reservation window. |

Start at [localhost:3000](http://localhost:3000/). Customer sign-in is at [/login](http://localhost:3000/login) and staff sign-in is at [/staff-login](http://localhost:3000/staff-login).

## Local setup

Install Node.js 24 and clone the repository. If you already have a checkout, run the installation commands from its root.

```powershell
git clone https://github.com/saniyahaly/emberandoak.git
Set-Location emberandoak
npm.cmd ci
if (-not (Test-Path .env.local)) { Copy-Item .env.example .env.local }
```

Copy the template only when creating a fresh local configuration. Replace its placeholders privately before starting the application. Use a disposable development database for experimentation. Keep configuration files containing actual values outside Git.

| Environment variable | Requirement | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | Required | PostgreSQL connection URL. Use a pooled Neon URL with `sslmode=verify-full` for Vercel. |
| `BETTER_AUTH_SECRET` | Required | Stable, independently generated random secret of at least 32 characters. Keep it server-only. |
| `BETTER_AUTH_URL` | Required | Canonical origin. Use `http://localhost:3000` locally and the exact app HTTPS origin in production. Omit paths, queries and trailing slashes. |
| `RESEND_API_KEY` | Optional with `PASSWORD_RESET_FROM` | Server-only, sending-scoped key for password recovery. |
| `PASSWORD_RESET_FROM` | Optional with `RESEND_API_KEY` | Sender mailbox or sender name and mailbox on the verified sending domain. |
| `RESERVATION_DURATION_MINUTES` | Optional | Defaults to 90 minutes. Accepted range is 15–600 whole minutes. |

Vercel supplies `VERCEL`. Keep its automatically exposed system environment variables enabled so the app can select the trusted `x-vercel-forwarded-for` header. Next.js sets `NODE_ENV` through the command being run. `ADMIN_NAME`, `ADMIN_EMAIL` and `ADMIN_PASSWORD` are for the deliberate local administrator bootstrap script. Keep them out of the deployed environment. The regression suite uses `EMBER_REGRESSION_DATABASE_URL`, optional `EMBER_STEP76` and `EMBER_UI_CHROME`, and manages its own temporary mail capture.

## Database architecture

Neon hosts PostgreSQL. Drizzle defines the schema and runs parameterized queries. Better Auth stores accounts, sessions, verification tokens, and shared rate-limit counters in PostgreSQL.

Menu categories group dishes with integer PKR prices and local image paths. Reservations associate a customer with a restaurant table, and PostgreSQL exclusion constraints protect against overlapping bookings. Carts are scoped to a customer. Orders reference a confirmed reservation, and order items retain the dish name and unit price recorded at checkout. Checkout is transactional, and a database trigger closes pending orders when their reservation is cancelled.

## Database setup

The six committed migrations include the reservation overlap constraints, order-cancellation trigger and shared authentication rate-limit table. A fresh database needs the migrations and access to the `btree_gist` extension. Run migration commands manually against an explicitly selected target. Review its current journal and obtain approval before changing an existing database. The current Ember & Oak Neon database already has all six migrations.

```powershell
npx.cmd drizzle-kit check
npx.cmd drizzle-kit migrate
```

The migration command above writes to its configured database. Verify the target before running it. The build and server startup have no migration or seeding hooks. `scripts/populate-menu.ts` defaults to a read-only plan for the existing Ember & Oak database. It expects the original categories and Chicken Karahi record. Its `--apply` mode is a deliberate data change.

For a fresh environment, `npx.cmd tsx scripts/bootstrap-admin.ts` is the manual administrator setup command. Supply the three `ADMIN_*` values privately when running it. Waiters are created from the administrator workspace.

## Development and production builds

```powershell
npm.cmd run dev
npx.cmd tsc --noEmit
npm.cmd run lint
npm.cmd run build
npm.cmd run start
```

Stop the development server before using the same port for the production build. Run standalone TypeScript after the build if the generated Next.js route types are missing.

## Regression tests

Build first. Use an empty loopback PostgreSQL database named `ember_regression_<hex>` with permission to enable `btree_gist`. Set `EMBER_REGRESSION_DATABASE_URL` privately to its connection URL. The test suite guards the loopback host and fixture database name and uses ports 3475 and 3476. Add `EMBER_STEP76=1` for menu population and CRUD tests. Set `EMBER_UI_CHROME` to a local Chromium executable to enable browser tests.

```powershell
node scripts/regression.mjs
npm.cmd audit
```

The fixture creates synthetic accounts with per-run passwords and intercepts recovery mail.

## Vercel deployment

The production site runs on Vercel at [emberandoak-snowy.vercel.app](https://emberandoak-snowy.vercel.app). The release branch is `main` in the [public GitHub repository](https://github.com/saniyahaly/emberandoak). Use the following settings when reproducing the deployment or configuring a staging environment.

1. Connect a dedicated Ember & Oak GitHub repository and select `main` as the production branch. Select the Next.js preset and repository root. Use Node.js 24.x, `npm ci` and `npm run build`. Let Vercel handle the framework output directory. [Vercel project settings](https://vercel.com/docs/project-configuration/project-settings) [Node.js runtimes](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions)
2. Configure the three required values in the production environment. Use a verified TLS Neon pooler endpoint near the application region. Configure a separate database and auth origin for preview environments that need data. [Neon connection pooling](https://neon.com/docs/connect/connection-pooling)
3. Set the canonical HTTPS origin before serving authentication traffic. Better Auth derives Secure cookies from the HTTPS base URL. Keep Vercel system variables available and confirm that requests supply Vercel's client IP header. The database limiter is shared across instances. [Better Auth options](https://better-auth.com/docs/reference/options) [Vercel request headers](https://vercel.com/docs/headers/request-headers#x-vercel-forwarded-for)
4. Verify HTTPS sign-in and logout for all three roles, cookie flags, rate limiting behind the proxy, and menu-image loading in the deployed environment. The artwork ships with the project, and the local image-picker route includes its assets in output tracing.
5. If enabling email recovery, set the two Resend variables and complete an inbox test. The Resend testing sender is limited to the account owner's address. General delivery requires a verified sending domain. [Resend test sender](https://resend.com/docs/knowledge-base/403-error-resend-dev-domain)

## Credits and current limits

[MENU-PHOTOS.md](MENU-PHOTOS.md) documents the local ImageGen illustrations, prompts and the original Wikimedia credits. [DESIGN-SYSTEM.md](DESIGN-SYSTEM.md) records the visual system. [FINAL-AUDIT.md](FINAL-AUDIT.md) records recent database and regression results.

Checkout records pre-orders and payment is collected at the restaurant. The final production checks are live password recovery email delivery, session cookie flags, and shared login rate limiting through Vercel's proxy. Recovery passed with intercepted email, and proxy behavior remains to be verified on the deployed site.
