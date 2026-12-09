import { describe, expect, it } from "vitest";
import { hashNik, isValidNik, nikLast4, maskNik } from "@/lib/nik";

describe("nik", () => {
  it("ignores spaces when hashing", async () => {
    expect(await hashNik("3174 0512 8803 0042")).toBe(await hashNik("3174051288030042"));
  });
  it("validates 16 digits", () => {
    expect(isValidNik("3174 0512 8803 0042")).toBe(true);
    expect(isValidNik("12345")).toBe(false);
  });
  it("masks to the last 4", () => {
    expect(nikLast4("3174051288030042")).toBe("0042");
    expect(maskNik("0042")).toBe("•••• •••• •••• 0042");
  });
});
