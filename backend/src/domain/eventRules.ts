import { DomainError } from "./errors";

export function normalizeEventCode(code: string): string {
  const normalized = code.trim();
  if (!normalized) throw new DomainError("Event code is required.");
  return normalized;
}

export function assertUniqueEventCode(code: string, existingCodes: string[], ownId?: string, existingIds: string[] = []): void {
  const normalized = normalizeEventCode(code).toLocaleLowerCase("en-US");
  if (existingCodes.some((candidate, index) => candidate.trim().toLocaleLowerCase("en-US") === normalized && (ownId === undefined || existingIds[index] !== ownId))) {
    throw new DomainError("Event code is already in use.", 409);
  }
}
