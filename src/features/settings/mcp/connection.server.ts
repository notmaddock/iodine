import "@tanstack/react-start/server-only";
import { CfWorkerJsonSchemaValidator } from "@modelcontextprotocol/sdk/validation/cfworker";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import type {
  OAuthClientProvider,
  OAuthDiscoveryState,
} from "@modelcontextprotocol/sdk/client/auth.js";
import type {
  OAuthClientInformationMixed,
  OAuthTokens,
} from "@modelcontextprotocol/sdk/shared/auth.js";
import { symmetricEncrypt, symmetricDecrypt } from "better-auth/crypto";
import { env as bindings } from "cloudflare:workers";
import { env } from "#/env";
import { validateDestination } from "#/lib/public-url.server";
import { catalog } from "./catalog";
import { credentialKey } from "./settings.server";
import type { ServerRow } from "./settings.server";

const db = bindings.IODINE_DB;
export function connection(
  row: ServerRow,
  signal: AbortSignal,
  interactive = false,
) {
  const endpoint = new URL(catalog[row.id].url);
  const mode = catalog[row.id].mode;
  const encryptionKey = credentialKey(row.user_id, row.id);
  const decrypt = (data: string) =>
    symmetricDecrypt({ key: encryptionKey, data });
  async function write(
    field: "registration" | "verifier" | "tokens" | "discovery",
    value: string,
  ) {
    const encrypted = await symmetricEncrypt({
      key: encryptionKey,
      data: value,
    });
    const result = await db
      .prepare(
        `UPDATE mcp_servers SET ${field}=? WHERE user_id=? AND id=? AND revision=?`,
      )
      .bind(encrypted, row.user_id, row.id, row.revision)
      .run();
    if (!result.meta.changes) throw new Error("Connection changed.");
    row[field] = encrypted;
  }
  const redirectUrl = new URL("/api/mcp/callback", env.BETTER_AUTH_URL).href;
  let redirect: string | undefined;
  const provider: OAuthClientProvider = {
    redirectUrl,
    clientMetadata: {
      client_name: "Iodine",
      redirect_uris: [redirectUrl],
      token_endpoint_auth_method: "none",
      grant_types: ["authorization_code", "refresh_token"],
      response_types: ["code"],
    },
    async clientInformation() {
      if (
        row.id === "github" &&
        process.env.MCP_GITHUB_CLIENT_ID &&
        process.env.MCP_GITHUB_CLIENT_SECRET
      )
        return {
          client_id: process.env.MCP_GITHUB_CLIENT_ID,
          client_secret: process.env.MCP_GITHUB_CLIENT_SECRET,
          issuer: "https://github.com/login/oauth",
        };
      return row.registration
        ? (JSON.parse(
            await decrypt(row.registration),
          ) as OAuthClientInformationMixed)
        : undefined;
    },
    async discoveryState() {
      return row.discovery
        ? (JSON.parse(await decrypt(row.discovery)) as OAuthDiscoveryState)
        : undefined;
    },
    saveDiscoveryState: (value) => write("discovery", JSON.stringify(value)),
    saveClientInformation: (value) =>
      write("registration", JSON.stringify(value)),
    async tokens() {
      return row.tokens
        ? (JSON.parse(await decrypt(row.tokens)) as OAuthTokens)
        : undefined;
    },
    saveTokens: (value) => write("tokens", JSON.stringify(value)),
    async invalidateCredentials(scope) {
      const fields = {
        client: "registration",
        tokens: "tokens",
        verifier: "verifier",
        discovery: "discovery",
      } as const;
      const cleared = scope === "all" ? Object.values(fields) : [fields[scope]];
      await db
        .prepare(
          `UPDATE mcp_servers SET ${cleared.map((field) => field + "=NULL").join(",")} WHERE user_id=? AND id=? AND revision=?`,
        )
        .bind(row.user_id, row.id, row.revision)
        .run();
      for (const field of cleared) row[field] = null;
    },
    async state() {
      if (!interactive)
        throw new Error("Reconnect this MCP server in Settings.");
      const state = crypto.randomUUID();
      await db
        .prepare(
          "UPDATE mcp_servers SET state=?,expires=unixepoch()+600 WHERE user_id=? AND id=? AND revision=?",
        )
        .bind(state, row.user_id, row.id, row.revision)
        .run();
      return state;
    },
    saveCodeVerifier: (value) => write("verifier", value),
    async codeVerifier() {
      if (!row.verifier) throw new Error("Authorization expired.");
      return decrypt(row.verifier);
    },
    async redirectToAuthorization(url) {
      await validateDestination(url, signal);
      if (url.protocol !== "https:") throw new Error("HTTPS required.");
      redirect = url.href;
    },
  };
  const transport = new StreamableHTTPClientTransport(endpoint, {
    authProvider: mode === "oauth" ? provider : undefined,
    async fetch(input, init) {
      const url = new URL(input instanceof Request ? input.url : input);
      if (mode === "canvas" && url.href !== endpoint.href)
        throw new Error("Canvas requests must use the configured endpoint.");
      if (mode !== "canvas" && url.protocol !== "https:")
        throw new Error("HTTPS required.");
      const timeout = AbortSignal.any([
        signal,
        AbortSignal.timeout(20000),
        ...(init?.signal ? [init.signal] : []),
      ]);
      if (url.href !== endpoint.href) await validateDestination(url, timeout);
      const headers = new Headers(init?.headers);
      if (mode === "bearer" && url.href === endpoint.href) {
        if (!row.bearer) throw new Error("Missing API key.");
        headers.set("Authorization", "Bearer " + (await decrypt(row.bearer)));
      }
      if (mode === "canvas") {
        if (!row.bearer) throw new Error("Missing Canvas credentials.");
        const { accessKey, token } = JSON.parse(await decrypt(row.bearer)) as {
          accessKey: string;
          token: string;
        };
        headers.set("X-MCP-Access-Key", accessKey);
        headers.set("X-Canvas-Token", token);
      }
      const fetchEndpoint =
        mode === "canvas"
          ? bindings.CANVAS_MCP.fetch.bind(bindings.CANVAS_MCP)
          : fetch;
      const response = await fetchEndpoint(url, {
        ...init,
        headers,
        signal: timeout,
        redirect: "manual",
      });
      if (response.status >= 300 && response.status < 400)
        throw new Error("Use the final MCP endpoint URL.");
      return response;
    },
  });
  const client = new Client(
    { name: "iodine", version: "1" },
    { jsonSchemaValidator: new CfWorkerJsonSchemaValidator() },
  );
  return {
    client,
    transport,
    redirect: () => redirect,
    close: async () => {
      try {
        if (transport.sessionId) await transport.terminateSession();
      } finally {
        await client.close();
      }
    },
  };
}

export async function connect(user: string, id: string) {
  const row = await db
    .prepare(
      "UPDATE mcp_servers SET revision=?,tools_json=NULL,tools_expires=NULL,state=NULL,verifier=NULL WHERE user_id=? AND id=? RETURNING *",
    )
    .bind(crypto.randomUUID(), user, id)
    .first<ServerRow>();
  if (!row) throw new Error("Server no longer exists.");
  if (
    row.id === "github" &&
    (!process.env.MCP_GITHUB_CLIENT_ID || !process.env.MCP_GITHUB_CLIENT_SECRET)
  )
    throw new Error(
      "GitHub OAuth needs an app client ID and secret configured on Iodine. You can also connect with a GitHub personal access token.",
    );
  const conn = connection(row, AbortSignal.timeout(30000), true);
  try {
    await conn.client.connect(conn.transport);
    return null;
  } catch (error) {
    const url = conn.redirect();
    if (url) return url;
    throw new Error("Connection failed. Check the endpoint and credentials.");
  } finally {
    await conn.close();
  }
}
export async function finish(user: string, state: string, code: string) {
  const row = await db
    .prepare(
      "UPDATE mcp_servers SET state=NULL WHERE user_id=? AND state=? AND expires>=unixepoch() RETURNING *",
    )
    .bind(user, state)
    .first<ServerRow>();
  if (!row) throw new Error("Authorization expired.");
  const conn = connection(row, AbortSignal.timeout(30000));
  try {
    await conn.transport.finishAuth(code);
  } finally {
    await conn.close();
  }
}
