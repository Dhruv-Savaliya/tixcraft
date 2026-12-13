export const USER_ROLES = ['CUSTOMER', 'ADMIN'] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const BOOKING_STATUSES = ['CONFIRMED', 'CANCELLED'] as const;
export type BookingStatus = (typeof BOOKING_STATUSES)[number];

export interface HealthResponse {
  status: 'ok';
}

export interface ReadinessResponse {
  status: 'ok' | 'degraded';
  database: 'up' | 'down';
}

export interface ApiErrorResponse {
  statusCode: number;
  code: string;
  message: string;
}

export interface UserSummary {
  id: string;
  email: string;
  role: UserRole;
  /** Optional display name chosen on the account page. */
  name: string | null;
  /** True once the inbox was proven (verification link, reset link or Google). */
  emailVerified: boolean;
  /** False for accounts created with Google that never set a password. */
  hasPassword: boolean;
  googleLinked: boolean;
}

export interface LoginResponse {
  accessToken: string;
  user: UserSummary;
}

export interface EventResponse {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  startsAt: string;
  ticketPriceMinor: number;
  seatsAvailable: number;
}

export interface BookingEventSummary {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  startsAt: string;
}

export interface BookingResponse {
  id: string;
  userId: string;
  eventId: string;
  ticketCount: number;
  totalPriceMinor: number;
  bookedAt: string;
  status: BookingStatus;
  cancelledAt: string | null;
  event?: BookingEventSummary;
}

/** Aggregates for the admin dashboard, computed from the database on every request. */
export interface AdminStatsResponse {
  events: { total: number; upcoming: number; soldOut: number };
  bookings: { confirmed: number; cancelled: number };
  /** Tickets in confirmed bookings. */
  ticketsSold: number;
  /** Sum of booking totals for confirmed bookings, in INR paise. */
  revenueMinor: number;
  customers: number;
}
