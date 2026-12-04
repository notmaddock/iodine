import { Button } from "#/components/ui/button";
import { Input } from "#/components/ui/input";
import { Switch } from "#/components/ui/switch";
import { SettingsSelect } from "../settings-select";
import { firecrawlEndpoints } from "./contracts";
import type { ServerConfig } from "./contracts";

export type ServerDraft = ServerConfig & {
  firecrawlPreset?: boolean;
  token?: string;
};
export function ServerForm({
  draft,
  original,
  busy,
  onChange,
  onSave,
  onCancel,
}: {
  draft: ServerDraft;
  original?: ServerConfig;
  busy: boolean;
  onChange: (draft: ServerDraft) => void;
  onSave: () => void;
  onCancel: () => void;
}) {
  const isFirecrawl =
    draft.firecrawlPreset ||
    (original?.mode !== undefined &&
      original.mode !== "none" &&
      original.url === firecrawlEndpoints[original.mode]);

  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        onSave();
      }}
    >
      <label className="block">
        Server name
        <Input
          required
          value={draft.name}
          onChange={(e) => onChange({ ...draft, name: e.target.value })}
        />
      </label>
      <label className="block">
        HTTPS endpoint
        <Input
          type="url"
          required
          readOnly={isFirecrawl}
          value={draft.url}
          onChange={(e) => onChange({ ...draft, url: e.target.value })}
        />
      </label>
      <SettingsSelect<ServerConfig["mode"]>
        label="Authentication"
        value={draft.mode}
        disabled={busy}
        items={[
          { value: "oauth", label: "OAuth" },
          { value: "bearer", label: isFirecrawl ? "API key" : "Bearer token" },
          ...(!isFirecrawl ? [{ value: "none" as const, label: "None" }] : []),
        ]}
        onChange={(mode) =>
          onChange({
            ...draft,
            mode,
            url:
              isFirecrawl && mode !== "none"
                ? firecrawlEndpoints[mode]
                : draft.url,
            token: isFirecrawl ? undefined : draft.token,
          })
        }
      />
      {draft.mode === "bearer" && (
        <label className="block">
          {isFirecrawl ? "Firecrawl API key" : "Bearer token"}
          <Input
            type="password"
            autoComplete="new-password"
            required={original?.mode !== "bearer" || original.url !== draft.url}
            value={draft.token ?? ""}
            placeholder={
              isFirecrawl
                ? "Enter or replace API key"
                : "Enter or replace token"
            }
            onChange={(e) =>
              onChange({ ...draft, token: e.target.value || undefined })
            }
          />
        </label>
      )}
      <label className="flex items-center justify-between gap-3 font-medium">
        Enable in chat
        <Switch
          checked={draft.enabled}
          onCheckedChange={(enabled) => onChange({ ...draft, enabled })}
        />
      </label>
      <div className="flex gap-2">
        <Button type="submit">Save server</Button>
        <Button type="button" variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
