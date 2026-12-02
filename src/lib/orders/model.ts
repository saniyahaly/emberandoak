export const statuses = ["pending", "completed", "cancelled", "expired"] as const;
export type Status = typeof statuses[number];
export const MAX_QUANTITY = 20;
export const MAX_LINES = 30;
export type Line = { itemId: string; quantity: number };
export type Dish = { id: string; name: string; price: number; imageUrl: string | null; available: boolean };
export type Cart = {
  revision: string | null;
  quote: string;
  total: number;
  count: number;
  lines: (Line & { dish: Dish | null })[];
};
export type Booking = { id: string; startsAt: string; tableNumber: number; partySize: number; status: "confirmed"; customerName?: string };
export type Order = {
  id: string; reference: string; status: Status; total: number; notes: string;
  createdAt: string; completedAt: string | null; expiresAt: string; startsAt: string;
  completionOpen: boolean;
  tableNumber: number; partySize: number; customerName?: string;
  items: { id: string; menuItemId: string | null; name: string; unitPrice: number; quantity: number; lineTotal: number }[];
};
export type CartChange = { kind: "clear" } | { kind: "add"; itemId: string } | { kind: "remove"; itemId: string } |
  { kind: "quantity"; itemId: string; quantity: number };
const money = new Intl.NumberFormat("en-PK", { style: "currency", currency: "PKR", maximumFractionDigits: 0 });
export const pkr = (value: number) => money.format(value);
