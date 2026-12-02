import Link from "next/link";
import { clockTime, OPEN_MINUTE, CLOSE_MINUTE } from "@/lib/reservations/schedule";
import { Wordmark } from "./wordmark";

export function SiteFooter({ signedIn = false, reservations = true }: { signedIn?: boolean; reservations?: boolean }) {
  return <footer className="border-t border-white/20 bg-forest text-cream">
    <div className="site-width grid gap-8 py-12 sm:grid-cols-3">
      <div><Wordmark light /><p className="mt-3 text-sm text-[#d8ccbd]">Premium Pakistani dining</p></div>
      <div><p className="eyebrow text-[#e4bf95]">Dining hours</p><p className="mt-3 text-sm">Daily · {clockTime(OPEN_MINUTE)}–{clockTime(CLOSE_MINUTE)} PKT</p></div>
      <nav aria-label="Footer" className="grid content-start gap-3 text-sm">
        <Link href="/menu">Explore the menu</Link>
        {reservations && <Link href="/reservations">Reserve a table</Link>}
        <Link href={signedIn ? "/account" : "/login"}>{signedIn ? "Your account" : "Sign in"}</Link>
        <Link href="/menu#photo-credits">Photograph credits</Link>
      </nav>
    </div>
    <div className="site-width border-t border-white/15 py-5 text-sm text-[#d8ccbd]">© {new Date().getFullYear()} Ember &amp; Oak</div>
  </footer>;
}
