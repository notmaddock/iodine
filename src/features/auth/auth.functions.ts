import { readAuthSession } from "#/features/auth/auth.server";
import { createServerFn } from "@tanstack/react-start";
import {
  getRequest,
  appendResponseHeader,
  setResponseHeader,
} from "@tanstack/react-start/server";

export const getCurrentUser = createServerFn({ method: "GET" }).handler(
  async () => {
    setResponseHeader("Cache-Control", "private, no-store");
    const { headers, response: session } = await readAuthSession(getRequest());
    for (const cookie of headers.getSetCookie()) {
      appendResponseHeader("Set-Cookie", cookie);
    }
    if (!session) return null;

    const { id, name, email, image } = session.user;
    return { id, name, email, image };
  },
);
