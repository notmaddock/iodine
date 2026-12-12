import { Button } from "#/components/ui/button";
import { Switch } from "#/components/ui/switch";
import { LoaderCircleIcon } from "lucide-react";
import { useId } from "react";
import type { useAccountSettings } from "./use-account-settings";

const preferences = {
  directOpening: {
    label: "Allow opening pages directly",
    alignment: "items-start",
    hint: "Iodine opens public URLs only when you send them directly in a chat message. This works without a search provider. Full page content carries a higher risk of prompt injection, where a page tries to steer the model's reply or actions. Prefer links you trust and use the page's Markdown version when available. Markdown can still contain misleading instructions.",
  },
  generativeUi: {
    label: "Enable Generative UI",
    alignment: "items-center",
    hint: "Let the model build interactive charts, tables, sliders, and dashboards directly in new replies.",
  },
};

export function AccountSection({
  account,
  setting,
  open,
}: {
  account: ReturnType<typeof useAccountSettings>;
  setting: keyof typeof preferences;
  open: boolean;
}) {
  const id = useId();
  if (!account.settings) {
    return (
      <div className="grid h-full min-h-32 place-items-center">
        {account.loadFailed ? (
          <Button type="button" variant="outline" onClick={account.retryLoad}>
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
    );
  }
  if (!open) return null;

  const { label, hint, alignment } = preferences[setting];
  return (
    <div className={`flex justify-between gap-4 ${alignment}`}>
      <div>
        <label htmlFor={id} className="font-medium">
          {label}
        </label>
        <p id={id + "-hint"} className="text-muted-foreground">
          {hint}
        </p>
      </div>
      <Switch
        id={id}
        aria-describedby={id + "-hint"}
        checked={account.settings[setting]}
        disabled={account.saving}
        onCheckedChange={(checked) => void account.save(setting, checked)}
      />
    </div>
  );
}
