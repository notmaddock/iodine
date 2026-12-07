import { getAuthSession } from "#/features/auth/auth.server";
import { readPreferences, writePreference } from "./preferences.server";
import { createServerFn } from "@tanstack/react-start";
import { getRequest, setResponseHeader } from "@tanstack/react-start/server";
import { z } from "zod";

async function requireSettingsUser(userId: string) {
  setResponseHeader("Cache-Control", "private, no-store");
  const session = await getAuthSession(getRequest());
  if (session?.user.id !== userId)
    throw new Error("Your session changed. Sign in again.");
}

export const getAccountSettings = createServerFn({ method: "GET" })
  .validator(z.object({ userId: z.string().min(1) }))
  .handler(async ({ data }) => {
    await requireSettingsUser(data.userId);
    return readPreferences(data.userId);
  });
export const savePreference = createServerFn({ method: "POST" })
  .validator(
    z.object({
      userId: z.string().min(1),
      setting: z.enum(["generativeUi", "directOpening"]),
      enabled: z.boolean(),
    }),
  )
  .handler(async ({ data }) => {
    await requireSettingsUser(data.userId);
    await writePreference(data.userId, data.setting, data.enabled);
  });
