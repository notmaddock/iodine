import { getCurrentUser } from "#/features/auth/auth.functions";
import { listChats } from "#/features/chat/chat-history.functions";
import { ChatWorkspace } from "#/features/chat/chat-workspace";
import { SidebarProvider } from "#/components/ui/sidebar";
import {
  useAuth,
  useSignInCallback,
  validateSignInSearch,
} from "#/features/auth/use-auth";
import { useSessionDraft } from "#/features/chat/use-session-draft";
import { createFileRoute, Outlet, useMatch } from "@tanstack/react-router";
import { useCallback } from "react";

const oauthDraftKey = "iodine:oauth-draft";
export const Route = createFileRoute("/_workspace")({
  validateSearch: validateSignInSearch,
  staleTime: Infinity,
  preloadStaleTime: Infinity,
  loader: {
    handler: async ({ abortController: { signal } }) => {
      const user = await getCurrentUser({ signal });
      if (!user) return { user, history: [] };
      try {
        const history = await listChats({ data: { userId: user.id }, signal });
        return { user, history };
      } catch (error) {
        if (signal.aborted) throw error;
        console.error("Couldn’t load chat history.", error);
        return { user, history: null };
      }
    },
  },
  component: Home,
});

function Home() {
  const { user, history } = Route.useLoaderData();
  const chatMatch = useMatch({
    from: "/_workspace/c/$chatId",
    shouldThrow: false,
  });
  const indexMatch = useMatch({ from: "/_workspace/", shouldThrow: false });
  const { signIn } = Route.useSearch();
  const navigate = Route.useNavigate();
  const clearSignInFailure = useCallback(() => {
    void navigate({ to: "/", search: {}, replace: true });
  }, [navigate]);
  useSignInCallback(signIn, clearSignInFailure);

  const { draft, setDraft, saveDraft } = useSessionDraft(oauthDraftKey);
  const auth = useAuth({
    user,
    callbackURL: "/",
    errorCallbackURL: "/?signIn=failed",
    beforeSignInRedirect: saveDraft,
  });

  return (
    <SidebarProvider className="h-svh overflow-hidden">
      <ChatWorkspace
        key={auth.user?.id ?? "guest"}
        auth={auth}
        initialHistory={history}
        savedChat={chatMatch?.loaderData}
        navigationId={chatMatch?.params.chatId}
        showChat={Boolean(indexMatch || chatMatch?.status === "success")}
        draft={draft}
        setDraft={setDraft}
      >
        <Outlet />
      </ChatWorkspace>
    </SidebarProvider>
  );
}
