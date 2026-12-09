import next from "eslint-config-next";

const config = [...next, { ignores: [".open-next/**", "cloudflare-env.d.ts"] }];
export default config;
