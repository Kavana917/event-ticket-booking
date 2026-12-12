import { assertBookable } from "../../src/domain/bookingRules";

const now = new Date("2026-06-01T12:00:00.000Z");
const event = {
  startsAt: new Date("2026-08-01T18:00:00.000Z"),
  ticketPrice: 150000,
  seatsAvailable: 10,
};

describe("seats available", () => {
  it("rejects a ticket count above the seats available and leaves them unchanged", () => {
    expect(() => assertBookable(event, 11, now)).toThrow(
      "Ticket count must not exceed the seats available.",
    );
    expect(event.seatsAvailable).toBe(10);
  });
});

describe("ticket count", () => {
  it.each([undefined, 0, -1, 1.5])(
    "rejects %p and leaves the seats available unchanged",
    (tickets) => {
      expect(() => assertBookable(event, tickets, now)).toThrow(
        "Ticket count must be a whole number of at least 1.",
      );
      expect(event.seatsAvailable).toBe(10);
    },
  );
});

describe("event start time", () => {
  it.each([new Date("2026-06-01T12:00:00.000Z"), new Date("2026-05-31T12:00:00.000Z")])(
    "rejects a booking when the event starts at or before now (%s)",
    (startsAt) => {
      expect(() => assertBookable({ ...event, startsAt } as typeof event, 1, now)).toThrow(
        "Event has already started.",
      );
    },
  );
});

