import { Switch } from "#/components/ui/switch";
import { useId } from "react";
import type { useAccountSettings } from "./use-account-settings";

export function DirectOpeningSection({
  account,
  open,
}: {
  account: ReturnType<typeof useAccountSettings>;
  open: boolean;
}) {
  const id = useId();
  const { settings, save, saving } = account;
  if (!open || !settings) return null;
  return (
    <div className="flex items-start justify-between gap-4">
      <div>
        <label htmlFor={id + "-direct"} className="font-medium">
          Allow opening pages directly
        </label>
        <p id={id + "-direct-hint"} className="text-muted-foreground">
          Iodine opens public URLs only when you send them directly in a chat
          message. This works without a search provider. Full page content
          carries a higher risk of prompt injection, where a page tries to steer
          the model's reply or actions. Prefer links you trust and use the
          page's Markdown version when available. Markdown can still contain
          misleading instructions.
        </p>
      </div>
      <Switch
        id={id + "-direct"}
        aria-describedby={id + "-direct-hint"}
        checked={settings.directOpening}
        onCheckedChange={(checked) => void save("directOpening", checked)}
        disabled={saving}
      />
    </div>
  );
}
