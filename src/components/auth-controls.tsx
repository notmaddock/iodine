import { Alert, AlertDescription, AlertTitle } from "#/components/ui/alert";
import { Button } from "#/components/ui/button";
import type { AuthControls } from "#/lib/use-auth";
import { useId } from "react";
import type { ReactNode } from "react";

export function AuthButton({ auth }: { auth: AuthControls }) {
  const { isSignedIn, isPending, signInWithGoogle, signOut } = auth;

  return (
    <Button
      type="button"
      size="lg"
      variant={isSignedIn ? "outline" : "default"}
      className="rounded-full"
      disabled={isPending}
      onClick={isSignedIn ? signOut : signInWithGoogle}
    >
      {isSignedIn ? "Sign out" : "Sign in with Google"}
    </Button>
  );
}

export function SignInGate({ children }: { children: ReactNode }) {
  const titleId = useId();
  const descriptionId = useId();

  return (
    <Alert
      className="gap-1 px-5 py-4 outline-none"
      role="group"
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      tabIndex={-1}
      ref={(element) => {
        element?.focus();
      }}
    >
      <AlertTitle id={titleId} className="text-base">
        Keep the conversation going
      </AlertTitle>
      <AlertDescription id={descriptionId}>
        Sign in to Iodine to continue.
      </AlertDescription>
      <div className="mt-3">{children}</div>
    </Alert>
  );
}
