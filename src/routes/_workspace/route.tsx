import { getCurrentUser } from "#/lib/auth.functions";
import { listChats } from "#/lib/chat-history.functions";
import { ChatWorkspace } from "#/components/chat-workspace";
import { SidebarProvider } from "#/components/ui/sidebar";
import {
  useAuth,
  useSignInCallback,
  validateSignInSearch,
} from "#/lib/use-auth";
import { useSessionDraft } from "#/lib/use-session-draft";
import { createFileRoute, Outlet, useMatch } from "@tanstack/react-router";
import { useCallback } from "react";

const oauthDraftKey = "iodine:oauth-draft";
export const Route = createFileRoute("/_workspace")({
  validateSearch: validateSignInSearch,
  beforeLoad: async ({ abortController }) => ({
    user: await getCurrentUser({ signal: abortController.signal }),
  }),
  loader: {
    staleTime: 30_000,
    handler: async ({ context: { user }, abortController }) => {
      if (!user) return [];
      try {
        return await listChats({
          data: { userId: user.id },
          signal: abortController.signal,
        });
      } catch (error) {
        if (abortController.signal.aborted) throw error;
        console.error("Couldn’t load chat history.", error);
        return null;
      }
    },
  },
  component: Home,
});

function Home() {
  const { user } = Route.useRouteContext();
  const history = Route.useLoaderData();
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
