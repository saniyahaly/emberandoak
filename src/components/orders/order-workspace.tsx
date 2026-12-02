"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { buttonClass, inputClass, Notice, panelClass, requestError, reservationRequest } from "@/components/reservations/shared";
import { formatReservationTime } from "@/lib/reservations/schedule";
import { pkr, statuses, type Order } from "@/lib/orders/model";
import { OrderEditor, type EditorOptions } from "./order-editor";

type Mode = "customer" | "admin" | "waiter";
type Action = "complete" | "cancel" | "delete";
const endpoints = { admin: "/api/admin/orders", waiter: "/api/waiter/orders", customer: "/api/orders" };
const blankFilters = { search: "", status: "", date: "" };
const statusColors = {
  pending: "bg-[#f3eadc] text-[#70491f]", completed: "bg-emerald-50 text-emerald-900",
  cancelled: "bg-red-50 text-red-800", expired: "bg-stone-100 text-stone-700",
};

export function OrderWorkspace({ mode }: { mode: Mode }) {
  const endpoint = endpoints[mode];
  const [rows, setRows] = useState<Order[]>();
  const [editor, setEditor] = useState<{ order?: Order; options: EditorOptions }>();
  const [draft, setDraft] = useState(blankFilters);
  const [applied, setApplied] = useState(blankFilters);
  const [initial, setInitial] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const locked = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    const signal = controller.signal;
    reservationRequest<{ orders: Order[] }>(endpoint, { signal })
      .then((data) => { if (!signal.aborted) setRows(data.orders); })
      .catch((error: unknown) => { if (!signal.aborted) setError(requestError(error)); })
      .finally(() => { if (!signal.aborted) setInitial(false); });
    return () => controller.abort();
  }, [endpoint]);

  async function run(task: () => Promise<void>) {
    if (locked.current || initial) return;
    locked.current = true;
    setBusy(true);
    setError("");
    setMessage("");
    try { await task(); }
    catch (error) { setError(requestError(error)); }
    finally { setBusy(false); locked.current = false; }
  }

  async function refresh(filters = applied) {
    const result = await reservationRequest<{ orders: Order[] }>(`${endpoint}?${new URLSearchParams(filters)}`);
    setRows(result.orders);
    setApplied(filters);
  }

  async function refreshSaved() {
    try { await refresh(); }
    catch { setError("The change was saved, but the order list could not refresh."); }
  }

  function action(order: Order, kind: Action) {
    const verb = kind === "delete" ? "Remove" : kind === "cancel" ? "Cancel" : "Complete";
    if (locked.current || !window.confirm(`${verb} order ${order.reference}?`)) return;
    void run(async () => {
      await reservationRequest(endpoint, { method: "PATCH", body: mode === "waiter" ? { id: order.id } : { id: order.id, kind } });
      setRows((previous) => previous?.flatMap((entry) => {
        if (entry.id !== order.id) return [entry];
        if (kind === "delete") return [];
        const status = kind === "cancel" ? "cancelled" : "completed";
        return applied.status && applied.status !== status ? [] : [{ ...entry, status }];
      }));
      setMessage(kind === "delete" ? "Order removed from the list." : kind === "cancel" ? "Order cancelled." : "Order completed.");
      await refreshSaved();
    });
  }

  function openEditor(order?: Order) {
    void run(async () => setEditor({ order, options: await reservationRequest<EditorOptions>(`${endpoints.admin}?view=editor`) }));
  }

  function saveEditor(body: object) {
    void run(async () => {
      const result = await reservationRequest<{ reference?: string }>(endpoints.admin, { method: editor?.order ? "PATCH" : "POST", body });
      setEditor(undefined);
      setMessage(result.reference ? `Order ${result.reference} created.` : "Order updated.");
      await refreshSaved();
    });
  }

  const disabled = busy || initial;
  const displayed = mode === "waiter" ? rows?.slice().sort((a, b) => {
    if (a.status !== b.status) return a.status === "pending" ? -1 : 1;
    return a.status === "pending" ? a.startsAt.localeCompare(b.startsAt) : 0;
  }) : rows;
  return (
    <div className="space-y-5">
      <Notice error={error} message={message} />
      {mode === "admin" && (
        <form className={`${panelClass} grid items-end gap-3 sm:grid-cols-3`}
          onSubmit={(event) => { event.preventDefault(); void run(() => refresh(draft)); }}>
          <label className="min-w-0 text-sm font-semibold">Reference or customer
            <input className={inputClass} value={draft.search} maxLength={120} disabled={disabled} onChange={(event) => setDraft({ ...draft, search: event.target.value })} />
          </label>
          <label className="min-w-0 text-sm font-semibold">Order status
            <select className={inputClass} value={draft.status} disabled={disabled} onChange={(event) => setDraft({ ...draft, status: event.target.value })}>
              <option value="">All statuses</option>{statuses.map((status) => <option key={status} value={status}>{status}</option>)}
            </select>
          </label>
          <label className="min-w-0 text-sm font-semibold">Order date (PKT)
            <input className={inputClass} type="date" value={draft.date} disabled={disabled} onChange={(event) => setDraft({ ...draft, date: event.target.value })} />
          </label>
          <div className="flex flex-wrap gap-3 sm:col-span-3">
            <button disabled={disabled} className={buttonClass}>Apply filters</button>
            <button type="button" disabled={disabled || !!editor} className="text-sm font-semibold text-[#70491f] underline disabled:opacity-50" onClick={() => openEditor()}>Create order</button>
          </div>
        </form>
      )}
      {editor && <OrderEditor key={editor.order?.id ?? "new"} order={editor.order} options={editor.options} busy={disabled} close={() => setEditor(undefined)} save={saveEditor} />}
      {mode === "waiter" && rows && <dl className="grid gap-3 sm:grid-cols-2">
        {(["pending", "completed"] as const).map((status) => <div key={status} className={panelClass}>
          <dt className="capitalize text-sm font-semibold">{status} orders</dt><dd className="mt-2 font-serif text-3xl">{rows.filter((order) => order.status === status).length}</dd>
        </div>)}
      </dl>}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-serif text-2xl font-semibold">{mode === "customer" ? "Your pre-orders" : "Orders"}</h2>
        <button type="button" className="text-sm font-semibold text-[#70491f] underline disabled:opacity-50" disabled={disabled} onClick={() => void run(() => refresh())}>Refresh orders</button>
      </div>
      {disabled && <p role="status" className="text-sm text-stone-600">{initial ? "Loading orders…" : "Working…"}</p>}
      {rows?.length === 0 && <div className={panelClass}><p>No orders to display.</p>{mode === "customer" && <Link href="/menu" className="mt-3 inline-block underline">Browse the menu</Link>}</div>}
      {displayed?.map((order) => (
        <article key={order.id} className={panelClass}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="break-all font-serif text-xl font-semibold">{order.reference}</h3>
            <span className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ${statusColors[order.status]}`}>{order.status}</span>
          </div>
          <p className="mt-2 break-words text-sm text-stone-700">
            {order.customerName && `${order.customerName} · `}Table {order.tableNumber} · {order.partySize} guests · {formatReservationTime(order.startsAt)} PKT
          </p>
          <details open={mode === "waiter" && order.status === "pending" ? true : undefined} className="mt-4 border-t border-[#e5d8c6] pt-3">
            <summary className="cursor-pointer text-sm font-semibold text-[#70491f]">Order details · {pkr(order.total)}</summary>
            <ul className="mt-3 divide-y divide-stone-100">
              {order.items.map((item) => <li key={item.id} className="flex justify-between gap-3 py-2 text-sm">
                <span className="min-w-0 break-words">{item.quantity} × {item.name}</span>
                <span className="shrink-0">{pkr(item.lineTotal)}</span>
              </li>)}
            </ul>
            <p className="mt-2 text-sm font-semibold">Total {pkr(order.total)}</p>
            <p className="mt-2 text-xs text-stone-600">Placed {formatReservationTime(order.createdAt)} PKT</p>
            {order.status === "pending" && <p className="mt-2 text-xs text-stone-600">Expires {formatReservationTime(order.expiresAt)} PKT</p>}
            {order.completedAt && <p className="mt-2 text-xs text-stone-600">Completed {formatReservationTime(order.completedAt)} PKT</p>}
            {order.notes && <p className="mt-2 whitespace-pre-wrap break-words text-sm text-stone-700">Kitchen notes · {order.notes}</p>}
          </details>
          {mode !== "customer" && <div className="mt-4 flex flex-wrap items-center gap-3">
            {order.status === "pending" && <>
              <button type="button" className={buttonClass} disabled={disabled || !order.completionOpen} onClick={() => action(order, "complete")}>Mark completed</button>
              {!order.completionOpen && <p className="text-sm text-stone-600">
                Completion opens at {formatReservationTime(order.startsAt)} PKT. Refresh orders when the reservation starts.
              </p>}
              {mode === "admin" && <>
                <button type="button" className="text-sm font-semibold text-[#70491f] underline" disabled={disabled || !!editor} onClick={() => openEditor(order)}>Edit</button>
                <button type="button" className="text-sm font-semibold text-red-800 underline" disabled={disabled} onClick={() => action(order, "cancel")}>Cancel order</button>
              </>}
            </>}
            {order.status === "expired" && <p className="text-sm text-stone-600">The completion window has closed.</p>}
            {mode === "admin" && order.status === "cancelled" &&
              <button type="button" className="text-sm font-semibold text-red-800 underline" disabled={disabled} onClick={() => action(order, "delete")}>Delete from list</button>}
          </div>}
        </article>
      ))}
    </div>
  );
}
