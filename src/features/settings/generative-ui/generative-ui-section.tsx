import { Switch } from "#/components/ui/switch";
import { useId } from "react";
import type { useAccountSettings } from "../use-account-settings";

export function GenerativeUiSection({
  account,
  open,
}: {
  account: ReturnType<typeof useAccountSettings>;
  open: boolean;
}) {
  const id = useId();
  const { settings, generativeUi } = account;
  if (!open || !settings) return null;

  return (
    <div className="flex items-center justify-between gap-4">
      <div>
        <label htmlFor={id} className="font-medium">
          Enable Generative UI
        </label>
        <p id={id + "-hint"} className="text-muted-foreground">
          Let the model build charts, tables, metric cards, and expandable
          details directly in new replies.
        </p>
      </div>
      <Switch
        id={id}
        aria-describedby={id + "-hint"}
        checked={settings.generativeUi}
        disabled={generativeUi.saving}
        onCheckedChange={(checked) => void generativeUi.save(checked)}
      />
    </div>
  );
}
