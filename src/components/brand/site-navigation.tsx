import Link from "next/link";
import { Menu, ShoppingBag } from "lucide-react";
import { Wordmark } from "./wordmark";
import LogoutButton from "@/components/auth/logout-button";

export type NavigationAccount = { role?: string | null; count?: number };

export function SiteNavigation({ account }: { account?: NavigationAccount }) {
  const role = account?.role;
  const links = [["Home", "/"], ["Menu", "/menu"], ["About", "/#about"]];
  if (!role || role === "customer") links.push(["Reservations", "/reservations"]);
  if (role === "admin") links.push(["Admin Dashboard", "/admin"]);
  else if (role === "waiter") links.push(["Waiter Dashboard", "/waiter"]);
  else if (role === "customer") links.push(["Customer Dashboard", "/dashboard"]);
  else if (role) links.push(["Account", "/account"]);
  else links.push(["Customer Sign In", "/login"], ["Customer Registration", "/register"], ["Staff Login", "/staff-login"]);
  const cart = role === "customer" && <Link href="/cart" className="flex min-h-11 items-center gap-2 whitespace-nowrap text-sm hover:text-[#e4bf95]">
    <ShoppingBag size={17} aria-hidden="true" /> Cart{typeof account?.count === "number" ? ` (${account.count})` : ""}
  </Link>;
  return <header className="relative z-20 border-b border-white/15 bg-forest text-cream">
    <div className="site-width flex min-h-[4.75rem] items-center justify-between gap-3">
      <Wordmark light />
      <nav aria-label="Main navigation" className="hidden items-center gap-5 lg:flex">
        {links.map(([label, href]) => <Link className="flex min-h-11 items-center whitespace-nowrap text-sm hover:text-[#e4bf95]" key={href} href={href}>{label}</Link>)}
        {cart}
        {role && <LogoutButton compact />}
      </nav>
      <div className="flex items-center gap-2 lg:hidden">
        {role && <LogoutButton compact />}
        <details>
          <summary aria-label="Navigation menu" className="grid size-11 list-none place-items-center border border-white/35 [&::-webkit-details-marker]:hidden"><Menu size={20} aria-hidden="true" /></summary>
          <nav aria-label="Mobile navigation" className="absolute inset-x-0 top-full border-t border-white/20 bg-forest px-5 py-3 shadow-lg">
            {links.map(([label, href]) => <Link className="flex min-h-11 items-center text-sm hover:text-[#e4bf95]" key={href} href={href}>{label}</Link>)}
            {cart}
          </nav>
        </details>
      </div>
    </div>
  </header>;
}
