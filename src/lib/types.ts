export type Treatment = {
  id: string;
  category: string;
  name: string;
  description: string;
  duration_min: number;
  price_huf: number;
  active: boolean;
  sort_order: number;
};

export type Settings = {
  cancel_deadline_days: number;
  slot_step_min: number;
  min_notice_hours: number;
  booking_horizon_days: number;
  pending_expiry_min: number;
  notification_email: string | null;
};

export type OpeningHour = {
  weekday: number;
  open_time: string | null;
  close_time: string | null;
};

export type Closure = {
  id: string;
  start_date: string;
  end_date: string;
  reason: string;
};

export type BookingStatus = "pending" | "confirmed" | "cancelled" | "expired";

export type Booking = {
  id: string;
  treatment_id: string | null;
  treatment_name: string;
  price_huf: number;
  customer_name: string;
  /** Admin által rögzített foglalásnál üres lehet. */
  email: string | null;
  /** Admin által rögzített foglalásnál üres lehet. */
  phone: string | null;
  note: string | null;
  start_at: string;
  end_at: string;
  status: BookingStatus;
  expires_at: string | null;
  created_at: string;
  confirmed_at: string | null;
  cancelled_at: string | null;
  cancelled_by: "customer" | "admin" | null;
  /** Mikor nyilatkozott a vendég, hogy elmúlt 18 éves (korábbi foglalásoknál null). */
  adult_confirmed_at: string | null;
  /** Ki rögzítette: a vendég online, vagy az admin (pl. telefonos bejelentkezésnél). */
  created_by: "customer" | "admin";
};

/** A foglalás egy kezelése, a foglalás idejében érvényes adatokkal. */
export type BookingItem = {
  id: string;
  booking_id: string;
  treatment_id: string | null;
  treatment_name: string;
  duration_min: number;
  price_huf: number;
  sort_order: number;
};
