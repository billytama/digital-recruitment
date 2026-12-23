import { describe, expect, it } from "vitest";
import { exportJWK, generateKeyPair } from "jose";
import { hashApiKey, isScope, newApiKey, readApiKey, SCOPES } from "@/lib/api/keys";
import { ENDPOINTS, openApi } from "@/lib/api/spec";
import { signServiceToken, verifyLaunchToken } from "@/lib/sso";

describe("api keys", () => {
  it("makes unique keys and hashes them", async () => {
    const a = newApiKey(), b = newApiKey();
    expect(a).toMatch(/^drk_[0-9a-f]{64}$/);
    expect(a).not.toBe(b);
    expect(await hashApiKey(a)).toMatch(/^[0-9a-f]{64}$/);
    expect(await hashApiKey(a)).not.toContain(a.slice(4));
  });
  it("reads the key from either header and rejects anything else", () => {
    const k = newApiKey();
    expect(readApiKey(new Headers({ authorization: `Bearer ${k}` }))).toBe(k);
    expect(readApiKey(new Headers({ "x-api-key": k }))).toBe(k);
    expect(readApiKey(new Headers({ authorization: `Basic ${k}` }))).toBeNull();
    expect(readApiKey(new Headers({ authorization: "Bearer drk_123" }))).toBeNull();
    expect(readApiKey(new Headers())).toBeNull();
    expect(isScope("toString")).toBe(false);
  });
});

describe("openapi", () => {
  it("describes every endpoint with a known scope", () => {
    const doc = openApi("https://dr.test");
    expect(Object.keys(doc.paths)).toEqual(ENDPOINTS.map((e) => e.path));
    expect(ENDPOINTS.filter((e) => !e.scope).map((e) => e.path)).toEqual(["/me"]);
    expect(new Set(ENDPOINTS.flatMap((e) => (e.scope ? [e.scope] : [])))).toEqual(new Set(Object.keys(SCOPES)));
    expect(doc.paths["/sales-orders"]!.get.operationId).toBe("getSalesOrders");
  });
});

describe("service token", () => {
  it("cannot be used as a launch token", async () => {
    const { privateKey } = await generateKeyPair("ES256", { extractable: true });
    const jwk = JSON.stringify({ ...(await exportJWK(privateKey)), kid: "t" });
    const t = await signServiceToken(jwk, "https://dr.test", "productivity-ro-api");
    await expect(verifyLaunchToken(jwk, "https://dr.test", t, "productivity-ro")).rejects.toThrow();
  });
});
