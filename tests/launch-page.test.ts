import { describe, expect, it } from "vitest";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { LAUNCH_SCRIPT, launchPage } from "@/lib/launch-page";

describe("launch page", () => {
  it("CSP hash in /go matches the inline script", () => {
    const hash = createHash("sha256").update(LAUNCH_SCRIPT).digest("base64");
    expect(readFileSync("src/app/go/[slug]/route.ts", "utf8")).toContain(`"${hash}"`);
  });
  it("escapes values", () => {
    const html = launchPage({ appName: "<x>", action: "https://a.test/cb?a=1&b=2", token: 't"k' });
    expect(html).toContain("&lt;x&gt;");
    expect(html).toContain("a=1&amp;b=2");
    expect(html).toContain('value="t&quot;k"');
  });
});
