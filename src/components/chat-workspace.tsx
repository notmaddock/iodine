import { IodineLogo } from "#/components/iodine-logo";
import { ChatSidebar } from "#/components/chat-sidebar";
import { Chat } from "#/components/chat";
import { SidebarTrigger, useSidebar } from "#/components/ui/sidebar";
import { readChatHistory } from "#/lib/chat-history";
import type { ChatSummary, SavedChat } from "#/lib/chat-history";
import type { AuthControls } from "#/lib/use-auth";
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
  draft,
  setDraft,
}: {
  auth: AuthControls;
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

  const [history, setHistory] = useState<ChatSummary[]>([]);
  const [historyStatus, setHistoryStatus] = useState<
    "loading" | "ready" | "error"
  >("loading");
  const [historyAttempt, setHistoryAttempt] = useState(0);
  const [active, setActive] = useState<{ key: number; savedChat?: SavedChat }>({
    key: 0,
  });
  const [selectedId, setSelectedId] = useState<string>();
  const [opening, setOpening] = useState(false);
  const [chatBusy, setChatBusy] = useState(false);
  const busy = opening || chatBusy;
  const { isMobile, open } = useSidebar();

  useEffect(() => {
    if (!auth.isSignedIn) return;
    const controller = new AbortController();
    void readChatHistory<ChatSummary[]>("/api/chat-history", controller.signal)
      .then((loaded) => {
        if (controller.signal.aborted) return;
        setHistory((current) => {
          const existing = new Set(current.map(({ id }) => id));
          return [
            ...current,
            ...loaded.filter(({ id }) => !existing.has(id)),
          ].sort((a, b) => b.updatedAt - a.updatedAt);
        });
        setHistoryStatus("ready");
      })
      .catch(() => {
        if (!controller.signal.aborted) setHistoryStatus("error");
      });
    return () => controller.abort();
  }, [auth.isSignedIn, historyAttempt]);

  const onSaved = useCallback((summary: ChatSummary) => {
    setSelectedId(summary.id);
    setHistory((current) => [
      summary,
      ...current.filter(({ id }) => id !== summary.id),
    ]);
  }, []);

  async function openChat(id: string) {
    if (busy) return false;
    setOpening(true);
    try {
      const savedChat = await readChatHistory<SavedChat>(
        `/api/chat-history?id=${encodeURIComponent(id)}`,
      );
      setDraft("");
      setActive(({ key }) => ({ key: key + 1, savedChat }));
      setSelectedId(id);
      return true;
    } catch {
      toast.error("Couldn’t open this chat. Try again.");
      return false;
    } finally {
      setOpening(false);
    }
  }

  return (
    <>
      <ChatSidebar
        auth={auth}
        history={history}
        historyStatus={historyStatus}
        selectedId={selectedId}
        busy={busy}
        onNewChat={() => {
          setDraft("");
          setActive(({ key }) => ({ key: key + 1 }));
          setSelectedId(undefined);
        }}
        onOpenChat={openChat}
        onRetryHistory={() => {
          setHistoryStatus("loading");
          setHistoryAttempt(historyAttempt + 1);
        }}
      />
      <div className="grid min-w-0 flex-1 grid-rows-[4rem_minmax(0,1fr)]">
        <header className="flex items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-2">
            <SidebarTrigger />
            {(isMobile || !open) && <IodineLogo />}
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

        <Chat
          key={active.key}
          savedChat={active.savedChat}
          onSaved={onSaved}
          onBusyChange={setChatBusy}
          opening={opening}
          auth={auth}
          draft={draft}
          setDraft={setDraft}
          widthClassName={chatWidth.className}
        />
      </div>
    </>
  );
}
