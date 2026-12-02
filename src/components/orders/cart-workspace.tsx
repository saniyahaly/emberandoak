"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { FoodImage } from "@/components/menu/food-image";
import { editorialMenuImage } from "@/lib/menu-images";
import { buttonClass, inputClass, Notice, panelClass, requestError, reservationRequest } from "@/components/reservations/shared";
import { formatReservationTime } from "@/lib/reservations/schedule";
import { MAX_QUANTITY, pkr, type Booking, type Cart, type CartChange } from "@/lib/orders/model";

export function bookingLabel(booking: Booking) {
  return `${booking.customerName ? booking.customerName + " · " : ""}${formatReservationTime(booking.startsAt)} PKT · Table ${booking.tableNumber} · ${booking.partySize} guests · Confirmed`;
}

export function CartWorkspace({ checkout = false }: { checkout?: boolean }) {
  const [cart, setCart] = useState<Cart>();
  const [bookings, setBookings] = useState<Booking[]>();
  const [reservationId, setReservationId] = useState("");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [reference, setReference] = useState("");
  const locked = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    const signal = controller.signal;
    const cartRequest = reservationRequest<Cart>("/api/cart", { signal });
    const bookingRequest = checkout ? reservationRequest<{ bookings: Booking[] }>("/api/orders?view=checkout", { signal }) : Promise.resolve({ bookings: [] });
    Promise.all([cartRequest, bookingRequest]).then(([cart, { bookings }]) => {
      if (!signal.aborted) { setCart(cart); setBookings(bookings); }
    }).catch((error: unknown) => { if (!signal.aborted) setError(requestError(error)); });
    return () => controller.abort();
  }, [checkout]);

  async function run(task: () => Promise<void>) {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    setError("");
    try { await task(); }
    catch (error) { setError(requestError(error)); }
    finally { setBusy(false); locked.current = false; }
  }

  function change(body: CartChange) {
    void run(async () => setCart(await reservationRequest<Cart>("/api/cart", { method: "PATCH", body })));
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!cart?.revision || !reservationId || !cart.lines.length) return;
    const body = { reservationId, requestKey: cart.revision, notes, quote: cart.quote };
    void run(async () => {
      try {
        const result = await reservationRequest<{ reference: string }>("/api/orders", { method: "POST", body });
        setReference(result.reference);
      } catch (error) {
        // A rejected quote must be reviewed before resubmission. Keep the key on transport failure.
        if (error instanceof Error && !(error instanceof TypeError)) {
          const [updated, fresh] = await Promise.all([
            reservationRequest<Cart>("/api/cart"),
            reservationRequest<{ bookings: Booking[] }>("/api/orders?view=checkout"),
          ]).catch(() => [null, null] as const);
          if (updated) setCart(updated);
          if (fresh) {
            setBookings(fresh.bookings);
            if (!fresh.bookings.some((booking) => booking.id === reservationId)) setReservationId("");
          }
        }
        throw error;
      }
    });
  }

  if (reference) return (
    <section className={panelClass}>
      <h2 className="font-serif text-3xl font-semibold">Pre-order received</h2>
      <p role="status" className="mt-3">Your order <strong>{reference}</strong> is pending.</p>
      <Link href="/orders" className={`${buttonClass} mt-5 inline-block`}>View order history</Link>
    </section>
  );
  if (!cart) return <><Notice error={error} message="" />{!error && <p role="status">Loading your cart…</p>}</>;
  if (!cart.lines.length) return (
    <section className={panelClass}>
      <Notice error={error} message="" />
      <h2 className="font-serif text-2xl">Your cart is empty</h2>
      <Link className="mt-4 inline-block underline" href="/menu">Browse the menu</Link>
      {checkout && bookings?.length === 0 && (
        <p className="mt-4 text-sm">A confirmed reservation is required. <Link href="/reservations" className="font-semibold underline">View your reservations</Link></p>
      )}
    </section>
  );

  const unavailable = cart.lines.some(({ dish }) => !dish?.available);
  return (
    <>
      <Notice error={error} message="" />
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <section className={panelClass} aria-label="Cart items">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-serif text-2xl font-semibold">Your dishes <span className="text-base">({cart.count})</span></h2>
            <button type="button" disabled={busy} className="text-sm text-red-800 underline disabled:opacity-50"
              onClick={() => { if (window.confirm("Clear all dishes from your cart?")) change({ kind: "clear" }); }}>Clear cart</button>
          </div>
          <ul className="mt-4 divide-y divide-[#e5d8c6]">
            {cart.lines.map(({ itemId, quantity, dish }) => (
              <li key={itemId} className="flex gap-3 py-4 sm:gap-5">
                <div className="relative size-16 shrink-0 overflow-hidden rounded-sm sm:size-24"><FoodImage url={editorialMenuImage(dish?.imageUrl ?? null)} alt={dish?.name ?? ""} /></div>
                <div className="min-w-0 flex-1">
                  <strong className="break-words">{dish?.name ?? "Removed menu item"}</strong>
                  <p className="mt-1 text-sm text-stone-600">{dish ? `${pkr(dish.price)} each` : "This dish is no longer on the menu."}</p>
                  {!dish?.available && <p className="mt-1 text-sm font-semibold text-red-800">Unavailable</p>}
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <button type="button" disabled={busy || quantity <= 1} aria-label={`Decrease ${dish?.name ?? "item"} quantity`} className="size-8 rounded-lg border border-stone-300 disabled:opacity-40"
                      onClick={() => change({ kind: "quantity", itemId, quantity: quantity - 1 })}>−</button>
                    <span aria-label="Quantity" className="px-1">{quantity}</span>
                    <button type="button" disabled={busy || !dish?.available || quantity >= MAX_QUANTITY} aria-label={`Increase ${dish?.name ?? "item"} quantity`} className="size-8 rounded-lg border border-stone-300 disabled:opacity-40"
                      onClick={() => change({ kind: "quantity", itemId, quantity: quantity + 1 })}>+</button>
                    <button type="button" disabled={busy} className="px-2 text-sm text-red-800 underline disabled:opacity-50" onClick={() => change({ kind: "remove", itemId })}>Remove</button>
                  </div>
                </div>
                {dish?.available && <span className="shrink-0 whitespace-nowrap text-sm font-semibold">{pkr(dish.price * quantity)}</span>}
              </li>
            ))}
          </ul>
        </section>
        <section className={panelClass}>
          <h2 className="font-serif text-2xl font-semibold">{checkout ? "Checkout" : "Cart summary"}</h2>
          <dl className="mt-4 space-y-3">
            <div className="flex justify-between gap-3"><dt>Subtotal</dt><dd>{pkr(cart.total)}</dd></div>
            <div className="flex justify-between gap-3 border-t border-[#e5d8c6] pt-3 font-semibold"><dt>Total due at restaurant</dt><dd>{pkr(cart.total)}</dd></div>
          </dl>
          {unavailable && <p className="mt-4 text-sm text-red-800">Remove unavailable dishes before checkout.</p>}
          {!checkout && !unavailable && <Link href="/checkout" className={`${buttonClass} mt-5 inline-block`}>Continue to checkout</Link>}
          {checkout && bookings?.length === 0 && (
            <p className="mt-4 text-sm">A confirmed reservation is required. <Link href="/reservations" className="font-semibold underline">View your reservations</Link></p>
          )}
          {checkout && !!bookings?.length && (
            <form className="mt-5 space-y-4" onSubmit={submit}>
              <label className="block text-sm font-semibold">Choose a confirmed reservation
                <select className={inputClass} required value={reservationId} disabled={busy} onChange={(event) => setReservationId(event.target.value)}>
                  <option value="">Select a reservation</option>
                  {bookings.map((booking) => <option key={booking.id} value={booking.id}>{bookingLabel(booking)}</option>)}
                </select>
              </label>
              <label className="block text-sm font-semibold">Kitchen notes (optional)
                <textarea className={inputClass} rows={3} maxLength={500} value={notes} disabled={busy} onChange={(event) => setNotes(event.target.value)} />
              </label>
              <button className={buttonClass} disabled={busy || unavailable || !reservationId}>{busy ? "Working…" : "Place pre-order"}</button>
            </form>
          )}
        </section>
      </div>
    </>
  );
}
