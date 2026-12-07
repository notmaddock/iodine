import { createServerFn } from "@tanstack/react-start";
import { getRequest, setResponseHeader } from "@tanstack/react-start/server";
import { getAuthSession } from "#/features/auth/auth.server";
import { z } from "zod";
import { providerId } from "./catalog";
import { list, save } from "./settings.server";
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
const credential = z
  .string()
  .trim()
  .min(1)
  .max(8192)
  .regex(/^[!-~]+$/);
export const saveServer = createServerFn({ method: "POST" })
  .validator(
    z.object({
      id: providerId,
      enabled: z.boolean(),
      token: credential.optional(),
      canvas: z.object({ accessKey: credential, token: credential }).optional(),
    }),
  )
  .handler(async ({ data }) =>
    save(await user(), data.id, data.enabled, data.token, data.canvas),
  );
export const connectServer = createServerFn({ method: "POST" })
  .validator(providerId)
  .handler(async ({ data }) => connect(await user(), data));
