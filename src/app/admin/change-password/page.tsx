"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  LockKeyhole,
  ShieldCheck,
} from "lucide-react";

import { authClient } from "@/lib/auth-client";

export default function AdminChangePasswordPage() {
  const router = useRouter();

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess(false);

    if (!currentPassword) {
      setError("Please enter your current password.");
      return;
    }

    if (
      newPassword.length < 12 ||
      newPassword.length > 128 ||
      !/[A-Z]/.test(newPassword) ||
      !/[a-z]/.test(newPassword) ||
      !/[0-9]/.test(newPassword) ||
      !/[^A-Za-z0-9]/.test(newPassword)
    ) {
      setError(
        "Your new password must be 12–128 characters and include uppercase, lowercase, a number and a special character."
      );
      return;
    }

    if (newPassword === currentPassword) {
      setError("Your new password must be different from your old password.");
      return;
    }

    if (newPassword !== confirmPassword) {
      setError("New passwords do not match.");
      return;
    }

    setLoading(true);

    try {
      const result = await authClient.changePassword({
        currentPassword,
        newPassword,
        revokeOtherSessions: true,
      });

      if (result.error) {
        setError(
          result.error.message ||
            "Password change failed. Check your current password."
        );
        return;
      }

      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setSuccess(true);
    } catch {
      setError("Unable to change your password. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main id="content" tabIndex={-1} className="min-h-screen bg-cream px-5 py-12 text-forest">
      <div className="mx-auto max-w-xl">
        <Link
          href="/admin"
          className="mb-8 inline-flex items-center gap-2 text-sm font-semibold text-stone-600 hover:text-forest"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Admin Dashboard
        </Link>

        <div className="rounded-sm border border-stone-200 bg-white p-7  sm:p-10">
          <div className="mb-7 flex h-14 w-14 items-center justify-center rounded-sm bg-[#f3eadc]">
            <KeyRound className="h-7 w-7 text-[#a8753b]" />
          </div>

          <p className="mb-2 text-xs font-bold uppercase tracking-[0.25em] text-[#a8753b]">
            Administrator Security
          </p>

          <h1 className="font-serif text-4xl font-semibold">
            Change Password
          </h1>

          <p className="mt-3 text-sm leading-relaxed text-stone-600">
            Protect your administrator account with a new,
            unique password. Your current password is required
            to confirm this change.
          </p>

          {success ? (
            <div
              role="status"
              className="mt-8 rounded-sm border border-green-200 bg-green-50 p-6"
            >
              <CheckCircle2 className="mb-3 h-9 w-9 text-green-700" />

              <h2 className="text-lg font-semibold text-green-900">
                Password updated successfully!
              </h2>

              <p className="mt-2 text-sm text-green-800">
                Your administrator password has been changed.
                Other active sessions have been revoked.
              </p>

              <button
                type="button"
                onClick={() => {
                  router.push("/admin");
                  router.refresh();
                }}
                className="mt-5 rounded-sm bg-[#172720] px-5 py-3 text-sm font-semibold text-white hover:bg-[#294438]"
              >
                Return to Admin Dashboard
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="mt-8 space-y-6">
              <div>
                <label
                  htmlFor="currentPassword"
                  className="mb-2 block text-sm font-semibold"
                >
                  Current password
                </label>

                <div className="relative">
                  <LockKeyhole className="absolute left-4 top-3.5 h-5 w-5 text-stone-400" />

                  <input
                    id="currentPassword"
                    type={showCurrent ? "text" : "password"}
                    autoComplete="current-password"
                    required
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    className="w-full rounded-sm border border-stone-200 px-11 py-3 outline-none focus:border-amber-700"
                    disabled={loading}
                  />

                  <button
                    type="button"
                    onClick={() => setShowCurrent(!showCurrent)}
                    aria-label={showCurrent ? "Hide current password" : "Show current password"}
                    className="absolute right-4 top-3.5 text-stone-500"
                  >
                    {showCurrent ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="newPassword"
                  className="mb-2 block text-sm font-semibold"
                >
                  New password
                </label>

                <div className="relative">
                  <LockKeyhole className="absolute left-4 top-3.5 h-5 w-5 text-stone-400" />

                  <input
                    id="newPassword"
                    type={showNew ? "text" : "password"}
                    autoComplete="new-password"
                    required
                    minLength={12}
                    maxLength={128}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="w-full rounded-sm border border-stone-200 px-11 py-3 outline-none focus:border-amber-700"
                    disabled={loading}
                  />

                  <button
                    type="button"
                    onClick={() => setShowNew(!showNew)}
                    aria-label={showNew ? "Hide new password" : "Show new password"}
                    className="absolute right-4 top-3.5 text-stone-500"
                  >
                    {showNew ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="confirmPassword"
                  className="mb-2 block text-sm font-semibold"
                >
                  Confirm new password
                </label>

                <input
                  id="confirmPassword"
                  type={showNew ? "text" : "password"}
                  autoComplete="new-password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full rounded-sm border border-stone-200 px-4 py-3 outline-none focus:border-amber-700"
                  disabled={loading}
                />
              </div>

              <p className="text-xs leading-relaxed text-stone-500">
                Use at least 12 characters, including an uppercase
                letter, a lowercase letter, a number and a special character.
              </p>

              {error && (
                <div
                  role="alert"
                  className="rounded-sm border border-red-200 bg-red-50 p-4 text-sm text-red-700"
                >
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="flex w-full items-center justify-center gap-2 rounded-sm bg-[#172720] px-5 py-4 font-semibold text-white transition hover:bg-[#294438] disabled:opacity-50"
              >
                <ShieldCheck className="h-5 w-5" />
                {loading ? "Updating password..." : "Update Password"}
              </button>
            </form>
          )}
        </div>
      </div>
    </main>
  );
}