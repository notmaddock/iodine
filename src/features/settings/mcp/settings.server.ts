import "@tanstack/react-start/server-only";
import { symmetricEncrypt } from "better-auth/crypto";
import { env as bindings } from "cloudflare:workers";
import { env } from "#/env";
import { validateDestination } from "#/lib/public-url.server";
import type { ServerConfig } from "./contracts";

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
      "SELECT id,name,url,mode,enabled,tokens IS NOT NULL AS authorized FROM mcp_servers WHERE user_id=? ORDER BY name,id",
    )
    .bind(user)
    .all<
      Pick<ServerRow, "id" | "name" | "url" | "mode" | "enabled"> & {
        authorized: number;
      }
    >();
  return results.map((row) => ({
    ...row,
    enabled: Boolean(row.enabled),
    authorized: Boolean(row.authorized),
  }));
}
export async function save(user: string, cfg: ServerConfig, token?: string) {
  const url = new URL(cfg.url);
  if (url.search || url.hash)
    throw new Error("Use an endpoint without query parameters or fragments.");
  await validateDestination(url, AbortSignal.timeout(10000));
  const bearer =
    cfg.mode === "bearer" && token
      ? await symmetricEncrypt({
          key: credentialKey(user, cfg.id, cfg.url),
          data: token,
        })
      : null;
  await db
    .prepare(
      `INSERT INTO mcp_servers(user_id,id,name,url,mode,enabled,bearer,revision) VALUES(?,?,?,?,?,?,?,?)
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
    )
    .run();
}
export async function remove(user: string, id: string) {
  await db
    .prepare("DELETE FROM mcp_servers WHERE user_id=? AND id=?")
    .bind(user, id)
    .run();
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
