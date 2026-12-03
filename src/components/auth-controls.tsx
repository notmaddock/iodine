import { Alert, AlertDescription, AlertTitle } from "#/components/ui/alert";
import { Avatar, AvatarFallback, AvatarImage } from "#/components/ui/avatar";
import { Button } from "#/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "#/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "#/components/ui/dropdown-menu";
import { useTheme } from "#/lib/theme";
import type { Theme } from "#/lib/theme";
import type { AuthControls, AuthUser } from "#/lib/use-auth";
import {
  LoaderCircleIcon,
  LogOutIcon,
  MonitorIcon,
  MoonIcon,
  SunIcon,
} from "lucide-react";
import { useEffect, useId, useRef } from "react";
import type { ReactNode } from "react";

const themeOptions = [
  { value: "system", label: "System", icon: MonitorIcon },
  { value: "light", label: "Light", icon: SunIcon },
  { value: "dark", label: "Dark", icon: MoonIcon },
] as const satisfies ReadonlyArray<{
  value: Theme;
  label: string;
  icon: typeof MonitorIcon;
}>;

function GoogleIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="size-4">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.55-.2-2.27H12v4.3h6.44a5.5 5.5 0 0 1-2.39 3.61v3h3.87c2.26-2.08 3.57-5.15 3.57-8.64Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.28v3.1A12 12 0 0 0 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.29a7.2 7.2 0 0 1 0-4.58V6.61H1.28a12 12 0 0 0 0 10.78l4-3.1Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.76c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.61l4 3.1C6.23 6.87 8.88 4.76 12 4.76Z"
      />
    </svg>
  );
}

function getInitials(name: string, email: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return email.trim().slice(0, 1).toUpperCase() || "?";
}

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

function AccountMenu({
  user,
  isPending,
  onSignOut,
}: {
  user: AuthUser;
  isPending: boolean;
  onSignOut: () => void;
}) {
  const { theme, setTheme } = useTheme();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <button
            type="button"
            aria-label="Account menu"
            className="rounded-full transition-opacity outline-none hover:opacity-90 focus-visible:ring-3 focus-visible:ring-ring/30"
          >
            <Avatar className="size-9">
              <AvatarImage
                src={user.image ?? undefined}
                alt={user.name || user.email}
                referrerPolicy="no-referrer"
              />
              <AvatarFallback className="text-xs font-medium">
                {getInitials(user.name, user.email)}
              </AvatarFallback>
            </Avatar>
          </button>
        }
      />
      <DropdownMenuContent align="end" sideOffset={8} className="w-56">
        <div className="px-2 py-1.5">
          {user.name && (
            <p className="truncate text-sm font-medium text-foreground">
              {user.name}
            </p>
          )}
          <p className="truncate text-xs text-muted-foreground">{user.email}</p>
        </div>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuLabel>Theme</DropdownMenuLabel>
          <DropdownMenuRadioGroup
            value={theme}
            onValueChange={(value) => setTheme(value as Theme)}
          >
            {themeOptions.map(({ value, label, icon: Icon }) => (
              <DropdownMenuRadioItem key={value} value={value}>
                <Icon />
                {label}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem disabled={isPending} onClick={onSignOut}>
          <LogOutIcon />
          Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function AccountControl({ auth }: { auth: AuthControls }) {
  if (auth.isSignedIn && auth.user) {
    return (
      <AccountMenu
        user={auth.user}
        isPending={auth.isPending}
        onSignOut={auth.signOut}
      />
    );
  }

  return <SignInButton auth={auth} />;
}

export function SignInGate({ children }: { children: ReactNode }) {
  const titleId = useId();
  const descriptionId = useId();
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    containerRef.current?.focus();
  }, []);

  return (
    <Alert
      className="flex w-full max-w-2xl flex-col gap-4 rounded-3xl px-6 py-5 shadow-sm outline-none animate-in fade-in-0 slide-in-from-bottom-2 duration-200 motion-reduce:animate-none sm:flex-row sm:items-center sm:justify-between"
      role="group"
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      tabIndex={-1}
      ref={containerRef}
    >
      <div className="grid gap-1">
        <AlertTitle id={titleId} className="text-base">
          Keep the conversation going
        </AlertTitle>
        <AlertDescription id={descriptionId}>
          Sign in to Iodine to continue.
        </AlertDescription>
      </div>
      <div className="shrink-0">{children}</div>
    </Alert>
  );
}
