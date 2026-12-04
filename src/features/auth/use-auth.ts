import { authClient } from "#/features/auth/auth-client";
import { useEffect, useTransition } from "react";
import { toast } from "sonner";

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  image?: string | null;
}

export interface AuthControls {
  user: AuthUser | null;
  isSignedIn: boolean;
  isPending: boolean;
  signInWithGoogle: () => void;
  signOut: () => void;
}

export function useAuth({
  user,
  callbackURL,
  errorCallbackURL,
  beforeSignInRedirect,
}: {
  user: AuthUser | null;
  callbackURL: string;
  errorCallbackURL: string;
  beforeSignInRedirect?: () => void;
}): AuthControls {
  const [authPending, startAuthTransition] = useTransition();

  function signInWithGoogle() {
    startAuthTransition(async () => {
      try {
        const { data } = await authClient.signIn.social({
          provider: "google",
          callbackURL,
          errorCallbackURL,
          disableRedirect: true,
        });
        if (data?.url) {
          beforeSignInRedirect?.();
          window.location.assign(data.url);
          return;
        }
      } catch {
        // A network error uses the same retry path as an auth error
      }
      toast.error("Couldn’t start Google sign-in. Try again.");
    });
  }

  function signOut() {
    startAuthTransition(async () => {
      try {
        const { error } = await authClient.signOut();
        if (!error) {
          window.location.reload();
          return;
        }
      } catch {
        // A network error uses the same retry path as an auth error.
      }
      toast.error("Couldn’t sign out. Try again.");
    });
  }

  return {
    user,
    isSignedIn: Boolean(user),
    isPending: authPending,
    signInWithGoogle,
    signOut,
  };
}

export function validateSignInSearch(search: Record<string, unknown>): {
  signIn?: "failed";
} {
  return search.signIn === "failed" ? { signIn: "failed" } : {};
}

export function useSignInCallback(
  signIn: "failed" | undefined,
  clearFailure: () => void,
) {
  useEffect(() => {
    if (signIn === "failed") {
      toast.error("Sign-in didn’t complete. Try again.", {
        id: "sign-in-callback",
      });
      clearFailure();
    }
  }, [signIn, clearFailure]);
}
