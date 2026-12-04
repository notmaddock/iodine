import { AccountMenu } from "#/components/account-menu";
import { IodineLogo } from "#/components/iodine-logo";
import { SignInButton } from "#/components/sign-in-button";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarTrigger,
  useSidebar,
} from "#/components/ui/sidebar";
import type { ChatSummary } from "#/lib/chat-history";
import type { AuthControls } from "#/lib/use-auth";
import { SquarePenIcon } from "lucide-react";

export function ChatSidebar({
  auth,
  history,
  historyStatus,
  selectedId,
  pendingId,
  busy,
  onNewChat,
  onOpenChat,
}: {
  auth: AuthControls;
  history: ChatSummary[];
  historyStatus: "loading" | "ready" | "error";
  selectedId?: string;
  pendingId?: string;
  busy: boolean;
  onNewChat: () => void;
  onOpenChat: (id: string) => Promise<boolean>;
}) {
  const { isMobile, open, setOpenMobile } = useSidebar();

  return (
    <Sidebar
      role="complementary"
      aria-label="Chat sidebar"
      inert={!isMobile && !open}
    >
      <SidebarHeader className="gap-3 px-3 pt-3">
        <div className="flex h-10 items-center justify-between px-2">
          <IodineLogo />
          <SidebarTrigger className="md:hidden" />
        </div>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              className="font-medium"
              disabled={busy}
              onClick={() => {
                onNewChat();
                setOpenMobile(false);
              }}
            >
              <SquarePenIcon aria-hidden="true" />
              <span>New chat</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        {auth.isSignedIn && (
          <SidebarGroup className="px-3">
            <SidebarGroupLabel>Your chats</SidebarGroupLabel>
            {historyStatus === "loading" && history.length === 0 && (
              <p
                role="status"
                className="px-2 py-1 text-sm text-muted-foreground"
              >
                Loading chats…
              </p>
            )}
            {historyStatus === "ready" && history.length === 0 && (
              <p className="px-2 py-1 text-sm text-muted-foreground">
                No saved chats yet
              </p>
            )}
            <SidebarMenu>
              {history.map(({ id, title }) => (
                <SidebarMenuItem key={id}>
                  <SidebarMenuButton
                    isActive={selectedId === id}
                    aria-current={selectedId === id ? "true" : undefined}
                    title={title}
                    disabled={busy || pendingId === id}
                    aria-busy={pendingId === id || undefined}
                    onClick={async () => {
                      if (await onOpenChat(id)) setOpenMobile(false);
                    }}
                  >
                    <span
                      className={
                        pendingId === id
                          ? "shimmer motion-reduce:shimmer-none"
                          : undefined
                      }
                    >
                      {title}
                    </span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroup>
        )}
      </SidebarContent>
      <SidebarFooter className="border-t border-sidebar-border p-3">
        {auth.isSignedIn && auth.user ? (
          <AccountMenu
            user={auth.user}
            isPending={auth.isPending}
            onSignOut={auth.signOut}
          />
        ) : (
          <SignInButton auth={auth} />
        )}
      </SidebarFooter>
    </Sidebar>
  );
}
