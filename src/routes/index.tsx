import { AccountControl } from "#/components/auth-controls";
import { Chat } from "#/components/chat";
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
    <div className="grid h-svh grid-rows-[4rem_minmax(0,1fr)]">
      <header className="flex items-center justify-between px-4 sm:px-6">
        <span className="font-heading text-xl font-semibold select-none">
          Iodine
        </span>
        <AccountControl auth={auth} />
      </header>

      <Chat
        key={String(auth.isSignedIn)}
        auth={auth}
        draft={draft}
        setDraft={setDraft}
      />
    </div>
  );
}
