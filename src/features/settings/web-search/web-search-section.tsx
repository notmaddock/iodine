import { SettingsSelect } from "#/features/settings/settings-select";
import { Switch } from "#/components/ui/switch";
import {
  searchProvider,
  searchProviders,
} from "#/features/settings/web-search/contracts";
import { ProviderKeyField } from "./provider-key-field";
import type { useAccountSettings } from "../use-account-settings";
import { useId } from "react";

export function WebSearchSection({
  account,
  open,
}: {
  account: ReturnType<typeof useAccountSettings>;
  open: boolean;
}) {
  const id = useId();
  const {
    settings,
    webSearch: { saving, save },
  } = account;
  if (!open || !settings) return null;

  const { connected, enabled, provider } = settings.webSearch;
  const items = searchProvider.options.map((value) => ({
    value,
    label: searchProviders[value],
    disabled: enabled && !connected[value],
    detail: connected[value] ? undefined : "Needs key",
  }));
  return (
    <div className="grid gap-5">
      <div className="flex items-center justify-between gap-4">
        <div>
          <label htmlFor={id + "-enabled"} className="font-medium">
            Enable web search
          </label>
          <p id={id + "-hint"} className="text-muted-foreground">
            {connected[provider]
              ? "Let the model search using your active provider."
              : "Add a key for the active provider to enable search."}
          </p>
        </div>
        <Switch
          id={id + "-enabled"}
          aria-describedby={id + "-hint"}
          checked={enabled}
          onCheckedChange={(checked) => void save({ enabled: checked })}
          disabled={saving || !connected[provider]}
        />
      </div>
      <SettingsSelect
        label="Active provider"
        items={items}
        value={provider}
        disabled={saving}
        onChange={(value) => void save({ provider: value })}
      />
      <fieldset className="grid min-w-0 gap-4 rounded-xl border p-4">
        <legend className="px-1 font-medium">Provider credentials</legend>
        <p className="text-sm text-muted-foreground [&_a]:underline [&_a]:underline-offset-4 [&_a:hover]:text-foreground">
          Get an API key from{" "}
          <a
            href="https://langsearch.com/dashboard"
            target="_blank"
            rel="noreferrer"
          >
            LangSearch
          </a>{" "}
          or{" "}
          <a
            href="https://app.tavily.com/home"
            target="_blank"
            rel="noreferrer"
          >
            Tavily
          </a>
          .
        </p>
        {items.map(({ value }) => (
          <ProviderKeyField
            key={value}
            provider={value}
            connected={connected[value]}
            saving={saving}
            onChange={(key) =>
              save({
                keys: { [value]: key },
                ...(key === null && value === provider
                  ? { enabled: false }
                  : {}),
              })
            }
          />
        ))}
      </fieldset>
    </div>
  );
}
