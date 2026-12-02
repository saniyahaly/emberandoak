"use client";

import Link from "next/link";
import { Wordmark } from "@/components/brand/wordmark";
import { useState, type FormEvent } from "react";
import { authClient } from "@/lib/auth-client";
import { resetPasswordRequirement, strongResetPassword } from "@/lib/password-reset";

const fieldClass = "mt-2 w-full rounded-xl border border-stone-300 bg-white px-4 py-3 text-stone-900";

export function RecoveryForm({ mode, available = true }: { mode: "request" | "reset"; available?: boolean }) {
  const requesting = mode === "request";
  const [shown, setShown] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || (requesting && !available)) return;
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      if (requesting) {
        const email = String(form.get("email")).trim();
        const { error } = await authClient.requestPasswordReset({ email });
        if (error) {
          setError(error.status === 429 ? "Too many requests. Try again later." : "Password recovery is temporarily unavailable.");
          return;
        }
      } else {
        const token = new URLSearchParams(window.location.hash.slice(1)).get("token");
        const newPassword = form.get("password");
        if (!token) {
          setError("This reset link is missing or invalid. Request a new link.");
          return;
        }
        if (!strongResetPassword(newPassword)) {
          setError(resetPasswordRequirement);
          return;
        }
        if (newPassword !== form.get("confirmPassword")) {
          setError("The passwords do not match.");
          return;
        }
        const { error } = await authClient.resetPassword({ token, newPassword });
        if (error) {
          setError(error.status === 429 ? "Too many attempts. Try again later."
            : error.status >= 500 ? "Password recovery is temporarily unavailable."
            : "This reset link is invalid or expired. Request a new link.");
          return;
        }
        window.history.replaceState(window.history.state, "", window.location.pathname);
      }
      setDone(true);
    } catch {
      setError("Password recovery is temporarily unavailable.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main id="content" tabIndex={-1} className="flex flex-1 items-center justify-center bg-[#172720] px-5 py-12">
      <section className="w-full max-w-md bg-cream p-6 text-forest sm:p-8">
        <Wordmark />
        <h1 className="mt-5 border-t border-rule pt-5 font-serif text-3xl">{requesting ? "Forgot password" : "Set a new password"}</h1>
        {requesting && !available ? <p className="mt-4 text-sm text-stone-700">Email password recovery is currently unavailable.</p> : done ? <p role="status" className="mt-4 text-sm">
          {requesting ? "If an account exists for that email, you’ll receive a reset link." : "Your password was changed. Sign in with your new password."}
        </p> : (
          <form method="post" onSubmit={submit} className="mt-5 space-y-4">
            {requesting ? <label className="block text-sm font-semibold">
              Email address
              <input required type="email" name="email" autoComplete="email" maxLength={254} className={fieldClass} />
            </label> : <>
              <p id="password-rules" className="text-sm">{resetPasswordRequirement}</p>
              <label className="block text-sm font-semibold">
                New password
                <input required type={shown ? "text" : "password"} name="password" autoComplete="new-password" minLength={12} maxLength={128} aria-describedby="password-rules" className={fieldClass} />
              </label>
              <label className="block text-sm font-semibold">
                Confirm new password
                <input required type={shown ? "text" : "password"} name="confirmPassword" autoComplete="new-password" maxLength={128} className={fieldClass} />
              </label>
              <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" checked={shown} onChange={(event) => setShown(event.target.checked)} /> Show passwords</label>
            </>}
            {error && <p role="alert" className="text-sm text-red-800">{error}</p>}
            <button disabled={busy} className="w-full rounded-xl bg-[#172720] px-4 py-3 font-semibold text-white disabled:opacity-60">
              {busy ? "Please wait…" : requesting ? "Send reset link" : "Change password"}
            </button>
          </form>
        )}
        <div className="mt-5 flex flex-wrap gap-4 text-sm font-semibold text-amber-800">
          <Link href="/login" className="underline">Back to sign in</Link>
          {!requesting && !done && <Link href="/forgot-password" className="underline">Request a new link</Link>}
        </div>
      </section>
    </main>
  );
}
