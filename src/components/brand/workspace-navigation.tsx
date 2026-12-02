"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import LogoutButton from "@/components/auth/logout-button";
import { Wordmark } from "./wordmark";

const adminLinks = [
  ["Dashboard", "/admin"], ["Menu Items", "/admin/menu/items"], ["Menu Categories", "/admin/menu/categories"],
  ["Orders", "/admin/orders"], ["Reservations", "/admin/reservations"], ["Table Management", "/admin/reservations#restaurant-tables"],
  ["Staff Management", "/admin/staff"], ["Account Security", "/admin/change-password"],
];

export function WorkspaceNavigation({ role }: { role: "admin" | "waiter" }) {
  const pathname = usePathname();
  return <aside className="self-start bg-forest text-cream lg:sticky lg:top-0 lg:min-h-screen">
    <div className="px-5 py-5">
      <div className="flex flex-wrap items-center justify-between gap-3 lg:block">
        <Wordmark light />
        <span className="eyebrow text-[#e4bf95] lg:mt-4 lg:block">{role === "admin" ? "Administration" : "Service"}</span>
      </div>
      <nav aria-label={role === "admin" ? "Administration" : "Service"} className="mt-3 flex flex-wrap gap-1 lg:grid lg:gap-1">
        {(role === "admin" ? adminLinks : [["Orders", "/waiter"]]).map(([label, href]) => <Link href={href} key={href}
          aria-current={pathname === href ? "page" : undefined}
          className={`flex min-h-11 items-center border-l-2 px-3 text-sm hover:bg-white/10 ${pathname === href ? "border-copper bg-white/10 font-semibold" : "border-transparent"}`}>{label}</Link>)}
      </nav>
      <div className="mt-4 border-t border-white/20 pt-4"><LogoutButton /></div>
    </div>
  </aside>;
}
