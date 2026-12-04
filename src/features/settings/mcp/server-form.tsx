import { Button } from "#/components/ui/button";
import { Input } from "#/components/ui/input";
import { Switch } from "#/components/ui/switch";
import { SettingsSelect } from "../settings-select";
import type { ServerConfig } from "./contracts";

export type ServerDraft = ServerConfig & { token?: string };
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
          { value: "bearer", label: "Bearer token" },
          { value: "none", label: "None" },
        ]}
        onChange={(mode) => onChange({ ...draft, mode })}
      />
      {draft.mode === "bearer" && (
        <label className="block">
          Bearer token
          <Input
            type="password"
            autoComplete="new-password"
            required={original?.mode !== "bearer" || original.url !== draft.url}
            value={draft.token ?? ""}
            placeholder="Enter or replace token"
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
