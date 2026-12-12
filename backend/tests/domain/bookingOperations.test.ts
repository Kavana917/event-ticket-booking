import { assertCancellable, assertSeatIncrease, quoteTotal, seatsAfterBook, seatsAfterCancel } from "../../src/domain/bookingRules";

describe("booking calculations and cancellation rules", () => {
  const booking = { userId:"u1", status:"confirmed" as const, tickets:3 };
  const startsAt = new Date("2026-08-01T18:00:00.000Z");
  const now = new Date("2026-06-01T12:00:00.000Z");

  it("quotes the price snapshot and computes remaining seats", () => {
    expect(quoteTotal(150_000, 2)).toBe(300_000);
    expect(seatsAfterBook(10, 2)).toBe(8);
  });

  it("allows only the owner to cancel before the start", () => {
    expect(() => assertCancellable(booking, "u1", startsAt, now)).not.toThrow();
    expect(() => assertCancellable(booking, "u2", startsAt, now)).toThrow("Only the booking owner can cancel it.");
    expect(() => assertCancellable(booking, "u1", now, now)).toThrow("Event has already started.");
  });

  it("restores seats once and validates a whole seat increase", () => {
    expect(seatsAfterCancel(7, booking)).toBe(10);
    expect(seatsAfterCancel(10, { ...booking, status:"cancelled" })).toBe(10);
    expect(() => assertSeatIncrease(1)).not.toThrow();
    for (const count of [0, -1, 1.5, undefined]) expect(() => assertSeatIncrease(count)).toThrow();
  });
});
