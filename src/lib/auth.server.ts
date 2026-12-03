import { env } from "#/env";
import { betterAuth } from "better-auth";
import { env as bindings } from "cloudflare:workers";

const auth = betterAuth({
  appName: "Iodine",
  baseURL: env.BETTER_AUTH_URL,
  secret: env.BETTER_AUTH_SECRET,
  database: bindings.IODINE_DB,
  account: { encryptOAuthTokens: true },
  socialProviders: {
    google: {
      clientId: env.GOOGLE_CLIENT_ID,
      clientSecret: env.GOOGLE_CLIENT_SECRET,
    },
  },
});

export function handleAuthRequest(request: Request) {
  return auth.handler(request);
}

export function getAuthSession(request: Request) {
  return auth.api.getSession({
    headers: request.headers,
    query: { disableRefresh: true },
  });
}

export function readAuthSession(request: Request) {
  return auth.api.getSession({ headers: request.headers, returnHeaders: true });
}
