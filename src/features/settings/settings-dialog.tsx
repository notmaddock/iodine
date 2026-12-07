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
  LoaderCircleIcon,
  PaletteIcon,
  PlugIcon,
  PanelsTopLeftIcon,
  XIcon,
} from "lucide-react";
import { useId, useState } from "react";
import { AppearanceSection } from "./appearance/appearance-section";
import { GenerativeUiSection } from "./generative-ui/generative-ui-section";
import { useAccountSettings } from "./use-account-settings";
import { DirectOpeningSection } from "./direct-opening-section";

import { McpSection } from "./mcp/mcp-section";

const sections = [
  {
    id: "appearance",
    label: "Appearance",
    icon: PaletteIcon,
    Panel: AppearanceSection,
    needsAccountSettings: false,
  },
  {
    id: "direct-opening",
    label: "Opening links",
    icon: GlobeIcon,
    Panel: DirectOpeningSection,
    needsAccountSettings: true,
  },
  {
    id: "mcp",
    label: "MCP",
    icon: PlugIcon,
    Panel: McpSection,
    needsAccountSettings: false,
  },
  {
    id: "generative-ui",
    label: "Generative UI",
    icon: PanelsTopLeftIcon,
    Panel: GenerativeUiSection,
    needsAccountSettings: true,
  },
] as const;

export function SettingsDialog({
  open,
  onOpenChange,
  userId,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  userId: string;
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
            Manage appearance and chat tools.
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
            {sections.map(
              ({ id: value, label, Panel, needsAccountSettings }) => (
                <section
                  key={value}
                  id={id + value}
                  aria-label={label}
                  hidden={section !== value}
                  className="h-full"
                >
                  {needsAccountSettings && !account.settings ? (
                    <div className="grid h-full min-h-32 place-items-center">
                      {account.loadFailed ? (
                        <Button
                          type="button"
                          variant="outline"
                          onClick={account.retryLoad}
                        >
                          Retry
                        </Button>
                      ) : (
                        <div role="status" aria-label="Loading settings">
                          <LoaderCircleIcon
                            aria-hidden="true"
                            className="size-5 text-muted-foreground motion-safe:animate-spin"
                          />
                        </div>
                      )}
                    </div>
                  ) : (
                    <>
                      <h2
                        id={id + value + "-heading"}
                        className="mb-5 text-lg font-semibold"
                      >
                        {label}
                      </h2>
                      <Panel
                        key={userId}
                        account={account}
                        open={open && section === value}
                      />
                    </>
                  )}
                </section>
              ),
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
