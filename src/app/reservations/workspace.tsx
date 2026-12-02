"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { MAX_PARTY_SIZE, formatReservationTime, type ReservationView } from "@/lib/reservations/schedule";
import { buttonClass, inputClass, Notice, panelClass, requestError, reservationRequest, StatusBadge } from "@/components/reservations/shared";

const endpoint = "/api/reservations";

export function CustomerReservations({ today, duration }: { today: string; duration: number }) {
  const [date, setDate] = useState(today);
  const [partySize, setPartySize] = useState("2");
  const [time, setTime] = useState("");
  const [times, setTimes] = useState<string[] | null>(null);
  const [bookings, setBookings] = useState<ReservationView[] | null>(null);
  const [historyError, setHistoryError] = useState("");
  const [pending, setPending] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const locked = useRef(false);
  const initialHistory = useRef<AbortController | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    initialHistory.current = controller;
    reservationRequest<{ bookings: ReservationView[] }>(endpoint, { signal: controller.signal })
      .then(({ bookings }) => {
        if (!controller.signal.aborted) setBookings(bookings);
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) setHistoryError(requestError(error));
      });
    return () => controller.abort();
  }, []);

  function resetSlots() {
    setTime("");
    setTimes(null);
  }

  async function run(action: string, work: () => Promise<void>) {
    if (locked.current) return;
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

  async function refreshHistory() {
    initialHistory.current?.abort();
    try {
      const result = await reservationRequest<{ bookings: ReservationView[] }>(endpoint);
      setBookings(result.bookings);
      setHistoryError("");
    } catch (error) {
      setHistoryError(requestError(error));
    }
  }

  function findTimes(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void run("availability", async () => {
      resetSlots();
      const params = new URLSearchParams({ date, partySize });
      const result = await reservationRequest<{ times: string[] }>(`${endpoint}?${params}`);
      setTimes(result.times);
    });
  }

  function book() {
    if (!time || !times?.includes(time)) return;
    void run("booking", async () => {
      try {
        await reservationRequest(endpoint, { method: "POST", body: { date, time, partySize: Number(partySize) } });
      } finally {
        resetSlots();
      }
      setMessage("Reservation requested. You can check its confirmation status below.");
      await refreshHistory();
    });
  }

  function cancel(booking: ReservationView) {
    if (locked.current || !window.confirm(`Cancel your reservation for ${formatReservationTime(booking.startsAt)}?`)) return;
    void run(booking.id, async () => {
      await reservationRequest(endpoint, { method: "PATCH", body: { id: booking.id } });
      resetSlots();
      setBookings((previous) => previous?.map((item) => item.id === booking.id ? { ...item, status: "cancelled", canCancel: false } : item) ?? null);
      setMessage("Your reservation was cancelled.");
      await refreshHistory();
    });
  }

  return (
    <>
      <Notice error={error} message={message} />
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <section className={panelClass}>
          <h2 className="font-serif text-2xl font-semibold">Find a table</h2>
          <p className="mt-2 text-sm text-stone-600">Noon to 10 p.m. PKT. Each reservation lasts {duration} minutes.</p>
          <form onSubmit={findTimes} className="mt-5 space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="min-w-0 text-sm font-semibold">
                Date
                <input type="date" required min={today} value={date} disabled={!!pending} className={inputClass}
                  onChange={(event) => { setDate(event.target.value); resetSlots(); }} />
              </label>
              <label className="min-w-0 text-sm font-semibold">
                Party size
                <input type="number" required min={1} max={MAX_PARTY_SIZE} value={partySize} disabled={!!pending} className={inputClass}
                  onChange={(event) => { setPartySize(event.target.value); resetSlots(); }} />
              </label>
            </div>
            <button type="submit" disabled={!!pending} className={buttonClass}>
              {pending === "availability" ? "Checking…" : "Check availability"}
            </button>
          </form>
          {times?.length === 0 && <p role="status" className="mt-5 text-sm text-[#70491f]">No times are available. Try another date or party size.</p>}
          {!!times?.length && (
            <div className="mt-5 border-t border-[#e5d8c6] pt-4">
              <label className="block text-sm font-semibold">
                Available start times (PKT, 24-hour)
                <select value={time} disabled={!!pending} className={inputClass} onChange={(event) => setTime(event.target.value)}>
                  <option value="">Select a time</option>
                  {times.map((slot) => <option value={slot} key={slot}>{slot}</option>)}
                </select>
              </label>
              <button type="button" disabled={!time || !!pending} onClick={book} className={`${buttonClass} mt-4`}>
                {pending === "booking" ? "Requesting…" : "Request reservation"}
              </button>
            </div>
          )}
        </section>

        <section className={panelClass}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="reservation-history" className="font-serif text-2xl font-semibold">Your reservations</h2>
            <button type="button" disabled={!!pending} onClick={() => void run("refresh", refreshHistory)}
              className="text-sm font-semibold text-[#70491f] underline disabled:opacity-50">
              {pending === "refresh" ? "Refreshing…" : "Refresh"}
            </button>
          </div>
          {historyError ? <Notice error={historyError} message="" /> : bookings === null && <p role="status" className="mt-4 text-sm">Loading reservations…</p>}
          {bookings?.length === 0 && <p className="mt-4 text-sm text-stone-600">You have no reservations yet.</p>}
          <ul className="mt-4 divide-y divide-[#e5d8c6]">
            {bookings?.map((booking) => (
              <li key={booking.id} className="py-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-semibold">{formatReservationTime(booking.startsAt)}</p>
                  <StatusBadge status={booking.status} />
                </div>
                <p className="mt-2 text-sm text-stone-600">{booking.partySize} {booking.partySize === 1 ? "guest" : "guests"} · Table {booking.tableNumber}</p>
                {booking.canCancel && (
                  <button type="button" disabled={!!pending} onClick={() => cancel(booking)}
                    className="mt-3 text-sm font-semibold text-red-800 underline disabled:opacity-50">
                    {pending === booking.id ? "Cancelling…" : "Cancel reservation"}
                  </button>
                )}
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}
