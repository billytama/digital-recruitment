import { SignJWT, importJWK, jwtVerify, createLocalJWKSet, type JWK, type JWTPayload } from "jose";

export const LAUNCH_TOKEN_TTL_SECONDS = 60;
const ALG = "ES256";

export type LaunchClaims = JWTPayload & {
  sub: string; // platform user id
  aud: string; // app slug
  jti: string;
  email: string;
  name: string;
  ors_user_id?: string;
};

function parsePrivate(privateJwk: string): JWK {
  const jwk = JSON.parse(privateJwk) as JWK;
  if (!jwk.d || jwk.kty !== "EC" || jwk.crv !== "P-256") throw new Error("SSO_PRIVATE_JWK must be a P-256 private JWK");
  if (!jwk.kid) throw new Error("SSO_PRIVATE_JWK needs a kid");
  return jwk;
}

/** Public half of the signing key, published at /.well-known/jwks.json for the apps. */
export function publicJwks(privateJwk: string): { keys: JWK[] } {
  const { kty, crv, x, y, kid } = parsePrivate(privateJwk);
  return { keys: [{ kty, crv, x, y, kid, alg: ALG, use: "sig" }] };
}

export async function signLaunchToken(
  privateJwk: string,
  issuer: string,
  claims: { sub: string; aud: string; jti: string; email: string; name: string; ors_user_id?: string },
  now = Math.floor(Date.now() / 1000),
): Promise<string> {
  const jwk = parsePrivate(privateJwk);
  const key = await importJWK(jwk, ALG);
  const { sub, aud, jti, ...rest } = claims;
  return new SignJWT(rest)
    .setProtectedHeader({ alg: ALG, kid: jwk.kid, typ: "JWT" })
    .setIssuer(issuer)
    .setSubject(sub)
    .setAudience(aud)
    .setJti(jti)
    .setIssuedAt(now)
    .setExpirationTime(now + LAUNCH_TOKEN_TTL_SECONDS)
    .sign(key);
}

/** Verifies signature, issuer and expiry. The audience (app slug) is returned for the caller to check. */
export async function verifyLaunchToken(privateJwk: string, issuer: string, token: string, audience?: string) {
  const jwks = createLocalJWKSet(publicJwks(privateJwk));
  const { payload } = await jwtVerify(token, jwks, { issuer, algorithms: [ALG], audience, clockTolerance: 5 });
  return payload as LaunchClaims;
}

/** Token the platform sends to a module's internal API. Its audience differs from launch tokens, so neither can stand in for the other. */
export async function signServiceToken(privateJwk: string, issuer: string, audience: string, now = Math.floor(Date.now() / 1000)): Promise<string> {
  const jwk = parsePrivate(privateJwk);
  return new SignJWT({})
    .setProtectedHeader({ alg: ALG, kid: jwk.kid, typ: "JWT" })
    .setIssuer(issuer).setSubject("platform").setAudience(audience).setIssuedAt(now).setExpirationTime(now + 60)
    .sign(await importJWK(jwk, ALG));
}
