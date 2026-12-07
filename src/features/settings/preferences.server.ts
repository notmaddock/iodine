import "@tanstack/react-start/server-only";
import { env } from "cloudflare:workers";

export async function readPreferences(user: string) {
  const row = await env.IODINE_DB.prepare(
    "SELECT generativeUi,directOpening FROM chat_preferences WHERE user_id=?",
  )
    .bind(user)
    .first<{ generativeUi: number; directOpening: number }>();
  return {
    generativeUi: !!row?.generativeUi,
    directOpening: !!row?.directOpening,
  };
}
export async function writePreference(
  user: string,
  setting: "generativeUi" | "directOpening",
  enabled: boolean,
) {
  await env.IODINE_DB.prepare(
    `INSERT INTO chat_preferences(user_id,generativeUi,directOpening) VALUES(?,?,?)
 ON CONFLICT(user_id) DO UPDATE SET ${setting}=excluded.${setting}`,
  )
    .bind(
      user,
      Number(setting === "generativeUi" && enabled),
      Number(setting === "directOpening" && enabled),
    )
    .run();
}
