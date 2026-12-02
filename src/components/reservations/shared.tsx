import Link from "next/link";
import type { ReactNode } from "react";
import type { ReservationStatus } from "@/lib/reservations/schedule";

export const inputClass = "mt-2 block min-h-11 w-full min-w-0 rounded-sm border border-stone-400 bg-white px-3 py-2.5 text-forest disabled:opacity-60";
export const buttonClass = "brand-button disabled:opacity-50";
export const panelClass = "min-w-0 border border-rule bg-white p-4 sm:p-6";

export function ReservationShell({ title, subtitle, backHref, backLabel, children }: {
  title: string; subtitle: string; backHref: string; backLabel: string; children: ReactNode;
}) {
  return (
    <main id="content" tabIndex={-1} className="min-h-screen bg-[#f8f5ef] text-[#172720]">
      <header className="border-b border-rule bg-[#efe9df] py-8 text-forest sm:py-12">
        <div className="site-width">
          <Link href={backHref} className="inline-flex min-h-11 items-center text-sm font-semibold text-ink-copper hover:underline">{backLabel}</Link>
          <h1 className="mt-3 font-serif text-4xl tracking-tight sm:text-6xl">{title}</h1>
          <p className="mt-4 max-w-xl text-sm leading-relaxed text-stone-700 sm:text-base">{subtitle}</p>
        </div>
      </header>
      <div className="site-width py-8">{children}</div>
    </main>
  );
}

export function StatusBadge({ status }: { status: ReservationStatus }) {
  const colors = {
    pending: "bg-[#f3eadc] text-[#70491f]",
    confirmed: "bg-emerald-50 text-emerald-900",
    cancelled: "bg-red-50 text-red-800",
  };
  return <span className={`rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${colors[status]}`}>{status}</span>;
}

export function Notice({ error, message }: { error: string; message: string }) {
  return (
    <>
      {error && <p role="alert" className="my-3 rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      {message && <p role="status" className="my-3 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900">{message}</p>}
    </>
  );
}

export async function reservationRequest<T>(url: string, options?: { method?: "POST" | "PATCH"; body?: object; signal?: AbortSignal }): Promise<T> {
  const response = await fetch(url, {
    method: options?.method,
    signal: options?.signal,
    cache: "no-store",
    credentials: "same-origin",
    ...(options?.body && { headers: { "Content-Type": "application/json" }, body: JSON.stringify(options.body) }),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) throw new Error(data?.error ?? "The request failed. Please try again.");
  return data;
}

export function requestError(error: unknown) {
  return error instanceof Error ? error.message : "Something went wrong. Please try again.";
}
