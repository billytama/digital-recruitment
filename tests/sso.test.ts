import { describe, expect, it } from "vitest";
import { generateKeyPair, exportJWK } from "jose";
import { signLaunchToken, verifyLaunchToken, publicJwks, LAUNCH_TOKEN_TTL_SECONDS } from "@/lib/sso";

async function key() {
  const { privateKey } = await generateKeyPair("ES256", { extractable: true });
  return JSON.stringify({ ...(await exportJWK(privateKey)), kid: "test" });
}
const base = { sub: "u1", aud: "productivity-ro", jti: "11111111-1111-4111-8111-111111111111", email: "a@b.co", name: "A" };

describe("launch token", () => {
  it("round-trips and carries the claims", async () => {
    const k = await key();
    const t = await signLaunchToken(k, "https://dr.test", { ...base, ors_user_id: "USR-1" });
    const c = await verifyLaunchToken(k, "https://dr.test", t, "productivity-ro");
    expect(c.sub).toBe("u1");
    expect(c.email).toBe("a@b.co");
    expect(c.ors_user_id).toBe("USR-1");
    expect(c.exp! - c.iat!).toBe(LAUNCH_TOKEN_TTL_SECONDS);
  });

  it("rejects the wrong audience, issuer and expired tokens", async () => {
    const k = await key();
    const t = await signLaunchToken(k, "https://dr.test", base);
    await expect(verifyLaunchToken(k, "https://dr.test", t, "sla-network")).rejects.toThrow();
    await expect(verifyLaunchToken(k, "https://other", t)).rejects.toThrow();
    const old = await signLaunchToken(k, "https://dr.test", base, Math.floor(Date.now() / 1000) - 600);
    await expect(verifyLaunchToken(k, "https://dr.test", old)).rejects.toThrow();
  });

  it("rejects a token signed by another key", async () => {
    const t = await signLaunchToken(await key(), "https://dr.test", base);
    await expect(verifyLaunchToken(await key(), "https://dr.test", t)).rejects.toThrow();
  });

  it("publishes only the public half", async () => {
    const jwks = publicJwks(await key());
    expect(jwks.keys[0]).not.toHaveProperty("d");
  });
});
