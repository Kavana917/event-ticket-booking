import { DomainError } from "./errors";

type BookableEvent = {
  seatsAvailable: number;
};

export function assertBookable(event: BookableEvent, tickets: unknown, _now: Date): void {
  if (!isWholeTicketCount(tickets)) {
    throw new DomainError("Ticket count must be a whole number of at least 1.");
  }
  if (tickets > event.seatsAvailable) {
    throw new DomainError("Ticket count must not exceed the seats available.");
  }
}

function isWholeTicketCount(tickets: unknown): tickets is number {
  return typeof tickets === "number" && Number.isInteger(tickets) && tickets >= 1;
}
