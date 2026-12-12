import { DomainError } from "./errors";

export type BookableEvent = { startsAt: Date; seatsAvailable: number };
export type BookingForCancellation = { userId: string; status: "confirmed" | "cancelled"; tickets: number };

export function assertBookable(event: BookableEvent, tickets: unknown, now: Date): asserts tickets is number {
  if (typeof tickets !== "number" || !Number.isInteger(tickets) || tickets < 1) {
    throw new DomainError("Ticket count must be a whole number of at least 1.");
  }
  if (event.startsAt.getTime() <= now.getTime()) throw new DomainError("Event has already started.");
  if (tickets > event.seatsAvailable) throw new DomainError("Ticket count must not exceed the seats available.");
}

export function quoteTotal(ticketPrice: number, tickets: number): number { return ticketPrice * tickets; }
export function seatsAfterBook(seatsAvailable: number, tickets: number): number { return seatsAvailable - tickets; }

export function assertCancellable(booking: BookingForCancellation, userId: string, startsAt: Date, now: Date): void {
  if (booking.userId !== userId) throw new DomainError("Only the booking owner can cancel it.", 403);
  if (booking.status !== "confirmed") throw new DomainError("Booking is already cancelled.");
  if (startsAt.getTime() <= now.getTime()) throw new DomainError("Event has already started.");
}

export function seatsAfterCancel(seatsAvailable: number, booking: BookingForCancellation): number {
  return booking.status === "confirmed" ? seatsAvailable + booking.tickets : seatsAvailable;
}

export function assertSeatIncrease(seats: unknown): asserts seats is number {
  if (typeof seats !== "number" || !Number.isInteger(seats) || seats < 1) {
    throw new DomainError("Seat increase must be a whole number of at least 1.");
  }
}
