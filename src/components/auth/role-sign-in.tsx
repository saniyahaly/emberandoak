"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Wordmark } from "@/components/brand/wordmark";
import LogoutButton from "@/components/auth/logout-button";
import { signIn, useSession } from "@/lib/auth-client";
import { signInDestinations, signInRoleHeader, type SignInRole } from "@/lib/sign-in-role";

const fieldClass = "mt-2 block min-h-11 w-full rounded-sm border border-stone-400 bg-white px-3 py-2";

export function RoleSignIn({ staff = false, returnToMenu = false }: { staff?: boolean; returnToMenu?: boolean }) {
  const router = useRouter();
  const { data: session, isPending } = useSession();
  const [role, setRole] = useState<SignInRole>(staff ? "admin" : "customer");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || isPending) return;
    const fields = new FormData(event.currentTarget);
    setError("");
    setBusy(true);
    try {
      const result = await signIn.email({
        email: String(fields.get("email")).trim().toLowerCase(),
        password: String(fields.get("password")),
      }, { headers: { [signInRoleHeader]: role } });
      if (result.error) {
        setError(result.error.status === 429 ? "Too many attempts. Try again shortly."
          : result.error.status >= 500 ? "Sign-in is temporarily unavailable."
          : "The email or password is incorrect for this sign-in option.");
        return;
      }
      router.replace(role === "customer" && returnToMenu ? "/menu" : signInDestinations[role]);
      router.refresh();
    } catch {
      setError("Unable to sign in. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return <main id="content" tabIndex={-1} className="grid min-h-screen bg-cream text-forest lg:grid-cols-2">
    <aside className="hidden flex-col justify-between bg-forest p-12 text-cream lg:flex">
      <Wordmark light />
      <p className="max-w-lg border-t border-copper pt-8 font-serif text-5xl leading-tight">Rooted in Flavour.<br />Crafted with Fire.</p>
      <p className="eyebrow text-[#e4bf95]">Premium Pakistani dining</p>
    </aside>
    <section className="flex items-center justify-center px-5 py-10">
      <div className="w-full max-w-md">
        <div className="mb-7 lg:hidden"><Wordmark /></div>
        <h1 className="font-serif text-4xl sm:text-5xl">{staff ? "Staff Login" : "Customer Sign In"}</h1>
        {session?.user ? <>
          <p className="mt-4">You’re signed in as {session.user.name}.</p>
          <div className="mt-6 flex flex-wrap items-start gap-3"><Link href="/account" className="brand-button">Open Dashboard</Link><LogoutButton /></div>
        </> : <>
          <form method="post" onSubmit={submit} className="mt-6 space-y-4">
            {staff && <fieldset disabled={busy}>
              <legend className="text-sm font-semibold">Staff role</legend>
              <div className="mt-2 flex flex-wrap gap-3">
                {([["admin", "Administrator"], ["waiter", "Waiter"]] as const).map(([value, label]) => <label key={value} className="flex min-h-11 items-center gap-2 border border-rule px-3 text-sm has-checked:border-copper">
                  <input type="radio" name="role" value={value} checked={role === value} onChange={() => { setRole(value); setError(""); }} />{label}
                </label>)}
              </div>
            </fieldset>}
            <div><label htmlFor="email" className="text-sm font-semibold">Email address</label><input className={fieldClass} name="email" id="email" type="email" autoComplete="username" required maxLength={254} disabled={busy} /></div>
            <div><label htmlFor="password" className="text-sm font-semibold">Password</label><input className={fieldClass} name="password" id="password" type={showPassword ? "text" : "password"} autoComplete="current-password" required maxLength={128} disabled={busy} /></div>
            <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
              <label className="flex min-h-11 items-center gap-2"><input type="checkbox" checked={showPassword} onChange={(event) => setShowPassword(event.target.checked)} />Show password</label>
              <Link href="/forgot-password" className="font-semibold text-ink-copper underline">Forgot password?</Link>
            </div>
            {error && <p role="alert" className="text-sm text-red-800">{error}</p>}
            <button className="brand-button w-full disabled:opacity-60" disabled={busy || isPending}>{busy ? "Signing in…" : "Sign In"}</button>
          </form>
          <nav aria-label="Other sign-in options" className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-sm font-semibold text-ink-copper">
            {staff ? <Link href="/login" className="underline">Customer Sign In</Link> : <>
              <Link href="/register" className="underline">Customer Registration</Link>
              <Link href="/staff-login" className="underline">Staff Login</Link>
            </>}
          </nav>
        </>}
      </div>
    </section>
  </main>;
}
