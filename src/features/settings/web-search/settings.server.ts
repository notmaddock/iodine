import "@tanstack/react-start/server-only";
import { env } from "#/env";
import { symmetricDecrypt, symmetricEncrypt } from "better-auth/crypto";
import { env as bindings } from "cloudflare:workers";
import type { SearchProvider } from "#/features/settings/web-search/contracts";

type SearchSettingsRow = {
  enabled: number;
  provider: SearchProvider;
  langsearch_key: string | null;
  tavily_key: string | null;
};

function encryptionKey(userId: string, provider: SearchProvider) {
  return JSON.stringify([
    env.BETTER_AUTH_SECRET,
    "iodine-web-search",
    userId,
    provider,
  ]);
}

export function readSearchSettings(userId: string) {
  return bindings.IODINE_DB.prepare(
    "SELECT enabled, provider, langsearch_key, tavily_key FROM web_search_settings WHERE user_id = ?",
  )
    .bind(userId)
    .first<SearchSettingsRow>();
}

export function publicSearchSettings(row: SearchSettingsRow | null) {
  return {
    enabled: row?.enabled === 1,
    provider: row?.provider ?? "langsearch",
    connected: {
      langsearch: Boolean(row?.langsearch_key),
      tavily: Boolean(row?.tavily_key),
    },
  };
}

export async function writeSearchSettings(
  userId: string,
  enabled: boolean,
  provider: SearchProvider,
  keys: Partial<Record<SearchProvider, string | null>>,
) {
  async function encrypt(
    value: string | null | undefined,
    name: SearchProvider,
  ) {
    return typeof value === "string"
      ? symmetricEncrypt({ key: encryptionKey(userId, name), data: value })
      : null;
  }

  const [langsearch, tavily] = await Promise.all([
    encrypt(keys.langsearch, "langsearch"),
    encrypt(keys.tavily, "tavily"),
  ]);
  // SQLite checks the proposed insert before applying ON CONFLICT.
  // Fill in unchanged keys before it validates the row.
  const row = await bindings.IODINE_DB.prepare(
    `INSERT INTO web_search_settings (user_id, enabled, provider, langsearch_key, tavily_key)
     VALUES (
       ?1, ?2, ?3,
       CASE WHEN ?6 THEN ?4 ELSE (SELECT langsearch_key FROM web_search_settings WHERE user_id = ?1) END,
       CASE WHEN ?7 THEN ?5 ELSE (SELECT tavily_key FROM web_search_settings WHERE user_id = ?1) END
     )
     ON CONFLICT (user_id) DO UPDATE SET
       enabled = excluded.enabled,
       provider = excluded.provider,
       langsearch_key = excluded.langsearch_key,
       tavily_key = excluded.tavily_key
     RETURNING enabled, provider, langsearch_key, tavily_key`,
  )
    .bind(
      userId,
      Number(enabled),
      provider,
      langsearch,
      tavily,
      Number(keys.langsearch !== undefined),
      Number(keys.tavily !== undefined),
    )
    .first<SearchSettingsRow>();
  if (!row) throw new Error("Couldn’t save web search settings.");
  return publicSearchSettings(row);
}

export async function getSearchConnection(userId: string) {
  const row = await readSearchSettings(userId);
  if (!row?.enabled) return;
  const { provider } = row;
  const data = provider === "langsearch" ? row.langsearch_key : row.tavily_key;
  if (!data) return;
  return {
    provider,
    apiKey: await symmetricDecrypt({
      key: encryptionKey(userId, provider),
      data,
    }),
  };
}
