import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";

export async function verifyUI({ executable, profile, origin, customer, admin, waiter, password, catalog }) {
  const chrome = spawn(executable, ["--headless", "--disable-gpu", "--no-first-run", "--remote-debugging-port=0", "--user-data-dir=" + resolve(profile), "about:blank"],
    { stdio: ["ignore", "ignore", "pipe"], windowsHide: true });
  let ws;
  try {
    let port;
    chrome.stderr.setEncoding("utf8").on("data", (chunk) => { port ||= chunk.match(/DevTools listening on ws:\/\/127\.0\.0\.1:(\d+)/)?.[1]; });
    for (let n = 0; !port && n < 75; n++) { assert.equal(chrome.exitCode, null); await sleep(200); }
    assert.ok(port, "Chromium CDP port unavailable");
    const targets = await (await fetch("http://127.0.0.1:" + port + "/json/list")).json();
    ws = new WebSocket(targets.find(({ type }) => type === "page").webSocketDebuggerUrl);
    await once(ws, "open");
    let seq = 0;
    const pending = new Map();
    ws.addEventListener("message", ({ data }) => {
      const { id, error, result } = JSON.parse(data);
      const request = pending.get(id);
      if (request) { pending.delete(id); if (error) request.reject(Error(error.message)); else request.resolve(result); }
    });
    const send = (method, params = {}) => {
      const id = ++seq;
      return new Promise((resolve, reject) => { pending.set(id, { resolve, reject }); ws.send(JSON.stringify({ id, method, params })); });
    };
    const evaluate = async (expression) => (await send("Runtime.evaluate", { expression, returnByValue: true })).result.value;
    await send("Page.enable");
    await send("Network.enable");

    async function waitFor(expression, message) {
      for (let i = 0; i < 100; i++) {
        if (await evaluate(expression)) return;
        await sleep(100);
      }
      assert.fail(message);
    }

    async function visit(path, heading, width) {
      await send("Emulation.setDeviceMetricsOverride", { width, height: 950, deviceScaleFactor: 1, mobile: width < 768 });
      await send("Page.navigate", { url: origin + path });
      for (let i = 0; i < 100; i++) {
        if (await evaluate(`document.readyState === "complete" && location.pathname === ${JSON.stringify(new URL(path, origin).pathname)} && !!document.querySelector("h1") && document.querySelector("h1").textContent.includes(${JSON.stringify(heading)})`)) break;
        if (i === 99) assert.fail("Page did not render: " + path);
        await sleep(100);
      }
      const dimensions = await evaluate("[document.documentElement.scrollWidth, innerWidth]");
      assert.ok(dimensions[0] <= dimensions[1], path + " overflow at " + width + ": " + dimensions.join("/"));
    }

    const guestOptions = `["/login","/register","/staff-login"].every(path => !!document.querySelector('header nav a[href="' + path + '"]'))`;
    const logoutButton = `[...document.querySelectorAll('header button, aside button')].find(b => b.textContent.trim() === "Logout" && b.getClientRects().length)`;
    async function signIn(email, { role, landing, width, fromMenu = false }) {
      const entry = role ? "/staff-login" : fromMenu ? "/login?next=%2Fmenu" : "/login";
      await visit(entry, role ? "Staff Login" : "Customer Sign In", width);
      await waitFor("!!document.querySelector('form button:enabled')", "Sign-in form was not ready");
      if (role) await evaluate(`document.querySelector('input[name=role][value=${role}]').click()`);
      await evaluate(`document.getElementById("email").value = ${JSON.stringify(email)}; document.getElementById("password").value = ${JSON.stringify(password)}; document.querySelector("form button").click();`);
      await waitFor(`location.pathname === ${JSON.stringify(landing)}`, "Sign-in did not reach " + landing);
    }

    async function logoutFromHome(width) {
      await visit("/", "Ember", width);
      assert.ok(await evaluate("!!(" + logoutButton + ")"));
      await evaluate("(" + logoutButton + ").click()");
      await waitFor(guestOptions, "Public sign-in options did not return after logout");
    }

    for (const width of [360, 390, 768, 1024, 1440]) {
      await visit("/", "Ember", width);
      assert.ok(await evaluate(guestOptions));
      assert.ok(await evaluate("document.title.includes('Ember & Oak') && !document.title.includes('Create Next App')"));
      assert.ok(await evaluate("[...document.images].some(i => i.src.includes('seekh-kebab-editorial.webp') && i.complete && i.naturalWidth > 0)"));
      assert.ok(await evaluate("[...document.images].some(i => i.src.includes('chicken-biryani-editorial.webp'))"));
      assert.ok(await evaluate("[...document.querySelectorAll('section')].some(s => s.textContent.includes('Fixture Dish'))"));
      if (width === 390 || width === 1440) {
        const image = await send("Page.captureScreenshot", { format: "png" });
        await writeFile(resolve(profile, "../home-" + width + ".png"), Buffer.from(image.data, "base64"));
      }
      if (width < 768) {
        await evaluate("document.querySelector('header details summary').click()");
        assert.ok(await evaluate("document.querySelector('header details').open"));
        assert.ok(await evaluate("[...document.querySelectorAll('nav[aria-label=\"Mobile navigation\"] a')].some(a => a.pathname === '/reservations')"));
      }
      if (width === 390) {
        await evaluate("document.querySelector(\x27a[href=\"#content\"]\x27).focus()");
        await send("Input.dispatchKeyEvent", { type: "keyDown", key: "Enter", code: "Enter", windowsVirtualKeyCode: 13 });
        await send("Input.dispatchKeyEvent", { type: "keyUp", key: "Enter", code: "Enter", windowsVirtualKeyCode: 13 });
        assert.equal(await evaluate("document.activeElement.id"), "content");
      }
      await visit("/menu", "The menu", width);
      assert.ok(await evaluate("!!document.querySelector('nav[aria-label=\"Menu categories\"] a')"));
      assert.ok(await evaluate("[...document.images].some(i => i.src.includes('chicken-tikka-editorial.webp'))"));
      assert.ok(await evaluate("[...document.querySelectorAll('article a')].some(a => a.textContent.trim() === 'Sign In to Order')"));
      if (catalog && (width === 390 || width === 1440)) {
        await evaluate("document.querySelectorAll('article img').forEach(img => { img.loading = 'eager'; })");
        await waitFor(`${JSON.stringify(catalog)}.every(dish => {
          const card = [...document.querySelectorAll('article')].find(item => item.querySelector('h3')?.textContent === dish.name);
          return card?.querySelector('img')?.naturalWidth > 0
            && card.textContent.includes(Intl.NumberFormat("en-PK", { style: "currency", currency: "PKR", maximumFractionDigits: 0 }).format(dish.price))
            && (card.textContent.includes('Vegetarian') === dish.vegetarian);
        })`, "A catalog image, PKR price or vegetarian indicator failed to render at " + width);
        if (width === 1440) {
          for (const [slug, group] of [["starters", "Starters"], ["main-courses", "Main Courses"], ["bbq-grills", "BBQ & Grills"], ["desserts", "Desserts"], ["beverages", "Beverages"]]) {
            await visit("/menu?category=" + slug, "The menu", width);
            const names = catalog.filter(dish => dish.category === group).map(dish => dish.name);
            await waitFor(`location.search === "?category=${slug}" && JSON.stringify([...document.querySelectorAll('article h3')].map(h => h.textContent)) === JSON.stringify(${JSON.stringify(names)})`, "Category filter failed for " + group);
          }
        }
      }
      if (width === 390) {
        await evaluate("document.querySelector(\x27nav[aria-label=\"Menu categories\"] a[href*=\"category=\"]\x27).click()");
        for (let i = 0; i < 100 && !(await evaluate("!!document.querySelector(\x27nav[aria-label=\"Menu categories\"] a[aria-current=page][href*=\"category=\"]\x27)")); i++) await sleep(50);
        assert.ok(await evaluate("location.search.startsWith(\x27?category=\x27) && !!document.querySelector(\x27nav[aria-label=\"Menu categories\"] a[aria-current=page][href*=\"category=\"]\x27)"));
      }
      await visit("/login", "Customer Sign In", width);
      assert.ok(await evaluate("!!document.querySelector('label[for=email]') && !!document.querySelector('a[href=\"/forgot-password\"]')"));
      if (width === 390 || width === 1440) {
        await visit("/register", "Create an account", width);
        await visit("/staff-login", "Staff Login", width);
        assert.ok(await evaluate("!!document.querySelector('input[value=admin]') && !!document.querySelector('input[value=waiter]')"));
        await visit("/forgot-password", "Forgot password", width);
        await visit("/reset-password", "Set a new password", width);
        await visit("/403", "Access denied", width);
      }
    }
    await signIn(customer, { landing: "/menu", width: 390, fromMenu: true });
    await visit("/menu", "The menu", 390);
    await waitFor("!!document.querySelector('button[aria-label=\"Add Fixture Dish to cart\"]:enabled')", "Customer add button was unavailable");
    assert.ok(await evaluate("[...document.querySelectorAll('article')].some(a => a.textContent.includes('Sold Out Dish') && a.textContent.includes('Sold Out') && !a.querySelector('button'))"));
    await evaluate("document.querySelector('button[aria-label=\"Add Fixture Dish to cart\"]').click()");
    await waitFor("[...document.querySelectorAll('a[href=\"/cart\"]')].some(a => a.textContent.trim() === 'Cart (1)')", "Navigation cart count failed to update");
    await visit("/cart", "Your Cart", 390);
    const countIs = n => `document.querySelector('[aria-label=Quantity]')?.textContent.trim() === "${n}"`;
    await waitFor(countIs(1), "Cart did not persist across navigation");
    await evaluate("document.querySelector('button[aria-label^=Increase]').click()");
    await waitFor(countIs(2), "Cart quantity did not increase");
    await evaluate("document.querySelector('button[aria-label^=Decrease]').click()");
    await waitFor(countIs(1), "Cart quantity did not decrease");
    await visit("/cart", "Your Cart", 390);
    await waitFor(countIs(1), "Cart quantity did not persist after reload");
    for (const [path, title] of [["/dashboard","Welcome"],["/dashboard/security","Account security"],["/cart","Your Cart"],["/checkout","Checkout"],["/reservations","Reserve a Table"],["/orders","Order History"]]) {
      await visit(path, title, 390);
      assert.ok(await evaluate("document.querySelector('meta[name=robots]').content.includes('noindex')"));
    }
    await logoutFromHome(390);
    await signIn(admin, { role: "admin", landing: "/admin", width: 1440 });
    await visit("/menu", "The menu", 1440);
    assert.ok(await evaluate("!document.querySelector('article button[aria-label^=Add], article a[href^=\"/login\"]') && !!document.querySelector('header a[href=\"/admin\"]')"));
    for (const [path, title] of [["/admin", "Overview"], ["/admin/menu/items", "Menu Management"], ["/admin/menu/categories", "Menu Categories"], ["/admin/orders", "Order Management"], ["/admin/reservations", "Table Reservations"], ["/admin/staff", "Staff Management"], ["/admin/change-password", "Change Password"]]) {
      await visit(path, title, 390);
      await visit(path, title, 1440);
      assert.ok(await evaluate("!!document.querySelector('nav[aria-label=Administration] a[href=\"/admin/reservations#restaurant-tables\"]')"));
    }
    await visit("/admin/menu/items", "Menu Management", 390);
    if (catalog) await waitFor(`${JSON.stringify(catalog.map(dish => dish.name.toLowerCase()))}.every(name => document.querySelector('main').innerText.toLowerCase().includes(name))`, "The administrator list omitted a catalog dish");
    const photoSummary = "[...document.querySelectorAll('summary')].find(s => s.textContent.trim() === 'Choose a local photograph')";
    await waitFor("!!(" + photoSummary + ")", "Admin image selector was not visible");
    await evaluate("(" + photoSummary + ").click()");
    for (const name of ["chicken-karahi", "chicken-biryani", "chicken-tikka", "seekh-kebab", "gulab-jamun"]) {
      await waitFor(`!!document.querySelector('details[open] button img[src*="${name}-editorial.webp"]')`, "Missing editorial image in picker: " + name);
    }
    await logoutFromHome(1440);
    await signIn(waiter, { role: "waiter", landing: "/waiter", width: 390 });
    await visit("/menu", "The menu", 390);
    assert.ok(await evaluate("!document.querySelector('article button[aria-label^=Add], article a[href^=\"/login\"]') && !!document.querySelector('header a[href=\"/waiter\"]')"));
    for (const width of [390, 1440]) {
      await visit("/waiter", "Service orders", width);
      assert.ok(await evaluate("!document.querySelector('a[href^=\"/admin\"]') && document.querySelector('nav[aria-label=Service]').textContent.includes('Orders')"));
    }
    await logoutFromHome(390);
    console.log("Passed Chromium navigation, imagery, noindex, role workspaces and responsive overflow checks at 360, 390, 768, 1024 and 1440 px.");
  } finally {
    ws?.close();
    chrome.kill();
  }
}
