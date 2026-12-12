import {
  deleteAllChats,
  deleteChat,
  renameChat,
  setChatPinned,
} from "#/features/chat/chat-history.functions";
import { IodineLogo } from "#/components/iodine-logo";
import { ChatSidebar } from "#/features/chat/sidebar/chat-sidebar";
import { Chat } from "#/features/chat/chat";
import { SidebarTrigger, useSidebar } from "#/components/ui/sidebar";
import { useRouter, useRouterState } from "@tanstack/react-router";
import type { ChatSummary, SavedChat } from "#/features/chat/chat-history";
import type { AuthControls } from "#/features/auth/use-auth";
import { cn } from "#/lib/utils";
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
import { Columns2Icon } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import type { ReactNode } from "react";
import { toast } from "sonner";

const chatWidthKey = "iodine:chat-width";
const chatWidths = [
  { label: "Reading", className: "max-w-2xl" },
  { label: "Workspace", className: "max-w-4xl" },
  { label: "Canvas", className: "max-w-none" },
] as const;
const defaultChatWidth = chatWidths[1];

export function ChatWorkspace({
  auth,
  initialHistory,
  savedChat,
  navigationId,
  showChat,
  children,
  draft,
  setDraft,
}: {
  auth: AuthControls;
  initialHistory: ChatSummary[] | null;
  savedChat?: SavedChat;
  navigationId?: string;
  showChat: boolean;
  children: ReactNode;
  draft: string;
  setDraft: (value: string) => void;
}) {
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

  const router = useRouter();
  const [retryingHistory, setRetryingHistory] = useState(false);
  const [savedSummaries, setSavedSummaries] = useState<ChatSummary[]>([]);
  const [deletedIds, setDeletedIds] = useState(() => new Set<string>());
  const [pendingChat, setPendingChat] = useState<
    ChatSummary & { naming: boolean }
  >();
  const summariesById = new Map(
    (initialHistory ?? []).map((chat) => [chat.id, chat]),
  );
  for (const chat of savedSummaries) {
    const loaded = summariesById.get(chat.id);
    if (!loaded || chat.updatedAt >= loaded.updatedAt) {
      summariesById.set(chat.id, chat);
    }
  }
  const pending =
    pendingChat && !summariesById.has(pendingChat.id) ? pendingChat : undefined;
  const history = [...summariesById.values(), ...(pending ? [pending] : [])]
    .filter(({ id }) => !deletedIds.has(id))
    .sort((a, b) => b.updatedAt - a.updatedAt);
  const historyStatus = retryingHistory
    ? "loading"
    : initialHistory
      ? "ready"
      : "error";
  const [draftId, setDraftId] = useState(() => crypto.randomUUID());
  const [savedDraft, setSavedDraft] = useState<{ id: string; value: string }>();
  const selectedId = navigationId ?? pending?.id;
  const activeTitle = selectedId
    ? history.find(({ id }) => id === selectedId)?.title
    : undefined;
  const opening = useRouterState({ select: (state) => state.isLoading });
  const threadId = savedChat?.id ?? draftId;
  const [busyThreadId, setBusyThreadId] = useState<string>();
  const busy = busyThreadId === threadId || auth.isPending;
  const onBusyChange = useCallback(
    (chatBusy: boolean) => {
      setBusyThreadId(chatBusy ? threadId : undefined);
    },
    [threadId],
  );
  useEffect(() => {
    if (navigationId === draftId) setDraftId(crypto.randomUUID());
  }, [navigationId, draftId]);
  const { isMobile, open } = useSidebar();

  const retryHistory = useCallback(async () => {
    setRetryingHistory(true);
    try {
      await router.invalidate({ sync: true });
    } catch {
      toast.error("Couldn’t load chat history.", { id: "chat-history" });
    } finally {
      setRetryingHistory(false);
    }
  }, [router]);

  useEffect(() => {
    if (!auth.isSignedIn || historyStatus !== "error") return;
    const id = toast.error("Couldn’t load chat history.", {
      id: "chat-history",
      action: { label: "Retry", onClick: () => void retryHistory() },
    });
    return () => {
      toast.dismiss(id);
    };
  }, [auth.isSignedIn, historyStatus, retryHistory]);

  const clearPendingChat = useCallback(() => setPendingChat(undefined), []);

  const updateSummary = useCallback((summary: ChatSummary) => {
    setSavedSummaries((current) => [
      summary,
      ...current.filter(({ id }) => id !== summary.id),
    ]);
  }, []);

  const onSaved = useCallback(
    (summary: ChatSummary) => {
      setPendingChat(undefined);
      updateSummary(summary);
      if (summary.id === draftId && !navigationId) {
        void router.navigate({
          to: "/c/$chatId",
          params: { chatId: summary.id },
          replace: true,
        });
      }
    },
    [draftId, navigationId, router, updateSummary],
  );

  async function renameSavedChat(id: string, title: string) {
    if (!auth.user) throw new Error("Sign in to rename a chat.");
    const summary = await renameChat({
      data: { id, title, userId: auth.user.id },
    });
    if (!summary) throw new Error("Chat unavailable.");
    updateSummary(summary);
  }

  async function pinSavedChat(id: string, pinned: boolean) {
    if (!auth.user) throw new Error("Sign in to pin a chat.");
    const summary = await setChatPinned({
      data: { id, pinned, userId: auth.user.id },
    });
    if (!summary) throw new Error("Chat unavailable.");
    updateSummary(summary);
  }

  async function deleteSavedChat(id: string) {
    if (!auth.user) throw new Error("Sign in to delete a chat.");
    if (!(await deleteChat({ data: { id, userId: auth.user.id } }))) {
      throw new Error("Chat unavailable.");
    }

    setDeletedIds((current) => new Set(current).add(id));
    setSavedSummaries((current) => current.filter((chat) => chat.id !== id));
    if (navigationId === id) {
      setSavedDraft(undefined);
      await router.navigate({ to: "/", replace: true });
    }
    router.clearCache({
      filter: (match) =>
        match.routeId === "/_workspace/c/$chatId" && match.params.chatId === id,
    });
  }

  async function deleteAllSavedChats() {
    if (!auth.user || busy || pending || opening || historyStatus !== "ready") {
      throw new Error("Chat history unavailable.");
    }
    if (!(await deleteAllChats({ data: { userId: auth.user.id } }))) {
      throw new Error("Chat history unavailable.");
    }

    setDeletedIds(new Set(summariesById.keys()));
    setSavedSummaries([]);
    setSavedDraft(undefined);
    if (navigationId) await router.navigate({ to: "/", replace: true });
    router.clearCache({
      filter: (match) => match.routeId === "/_workspace/c/$chatId",
    });
  }

  return (
    <>
      <ChatSidebar
        auth={auth}
        history={history}
        historyStatus={historyStatus}
        selectedId={pending?.id ?? selectedId}
        pendingId={pending?.naming ? pending.id : undefined}
        unsavedId={pending?.id}
        onRename={renameSavedChat}
        onPin={pinSavedChat}
        onDelete={deleteSavedChat}
        onDeleteAll={opening ? undefined : deleteAllSavedChats}
        busy={busy}
        onNewChat={() => {
          setDraft("");
          setSavedDraft(undefined);
          setDraftId(crypto.randomUUID());
          setPendingChat(undefined);
        }}
      />
      <div className="grid min-w-0 flex-1 grid-rows-[4rem_minmax(0,1fr)]">
        <header className="flex items-center justify-between px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-2">
            <SidebarTrigger className="shrink-0" />
            {activeTitle ? (
              <h1
                className={cn(
                  "truncate text-sm font-medium",
                  pending?.id === selectedId &&
                    pending?.naming &&
                    "shimmer motion-reduce:shimmer-none",
                )}
                title={activeTitle}
                aria-busy={pending?.id === selectedId && pending?.naming}
              >
                {activeTitle}
              </h1>
            ) : (
              (isMobile || !open) && <IodineLogo />
            )}
          </div>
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
          </div>
        </header>

        {showChat && (
          <Chat
            key={threadId}
            threadId={threadId}
            savedChat={savedChat}
            onSaved={onSaved}
            onPreview={(chat, naming) => {
              setPendingChat({ ...chat, naming });
            }}
            onTitle={(title) => {
              setPendingChat((chat) =>
                chat
                  ? { ...chat, title: title ?? chat.title, naming: false }
                  : chat,
              );
            }}
            onSaveFailed={clearPendingChat}
            onBusyChange={onBusyChange}
            opening={opening}
            auth={auth}
            draft={
              savedChat
                ? savedDraft?.id === savedChat.id
                  ? savedDraft.value
                  : ""
                : draft
            }
            setDraft={
              savedChat
                ? (value) => setSavedDraft({ id: savedChat.id, value })
                : setDraft
            }
            widthClassName={chatWidth.className}
          />
        )}
        {children}
      </div>
    </>
  );
}
