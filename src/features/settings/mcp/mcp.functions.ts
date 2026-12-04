import { createServerFn } from "@tanstack/react-start";
import { getRequest, setResponseHeader } from "@tanstack/react-start/server";
import { getAuthSession } from "#/features/auth/auth.server";
import { z } from "zod";
import { config } from "./contracts";
import { list, save, remove, setWolframEnabled } from "./settings.server";
import { connect } from "./connection.server";

async function user() {
  setResponseHeader("Cache-Control", "private, no-store");
  const session = await getAuthSession(getRequest());
  if (!session) throw new Error("Sign in to manage MCP servers.");
  return session.user.id;
}
export const listServers = createServerFn({ method: "GET" }).handler(async () =>
  list(await user()),
);
export const toggleWolfram = createServerFn({ method: "POST" })
  .validator(z.boolean())
  .handler(async ({ data }) => setWolframEnabled(await user(), data));
export const saveServer = createServerFn({ method: "POST" })
  .validator(
    config.extend({
      token: z
        .string()
        .trim()
        .min(1)
        .max(8192)
        .regex(/^[!-~]+$/)
        .optional(),
    }),
  )
  .handler(async ({ data }) => save(await user(), data, data.token));
export const removeServer = createServerFn({ method: "POST" })
  .validator(z.uuid())
  .handler(async ({ data }) => remove(await user(), data));
export const connectServer = createServerFn({ method: "POST" })
  .validator(z.uuid())
  .handler(async ({ data }) => connect(await user(), data));
