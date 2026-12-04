import "@tanstack/react-start/server-only";
import { env } from "cloudflare:workers";

export async function readGenerativeUiSetting(userId: string) {
  const enabled = await env.IODINE_DB.prepare(
    "SELECT enabled FROM generative_ui_settings WHERE user_id = ?",
  )
    .bind(userId)
    .first<number>("enabled");
  return enabled === 1;
}

export async function writeGenerativeUiSetting(
  userId: string,
  enabled: boolean,
) {
  await env.IODINE_DB.prepare(
    `INSERT INTO generative_ui_settings (user_id, enabled) VALUES (?, ?)
     ON CONFLICT (user_id) DO UPDATE SET enabled = excluded.enabled`,
  )
    .bind(userId, Number(enabled))
    .run();
  return enabled;
}
