import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { and, asc, eq } from "drizzle-orm";
import { db, menuCategories, menuItems } from "@/db";
import { SiteNavigation } from "@/components/brand/site-navigation";
import { SiteFooter } from "@/components/brand/site-footer";
import { publicAccount } from "@/components/brand/public-account";
import { FoodImage } from "@/components/menu/food-image";
import { editorialMenuImage, isLocalMenuImage } from "@/lib/menu-images";
import { pkr } from "@/lib/orders/model";
import { dishDisplayName } from "@/lib/menu-display";

const heroPhoto = "/images/menu/seekh-kebab-editorial.webp";
export const metadata: Metadata = {
  openGraph: { title: "Ember & Oak | Pakistani Dining", description: "Rooted in Flavour. Crafted with Fire.", type: "website",
    ...(process.env.BETTER_AUTH_URL && URL.canParse(heroPhoto, process.env.BETTER_AUTH_URL)
      ? { images: [new URL(heroPhoto, process.env.BETTER_AUTH_URL)] } : {}) },
};

function featuredDishes() {
  return db.select({ id: menuItems.id, name: menuItems.name, description: menuItems.description, price: menuItems.price,
    imageUrl: menuItems.imageUrl, category: menuCategories.name }).from(menuItems)
    .innerJoin(menuCategories, eq(menuCategories.id, menuItems.categoryId))
    .where(and(eq(menuCategories.isActive, true), eq(menuItems.isAvailable, true), eq(menuItems.isFeatured, true)))
    .orderBy(asc(menuItems.sortOrder), asc(menuItems.name)).limit(5);
}

export default async function Home() {
  const [account, featured] = await Promise.all([publicAccount(), featuredDishes().catch(() => null)]);
  const canBook = !account.role || account.role === "customer";
  return <>
    <SiteNavigation account={account} />
    <main id="content" tabIndex={-1}>
      <section className="bg-forest text-cream">
        <div className="site-width grid gap-8 pb-10 pt-10 sm:pb-14 sm:pt-14 lg:grid-cols-[.9fr_1.1fr] lg:items-center lg:gap-12 lg:py-14">
          <div className="max-w-[35rem] py-2">
            <p className="eyebrow text-[#e4bf95]">Premium Pakistani dining</p>
            <h1 className="mt-5 font-serif text-[clamp(3.15rem,7.1vw,7.2rem)] leading-[.92] tracking-[-.075em]"><span className="lg:block">Ember</span>{" "}<span>&amp; Oak</span></h1>
            <p className="mt-6 font-serif text-2xl italic leading-snug text-[#e4bf95] sm:text-[2rem]"><span className="inline-block">Rooted in Flavour.</span>{" "}<span className="inline-block">Crafted with Fire.</span></p>
            <p className="mt-5 max-w-sm leading-relaxed text-[#e1d7c9]">Take a seat for Pakistani cooking shaped by live fire, fragrant spices and the warmth of a shared table.</p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link href="/menu" className="brand-button brand-button-light">Explore Menu</Link>
              {canBook && <Link href="/reservations" className="brand-outline">Reserve a Table</Link>}
            </div>
          </div>
          <figure className="relative aspect-[5/4] overflow-hidden border border-[#b8864d]/60 bg-[#29372e] sm:aspect-[3/2] lg:aspect-[5/4]">
            <Image src={heroPhoto} alt="Seekh kebabs on metal skewers over glowing charcoal" fill priority unoptimized className="object-cover object-center" sizes="(min-width: 1024px) 52vw, 100vw" />
          </figure>
        </div>
      </section>
      <section id="about" className="site-width grid gap-5 py-14 sm:py-20 md:grid-cols-[1fr_1fr] md:items-end">
        <div><p className="eyebrow text-ink-copper">Our kitchen</p><h2 className="mt-4 max-w-lg font-serif text-4xl tracking-tight sm:text-6xl">Fire, spice, and a table to share.</h2></div>
        <p className="max-w-lg border-l border-copper pl-5 leading-relaxed text-stone-700">Pakistani cooking brings bold spice and patient technique to the same table. At Ember &amp; Oak, smoke from the grill sits alongside the depth of slow-cooked dishes and the brightness of fresh accompaniments.</p>
      </section>
      <section className="border-y border-rule bg-[#efe9df]">
        <div className="site-width py-14">
          <div className="flex flex-wrap items-end justify-between gap-4"><div><p className="eyebrow text-ink-copper">From the menu</p><h2 className="mt-3 font-serif text-4xl sm:text-5xl">Featured dishes</h2></div><Link href="/menu" className="min-h-11 content-center text-sm font-semibold text-ink-copper underline underline-offset-4">View the full menu</Link></div>
          {featured?.length ? <div className="mt-7 grid gap-7 sm:grid-cols-2 lg:grid-cols-3">
            {featured.map((dish) => <article key={dish.id} className="min-w-0 border-b border-rule pb-5">
              <div className="relative aspect-[4/3]"><FoodImage url={dish.imageUrl && isLocalMenuImage(dish.imageUrl) ? editorialMenuImage(dish.imageUrl) : null} alt={dishDisplayName(dish.name)} /></div>
              <p className="eyebrow mt-4 text-ink-copper">{dish.category}</p>
              <div className="mt-2 flex flex-wrap items-baseline justify-between gap-2"><h3 className="break-words font-serif text-2xl">{dishDisplayName(dish.name)}</h3><p className="text-sm font-semibold">{pkr(dish.price)}</p></div>
              {dish.description && <p className="mt-2 break-words text-sm leading-relaxed text-stone-700">{dish.description}</p>}
            </article>)}
          </div> : <p className="mt-5 text-stone-700">{featured ? "Explore the full menu for dishes currently available." : "Featured dishes are temporarily unavailable."}</p>}
        </div>
      </section>
      <section className="site-width grid items-center gap-8 py-14 sm:py-20 lg:grid-cols-2 lg:gap-14">
        <div className="relative aspect-[16/10] bg-[#efe9df]"><Image src="/images/menu/chicken-biryani-editorial.webp" alt="Chicken biryani with caramelized onions and a bowl of raita" fill unoptimized sizes="(min-width: 1024px) 45vw, 100vw" className="object-cover" /></div>
        <div><p className="eyebrow text-ink-copper">The dining room</p><h2 className="mt-4 font-serif text-4xl tracking-tight sm:text-5xl">Settle in. Pass the dishes.</h2><p className="mt-5 max-w-md leading-relaxed text-stone-700">From the first plate off the grill to the last bite of dessert, the meal is meant to be shared. Come for a quiet dinner or gather around a table with friends and family.</p></div>
      </section>
      {canBook && <section className="border-t border-rule bg-[#efe9df]"><div className="site-width flex flex-wrap items-center justify-between gap-5 py-11"><div><h2 className="font-serif text-4xl">Reserve your table</h2><p className="mt-2 text-stone-700">Choose a time and party size for your visit.</p></div><Link href="/reservations" className="brand-button">Reserve a Table</Link></div></section>}
    </main>
    <SiteFooter signedIn={!!account.role} reservations={canBook} />
  </>;
}
