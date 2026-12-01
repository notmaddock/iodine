import { AuthButton, SignInGate } from "#/components/auth-controls";
import { Alert, AlertTitle } from "#/components/ui/alert";
import { Bubble, BubbleContent } from "#/components/ui/bubble";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupTextarea,
} from "#/components/ui/input-group";
import { Message, MessageContent } from "#/components/ui/message";
import {
  useAuth,
  useGoogleSignInCallback,
  validateGoogleSignInSearch,
} from "#/lib/use-auth";
import { useSessionDraft } from "#/lib/use-session-draft";
import { createFileRoute } from "@tanstack/react-router";
import { ArrowUp } from "lucide-react";
import { useCallback, useState } from "react";

const oauthDraftKey = "iodine:oauth-draft";

export const Route = createFileRoute("/")({
  validateSearch: validateGoogleSignInSearch,
  component: Home,
});

function Home() {
  const { signIn } = Route.useSearch();
  const navigate = Route.useNavigate();
  const clearSignInFailure = useCallback(() => {
    void navigate({ search: {}, replace: true });
  }, [navigate]);
  useGoogleSignInCallback(signIn, clearSignInFailure);

  const { draft, setDraft, saveDraft } = useSessionDraft(oauthDraftKey);
  const auth = useAuth({
    callbackURL: "/",
    errorCallbackURL: "/?signIn=failed",
    beforeSignInRedirect: saveDraft,
  });
  const [submitted, setSubmitted] = useState(false);
  const prompt = draft.trim();

  return (
    <div className="grid min-h-svh grid-rows-[4rem_1fr_4rem]">
      <header className="flex items-center justify-between px-4 sm:px-6">
        <span className="font-heading text-xl font-semibold select-none">
          Iodine
        </span>
        <AuthButton auth={auth} />
      </header>

      <main className="grid place-items-center px-4 py-6">
        {submitted ? (
          <div className="grid w-full min-w-0 max-w-2xl gap-4">
            <Message align="end">
              <MessageContent>
                <Bubble align="end" variant="secondary">
                  <BubbleContent className="whitespace-pre-wrap">
                    {prompt}
                  </BubbleContent>
                </Bubble>
              </MessageContent>
            </Message>
            {auth.isSignedIn ? (
              <Alert>
                <AlertTitle>TODO</AlertTitle>
              </Alert>
            ) : (
              <SignInGate>
                <AuthButton auth={auth} />
              </SignInGate>
            )}
          </div>
        ) : (
          <form
            className="w-full min-w-0 max-w-2xl"
            onSubmit={(event) => {
              event.preventDefault();
              if (prompt) setSubmitted(true);
            }}
          >
            <h1 className="mb-6 text-center text-3xl font-semibold tracking-tight">
              What can I help with?
            </h1>
            <InputGroup className="rounded-3xl border-border bg-card shadow-sm">
              <InputGroupTextarea
                aria-label="Prompt"
                placeholder="Ask anything"
                autoFocus
                rows={1}
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                onKeyDown={(event) => {
                  if (
                    event.key === "Enter" &&
                    !event.shiftKey &&
                    !event.nativeEvent.isComposing
                  ) {
                    event.preventDefault();
                    event.currentTarget.form?.requestSubmit();
                  }
                }}
                className="max-h-48 min-h-0 px-4 py-3 text-base md:text-base"
              />
              <InputGroupAddon align="block-end" className="justify-end px-3">
                <InputGroupButton
                  type="submit"
                  variant="default"
                  size="icon-sm"
                  className="rounded-full"
                  aria-label="Send message"
                  disabled={!prompt}
                >
                  <ArrowUp aria-hidden="true" />
                </InputGroupButton>
              </InputGroupAddon>
            </InputGroup>
          </form>
        )}
      </main>
    </div>
  );
}
