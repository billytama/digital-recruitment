// Creates the launch-token signing key. Put the output in SSO_PRIVATE_JWK (wrangler secret / .dev.vars).
import { generateKeyPair, exportJWK } from "jose";

const { privateKey } = await generateKeyPair("ES256", { extractable: true });
const jwk = await exportJWK(privateKey);
jwk.kid = `dr-${new Date().toISOString().slice(0, 10)}`;
jwk.alg = "ES256";
console.log(JSON.stringify(jwk));
