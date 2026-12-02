# Step 74 — Comprehensive Security and Functionality Audit

## Step 78 — Final assignment documentation

Ember & Oak is live on Vercel. A read-only public check verified HTTP 200 for the homepage and menu and confirmed that the public GitHub repository is reachable. The local checkout tracks `origin/main` for the Ember & Oak repository.

- [Production website](https://emberandoak-snowy.vercel.app)
- [Production menu](https://emberandoak-snowy.vercel.app/menu)
- [Public GitHub repository](https://github.com/saniyahaly/emberandoak)

### Final production checks

| Check | Status |
| --- | --- |
| Live password recovery email delivery | Pending. Request a reset for an approved test inbox and verify receipt and successful completion. The isolated suite used intercepted email. |
| Production session cookie flags | Pending. Inspect cookies after a controlled HTTPS sign-in and verify Secure, HttpOnly and the expected SameSite setting. The earlier check covered the HTTPS configuration locally. |
| Proxy-based login rate limiting | Pending. Verify trusted client IP handling and the shared 429 response through Vercel using controlled test traffic. The earlier suite verified shared counters on isolated application instances. |

The public availability check used guest requests. Earlier audit sections record their respective local or pre-deployment state.

## Step 77.1 — GitHub and Vercel preparation

At the start of preparation, the Ember & Oak repository was on `master` with no remotes. The release branch was renamed to `main`.

- The secret review compared private local configuration values and credential patterns against working files and Git history, including reflog commits. The review found no evidence of committed credentials. Fixture passwords and mock mail keys are generated per run.
- Git ignore rules cover private environment files, certificates and keys, build and hosting artifacts, temporary files, logs, database exports and test credentials. The root `.env.example` is the placeholder-only exception. Two unused local schema copies are excluded.
- Node.js 24.x is declared in the manifest and lockfile. The lockfile dependency lists agree with the manifest. Install, build and startup scripts contain no migration or seed hooks. The image-picker route includes the local menu assets in Next.js output tracing.
- The production build, TypeScript, ESLint and Drizzle consistency check passed. npm audit reported zero vulnerabilities. The isolated PostgreSQL and Chromium suite passed all role, booking, checkout, recovery, rate-limit, menu population, administrator CRUD and responsive UI checks.
- Read-only Neon verification confirmed certificate-verified TLS to a pooled endpoint, six journal entries, 18 menu items and the shared rate-limit table. Better Auth's HTTPS cookie configuration produced Secure, HttpOnly and SameSite=Lax attributes. The Vercel proxy, deployed cookies and actual recovery inbox delivery remain staging checks.

See [README.md](README.md) for local setup and deployment settings. This preparation used read-only database access and local verification.

## Step 76 — Complete menu population

The approved menu was applied to Neon on 2 December 2026. One transaction inserted 17 dishes and updated the existing Chicken Karahi description and featured status. Its ID, saved image path, price of Rs. 1,650 and preparation time of 30 minutes were preserved. The public menu formats its stored lowercase name for display.

| Category | Available dishes |
| --- | ---: |
| Starters | 3 |
| Main Courses | 5 |
| BBQ & Grills | 4 |
| Desserts | 3 |
| Beverages | 3 |
| **Total** | **18** |

The five featured dishes are Chicken Karahi, Chicken Biryani, Seekh Kebab, Chicken Tikka and Gulab Jamun. The homepage now reads and displays all five available featured dishes. The menu has eight dishes or drinks marked vegetarian based on the described recipes.

### Assets and changes

- `scripts/menu-catalog.ts` defines the dish names, slugs, descriptions, PKR prices, prep times and flags. `scripts/populate-menu.ts` verifies the Neon target and migration journal, matches active categories, checks conflicting slugs and names, preserves existing dish IDs, and applies the plan transactionally.
- By default, `npx.cmd tsx scripts/populate-menu.ts` prints a read-only plan. The applied command is equivalent to `npx.cmd tsx scripts/populate-menu.ts --apply`. A later run preserves existing records with matching name, slug and category. A conflicting Chicken Karahi record stops for review.
- `public/images/menu/` contains 13 new optimized editorial WebPs and five reused editorial assets. All 18 rendered in Chromium. Sources and scene prompts are recorded in [MENU-PHOTOS.md](MENU-PHOTOS.md).
- `src/app/page.tsx` raises the database-backed featured limit to five. `scripts/regression.mjs` and `scripts/ui-regression.mjs` cover complete catalog population, authorized CRUD and responsive presentation.

### Verification

- The final production build, standalone TypeScript, repository-wide ESLint, Drizzle schema consistency and Git whitespace checks passed.
- The isolated suite verified the preview, actual writes, original Chicken Karahi ID, a second apply with zero writes, and all 18 admin menu records. Administrator create, edit, price, photo, availability, featured status and delete were exercised through the existing API against a disposable dish. The waiter create request was rejected.
- Desktop and mobile Chromium verified the 18 catalog images, PKR prices and vegetarian indicators at 390 and 1440 pixels, all five category filters, the administrator list and photo picker, customer cart actions, guest ordering links and staff restrictions. The public layout suite also passed at 360, 768 and 1024 pixels. The fixture retained the earlier booking, checkout, authentication and order-completion regressions.
- Read-only Neon postflight matched the original Chicken Karahi ID and whole-row fingerprints for all 11 protected tables, including historical order items and authentication records. The live dry rerun reported zero inserts and updates. A local production server backed by Neon served 18 public menu entries, five actual featured dishes and HTTP 200 WebP responses for all 18 display assets.
- Images are AI-generated dish illustrations. The database schema, environment files and deployment status were preserved. Earlier menu counts below describe the pre-population state.

## Pre-deployment navigation and menu follow-up

### Causes and fixes

- The public header was role-aware and replaced the anonymous sign-in link with an administrator link for an existing administrator session. It lacked a visible logout and separate guest entry points. Guests now see **Customer Sign In**, **Customer Registration** and **Staff Login**. Signed-in users see the dashboard for their current role and a logout control. Logout returns to the guest homepage.
- Administrator and waiter sign-in are distinct choices on the staff form. The server compares the selected role with the stored account after Better Auth verifies the password and before creating a session. The same Better Auth email sign-in endpoint and shared rate limits cover all choices. Requests without a role selection use the customer flow. The existing public signup policy still creates customer accounts only.
- The cart button is restricted to signed-in customers and available dishes. Staff sessions correctly hid the button. Available dishes now offer guests **Sign In to Order**, with a return to the menu after a successful customer sign-in. Existing cart authorization, stock checks and persistence handle the order path.
- Menu cards share the existing PKR formatter and 4:3 image framing. Lowercase dish names are formatted for display only. A category with one dish uses a compact horizontal layout on larger screens and stacks on mobile.
- The administrator image selector reads the local asset directory. The five editorial WebPs appear before the original files. Both sets remain available, and saved image assignments are preserved.

### Read-only Neon menu inventory

| Category | State | Dishes | Available | Unavailable | Featured |
| --- | --- | ---: | ---: | ---: | ---: |
| Main Courses | Active | 1 | 1 | 0 | 0 |
| Starters | Active | 0 | 0 | 0 | 0 |
| BBQ & Grills | Active | 0 | 0 | 0 | 0 |
| Desserts | Active | 0 | 0 | 0 | 0 |
| Beverages | Active | 0 | 0 | 0 | 0 |

The sole dish record is Chicken Karahi, stored as `chicken karahi`. Its saved image is `/images/menu/chicken-karahi.webp`, and the public renderer displays the matching editorial variant. Chicken Biryani, Chicken Tikka, Seekh Kebab and Gulab Jamun have local image assets and no corresponding Neon dish records. All categories are active, so category filtering did not hide additional records. Menu population is reserved for Step 76.

### Verification and remaining limits

- TypeScript, repository-wide ESLint and the production build passed.
- The isolated PostgreSQL suite exercised all nine account-role and selected-role combinations. All three matches succeeded. All six mismatches and a staff attempt through the default customer flow returned 401 without setting a session cookie. The same suite verified guest and staff cart rejection, unavailable dish rejection, reservation concurrency, checkout replay, ownership, order completion, recovery and shared throttling.
- Chromium exercised customer, administrator and waiter sign-in using the real forms and confirmed guest navigation reappeared after logout. It checked that the customer could add a dish, see the navigation count update, change quantities and reload the cart. It checked the absence of purchase controls for staff and sold-out dishes and opened the administrator image selector to verify all five editorial thumbnails. Public responsive checks covered 360, 390, 768, 1024 and 1440 pixels.
- The live database was inspected read-only. Actual inbox delivery and production proxy and cookie checks remain deployment follow-ups. No live records, migrations or environment files were changed, and no deployment was performed.

## Step 75 — Branding and UI refinement

The redesigned public homepage and menu use the Ember & Oak monogram, forest and cream styling, locally available type, and existing licensed food photography. Customer account, checkout, reservations and order history share the workspace styling. Administration has a shared sidebar and six read-only operating metrics. The waiter workspace shows pending orders first and exposes the existing completion control during the confirmed reservation window. Private pages declare noindex. See [DESIGN-SYSTEM.md](DESIGN-SYSTEM.md) for the file map, visual conventions, photo credits and local routes.

- The Next.js production build, standalone TypeScript and repository-wide ESLint passed. The existing isolated regression suite passed bookings, checkout, ownership checks, staff restrictions, category management, order completion windows, password recovery and cross-instance throttling.
- Headless Chromium verified public layouts at 360, 390, 768, 1024 and 1440 pixels. The suite checked mobile disclosure, keyboard skip-to-content, category filter selection, local hero imagery, fixture-backed featured dishes, authentication pages, customer routes and noindex, administrator navigation and waiter navigation. Staff pages were checked at 390 and 1440 pixels, and customer workspace pages at 390 pixels. The homepage was also reviewed visually at phone and desktop sizes.
- Live Neon was used only for a read-only menu count. One dish belonged to an active category and no dish was both featured and available. The populated featured section was verified with disposable data. Password recovery still depends on configured email delivery and an inbox test.
- Existing API authorization, rate limiting, schema and records were preserved. No environment file, production data or deployment changed.

## Step 74.2 — Neon migration verification and application

On 2 December 2026, `npx.cmd drizzle-kit migrate` applied `0005_auth_rate_limit` to the configured Ember & Oak Neon database. All six journal entries now match the local migration files and journal timestamps.

### Migration and data preservation

- Reviewed the entire SQL file, Better Auth configuration, Drizzle schema, migration journal and Drizzle configuration. The SQL contains two additive statements, which create the limiter table and its cleanup index. Better Auth uses PostgreSQL storage through the Drizzle adapter. The logical rate-limit key is unique, the counter is an integer, and the last-request timestamp stores milliseconds as a bigint.
- The read-only preflight connected to the configured Neon target over certificate-verified TLS 1.3. The known Ember & Oak application schema and all five prior SQL hashes and journal timestamps matched. Migration 0005 was the sole pending file. Catalog checks found no conflicting limiter relations or types.
- The read-only postflight verified four required columns on `public.auth_rate_limit`. The primary key on `id`, unique constraint on `key`, and three valid indexes include the explicit B-tree index on `last_request`. The new table contained zero rows immediately after migration.
- All 11 existing tables matched before and after on row counts, salted whole-row fingerprints, column definitions, constraints, indexes and triggers. The existing schema retained 118 validated constraints and 35 valid indexes, including both reservation overlap exclusions. The enabled reservation trigger and its order-cancellation function definition matched exactly. Fingerprints and credential material were kept out of the output and report.
- Read-only fingerprints confirmed that existing accounts, credentials, roles, sessions and restaurant records were preserved.

### Exact password recovery configuration

1. In the Resend dashboard, open **Domains** and verify an existing domain or subdomain you control. Add the DNS records Resend provides and wait for verification. Keep click tracking off for reset links. For a test to your own inbox, use `onboarding@resend.dev`. That testing sender delivers only to the email address associated with the Resend account. Sending to other users requires a verified sending domain and a From address on it. [Resend domains](https://resend.com/docs/dashboard/domains/introduction) [Testing sender limits](https://resend.com/docs/knowledge-base/403-error-resend-dev-domain)
2. In **API Keys**, create a key with **Sending access**, restricted to the verified domain when available. Save the key as server-only `RESEND_API_KEY` in the intended application environment. [Resend API keys](https://resend.com/docs/dashboard/api-keys/introduction)
3. Set server-only `PASSWORD_RESET_FROM` to a mailbox on the verified domain, for example `Ember & Oak <no-reply@auth.example.com>`. For the restricted test, use `Ember & Oak <onboarding@resend.dev>`.
4. Set server-only `BETTER_AUTH_URL` to the canonical application origin, for example `https://restaurant.example.com`. Use the origin without a path, query or fragment. The integration permits HTTP only for local `localhost` or `127.0.0.1` testing. Restart the intended application environment after configuring the variables.
5. With a disposable test account at an allowed inbox, submit **Forgot password**, verify receipt and the link origin, finish the reset, then verify the old password and sessions fail and the new password works. The routine uses a 15-minute single-use token. This audit verified the workflow with intercepted email. Real provider acceptance and inbox delivery remain untested.

### Verification and readiness

| Check | Result |
| --- | --- |
| Standalone TypeScript and repository-wide ESLint | Passed |
| Next.js production build | Passed |
| Drizzle Kit migration consistency | Passed |
| npm audit | Zero reported vulnerabilities |
| Two production-build instances on disposable PostgreSQL | Passed shared login throttling, recovery token expiry and replay protection, concurrent token use, credential change and session revocation. The suite also passed booking, checkout, order completion, role boundaries and category regressions. |

The Neon migration prerequisite is complete. Live recovery still needs the environment configuration and an inbox test. Verify production HTTPS cookies and Vercel's trusted client IP handling in staging before production sign-off. No external account, domain, subscription, live credential or `.env.local` change was made. The website was not deployed. Migration status in older sections below describes the time of those earlier checks.

## Follow-up implementation on 2 December 2026

- **Shared throttling.** Better Auth uses its PostgreSQL rate-limit adapter and conditional updates. Email sign-in permits five attempts per 60 seconds per client bucket. Reset requests permit three per 15 minutes and reset submissions permit five per minute. On Vercel the app uses its client IP header. Without a trusted header, Better Auth uses a shared per-route fallback bucket. The limiter table has a unique key and a cleanup index. [Vercel request headers](https://vercel.com/docs/headers/request-headers#x-vercel-forwarded-for)
- **Password recovery.** The sign-in link opens the reset request form. Better Auth gives registered and unregistered addresses the same response. Configured mail runs after the response so provider latency and errors do not change it. Reset identifiers are hashed in PostgreSQL, expire after 15 minutes and are consumed transactionally with the credential update and session revocation. The new password must have 12–128 characters with an uppercase letter, a lowercase letter, a digit and a special character. The email link carries the token in a fragment and the form submits it in the request body.
- **Order completion.** Administrators and waiters share the same update path. A locked pending order for a confirmed reservation can be completed from the reservation start up to, but excluding, the reservation end, subject to the existing order expiry. PostgreSQL supplies the comparison clock and completion timestamp. Staff see when completion opens and can refresh the list. Existing completed rows are preserved.
- **Menu categories.** The existing administrator-only operations cover create, list, edit, activate, deactivate and delete. Deletion requires an affirmative confirmation in the browser and API request. The restrictive foreign key rejects populated categories, including concurrent dish creation. Both PostgreSQL foreign-key and RESTRICT SQLSTATEs now return HTTP 409. Inactive categories remain unavailable for ordering.
- **Dependency security.** All four previous moderate findings came from the development-only Drizzle Kit loader chain and the same esbuild development-server advisory. A scoped override resolves the affected loader to esbuild 0.25.12, already used by Drizzle Kit. The installed stable Drizzle Kit version remains 0.31.11. Full and production-only npm audits both reported zero vulnerabilities. [esbuild advisory](https://github.com/advisories/GHSA-67mh-4wv8-2f99)

### Configuration and migration approval

1. Review `drizzle/0005_auth_rate_limit.sql`, its matching snapshot and journal entry. Approve applying it to Neon before running this revision against Neon or Vercel. It adds one table, a unique constraint and a cleanup index. Auth endpoints need this table once the revision is active.
2. Create a Resend free-tier account and a sending-only API key. Resend lists its free transactional tier as requiring no credit card. For general recipient delivery, verify a sender domain you already control and set `PASSWORD_RESET_FROM` to an address on that domain. The restricted test sender can send to the address associated with the Resend account. Leave click tracking off for password reset links. [Resend transactional email](https://resend.com/products/transactional-emails) [Resend Email API](https://resend.com/docs/api-reference/emails/send-email) [Test sender restrictions](https://resend.com/docs/knowledge-base/403-error-resend-dev-domain)
3. Configure `RESEND_API_KEY` and `PASSWORD_RESET_FROM` as server-only variables. Use the canonical HTTPS application origin for `BETTER_AUTH_URL`. Without all three recovery settings, the form reports that recovery is unavailable.
4. Verify receipt and reset in a real test inbox after configuration. Check the production login IP header and HTTPS cookie flags in staging. No paid plan, email account, DNS record or deployment was created during this work.

### Verification commands

The production build, standalone TypeScript, repository-wide ESLint, Drizzle Kit check and both npm audit runs exited successfully. Drizzle Kit generation after the scoped esbuild override reported that the new journal and snapshot account for every schema change.

The full integration suite passed with two production-build processes sharing disposable loopback PostgreSQL 18.7.

| Area | Verified result |
| --- | --- |
| Booking concurrency and ownership | Two customers raced for one table and slot. One received 201 and one received 409. The other customer could not cancel the winning reservation. |
| Checkout and data isolation | Concurrent identical requests returned one order ID with one idempotent replay. The winning cart cleared. The other customer had a separate cart, no access to the order or reservation, and an empty order history. |
| Access controls and categories | Public signup could not set an administrator role. Customer and waiter requests were denied on protected operations. Admin category creation, rename, activation, deactivation and listing worked. The API rejected unconfirmed deletes, blocked populated categories and deleted a confirmed empty category. |
| Completion window | Admin and waiter requests failed before the start and after the end. A waiter completed the order during the window. The completed order was protected against a second completion. |
| Recovery | Known and unknown accounts received identical responses. The fixture intercepted the outbound email and verified the link fragment. The database stored a hashed identifier with a 15-minute lifetime. The API rejected a weak password and expired or replayed tokens. Two simultaneous reset submissions produced one success. Both existing sessions were revoked, the old password failed and the new password worked. The fourth reset request in its bucket returned 429. |
| Shared login throttling | Eight simultaneous requests split between the two processes produced five validation responses and three 429 responses with Better Auth retry headers. A separate client bucket could still submit a request. |

The email test exercised application delivery to an intercepted transport. Actual Resend acceptance, inbox delivery and production proxy behavior are pending. The original Step 74 observations on direct administrator password changes and broader CSP hardening remain open.

To repeat the integration suite, build the app and point `EMBER_REGRESSION_DATABASE_URL` at a fresh loopback PostgreSQL database named `ember_regression_<hex>`. Use a database with permission to enable the bundled `btree_gist` extension. Run `node scripts/regression.mjs`. It starts two production-build processes on local ports 3475 and 3476, runs fixture SQL and intercepts the Resend request. The suite rejects non-loopback and non-fixture database URLs. Migration 0005 remains unapplied and the disposable database uses a matching inline table definition.

The sections below retain the original Step 74 results. Where they describe memory-only login throttling, unavailable recovery, early completion or the prior dependency findings, use this follow-up for the current status.

## Executive summary

Ember & Oak has server-side role gates, reservation overlap constraints, and transactional checkout with order-item snapshots. The configured Neon pooler accepted a certificate-verified TLS 1.3 connection. Its five migration hashes matched the local SQL files in order.

The project is a candidate for a university demonstration once the three-role walkthrough is complete. Deployment readiness remains conditional on authenticated workflow tests, production cookie and proxy checks, and a shared login throttling strategy for Vercel instances.

## Implemented in this audit

| File | Change |
| --- | --- |
| src/lib/auth-config.ts | Enforces the existing registration letter and digit requirements in Better Auth before account creation. Enables email sign-in throttling explicitly at five attempts per minute per Better Auth bucket. |
| src/lib/reservations/endpoint.ts | Logs a SQLSTATE or exception class in place of raw errors that could contain SQL arguments and customer details. |
| src/app/page.tsx | Replaces the starter screen with menu, reservation, and account navigation in the established palette. |
| src/app/admin/menu/categories/page.tsx | Removes an unused icon import. |
| FINAL-AUDIT.md | Records audit evidence, verification results and remaining work. |

## Functional and security review

| Area | Source and database evidence |
| --- | --- |
| Authentication | Better Auth supplies email/password sign-in, default password hashing, expiration and session APIs. The database adapter stores authentication data server-side. Public signup defaults to customer. Staff creation requires an admin session and a strict waiter payload. Staff operations check that the target is a waiter. Suspension and revocation use Better Auth admin operations. Logout appears in protected workspaces. The admin password form requests revocation of other sessions. |
| Role boundaries | Customer pages and APIs require a customer session. Admin and waiter layouts and endpoints enforce their own roles. Orders, carts and reservations use session-derived ownership. API guards return 401 for missing sessions and 403 for other roles. Pages redirect to login or the access-denied page. The waiter order endpoint lists pending and completed orders and accepts only the completion operation. |
| Menu and categories | Category listing, creation, editing and deletion already exist. The existing restrictive foreign key prevents deleting a category containing dishes, including a concurrent insert. Dish APIs validate integer PKR prices, handle duplicate slugs, and support availability, featured status and images. Public menu and orderability queries account for category activation. The image helper restricts local paths and accepts HTTPS remote images. The image component includes a fallback. Historical order items keep name and unit-price snapshots when a menu item changes or its foreign key is cleared by deletion. |
| Reservations and tables | Scheduling uses Asia/Karachi, 30-minute slots and 12:00–22:00 hours. Duration defaults to 90 minutes. Booking requires a suitable active table and chooses the smallest available capacity, then table number. Assignment uses a transaction-level advisory lock. Half-open PostgreSQL exclusions protect table and customer overlaps. Customers can cancel their own future pending or confirmed reservations. Administrators can confirm future pending reservations or cancel a reservation. Cancelled reservations are excluded from availability conflicts. |
| Cart and checkout | Cart rows are scoped to customer and updated under row locks. The server checks dish availability and calculates integer PKR totals. Cart quote and revision checks catch changes before checkout. The client selects an eligible confirmed reservation and the service checks ownership under lock. Request keys are unique per customer. Order, snapshots and cart clearing share a transaction. |
| Order management | Customers see their own order history. Admins have management actions, while waiters can complete eligible orders. Completed orders cannot be edited, cancelled or removed by the order service. Only cancelled rows can be soft-deleted. Expired pending orders display as expired and cannot complete. The reservation cancellation trigger closes pending orders. |
| Application safeguards | DB access uses Drizzle predicates and parameterized SQL expressions. React escapes ordinary text interpolation. Mutation routes use an origin check and a 32 KiB body limit. Order and reservation schemas reject invalid input. Menu writes explicitly assign known fields. Security headers include nosniff, framing restrictions, Referrer Policy, Permissions Policy, and a limited CSP. These are code review observations, with live coverage limited to the verification below. |
| Environment and assets | Git ignores .env files, and the tracked file check found no .env or PEM files. Runtime code uses DATABASE_URL and Better Auth configuration variables. Admin bootstrap inputs are read from the environment. Local WebP assets exist and the image-list route has a Vercel output tracing include. Two apparently unused schema variants remain in src/db, including a backup file. The route inventory contains no development-only API endpoint. |

## Early completion

The completion service requires a pending order, a confirmed reservation, and an unexpired order. It checks the reservation end time and order expiry against the current time. It does not require the reservation start time to have arrived. The reported early completion is therefore consistent with the current rule. A later cancellation closes pending orders and preserves completed history, so an order completed early can remain completed after its reservation is cancelled.

Recommended business rule for approval is to complete an order upon service, between the scheduled reservation start and expiry. If early seating is permitted, an explicit check-in or documented administrator override should determine eligibility. Preparation can happen earlier. This audit preserves the current workflow.

## Security findings and open requirements

| Severity | Finding | Status |
| --- | --- | --- |
| Critical | No critical issue confirmed in the reviewed paths. | Authenticated adversarial testing remains outstanding. |
| High | Production sign-in throttling currently uses per-process counters. A multi-instance Vercel deployment has no shared budget. | Explicit local rule added. Verify trusted proxy IP behavior and use shared throttling before an unrestricted production rollout. |
| Medium | Signup complexity was enforced only by the browser. | Fixed server-side. Built-in length limits remain 8–128. |
| Medium | Reservation failures could log raw query context and bound values. | Fixed by limiting the logged detail. |
| Medium | The admin password screen requires stronger complexity and opts into revocation, while the generic Better Auth password-change API applies its base length policy and lets the caller choose session revocation. | Open. Decide whether to require the admin-specific policy for direct API calls. |
| Medium | npm reported four moderate entries in the Drizzle Kit transitive chain, rooted in the esbuild development-server advisory. The proposed forced change is a breaking downgrade to Drizzle Kit 0.18.1. | Open. The affected dependency chain is declared under development tooling. npm repeated the advisory with the omit-dev flag on this host. Review a compatible upgrade once available. [GHSA-67mh-4wv8-2f99](https://github.com/advisories/GHSA-67mh-4wv8-2f99) |
| Low | CSP constrains framing, objects, base URL and forms but does not restrict script execution or remote image origins. HTTPS/Secure cookie behavior was not verified on a deployed origin. | Open. Test a stricter policy in staging and inspect the production response headers. |
| Low | There is no configured password recovery email delivery and no recovery workflow to demonstrate. The visible password-change screen is administrator-only. | Open. Define recovery and self-service password changes if required by the assignment. |
| Low | Starter homepage exposed framework and deployment links in the normal user journey. | Fixed with restaurant navigation. |

## Database verification

- Queried Neon catalogs inside a read-only transaction. The public schema showed 10 foreign keys, 13 check constraints, 11 primary keys, five unique constraints, two exclusion constraints and 35 indexes. The queried constraint groups were validated.
- Verified both GiST exclusion definitions on half-open ranges and their exclusion of cancelled bookings. The reservation cancellation trigger was enabled.
- Matched five applied migration hashes to all five local SQL files in order. No new migration was required for the audit changes.
- Verified certificate-checked TLS from the client to the Neon pooler. Use certificate verification explicitly in the production connection configuration.
- Reviewed locking, uniqueness, soft deletion and price snapshots in migrations and application code. Simultaneous write behavior was not exercised against live records.

## Automated verification

- The Next.js production build completed before and after the changes. Repository-wide ESLint passed. The standalone TypeScript check initially overlapped with the build regenerating .next/types, then passed when rerun after the build.
- Four isolated Node tests passed for Karachi date rollover, invalid calendar dates and business hours, adjacent booking intervals, and image URL validation.
- Anonymous production-server smoke checks passed with an intentionally unreachable dummy database. Nine protected pages redirected to login. Ten protected API reads returned 401. The homepage returned the nosniff header, and a local photograph returned image/webp. Sign-up rejected an off-origin request with 403, an oversized payload with 413, and malformed JSON and a weak password with 400. With the same local request bucket, the sixth sign-in request received 429 after five invalid requests.
- Headless Chrome rendered the homepage and exposed the expected menu and account links at 390 × 844 and 1440 × 900. Authenticated screens and visual overflow checks remain outstanding.
- Executed npm audit. Its first request failed under the network sandbox. A network-enabled run completed and reported the moderate esbuild advisory chain, returning exit 1. npm test --if-present exited 0 because the repository has no test script.
- Drizzle Kit check passed outside the sandbox after an initial Windows user lookup ENOMEM error. The live journal-hash comparison independently matched all migration files.

## Manual tests and remaining improvements

- Use a disposable PostgreSQL database with all five migrations and three disposable roles. Verify signup, each role's login, role denial on direct routes and APIs, logout, credential changes, suspension/reactivation and revocation from a second session.
- Exercise table assignment, races for the same slot, cancellation and rebooking, inactive tables and capacity edits. Verify the reservation trigger under concurrent order completion and cancellation.
- Check cart isolation, refresh persistence, changed prices, sold-out dishes, multi-reservation selection, cross-user identifiers, duplicate submission under concurrency, and snapshot retention after dish deletion.
- Walk through administration and customer flows on desktop and phone widths. Include category mutation, invalid prices, image pickers and fallbacks, order history and waiter completion. Test the actual cookies and origin checks behind the Vercel proxy before enabling production traffic.
- Use a pooled verified-TLS DATABASE_URL, an independent high-entropy BETTER_AUTH_SECRET, and the canonical HTTPS BETTER_AUTH_URL for deployment. Confirm reservation duration if overriding the default. Keep bootstrap credentials confined to the administrative script environment.
- Existing records were preserved. No migrations were applied, no credentials or env files were changed, and no deployment was performed.
