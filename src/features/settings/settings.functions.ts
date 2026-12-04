import { getAuthSession } from "#/features/auth/auth.server";
import {
  readGenerativeUiSetting,
  writeGenerativeUiSetting,
} from "#/features/settings/generative-ui/settings.server";
import { searchProvider } from "#/features/settings/web-search/contracts";
import {
  publicSearchSettings,
  readSearchSettings,
  writeSearchSettings,
} from "#/features/settings/web-search/settings.server";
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
    const [search, generativeUi] = await Promise.all([
      readSearchSettings(data.userId),
      readGenerativeUiSetting(data.userId),
    ]);
    return { webSearch: publicSearchSettings(search), generativeUi };
  });

export const saveGenerativeUiSetting = createServerFn({ method: "POST" })
  .validator(z.object({ userId: z.string().min(1), enabled: z.boolean() }))
  .handler(async ({ data }) => {
    await requireSettingsUser(data.userId);
    return writeGenerativeUiSetting(data.userId, data.enabled);
  });

const key = z
  .string()
  .trim()
  .min(1)
  .max(512)
  .regex(/^[\x21-\x7E]+$/)
  .nullable()
  .optional();

export const saveWebSearchSettings = createServerFn({ method: "POST" })
  .validator(
    z.object({
      userId: z.string().min(1),
      enabled: z.boolean().optional(),
      provider: searchProvider.optional(),
      allowDirectOpening: z.boolean().optional(),
      keys: z.object({ langsearch: key, tavily: key }),
    }),
  )
  .handler(async ({ data }) => {
    await requireSettingsUser(data.userId);
    return writeSearchSettings(
      data.userId,
      data.enabled,
      data.provider,
      data.keys,
      data.allowDirectOpening,
    );
  });
