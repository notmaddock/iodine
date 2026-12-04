import { getChat } from "#/lib/chat-history.functions";
import { chatId } from "#/lib/chat-history";
import {
  createFileRoute,
  notFound,
  redirect,
  useRouter,
} from "@tanstack/react-router";

export const Route = createFileRoute("/_workspace/c/$chatId")({
  beforeLoad: ({ context: { user }, params }) => {
    if (!user) throw redirect({ to: "/" });
    if (!chatId.safeParse(params.chatId).success) throw notFound();
    return { user };
  },
  loader: {
    staleReloadMode: "blocking",
    handler: async ({ context: { user }, params, abortController }) => {
      const chat = await getChat({
        data: { id: params.chatId, userId: user.id },
        signal: abortController.signal,
      });
      if (!chat) throw notFound();
      return chat;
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
