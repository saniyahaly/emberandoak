import type { Metadata } from "next";
import Link from "next/link";
import { Wordmark } from "@/components/brand/wordmark";

export const metadata: Metadata = { title: "Access denied", robots: { index: false, follow: false } };

export default function AccessDeniedPage() {
  return <main id="content" tabIndex={-1} className="site-width grid min-h-screen content-center justify-items-start py-12">
    <Wordmark />
    <div className="mt-8 max-w-xl border-t border-copper pt-7">
      <h1 className="font-serif text-5xl tracking-tight">Access denied</h1>
      <p className="mt-4 leading-relaxed text-stone-700">This page requires a different account permission. Go to your account to find the pages available to you.</p>
      <div className="mt-6 flex flex-wrap gap-3"><Link href="/account" className="brand-button">Your account</Link><Link href="/" className="brand-outline">Return home</Link></div>
    </div>
  </main>;
}
