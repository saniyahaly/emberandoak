# Ember & Oak design system

## Identity

Ember & Oak serves premium Pakistani dining. The voice is warm, direct and grounded in the food and the experience of sharing a table.

**Tagline** — Rooted in Flavour. Crafted with Fire.

The interlocking serif E and O mark is drawn as SVG paths. Use the forest mark on cream and the copper mark on forest. Both have a transparent background. The application icon places the copper mark on forest for a clear small-size silhouette. The wordmark component pairs the mark with the restaurant name and gives the link one accessible name.

| Asset | Use |
| --- | --- |
| `public/brand/monogram-forest.svg` | Light backgrounds |
| `public/brand/monogram-copper.svg` | Dark backgrounds |
| `src/app/icon.svg` | Browser icon |

## Color and typography

Tailwind CSS v4 tokens live in `src/app/globals.css`.

| Token | Color | Use |
| --- | --- | --- |
| Forest | `#172720` | Navigation, brand backgrounds and primary controls |
| Cream | `#F8F5EF` | Main background and light text |
| Copper | `#B8864D` | Rules and brand detail |
| Charcoal | `#202420` | Default reading text |
| Ink copper | `#775026` | Copper-toned labels and links with stronger contrast on cream |
| Rule | `#DED4C6` | Section separation |

Georgia with a Times fallback supplies the editorial serif. Geist Sans, already bundled in the pinned Next.js installation, supplies body and interface typography with system fallbacks. The build does not fetch fonts.

## Layout and components

The previous homepage had only three destination links and the browser still displayed starter branding. Restaurant pages, auth forms and staff workspaces each had separate headings or brand treatments. The shared navigation now connects public destinations and active staff modules, including the restaurant-table section. Customer account security and reservation history have direct links.

- Public pages use a generous reading width, photography at natural proportions and straight corners with restrained borders. Forest sections carry the identity, while cream sections support reading and comparison.
- Public navigation adapts to the account role. Customer navigation shows the current cart count. Category filters use shareable menu URLs and mark the selected category.
- Administration and service use the same branded workspace frame. Administration links to each existing module. Service links only to its orders workspace and logout. Operational figures come from the database.
- Shared workspace panels use solid surfaces and a visible rule. Primary and secondary actions have distinct treatments. Availability, order and reservation state are written in text.
- Auth forms retain the existing Better Auth flows. Password inputs have visibility controls. The forgot-password page reports when a sender is unavailable.
- On mobile, the public header uses a native disclosure and staff navigation wraps above the workspace. Grids expand from a single column as content permits. Focus outlines, a skip link, readable status text and reduced-motion handling are shared across pages.

## Food photographs

The homepage uses a locally hosted editorial image of seekh kebabs over charcoal and a second image of chicken biryani with raita. The 18 AI-generated dish illustrations use warm directional light, dark walnut and charcoal surfaces, copper tableware and subtle forest accents. The homepage retrieves up to five featured dishes from the database. Customer-facing pages map the original bundled paths to their editorial counterparts and honor other assigned images.

Asset paths, generation prompts and original photograph credits are in [MENU-PHOTOS.md](MENU-PHOTOS.md). The menu credits are linked from the public footer. The original files and database image assignments are preserved.

## Implementation map

| Area | Files |
| --- | --- |
| Identity and metadata | `src/app/globals.css`, `src/app/layout.tsx`, `src/app/icon.svg`, `public/brand/` |
| Public experience | `src/app/page.tsx`, `src/app/menu/page.tsx`, `src/components/brand/` |
| Authentication | Sign-in and registration pages and metadata layouts, recovery pages and shared form, `src/app/403/page.tsx` |
| Customer workspaces | `src/app/dashboard/`, cart and checkout pages, reservation and order history pages, shared reservation and order components |
| Staff workspaces | `src/app/admin/`, `src/app/waiter/`, shared workspace navigation and order workspace |
| Verification | `scripts/regression.mjs`, `scripts/ui-regression.mjs` |

## Local review

Start the normal development server with `npm.cmd run dev`.

| Area | Local URL |
| --- | --- |
| Home and About | http://localhost:3000/ and http://localhost:3000/#about |
| Menu | http://localhost:3000/menu |
| Authentication | http://localhost:3000/login, http://localhost:3000/register, http://localhost:3000/staff-login, http://localhost:3000/forgot-password, http://localhost:3000/reset-password, http://localhost:3000/403 |
| Customer | http://localhost:3000/dashboard, http://localhost:3000/dashboard/security, http://localhost:3000/cart, http://localhost:3000/checkout, http://localhost:3000/reservations, http://localhost:3000/orders |
| Administrator | http://localhost:3000/admin, http://localhost:3000/admin/menu/items, http://localhost:3000/admin/menu/categories, http://localhost:3000/admin/orders, http://localhost:3000/admin/reservations, http://localhost:3000/admin/reservations#restaurant-tables, http://localhost:3000/admin/staff, http://localhost:3000/admin/change-password |
| Service | http://localhost:3000/waiter |

For fixture-based Chromium checks, set `EMBER_UI_CHROME` to a local Chromium or Chrome executable and run `node scripts/regression.mjs` against the disposable database configuration in FINAL-AUDIT.md. The suite uses isolated processes and an intercepted email transport.
