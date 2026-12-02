export const RESTAURANT_TIME_ZONE = "Asia/Karachi";
export const OPEN_MINUTE = 12 * 60;
export const CLOSE_MINUTE = 22 * 60;
export const SLOT_MINUTES = 30;
export const MAX_PARTY_SIZE = 100;
export const reservationStatuses = ["pending", "confirmed", "cancelled"] as const;
export type ReservationStatus = (typeof reservationStatuses)[number];

export type ReservationView = {
  id: string;
  partySize: number;
  tableNumber: number;
  startsAt: string;
  endsAt: string;
  status: ReservationStatus;
  canCancel: boolean;
};

export type AdminReservationView = ReservationView & {
  customerName: string;
  customerEmail: string;
  createdAt: string;
  canConfirm: boolean;
};

export type TableView = {
  id: string;
  tableNumber: number;
  capacity: number;
  active: boolean;
  reserved: boolean;
};

const dateFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: RESTAURANT_TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit",
});
const dateTimeFormatter = new Intl.DateTimeFormat("en-PK", {
  timeZone: RESTAURANT_TIME_ZONE, dateStyle: "medium", timeStyle: "short",
});

export function restaurantDate(now = new Date()) {
  const parts = dateFormatter.formatToParts(now);
  return ["year", "month", "day"].map((type) => parts.find((part) => part.type === type)?.value).join("-");
}

export function formatReservationTime(value: string) {
  return dateTimeFormatter.format(new Date(value));
}

export function validDate(value: string) {
  if (!/^[1-9]\d{3}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function restaurantInstant(date: string, time: string) {
  // Karachi currently uses UTC+05:00 throughout the year.
  return new Date(`${date}T${time}:00+05:00`);
}

export function clockTime(minutes: number) {
  return [Math.floor(minutes / 60), minutes % 60]
    .map((part) => String(part).padStart(2, "0")).join(":");
}

export function addMinutes(date: Date, minutes: number) {
  return new Date(date.getTime() + minutes * 60_000);
}

export function reservationSlots(date: string, duration: number, now: Date) {
  const slots = [];
  for (let minute = OPEN_MINUTE; minute + duration <= CLOSE_MINUTE; minute += SLOT_MINUTES) {
    const time = clockTime(minute);
    const start = restaurantInstant(date, time);
    if (start > now) slots.push({ time, start, end: addMinutes(start, duration) });
  }
  return slots;
}

export function overlaps(start: Date, end: Date, otherStart: Date, otherEnd: Date) {
  return start < otherEnd && end > otherStart;
}
