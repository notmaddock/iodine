import { ChatSidebarActions } from "#/features/chat/sidebar/chat-sidebar-actions";
import { AccountMenu } from "#/features/auth/account-menu";
import { IodineLogo } from "#/components/iodine-logo";
import { SignInButton } from "#/features/auth/sign-in-button";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "#/components/ui/accordion";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarTrigger,
  useSidebar,
} from "#/components/ui/sidebar";
import type { ChatSummary } from "#/features/chat/chat-history";
import type { AuthControls } from "#/features/auth/use-auth";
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
  onPin,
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
  onPin: (id: string, pinned: boolean) => Promise<void>;
  onRename: (id: string, title: string) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  busy: boolean;
  onNewChat: () => void;
}) {
  const { isMobile, open, setOpenMobile } = useSidebar();

  const pinned = history
    .filter((chat) => chat.pinnedAt !== null)
    .sort((a, b) => (b.pinnedAt ?? 0) - (a.pinnedAt ?? 0));
  const recent = history.filter((chat) => chat.pinnedAt === null);

  function renderChats(chats: ChatSummary[]) {
    return (
      <SidebarMenu>
        {chats.map(({ id, title, pinnedAt }) => (
          <SidebarMenuItem key={id}>
            <ChatSidebarActions
              title={title}
              pinned={pinnedAt !== null}
              onPin={() => onPin(id, pinnedAt === null)}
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
    );
  }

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
            <Accordion
              multiple
              defaultValue={["Pinned", "Recent"]}
              className="gap-1 rounded-none border-0 [&_[data-slot=accordion-content]]:px-0"
            >
              {(
                [
                  { label: "Pinned", chats: pinned },
                  { label: "Recent", chats: recent },
                ] as const
              ).map(({ label, chats }) =>
                label === "Pinned" && chats.length === 0 ? null : (
                  <AccordionItem
                    key={label}
                    value={label}
                    className="not-last:border-0 data-open:bg-transparent"
                  >
                    <AccordionTrigger className="h-8 items-center rounded-md px-2 py-0 text-xs text-sidebar-foreground/70 hover:bg-sidebar-accent hover:no-underline focus-visible:border-sidebar-ring">
                      {label}
                    </AccordionTrigger>
                    <AccordionContent className="pb-1 [&_a]:no-underline">
                      {chats.length > 0 && renderChats(chats)}
                      {label === "Recent" &&
                        chats.length === 0 &&
                        historyStatus === "loading" && (
                          <p
                            role="status"
                            className="px-2 py-1 text-sm text-muted-foreground"
                          >
                            Loading chats…
                          </p>
                        )}
                      {label === "Recent" &&
                        chats.length === 0 &&
                        historyStatus === "ready" && (
                          <p className="px-2 py-1 text-sm text-muted-foreground">
                            {history.length === 0
                              ? "No saved chats yet"
                              : "No recent chats"}
                          </p>
                        )}
                    </AccordionContent>
                  </AccordionItem>
                ),
              )}
            </Accordion>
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
