import { describe, expect, it } from "vitest";
import { cleanSearch, formatWhen } from "@/lib/format";

describe("format", () => {
  it("strips PostgREST filter syntax from search text", () => {
    expect(cleanSearch("a,b)or(id.eq.1%")).toBe("a b or id.eq.1");
  });
  it("says Hari ini / Kemarin in Jakarta time", () => {
    const now = new Date("2026-12-09T06:00:00Z"); // 13.00 WIB
    expect(formatWhen("2026-12-09T01:12:00Z", now)).toBe("Hari ini, 08.12");
    expect(formatWhen("2026-12-08T09:40:00Z", now)).toBe("Kemarin, 16.40");
    expect(formatWhen(null, now)).toBe("Belum pernah");
  });
});
