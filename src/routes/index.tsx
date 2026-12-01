import { Alert, AlertDescription, AlertTitle } from "#/components/ui/alert";
import { Bubble, BubbleContent } from "#/components/ui/bubble";
import { Button } from "#/components/ui/button";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupTextarea,
} from "#/components/ui/input-group";
import { Message, MessageContent } from "#/components/ui/message";
import { createFileRoute } from "@tanstack/react-router";
import { ArrowUp } from "lucide-react";
import { useState } from "react";

export const Route = createFileRoute("/")({ component: Home });

function Home() {
  const [draft, setDraft] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const prompt = draft.trim();

  return (
    <div className="grid min-h-svh grid-rows-[4rem_1fr_4rem]">
      <header className="flex items-center justify-between px-4 sm:px-6">
        <span className="font-heading text-xl font-semibold select-none">
          Iodine
        </span>
        <SignInButton />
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
            <Alert
              className="gap-1 px-5 py-4 outline-none"
              role="group"
              aria-labelledby="sign-in-gate"
              aria-describedby="sign-in-description"
              tabIndex={-1}
              ref={(element) => {
                element?.focus();
              }}
            >
              <AlertTitle id="sign-in-gate" className="text-base">
                Keep the conversation going
              </AlertTitle>
              <AlertDescription id="sign-in-description">
                Sign in to Iodine to get a reply and keep chatting.
              </AlertDescription>
              <div className="mt-3">
                <SignInButton />
              </div>
            </Alert>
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

function SignInButton() {
  return (
    <Button size="lg" className="rounded-full" disabled>
      Sign in
    </Button>
  );
}
