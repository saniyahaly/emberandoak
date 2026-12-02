"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { authClient } from "@/lib/auth-client";

export default function LogoutButton({ compact = false }: { compact?: boolean }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleLogout() {
    if (loading) return;

    setLoading(true);
    setError("");

    try {
      const result = await authClient.signOut();

      if (result.error) {
        setError(result.error.message || "Logout failed.");
        return;
      }

      router.replace("/");
      router.refresh();
    } catch {
      setError("Unable to log out. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-col items-start gap-1">
      <button
        type="button"
        onClick={handleLogout}
        disabled={loading}
        className={`inline-flex items-center justify-center gap-2 min-h-11 rounded-sm border border-stone-200 bg-white py-2.5 text-sm font-semibold text-forest transition hover:border-red-200 hover:bg-red-50 hover:text-red-700 disabled:opacity-50 ${compact ? "px-2" : "px-4"}`}
      >
        {!compact && <LogOut className="h-4 w-4" aria-hidden="true" />}
        {loading ? "Logging out..." : "Logout"}
      </button>

      {error && (
        <p role="alert" className="max-w-48 text-right text-xs text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}
