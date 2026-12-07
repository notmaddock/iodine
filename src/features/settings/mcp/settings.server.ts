import { discovery } from "./discovery-settings";
import "@tanstack/react-start/server-only";
import { symmetricEncrypt } from "better-auth/crypto";
import { env as bindings } from "cloudflare:workers";
import { env } from "#/env";
import { catalog } from "./catalog";
import type { ProviderId } from "./catalog";

const db = bindings.IODINE_DB;
export type ServerRow = {
  id: ProviderId;
  user_id: string;
  revision: string;
  bearer: string | null;
  registration: string | null;
  tokens: string | null;
  discovery: string | null;
  verifier: string | null;
  tools_json: string | null;
  tools_expires: number | null;
};
export function credentialKey(user: string, id: ProviderId) {
  return JSON.stringify([env.BETTER_AUTH_SECRET, "mcp", user, id]);
}
export async function list(user: string) {
  const { results } = await db
    .prepare(
      "SELECT id,enabled,tokens IS NOT NULL AS authorized,bearer IS NOT NULL AS hasBearer FROM mcp_servers WHERE user_id=?",
    )
    .bind(user)
    .all<{
      id: ProviderId;
      enabled: number;
      authorized: number;
      hasBearer: number;
    }>();
  return results;
}
export async function save(
  user: string,
  id: ProviderId,
  enabled: boolean,
  token?: string,
  canvas?: { accessKey: string; token: string },
) {
  const mode = catalog[id].mode;
  const credential =
    mode === "canvas" && canvas
      ? JSON.stringify(canvas)
      : mode === "bearer"
        ? token
        : undefined;
  const bearer = credential
    ? await symmetricEncrypt({ key: credentialKey(user, id), data: credential })
    : null;
  const result = await db
    .prepare(
      `INSERT INTO mcp_servers(user_id,id,enabled,bearer,revision)
    SELECT ?1,?2,?3,?4,?5 WHERE ?6=0 OR ?4 IS NOT NULL OR EXISTS
    (SELECT 1 FROM mcp_servers WHERE user_id=?1 AND id=?2 AND bearer IS NOT NULL)
    ON CONFLICT(user_id,id) DO UPDATE SET enabled=excluded.enabled,bearer=COALESCE(excluded.bearer,bearer),revision=excluded.revision,tools_json=NULL,tools_expires=NULL,state=NULL,verifier=NULL`,
    )
    .bind(
      user,
      id,
      Number(enabled),
      bearer,
      crypto.randomUUID(),
      Number(enabled && (mode === "bearer" || mode === "canvas")),
    )
    .run();
  if (!result.meta.changes)
    throw new Error(
      mode === "canvas"
        ? "Enter the MCP access key and Canvas token."
        : "Enter an API key first.",
    );
}
export async function enabledServers(user: string) {
  const { results } = await db
    .prepare("SELECT * FROM mcp_servers WHERE user_id=? AND enabled=1")
    .bind(user)
    .all<ServerRow>();
  return results.filter(
    (row) =>
      Object.hasOwn(catalog, row.id) &&
      (catalog[row.id].mode !== "oauth" || row.tokens),
  );
}

export async function cacheTools(row: ServerRow, schemas: string | null) {
  await db
    .prepare(
      "UPDATE mcp_servers SET tools_json=?,tools_expires=unixepoch()+? WHERE user_id=? AND id=? AND revision=?",
    )
    .bind(schemas, discovery.cacheSeconds, row.user_id, row.id, row.revision)
    .run();
}
