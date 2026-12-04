import "@tanstack/react-start/server-only";
import { env } from "#/env";
import { symmetricDecrypt, symmetricEncrypt } from "better-auth/crypto";
import { env as bindings } from "cloudflare:workers";
import type { SearchProvider } from "#/features/settings/web-search/contracts";

type SearchSettingsRow = {
  enabled: number;
  allow_direct_opening: number;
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
    "SELECT enabled, provider, langsearch_key, tavily_key, allow_direct_opening FROM web_search_settings WHERE user_id = ?",
  )
    .bind(userId)
    .first<SearchSettingsRow>();
}

export function publicSearchSettings(row: SearchSettingsRow | null) {
  return {
    enabled: row?.enabled === 1,
    allowDirectOpening: row?.allow_direct_opening === 1,
    provider: row?.provider ?? "langsearch",
    connected: {
      langsearch: Boolean(row?.langsearch_key),
      tavily: Boolean(row?.tavily_key),
    },
  };
}

export async function writeSearchSettings(
  userId: string,
  enabled: boolean | undefined,
  provider: SearchProvider | undefined,
  keys: Partial<Record<SearchProvider, string | null>>,
  allowDirectOpening?: boolean,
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
    `INSERT INTO web_search_settings (user_id, enabled, provider, langsearch_key, tavily_key, allow_direct_opening)
     VALUES (
       ?1,
       COALESCE(?2, (SELECT enabled FROM web_search_settings WHERE user_id = ?1), 0),
       COALESCE(?3, (SELECT provider FROM web_search_settings WHERE user_id = ?1), 'langsearch'),
       CASE WHEN ?6 THEN ?4 ELSE (SELECT langsearch_key FROM web_search_settings WHERE user_id = ?1) END,
       CASE WHEN ?7 THEN ?5 ELSE (SELECT tavily_key FROM web_search_settings WHERE user_id = ?1) END,
       COALESCE(?8, 0)
     )
     ON CONFLICT (user_id) DO UPDATE SET
       enabled = excluded.enabled,
       provider = excluded.provider,
       langsearch_key = excluded.langsearch_key,
       tavily_key = excluded.tavily_key,
       allow_direct_opening = COALESCE(?8, web_search_settings.allow_direct_opening)
     RETURNING enabled, provider, langsearch_key, tavily_key, allow_direct_opening`,
  )
    .bind(
      userId,
      enabled === undefined ? null : Number(enabled),
      provider ?? null,
      langsearch,
      tavily,
      Number(keys.langsearch !== undefined),
      Number(keys.tavily !== undefined),
      allowDirectOpening === undefined ? null : Number(allowDirectOpening),
    )
    .first<SearchSettingsRow>();
  if (!row) throw new Error("Couldn’t save web search settings.");
  return publicSearchSettings(row);
}

export async function getSearchConnection(
  userId: string,
  row: SearchSettingsRow | null,
) {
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
