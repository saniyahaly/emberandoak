"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Wordmark } from "@/components/brand/wordmark";
import {
  ArrowRight,
  Eye,
  EyeOff,
  LockKeyhole,
  Mail,
  UserRound,
} from "lucide-react";
import { signUp, useSession } from "@/lib/auth-client";

export default function RegisterPage() {
  const router = useRouter();
  const { data: session, isPending: sessionLoading } = useSession();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setError("");
    setSuccess("");

    const cleanedName = name.trim();
    const cleanedEmail = email.trim().toLowerCase();

    if (cleanedName.length < 2) {
      setError("Please enter your full name.");
      return;
    }

    if (cleanedName.length > 100) {
      setError("Your name must not exceed 100 characters.");
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanedEmail)) {
      setError("Please enter a valid email address.");
      return;
    }

    if (password.length < 8) {
      setError("Password must contain at least 8 characters.");
      return;
    }

    if (password.length > 128) {
      setError("Password must not exceed 128 characters.");
      return;
    }

    if (
      !/[A-Z]/.test(password) ||
      !/[a-z]/.test(password) ||
      !/[0-9]/.test(password)
    ) {
      setError(
        "Password must contain uppercase and lowercase letters and at least one number."
      );
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);

    try {
      const result = await signUp.email({
        name: cleanedName,
        email: cleanedEmail,
        password,
      });

      if (result.error) {
        setError(
          result.error.message ||
            "Registration failed. Please try again."
        );
        return;
      }

      setSuccess(
        "Account created successfully! Redirecting..."
      );

      setPassword("");
      setConfirmPassword("");

      router.replace("/account");
      router.refresh();
    } catch (error) {
      console.error("Registration error:", error);

      setError(
        "Unable to create your account. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  const inputStyle =
    "w-full rounded-sm border border-stone-200 bg-white px-4 py-3 pl-11 text-stone-900 outline-none transition focus:border-amber-700 focus:ring-2 focus:ring-amber-700/10";

  if (sessionLoading) {
    return (
      <main id="content" tabIndex={-1} className="flex min-h-screen items-center justify-center bg-[#f8f5ef]">
        <p className="text-stone-600">
          Loading...
        </p>
      </main>
    );
  }

  if (session?.user) {
    return (
      <main id="content" tabIndex={-1} className="flex min-h-screen items-center justify-center bg-[#f8f5ef] px-5">
        <div className="w-full max-w-md rounded-2xl bg-white p-8 text-center shadow-sm">
          <div className="mb-4 flex justify-center"><Wordmark /></div>

          <h1 className="font-serif text-3xl font-semibold text-[#172720]">
            You are already signed in
          </h1>

          <p className="mt-3 text-stone-600">
            Welcome back, {session.user.name}.
          </p>

          <Link
            href="/account"
            className="mt-6 inline-flex items-center justify-center gap-2 rounded-sm bg-[#172720] px-6 py-3 font-semibold text-white transition hover:bg-[#294438]"
          >
            Go to your dashboard
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main id="content" tabIndex={-1} className="flex min-h-screen bg-[#f8f5ef]">
      {/* Left Branding Panel */}
      <section className="hidden w-1/2 flex-col justify-between bg-[#172720] p-12 text-white lg:flex">
        <Wordmark light />

        <div className="max-w-lg border-t border-copper pt-8"><p className="font-serif text-5xl leading-tight text-cream">Rooted in Flavour.<br />Crafted with Fire.</p></div>

        <p className="eyebrow text-[#e4bf95]">Premium Pakistani dining</p>
      </section>

      {/* Registration Form */}
      <section className="flex w-full items-center justify-center px-5 py-12 lg:w-1/2">
        <div className="w-full max-w-md">
          {/* Mobile Logo */}
          <div className="mb-9 lg:hidden">
            <Wordmark />
          </div>

          {/* Heading */}
          <div className="mb-8">
            <h1 className="font-serif text-5xl text-forest">Create an account</h1>

            <p className="mt-3 text-stone-500">
              Sign up to order delicious meals and reserve your table.
            </p>
          </div>

          <form
            method="post"
            onSubmit={handleSubmit}
            className="space-y-5"
          >
            {/* Full Name */}
            <div>
              <label
                htmlFor="name"
                className="mb-2 block text-sm font-semibold text-stone-700"
              >
                Full name
              </label>

              <div className="relative">
                <UserRound className="absolute left-4 top-3.5 h-5 w-5 text-stone-400" />

                <input
                  id="name"
                  type="text"
                  autoComplete="name"
                  required
                  minLength={2}
                  maxLength={100}
                  value={name}
                  onChange={(event) =>
                    setName(event.target.value)
                  }
                  placeholder="Enter your full name"
                  className={inputStyle}
                  disabled={loading}
                />
              </div>
            </div>

            {/* Email */}
            <div>
              <label
                htmlFor="email"
                className="mb-2 block text-sm font-semibold text-stone-700"
              >
                Email address
              </label>

              <div className="relative">
                <Mail className="absolute left-4 top-3.5 h-5 w-5 text-stone-400" />

                <input
                  id="email"
                  type="email"
                  autoComplete="email"
                  required
                  maxLength={255}
                  value={email}
                  onChange={(event) =>
                    setEmail(event.target.value)
                  }
                  placeholder="you@example.com"
                  className={inputStyle}
                  disabled={loading}
                />
              </div>
            </div>

            {/* Password */}
            <div>
              <label
                htmlFor="password"
                className="mb-2 block text-sm font-semibold text-stone-700"
              >
                Password
              </label>

              <div className="relative">
                <LockKeyhole className="absolute left-4 top-3.5 h-5 w-5 text-stone-400" />

                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  required
                  minLength={8}
                  maxLength={128}
                  value={password}
                  onChange={(event) =>
                    setPassword(event.target.value)
                  }
                  placeholder="Create a strong password"
                  className={`${inputStyle} pr-12`}
                  disabled={loading}
                />

                <button
                  type="button"
                  onClick={() =>
                    setShowPassword(!showPassword)
                  }
                  aria-label={
                    showPassword
                      ? "Hide password"
                      : "Show password"
                  }
                  className="absolute right-4 top-3.5 text-stone-400 transition hover:text-stone-700"
                >
                  {showPassword ? (
                    <EyeOff className="h-5 w-5" />
                  ) : (
                    <Eye className="h-5 w-5" />
                  )}
                </button>
              </div>
            </div>

            {/* Confirm Password */}
            <div>
              <label
                htmlFor="confirmPassword"
                className="mb-2 block text-sm font-semibold text-stone-700"
              >
                Confirm password
              </label>

              <div className="relative">
                <LockKeyhole className="absolute left-4 top-3.5 h-5 w-5 text-stone-400" />

                <input
                  id="confirmPassword"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  required
                  minLength={8}
                  value={confirmPassword}
                  onChange={(event) =>
                    setConfirmPassword(event.target.value)
                  }
                  placeholder="Confirm your password"
                  className={inputStyle}
                  disabled={loading}
                />
              </div>
            </div>

            {/* Password Requirements */}
            <p className="text-xs leading-relaxed text-stone-500">
              Your password must contain at least 8 characters,
              including uppercase and lowercase letters and a number.
            </p>

            {/* Error Message */}
            {error && (
              <div
                role="alert"
                className="rounded-sm border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
              >
                {error}
              </div>
            )}

            {/* Success Message */}
            {success && (
              <div
                role="status"
                className="rounded-sm border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700"
              >
                {success}
              </div>
            )}

            {/* Submit Button */}
            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-3 rounded-sm bg-[#172720] px-5 py-4 font-semibold text-white transition hover:bg-[#294438] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading
                ? "Creating account..."
                : "Create account"}

              {!loading && (
                <ArrowRight className="h-5 w-5" />
              )}
            </button>
          </form>

          {/* Login Link */}
          <p className="mt-8 text-center text-sm text-stone-600">
            Already have an account?{" "}
            <Link
              href="/login"
              className="font-semibold text-amber-800 hover:underline"
            >
              Sign in
            </Link>
          </p>

          {/* Footer */}
          <p className="mt-8 text-center text-xs text-stone-400">
            Your account is protected using secure authentication.
          </p>
        </div>
      </section>
    </main>
  );
}
