"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { MAX_PARTY_SIZE, formatReservationTime, reservationStatuses, type AdminReservationView, type TableView } from "@/lib/reservations/schedule";
import { buttonClass, inputClass, Notice, panelClass, requestError, reservationRequest, StatusBadge } from "@/components/reservations/shared";

const endpoint = "/api/admin/reservations";
const filtersDefault = { date: "", time: "12:00", status: "" };

type Overview = {
  bookings: AdminReservationView[];
  tables: TableView[];
  window: { minutes: number; withinHours: boolean } | null;
};

export function AdminReservations() {
  const [overview, setOverview] = useState<Overview | null>(null);
  const [filters, setFilters] = useState(filtersDefault);
  const [applied, setApplied] = useState(filtersDefault);
  const [editing, setEditing] = useState<TableView | null>(null);
  const [formRevision, setFormRevision] = useState(0);
  const [initial, setInitial] = useState(true);
  const [pending, setPending] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const locked = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    reservationRequest<Overview>(endpoint, { signal: controller.signal })
      .then(setOverview)
      .catch((error: unknown) => {
        if (!controller.signal.aborted) setError(requestError(error));
      })
      .finally(() => {
        if (!controller.signal.aborted) setInitial(false);
      });
    return () => controller.abort();
  }, []);

  async function run(action: string, work: () => Promise<void>) {
    if (locked.current || initial) return;
    locked.current = true;
    setPending(action);
    setError("");
    setMessage("");
    try {
      await work();
    } catch (error) {
      setError(requestError(error));
    } finally {
      locked.current = false;
      setPending("");
    }
  }

  async function load(next = applied) {
    const data = await reservationRequest<Overview>(`${endpoint}?${new URLSearchParams(next)}`);
    setOverview(data);
    setApplied(next);
  }

  async function reloadAfterSave() {
    try {
      await load();
    } catch {
      setError("Saved successfully, but the list could not refresh. Apply the filters again.");
    }
  }

  function updateBooking(booking: AdminReservationView, status: "confirmed" | "cancelled") {
    if (locked.current || (status === "cancelled" && !window.confirm(`Cancel the booking for ${booking.customerName}?`))) return;
    void run(booking.id, async () => {
      await reservationRequest(endpoint, { method: "PATCH", body: { kind: "reservation", id: booking.id, status } });
      setOverview((previous) => previous && ({
        ...previous,
        bookings: previous.bookings.flatMap((item) => {
          if (item.id !== booking.id) return [item];
          if (applied.status && applied.status !== status) return [];
          return [{ ...item, status, canConfirm: false }];
        }),
      }));
      setMessage(`Reservation ${status}.`);
      await reloadAfterSave();
    });
  }

  function saveTable(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const body = {
      tableNumber: Number(form.get("tableNumber")),
      capacity: Number(form.get("capacity")),
      active: form.has("active"),
    };
    void run("table", async () => {
      await reservationRequest(endpoint, editing
        ? { method: "PATCH", body: { kind: "table", id: editing.id, ...body } }
        : { method: "POST", body });
      setEditing(null);
      setFormRevision((revision) => revision + 1);
      setMessage(editing ? "Table updated." : "Table added.");
      await reloadAfterSave();
    });
  }

  const busy = initial || !!pending;

  return (
    <>
      <Notice error={error} message={message} />
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <section className={panelClass}>
          <h2 className="font-serif text-2xl font-semibold">Bookings</h2>
          <form className="mt-5 space-y-4" onSubmit={(event) => { event.preventDefault(); void run("filters", () => load(filters)); }}>
            <div className="grid gap-3 sm:grid-cols-3">
              <label className="min-w-0 text-sm font-semibold">
                Booking date
                <input type="date" className={inputClass} value={filters.date} disabled={busy}
                  onChange={(event) => setFilters({ ...filters, date: event.target.value })} />
              </label>
              <label className="min-w-0 text-sm font-semibold">
                Status
                <select className={inputClass} value={filters.status} disabled={busy}
                  onChange={(event) => setFilters({ ...filters, status: event.target.value })}>
                  <option value="">All statuses</option>
                  {reservationStatuses.map((status) => <option key={status} value={status}>{status[0].toUpperCase() + status.slice(1)}</option>)}
                </select>
              </label>
              <label className="min-w-0 text-sm font-semibold">
                Table availability time
                <input type="time" className={inputClass} value={filters.time} disabled={busy || !filters.date} required={!!filters.date}
                  onChange={(event) => setFilters({ ...filters, time: event.target.value })} />
              </label>
            </div>
            <button type="submit" disabled={busy} className={buttonClass}>
              {pending === "filters" ? "Loading…" : "Apply filters"}
            </button>
          </form>
          {initial && <p role="status" className="mt-5 text-sm">Loading bookings…</p>}
          {overview?.bookings.length === 0 && <p className="mt-5 text-sm text-stone-600">No reservations match these filters.</p>}
          <ul className="mt-4 divide-y divide-[#e5d8c6]">
            {overview?.bookings.map((booking) => (
              <li key={booking.id} className="py-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <strong className="break-all">{booking.customerName}</strong>
                  <StatusBadge status={booking.status} />
                </div>
                <p className="mt-2 text-sm text-stone-600">
                  {formatReservationTime(booking.startsAt)} · {booking.partySize} guests · Table {booking.tableNumber}
                </p>
                <details className="mt-2 text-sm">
                  <summary className="cursor-pointer font-semibold text-[#70491f]">Reservation details</summary>
                  <dl className="mt-2 space-y-1 break-all text-stone-600">
                    <div><dt className="inline font-semibold">Reference </dt><dd className="inline">{booking.id}</dd></div>
                    <div><dt className="inline font-semibold">Email </dt><dd className="inline">{booking.customerEmail}</dd></div>
                    <div><dt className="inline font-semibold">Ends </dt><dd className="inline">{formatReservationTime(booking.endsAt)}</dd></div>
                    <div><dt className="inline font-semibold">Requested </dt><dd className="inline">{formatReservationTime(booking.createdAt)}</dd></div>
                  </dl>
                </details>
                <div className="mt-3 flex flex-wrap items-center gap-3">
                  {booking.canConfirm && <button type="button" disabled={busy} className={buttonClass} onClick={() => updateBooking(booking, "confirmed")}>Confirm</button>}
                  {booking.status !== "cancelled" && (
                    <button type="button" disabled={busy} onClick={() => updateBooking(booking, "cancelled")}
                      className="text-sm font-semibold text-red-800 underline disabled:opacity-50">Cancel</button>
                  )}
                  {pending === booking.id && <span role="status" className="text-sm">Saving…</span>}
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section className={panelClass}>
          <h2 id="restaurant-tables" className="font-serif text-2xl font-semibold">Restaurant tables</h2>
          <p className="mt-2 text-sm text-stone-600">
            {overview?.window
              ? `Availability for the ${overview.window.minutes}-minute window starting ${applied.date} at ${applied.time} PKT.`
              : "Occupancy at the last refresh. Select a date and time to check a booking window."}
          </p>
          {overview?.window?.withinHours === false && (
            <p role="status" className="mt-2 text-sm text-[#70491f]">This booking window falls outside restaurant hours.</p>
          )}
          {overview?.tables.length === 0 && <p className="mt-4 text-sm text-stone-600">Add a table to open bookings.</p>}
          <ul className="mt-4 divide-y divide-[#e5d8c6]">
            {overview?.tables.map((table) => (
              <li key={table.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <div>
                  <p className="font-semibold">Table {table.tableNumber}</p>
                  <p className="text-sm text-stone-600">
                    {table.capacity} seats · {table.reserved ? "Reserved" : !table.active ? "Inactive" : overview.window?.withinHours === false ? "Closed" : "Available"}
                    {table.reserved && !table.active && " · Inactive"}
                  </p>
                </div>
                <button type="button" disabled={busy} className="text-sm font-semibold text-[#70491f] underline disabled:opacity-50"
                  onClick={() => { setEditing(table); setFormRevision((revision) => revision + 1); }}>
                  Edit<span className="sr-only"> table {table.tableNumber}</span>
                </button>
              </li>
            ))}
          </ul>
          <form key={formRevision} onSubmit={saveTable} className="mt-5 space-y-4 border-t border-[#e5d8c6] pt-4">
            <h3 className="font-serif text-xl font-semibold">{editing ? `Edit table ${editing.tableNumber}` : "Add table"}</h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="text-sm font-semibold">
                Table number
                <input name="tableNumber" type="number" min={1} max={9999} required defaultValue={editing?.tableNumber} disabled={busy} className={inputClass} />
              </label>
              <label className="text-sm font-semibold">
                Seating capacity
                <input name="capacity" type="number" min={1} max={MAX_PARTY_SIZE} required defaultValue={editing?.capacity} disabled={busy} className={inputClass} />
              </label>
            </div>
            <label className="flex items-center gap-2 text-sm font-semibold">
              <input name="active" type="checkbox" defaultChecked={editing?.active ?? true} disabled={busy} className="accent-[#172720]" />
              Available for new bookings
            </label>
            <div className="flex flex-wrap items-center gap-3">
              <button type="submit" disabled={busy} className={buttonClass}>{pending === "table" ? "Saving…" : editing ? "Save table" : "Add table"}</button>
              {editing && (
                <button type="button" disabled={busy} className="text-sm font-semibold text-[#70491f] underline"
                  onClick={() => { setEditing(null); setFormRevision((revision) => revision + 1); }}>Cancel editing</button>
              )}
            </div>
          </form>
        </section>
      </div>
    </>
  );
}
