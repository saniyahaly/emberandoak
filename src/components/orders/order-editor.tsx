"use client";

import { useRef, useState, type FormEvent } from "react";
import { buttonClass, inputClass, panelClass } from "@/components/reservations/shared";
import { MAX_LINES, MAX_QUANTITY, pkr, type Booking, type Dish, type Line, type Order } from "@/lib/orders/model";
import { bookingLabel } from "./cart-workspace";

export type EditorOptions = { menu: Dish[]; bookings: Booking[] };

export function OrderEditor({ order, options, busy, close, save }: {
  order?: Order; options: EditorOptions; busy: boolean; close: () => void; save: (body: object) => void;
}) {
  const [rows, setRows] = useState<Line[]>(order?.items.map((item) => ({ itemId: item.menuItemId ?? "", quantity: item.quantity })) ?? []);
  const [reservationId, setReservationId] = useState("");
  const [notes, setNotes] = useState(order?.notes ?? "");
  const requestKey = useRef<string | null>(null);
  const menu = new Map(options.menu.map((item) => [item.id, item]));
  const invalid = rows.some((row) => !menu.has(row.itemId)) || new Set(rows.map((row) => row.itemId)).size !== rows.length;
  const total = rows.reduce((sum, row) => sum + (menu.get(row.itemId)?.price ?? 0) * row.quantity, 0);

  function setLines(lines: Line[]) {
    requestKey.current = null;
    setRows(lines);
  }

  function update(index: number, fields: Partial<Line>) {
    setLines(rows.map((row, position) => position === index ? { ...row, ...fields } : row));
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || invalid || !rows.length || (!order && !reservationId)) return;
    if (order) save({ id: order.id, kind: "edit", notes, lines: rows });
    else {
      requestKey.current ??= crypto.randomUUID();
      save({ reservationId, requestKey: requestKey.current, notes, lines: rows });
    }
  }

  return (
    <form onSubmit={submit} className={`${panelClass} space-y-4`}>
      <h2 className="font-serif text-2xl font-semibold">{order ? `Edit ${order.reference}` : "Create a pre-order"}</h2>
      {!order && <label className="block text-sm font-semibold">Customer reservation
        <select required value={reservationId} disabled={busy} className={inputClass}
          onChange={(event) => { requestKey.current = null; setReservationId(event.target.value); }}>
          <option value="">Select a confirmed reservation</option>
          {options.bookings.map((booking) => <option value={booking.id} key={booking.id}>{bookingLabel(booking)}</option>)}
        </select>
      </label>}
      {!order && !options.bookings.length && <p className="text-sm text-stone-600">There are no eligible customer reservations.</p>}
      {!options.menu.length && <p className="text-sm text-stone-600">There are no available dishes.</p>}
      <fieldset disabled={busy} className="space-y-3">
        <legend className="font-semibold">Dishes</legend>
        {rows.map((row, index) => (
          <div key={index} className="grid items-end gap-2 sm:grid-cols-[minmax(0,1fr)_6rem_auto]">
            <label className="text-sm">Dish {index + 1}
              <select className={inputClass} required value={row.itemId} onChange={(event) => update(index, { itemId: event.target.value })}>
                <option value="">Select a dish</option>
                {row.itemId && !menu.has(row.itemId) && <option value={row.itemId}>Unavailable dish — replace or remove</option>}
                {options.menu.map((dish) => <option key={dish.id} value={dish.id}>{dish.name} · {pkr(dish.price)}</option>)}
              </select>
            </label>
            <label className="text-sm">Quantity
              <input className={inputClass} type="number" required min={1} max={MAX_QUANTITY} value={row.quantity || ""}
                onChange={(event) => update(index, { quantity: Number(event.target.value) })} />
            </label>
            <button type="button" className="px-2 pb-3 text-left text-sm text-red-800 underline"
              onClick={() => setLines(rows.filter((_, position) => position !== index))}>Remove dish</button>
          </div>
        ))}
        <button type="button" className="text-sm font-semibold text-[#70491f] underline disabled:opacity-50"
          disabled={rows.length >= MAX_LINES || !options.menu.length}
          onClick={() => setLines([...rows, { itemId: "", quantity: 1 }])}>Add dish</button>
      </fieldset>
      {invalid && <p className="text-sm text-red-800">Choose a different available dish for each row.</p>}
      <label className="block text-sm font-semibold">Kitchen notes
        <textarea className={inputClass} rows={3} maxLength={500} value={notes} disabled={busy}
          onChange={(event) => { requestKey.current = null; setNotes(event.target.value); }} />
      </label>
      <p className="text-sm font-semibold">Estimated total {pkr(total)} · prices checked on save</p>
      <div className="flex flex-wrap gap-3">
        <button disabled={busy || invalid || !rows.length || (!order && !reservationId)} className={buttonClass}>{busy ? "Saving…" : "Save order"}</button>
        <button disabled={busy} type="button" className="text-sm underline" onClick={close}>Close editor</button>
      </div>
    </form>
  );
}
