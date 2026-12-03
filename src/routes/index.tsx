import { AccountControl } from "#/components/auth-controls";
import { Chat } from "#/components/chat";
import { Button } from "#/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "#/components/ui/dropdown-menu";
import {
  useAuth,
  useSignInCallback,
  validateSignInSearch,
} from "#/lib/use-auth";
import { useSessionDraft } from "#/lib/use-session-draft";
import { createFileRoute } from "@tanstack/react-router";
import { Columns2Icon } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

const oauthDraftKey = "iodine:oauth-draft";
const chatWidthKey = "iodine:chat-width";
const chatWidths = [
  { label: "Reading", className: "max-w-2xl" },
  { label: "Workspace", className: "max-w-4xl" },
  { label: "Canvas", className: "max-w-none" },
] as const;
const defaultChatWidth = chatWidths[1];

export const Route = createFileRoute("/")({
  validateSearch: validateSignInSearch,
  component: Home,
});

function Home() {
  const [chatWidth, setChatWidth] =
    useState<(typeof chatWidths)[number]>(defaultChatWidth);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(chatWidthKey);
      setChatWidth(
        chatWidths.find(({ label }) => label === saved) ?? defaultChatWidth,
      );
    } catch {
      // Keep the default when storage is unavailable.
    }
  }, []);

  function changeChatWidth(value: unknown) {
    const width = chatWidths.find(({ label }) => label === value);
    if (!width) return;
    setChatWidth(width);
    try {
      localStorage.setItem(chatWidthKey, width.label);
    } catch {
      // The selected width still applies for this visit.
    }
  }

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
        <div className="flex items-center gap-2">
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button
                  variant="ghost"
                  size="icon"
                  className="text-muted-foreground"
                  aria-label={`Chat width, ${chatWidth.label}`}
                  title="Chat width"
                >
                  <Columns2Icon aria-hidden="true" />
                </Button>
              }
            />
            <DropdownMenuContent align="end">
              <DropdownMenuGroup>
                <DropdownMenuLabel>Chat width</DropdownMenuLabel>
                <DropdownMenuRadioGroup
                  value={chatWidth.label}
                  onValueChange={changeChatWidth}
                >
                  {chatWidths.map(({ label }) => (
                    <DropdownMenuRadioItem key={label} value={label}>
                      {label}
                    </DropdownMenuRadioItem>
                  ))}
                </DropdownMenuRadioGroup>
              </DropdownMenuGroup>
            </DropdownMenuContent>
          </DropdownMenu>
          <AccountControl auth={auth} />
        </div>
      </header>

      <Chat
        key={String(auth.isSignedIn)}
        auth={auth}
        draft={draft}
        setDraft={setDraft}
        widthClassName={chatWidth.className}
      />
    </div>
  );
}
