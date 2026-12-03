import { ChatWorkspace } from "#/components/chat-workspace";
import { SidebarProvider } from "#/components/ui/sidebar";
import {
  useAuth,
  useSignInCallback,
  validateSignInSearch,
} from "#/lib/use-auth";
import { useSessionDraft } from "#/lib/use-session-draft";
import { createFileRoute } from "@tanstack/react-router";
import { useCallback } from "react";

const oauthDraftKey = "iodine:oauth-draft";
export const Route = createFileRoute("/")({
  validateSearch: validateSignInSearch,
  component: Home,
});

function Home() {
  const { signIn } = Route.useSearch();
  const navigate = Route.useNavigate();
  const clearSignInFailure = useCallback(() => {
    void navigate({ search: {}, replace: true });
  }, [navigate]);
  useSignInCallback(signIn, clearSignInFailure);

  const { draft, setDraft, saveDraft } = useSessionDraft(oauthDraftKey);
  const auth = useAuth({
    callbackURL: "/",
    errorCallbackURL: "/?signIn=failed",
    beforeSignInRedirect: saveDraft,
  });

  return (
    <SidebarProvider className="h-svh overflow-hidden">
      <ChatWorkspace
        key={auth.user?.id ?? "guest"}
        auth={auth}
        draft={draft}
        setDraft={setDraft}
      />
    </SidebarProvider>
  );
}
