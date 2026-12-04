import "@tanstack/react-start/server-only";
import { symmetricEncrypt } from "better-auth/crypto";
import { env as bindings } from "cloudflare:workers";
import { env } from "#/env";
import { validateDestination } from "#/lib/public-url.server";
import type { ServerConfig } from "./contracts";
import { wolframAuthMode, wolframEndpoints } from "./contracts";

const db = bindings.IODINE_DB;
export type ServerRow = Omit<ServerConfig, "enabled"> & {
  enabled: number;
  user_id: string;
  revision: string;
  bearer: string | null;
  registration: string | null;
  tokens: string | null;
  discovery: string | null;
  verifier: string | null;
};
export function credentialKey(user: string, id: string, url: string) {
  return JSON.stringify([env.BETTER_AUTH_SECRET, "mcp", user, id, url]);
}
export async function list(user: string) {
  const { results } = await db
    .prepare(
      "SELECT id,name,url,mode,enabled,tokens IS NOT NULL AS authorized,bearer IS NOT NULL AS hasBearer FROM mcp_servers WHERE user_id=? ORDER BY name,id",
    )
    .bind(user)
    .all<
      Pick<ServerRow, "id" | "name" | "url" | "mode" | "enabled"> & {
        authorized: number;
        hasBearer: number;
      }
    >();
  return results.map((row) => ({
    ...row,
    enabled: Boolean(row.enabled),
    authorized: Boolean(row.authorized),
    hasBearer: Boolean(row.hasBearer),
  }));
}
export async function save(user: string, cfg: ServerConfig, token?: string) {
  const url = new URL(cfg.url);
  if (url.search || url.hash)
    throw new Error("Use an endpoint without query parameters or fragments.");
  const wolframMode = wolframAuthMode(url.href);
  if (wolframMode && cfg.mode !== wolframMode)
    throw new Error("Use the authentication method for this Wolfram endpoint.");
  await validateDestination(url, AbortSignal.timeout(10000));
  const bearer =
    cfg.mode === "bearer" && token
      ? await symmetricEncrypt({
          key: credentialKey(user, cfg.id, cfg.url),
          data: token,
        })
      : null;
  const result = await db
    .prepare(
      `INSERT INTO mcp_servers(user_id,id,name,url,mode,enabled,bearer,revision)
    SELECT ?1,?2,?3,?4,?5,?6,?7,?8
    WHERE ?9=0 OR ?7 IS NOT NULL OR EXISTS (
      SELECT 1 FROM mcp_servers WHERE user_id=?1 AND id=?2 AND url=?4 AND mode=?5 AND bearer IS NOT NULL
    )
    ON CONFLICT(user_id,id) DO UPDATE SET name=excluded.name,url=excluded.url,mode=excluded.mode,enabled=excluded.enabled,
    discovery=CASE WHEN url=excluded.url AND mode=excluded.mode THEN discovery END, revision=excluded.revision, state=NULL,verifier=NULL,
    bearer=COALESCE(excluded.bearer,CASE WHEN url=excluded.url AND mode=excluded.mode THEN bearer END),
    tokens=CASE WHEN url=excluded.url AND mode=excluded.mode THEN tokens END,
    registration=CASE WHEN url=excluded.url AND mode=excluded.mode THEN registration END`,
    )
    .bind(
      user,
      cfg.id,
      cfg.name,
      cfg.url,
      cfg.mode,
      Number(cfg.enabled),
      bearer,
      crypto.randomUUID(),
      Number(wolframMode === "bearer"),
    )
    .run();
  if (!result.meta.changes)
    throw new Error("Enter your Wolfram MCP Service API key.");
}
export async function remove(user: string, id: string) {
  await db
    .prepare("DELETE FROM mcp_servers WHERE user_id=? AND id=?")
    .bind(user, id)
    .run();
}
export async function setWolframEnabled(user: string, enabled: boolean) {
  const endpoint = wolframEndpoints.none;
  const slashEndpoint = endpoint + "/";
  await db.batch([
    db
      .prepare(
        `UPDATE mcp_servers
        SET enabled=CASE WHEN ?4=1 AND id=(
          SELECT id FROM mcp_servers WHERE user_id=?1 AND url IN (?2,?3)
          ORDER BY (mode='none' AND enabled=1) DESC,id LIMIT 1
        ) THEN 1 ELSE 0 END,
        mode='none', bearer=NULL, tokens=NULL, registration=NULL,
        discovery=NULL, state=NULL, verifier=NULL, expires=NULL, revision=?5
        WHERE user_id=?1 AND url IN (?2,?3)`,
      )
      .bind(
        user,
        endpoint,
        slashEndpoint,
        Number(enabled),
        crypto.randomUUID(),
      ),
    db
      .prepare(
        `INSERT INTO mcp_servers(user_id,id,name,url,mode,enabled,revision)
        SELECT ?1,?5,'Wolfram Cloud',?2,'none',1,?6
        WHERE ?4=1 AND NOT EXISTS (
          SELECT 1 FROM mcp_servers WHERE user_id=?1 AND url IN (?2,?3)
        )`,
      )
      .bind(
        user,
        endpoint,
        slashEndpoint,
        Number(enabled),
        crypto.randomUUID(),
        crypto.randomUUID(),
      ),
  ]);
}
export async function enabledServers(user: string) {
  const { results } = await db
    .prepare(
      "SELECT * FROM mcp_servers WHERE user_id=? AND enabled=1 AND (mode!='oauth' OR tokens IS NOT NULL)",
    )
    .bind(user)
    .all<ServerRow>();
  return results;
}
