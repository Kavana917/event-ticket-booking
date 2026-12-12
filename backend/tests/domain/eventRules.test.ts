import { assertUniqueEventCode, normalizeEventCode } from "../../src/domain/eventRules";

describe("event code", () => {
  it("trims a required code and compares codes case-insensitively", () => {
    expect(normalizeEventCode("  NIGHT-1  ")).toBe("NIGHT-1");
    expect(() => normalizeEventCode("  ")).toThrow("Event code is required.");
    expect(() => assertUniqueEventCode("night-1", ["NIGHT-1"])).toThrow("Event code is already in use.");
  });

  it("allows an event to retain its own code", () => {
    expect(() => assertUniqueEventCode(" night-1 ", ["NIGHT-1"], "event-1", ["event-1"])).not.toThrow();
  });
});
