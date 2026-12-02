"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { buttonClass, requestError, reservationRequest } from "@/components/reservations/shared";
import type { Cart } from "@/lib/orders/model";

const CartContext = createContext<{ add: (id: string) => void; busy: boolean } | null>(null);

export function MenuCart({ children, enabled }: { children: ReactNode; enabled: boolean }) {
  const router = useRouter();
  const [count, setCount] = useState<number>();
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const request = useRef(false);
  const initial = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    initial.current = controller;
    reservationRequest<Cart>("/api/cart", { signal: controller.signal })
      .then((cart) => { if (!request.current && !controller.signal.aborted) setCount(cart.count); })
      .catch(() => {});
    return () => controller.abort();
  }, [enabled]);

  function add(id: string) {
    if (request.current) return;
    request.current = true;
    initial.current?.abort();
    setBusy(true);
    setError("");
    setNotice("");
    reservationRequest<Cart>("/api/cart", { method: "PATCH", body: { kind: "add", itemId: id } })
      .then((cart) => { setCount(cart.count); setNotice("Dish added to your cart."); router.refresh(); })
      .catch((error: unknown) => setError(requestError(error)))
      .finally(() => { request.current = false; setBusy(false); });
  }

  return (
    <CartContext.Provider value={enabled ? { add, busy } : null}>
      {enabled && (
        <div className="sticky top-2 z-10 flex flex-wrap items-center gap-3 border border-rule bg-cream p-3">
          <Link href="/cart" className={buttonClass}>View cart{count === undefined ? "" : ` (${count})`}</Link>
          {notice && <span role="status" className="text-sm text-green-800">{notice}</span>}
          {error && <span role="alert" className="text-sm text-red-800">{error}</span>}
        </div>
      )}
      {children}
    </CartContext.Provider>
  );
}

export function AddToCart({ id, name }: { id: string; name: string }) {
  const cart = useContext(CartContext);
  if (!cart) return null;
  return <button type="button" className={`${buttonClass} mt-4`} aria-label={`Add ${name} to cart`}
    disabled={cart.busy} onClick={() => cart.add(id)}>Add to Cart</button>;
}
