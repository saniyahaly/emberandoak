import type { Metadata } from "next";
import Link from "next/link";
import { asc, eq } from "drizzle-orm";
import { FoodImage } from "@/components/menu/food-image";
import { editorialMenuImage } from "@/lib/menu-images";
import { AddToCart, MenuCart } from "@/components/orders/menu-cart";
import { db, menuCategories, menuItems } from "@/db";
import { publicAccount } from "@/components/brand/public-account";
import { SiteNavigation } from "@/components/brand/site-navigation";
import { SiteFooter } from "@/components/brand/site-footer";
import { pkr } from "@/lib/orders/model";
import { dishDisplayName } from "@/lib/menu-display";

export const metadata: Metadata = { title: "Menu", description: "Browse Pakistani dishes, descriptions and PKR prices at Ember & Oak." };
export const dynamic = "force-dynamic";

const photoCredits = [
  {
    title: "Chicken Karahi",
    author: "Miansari66",
    source: "Chicken_Karahi.JPG",
  },
  {
    title: "Chicken Biryani",
    author: "blackmoon",
    source: "Chicken_Biriyani.jpg",
    license: { name: "CC BY 2.0", url: "https://creativecommons.org/licenses/by/2.0/" },
  },
  {
    title: "Seekh Kebab",
    author: "Ishitadsa",
    source: "Indian_Chicken_Seekh_Kebab.jpg",
    license: { name: "CC BY-SA 4.0", url: "https://creativecommons.org/licenses/by-sa/4.0/" },
  },
  {
    title: "Chicken Tikka",
    author: "Miansari66",
    source: "Chicken_Tikka_with_Mint_Raita_and_Salad.JPG",
    license: { name: "CC0 1.0", url: "https://creativecommons.org/publicdomain/zero/1.0/" },
  },
  {
    title: "Gulab Jamun",
    author: "Miansari66",
    source: "Gulab_Jaman.JPG",
    license: { name: "CC0 1.0", url: "https://creativecommons.org/publicdomain/zero/1.0/" },
  },
];

async function loadMenu() {
  return db.select({
    id: menuItems.id,
    name: menuItems.name,
    description: menuItems.description,
    price: menuItems.price,
    imageUrl: menuItems.imageUrl,
    isAvailable: menuItems.isAvailable,
    isFeatured: menuItems.isFeatured,
    isVegetarian: menuItems.isVegetarian,
    categorySlug: menuCategories.slug,
    category: menuCategories.name,
  })
    .from(menuItems)
    .innerJoin(menuCategories, eq(menuItems.categoryId, menuCategories.id))
    .where(eq(menuCategories.isActive, true))
    .orderBy(asc(menuCategories.sortOrder), asc(menuCategories.name), asc(menuItems.sortOrder), asc(menuItems.name));
}

export default async function MenuPage({ searchParams }: PageProps<"/menu">) {
  const [account, dishes, filters] = await Promise.all([publicAccount(), loadMenu().catch(() => null), searchParams]);
  const sections = new Map<string, NonNullable<typeof dishes>>();
  for (const dish of dishes ?? []) {
    const items = sections.get(dish.categorySlug);
    if (items) items.push(dish);
    else sections.set(dish.categorySlug, [dish]);
  }
  const selected = typeof filters.category === "string" && sections.has(filters.category) ? filters.category : undefined;
  const displayed = [...sections].filter(([slug]) => !selected || slug === selected);
  const filterLink = "flex min-h-11 min-w-0 items-center break-words border-b-2 text-sm font-semibold text-ink-copper hover:border-copper aria-[current=page]:border-copper aria-[current=page]:text-forest";

  return (
    <>
    <SiteNavigation account={account} />
    <main id="content" tabIndex={-1} className="flex-1 bg-cream text-forest">
      <header className="border-b border-rule bg-[#efe9df]">
        <div className="site-width py-9 sm:py-14">
          <p className="eyebrow text-ink-copper">From the kitchen</p>
          <h1 className="mt-3 font-serif text-5xl tracking-tight sm:text-7xl">The menu</h1>
        </div>
      </header>
      <div className="site-width space-y-8 py-8">
        <MenuCart key={account.cartKey ?? "guest"} enabled={account.role === "customer"}>
        {sections.size > 0 && <nav aria-label="Menu categories" className="flex flex-wrap gap-x-5 border-b border-rule pb-3">
          <Link href="/menu" scroll={false} aria-current={!selected ? "page" : undefined} className={`${filterLink} border-transparent`}>All dishes</Link>
          {[...sections].map(([slug, items]) => <Link key={slug} href={{ pathname: "/menu", query: { category: slug } }} scroll={false}
            aria-current={selected === slug ? "page" : undefined} className={`${filterLink} border-transparent`}>{items[0].category}</Link>)}
        </nav>}
        {dishes === null && <p role="alert">The menu is temporarily unavailable. Please try again shortly.</p>}
        {dishes?.length === 0 && <p>There are no dishes on the menu yet.</p>}

        {displayed.map(([id, items]) => (
          <section key={id} aria-labelledby={`category-${id}`}>
            <h2 id={`category-${id}`} className="mb-5 border-b border-[#ddc8ad] pb-3 font-serif text-3xl font-semibold">
              {items[0].category}
            </h2>
            <div className={items.length === 1 ? "max-w-4xl" : "grid gap-6 sm:grid-cols-2 lg:grid-cols-3"}>
              {items.map((dish) => {
                const name = dishDisplayName(dish.name);
                return (
                <article key={dish.id} className={`min-w-0 overflow-hidden border-b border-rule ${items.length === 1 ? "gap-6 pb-4 sm:grid sm:grid-cols-[minmax(0,19rem)_minmax(0,1fr)]" : ""}`}>
                  <div className="relative aspect-[4/3]">
                    <FoodImage url={editorialMenuImage(dish.imageUrl)} alt={name} />
                  </div>
                  <div className="py-4">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <h3 className="break-words font-serif text-2xl font-semibold">{name}</h3>
                      <p className="font-bold">{pkr(dish.price)}</p>
                    </div>
                    {dish.description && <p className="mt-2 break-words text-sm leading-relaxed text-stone-600">{dish.description}</p>}
                    <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-sm font-semibold">
                      <span className={dish.isAvailable ? "text-stone-700" : "text-red-800"}>{dish.isAvailable ? "Available" : "Sold Out"}</span>
                      {dish.isFeatured && <span className="text-ink-copper">Featured</span>}
                      {dish.isVegetarian && <span className="text-emerald-900">Vegetarian</span>}
                    </div>
                    {dish.isAvailable && account.role === "customer" && <AddToCart id={dish.id} name={name} />}
                    {dish.isAvailable && !account.role && <Link href="/login?next=%2Fmenu" className="brand-button mt-4">Sign In to Order</Link>}
                  </div>
                </article>
                );
              })}
            </div>
          </section>
        ))}

        <details id="photo-credits" className="border-t border-[#ddc8ad] pt-5 text-sm text-stone-700">
          <summary className="cursor-pointer font-semibold">Photograph credits</summary>
          <p className="mt-3">The editorial dish images are AI-generated styling illustrations. Original photographs from Wikimedia Commons are credited below.</p>
          <ul className="mt-2 list-inside list-disc space-y-1">
            {photoCredits.map(({ title, author, source, license }) => (
              <li key={source}>
                <a className="underline" href={`https://commons.wikimedia.org/wiki/File:${source}`}>{title}</a>
                {" by "}{author}{" · "}
                {license ? <a className="underline" href={license.url}>{license.name}</a> : "Public domain"}
              </li>
            ))}
          </ul>
        </details>
        </MenuCart>
      </div>
    </main>
    <SiteFooter signedIn={!!account.role} reservations={!account.role || account.role === "customer"} />
    </>
  );
}
