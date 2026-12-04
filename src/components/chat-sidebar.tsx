import { ChatSidebarActions } from "#/components/chat-sidebar-actions";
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
import { Link } from "@tanstack/react-router";
import { SquarePenIcon } from "lucide-react";

export function ChatSidebar({
  auth,
  history,
  historyStatus,
  selectedId,
  pendingId,
  unsavedId,
  onRename,
  onDelete,
  busy,
  onNewChat,
}: {
  auth: AuthControls;
  history: ChatSummary[];
  historyStatus: "loading" | "ready" | "error";
  selectedId?: string;
  pendingId?: string;
  unsavedId?: string;
  onRename: (id: string, title: string) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  busy: boolean;
  onNewChat: () => void;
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
              render={
                <Link
                  to="/"
                  disabled={busy}
                  onClick={(event) => {
                    if (
                      busy ||
                      event.button !== 0 ||
                      event.defaultPrevented ||
                      event.metaKey ||
                      event.ctrlKey ||
                      event.shiftKey ||
                      event.altKey
                    )
                      return;
                    onNewChat();
                    setOpenMobile(false);
                  }}
                />
              }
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
                  <ChatSidebarActions
                    title={title}
                    disabled={busy || unsavedId === id}
                    onRename={(name) => onRename(id, name)}
                    onDelete={() => onDelete(id)}
                  >
                    <SidebarMenuButton
                      isActive={selectedId === id}
                      aria-current={selectedId === id ? "true" : undefined}
                      title={title}
                      aria-busy={pendingId === id || undefined}
                      render={
                        <Link
                          to="/c/$chatId"
                          params={{ chatId: id }}
                          disabled={busy || pendingId === id}
                          onClick={(event) => {
                            if (
                              busy ||
                              pendingId === id ||
                              event.button !== 0 ||
                              event.defaultPrevented ||
                              event.metaKey ||
                              event.ctrlKey ||
                              event.shiftKey ||
                              event.altKey
                            )
                              return;
                            setOpenMobile(false);
                          }}
                        />
                      }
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
                  </ChatSidebarActions>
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
