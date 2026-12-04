import { GoogleIcon } from "#/features/auth/google-icon";
import { Button } from "#/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "#/components/ui/dialog";
import type { AuthControls } from "#/features/auth/use-auth";
import { LoaderCircleIcon } from "lucide-react";

export function SignInButton({ auth }: { auth: AuthControls }) {
  const { isPending, signInWithGoogle } = auth;

  return (
    <Dialog>
      <DialogTrigger
        render={
          <Button
            type="button"
            size="lg"
            variant="default"
            className="rounded-full"
            disabled={isPending}
          >
            Sign in
          </Button>
        }
      />
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Sign in to Iodine</DialogTitle>
          <DialogDescription>
            Choose a sign-in method to continue.
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-2">
          <Button
            type="button"
            variant="outline"
            size="lg"
            className="w-full rounded-xl"
            disabled={isPending}
            onClick={signInWithGoogle}
          >
            {isPending ? (
              <LoaderCircleIcon className="animate-spin" />
            ) : (
              <GoogleIcon />
            )}
            Sign in with Google
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
