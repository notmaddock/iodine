import { Avatar, AvatarFallback, AvatarImage } from "#/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "#/components/ui/dropdown-menu";
import type { ChatManagement } from "#/features/settings/chats-section";
import { SettingsDialog } from "#/features/settings/settings-dialog";
import { useState } from "react";
import type { AuthUser } from "#/features/auth/use-auth";
import { ChevronsUpDownIcon, LogOutIcon, SettingsIcon } from "lucide-react";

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

export function AccountMenu({
  user,
  chats,
  isPending,
  onSignOut,
}: {
  user: AuthUser;
  chats: ChatManagement;
  isPending: boolean;
  onSignOut: () => void;
}) {
  const [settingsOpen, setSettingsOpen] = useState(false);

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <button
              type="button"
              aria-label="Account menu"
              className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left outline-none hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-sidebar-ring"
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
              <span className="min-w-0 flex-1 truncate text-sm font-medium">
                {user.name || user.email}
              </span>
              <ChevronsUpDownIcon
                aria-hidden="true"
                className="size-4 shrink-0 text-muted-foreground"
              />
            </button>
          }
        />
        <DropdownMenuContent
          side="top"
          align="start"
          sideOffset={8}
          className="w-56"
        >
          <div className="px-2 py-1.5">
            {user.name && (
              <p className="truncate text-sm font-medium text-foreground">
                {user.name}
              </p>
            )}
            <p className="truncate text-xs text-muted-foreground">
              {user.email}
            </p>
          </div>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={() => setSettingsOpen(true)}>
            <SettingsIcon />
            Settings
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem disabled={isPending} onClick={onSignOut}>
            <LogOutIcon />
            Sign out
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <SettingsDialog
        key={user.id}
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
        userId={user.id}
        chats={chats}
      />
    </>
  );
}
