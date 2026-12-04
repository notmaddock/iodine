import { Button } from "#/components/ui/button";
import { Input } from "#/components/ui/input";
import { searchProviders } from "#/features/settings/web-search/contracts";
import type { SearchProvider } from "#/features/settings/web-search/contracts";
import { useId, useState } from "react";

export function ProviderKeyField({
  provider,
  connected,
  saving,
  onChange,
}: {
  provider: SearchProvider;
  connected: boolean;
  saving: boolean;
  onChange: (key: string | null) => Promise<boolean>;
}) {
  const id = useId();
  const [draft, setDraft] = useState("");
  const invalid = Boolean(draft.trim() && !/^[\x21-\x7E]+$/.test(draft.trim()));

  async function commit() {
    const key = draft.trim();
    if (!key || invalid || saving) return;
    if (await onChange(key)) setDraft("");
  }

  return (
    <div className="grid min-w-0 gap-2">
      <label htmlFor={id} className="text-sm font-medium">
        {searchProviders[provider]} API key
      </label>
      <div className="flex min-w-0 items-center gap-2">
        <Input
          id={id}
          type="password"
          autoComplete="new-password"
          spellCheck={false}
          maxLength={512}
          readOnly={saving}
          aria-invalid={invalid || undefined}
          aria-describedby={invalid ? id + "-error" : undefined}
          value={draft}
          placeholder={connected ? "Key saved" : "Paste API key"}
          onChange={(event) => setDraft(event.target.value)}
          onBlur={() => void commit()}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              void commit();
            }
          }}
        />
        {connected && (
          <Button
            type="button"
            variant="outline"
            disabled={saving || Boolean(draft.trim())}
            aria-label={`Remove ${searchProviders[provider]} API key`}
            onClick={() => void onChange(null)}
          >
            Remove
          </Button>
        )}
      </div>
      {invalid && (
        <p id={id + "-error"} className="text-sm text-destructive">
          API keys can’t contain spaces or line breaks.
        </p>
      )}
    </div>
  );
}
