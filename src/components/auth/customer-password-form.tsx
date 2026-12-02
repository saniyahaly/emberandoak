"use client";

import { useState, type FormEvent } from "react";
import { authClient } from "@/lib/auth-client";
import { resetPasswordRequirement, strongResetPassword } from "@/lib/password-reset";
import { buttonClass, inputClass, Notice, panelClass } from "@/components/reservations/shared";

export function CustomerPasswordForm() {
  const [shown, setShown] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const currentPassword = String(data.get("current"));
    const newPassword = data.get("new");
    setError("");
    setMessage("");
    if (!strongResetPassword(newPassword)) return setError(resetPasswordRequirement);
    if (newPassword === currentPassword) return setError("Choose a password different from your current one.");
    if (data.get("confirm") !== newPassword) return setError("The new passwords do not match.");
    setBusy(true);
    try {
      const result = await authClient.changePassword({ currentPassword, newPassword, revokeOtherSessions: true });
      if (result.error) setError(result.error.message || "Unable to change your password.");
      else { form.reset(); setMessage("Password changed. Your other sessions have been signed out."); }
    } catch { setError("Unable to change your password. Please try again."); }
    finally { setBusy(false); }
  }

  return <form method="post" onSubmit={submit} className={`${panelClass} max-w-lg space-y-4`}>
    <h2 className="font-serif text-2xl">Change password</h2>
    <p id="customer-password-rules" className="text-sm text-stone-700">{resetPasswordRequirement}</p>
    {[["Current password", "current", "current-password"], ["New password", "new", "new-password"], ["Confirm new password", "confirm", "new-password"]].map(([label, name, autoComplete]) =>
      <label key={name} className="block text-sm font-semibold">{label}<input type={shown ? "text" : "password"} name={name} autoComplete={autoComplete} className={inputClass} disabled={busy} aria-describedby={name === "new" ? "customer-password-rules" : undefined} required maxLength={128} /></label>)}
    <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" checked={shown} onChange={(event) => setShown(event.target.checked)} /> Show passwords</label>
    <Notice error={error} message={message} />
    <button disabled={busy} className={buttonClass}>{busy ? "Saving…" : "Save password"}</button>
  </form>;
}
