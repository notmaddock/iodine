import { Button } from "#/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "#/components/ui/dialog";
import {
  GlobeIcon,
  MessagesSquareIcon,
  PaletteIcon,
  PlugIcon,
  PanelsTopLeftIcon,
  XIcon,
} from "lucide-react";
import { useId, useState } from "react";
import { AppearanceSection } from "./appearance/appearance-section";
import { AccountSection } from "./account-section";
import { useAccountSettings } from "./use-account-settings";
import { McpSection } from "./mcp/mcp-section";

import { ChatsSection } from "./chats-section";
import type { ChatManagement } from "./chats-section";

const sections = [
  {
    id: "appearance",
    label: "Appearance",
    icon: PaletteIcon,
    Panel: AppearanceSection,
  },
  {
    id: "chats",
    label: "Chats",
    icon: MessagesSquareIcon,
    Panel: ChatsSection,
  },
  {
    id: "direct-opening",
    label: "Opening links",
    icon: GlobeIcon,
    setting: "directOpening",
  },
  {
    id: "mcp",
    label: "MCP",
    icon: PlugIcon,
    Panel: McpSection,
  },
  {
    id: "generative-ui",
    label: "Generative UI",
    icon: PanelsTopLeftIcon,
    setting: "generativeUi",
  },
] as const;

export function SettingsDialog({
  open,
  onOpenChange,
  userId,
  chats,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  userId: string;
  chats: ChatManagement;
}) {
  const [section, setSection] =
    useState<(typeof sections)[number]["id"]>("appearance");
  const id = useId();
  const account = useAccountSettings(userId, open);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        keepMounted
        className="h-[min(42rem,calc(100dvh-2rem))] grid-rows-[auto_minmax(0,1fr)] gap-0 overflow-hidden p-0 sm:max-w-4xl"
      >
        <DialogHeader className="flex-row items-center justify-between gap-4 border-b px-5 py-3 sm:px-6">
          <DialogTitle>Settings</DialogTitle>
          <DialogDescription className="sr-only">
            Manage appearance, chat history, and tools.
          </DialogDescription>
          <DialogClose
            render={
              <Button variant="ghost" size="icon" aria-label="Close settings" />
            }
          >
            <XIcon aria-hidden="true" />
          </DialogClose>
        </DialogHeader>
        <div className="grid min-h-0 grid-rows-[auto_minmax(0,1fr)] sm:grid-cols-[12rem_minmax(0,1fr)] sm:grid-rows-1">
          <nav
            aria-label="Settings sections"
            className="flex flex-wrap gap-1 border-b bg-muted/30 p-2 sm:flex-col sm:border-r sm:border-b-0 sm:p-3"
          >
            {sections.map(({ id: value, label, icon: Icon }) => (
              <Button
                key={value}
                type="button"
                variant={section === value ? "secondary" : "ghost"}
                className="justify-start rounded-lg"
                aria-current={section === value ? "true" : undefined}
                aria-controls={id + value}
                onClick={() => setSection(value)}
              >
                <Icon aria-hidden="true" />
                {label}
              </Button>
            ))}
          </nav>
          <div className="min-h-0 overflow-y-auto p-5 sm:p-7">
            {sections.map((item) => {
              const { id: value, label } = item;
              const active = open && section === value;
              return (
                <section
                  key={value}
                  id={id + value}
                  aria-label={label}
                  hidden={section !== value}
                  className="h-full"
                >
                  {("Panel" in item || account.settings) && (
                    <h2
                      id={id + value + "-heading"}
                      className="mb-5 text-lg font-semibold"
                    >
                      {label}
                    </h2>
                  )}
                  {"Panel" in item ? (
                    <item.Panel key={userId} open={active} chats={chats} />
                  ) : (
                    <AccountSection
                      key={userId}
                      account={account}
                      setting={item.setting}
                      open={active}
                    />
                  )}
                </section>
              );
            })}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
