import { getChat } from "#/features/chat/chat-history.functions";
import { chatId } from "#/features/chat/chat-history";
import {
  createFileRoute,
  notFound,
  redirect,
  useRouter,
} from "@tanstack/react-router";

export const Route = createFileRoute("/_workspace/c/$chatId")({
  beforeLoad: ({ params }) => {
    if (!chatId.safeParse(params.chatId).success) throw notFound();
  },
  preloadStaleTime: 10_000,
  loader: {
    staleReloadMode: "blocking",
    handler: async ({ params, abortController }) => {
      const result = await getChat({
        data: params.chatId,
        signal: abortController.signal,
      });
      if (result.status === "unauthorized") {
        throw redirect({ to: "/", reloadDocument: true });
      }
      if (result.status === "missing") throw notFound();
      return result.chat;
    },
  },
  component: () => null,
  notFoundComponent: () => (
    <p className="m-auto px-6 py-4 text-muted-foreground">
      This chat is no longer available.
    </p>
  ),
  errorComponent: ChatLoadError,
});

function ChatLoadError() {
  const router = useRouter();
  return (
    <div className="px-6 py-4">
      <p>Couldn’t open this chat.</p>
      <button
        type="button"
        className="underline"
        onClick={() => void router.invalidate()}
      >
        Try again
      </button>
    </div>
  );
}
