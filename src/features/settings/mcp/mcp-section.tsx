import { ServerIcon } from "./server-icon";
import { MoreHorizontalIcon } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "#/components/ui/dropdown-menu";
import { ServerForm } from "./server-form";
import type { ServerDraft } from "./server-form";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "#/components/ui/button";
import { Switch } from "#/components/ui/switch";
import {
  firecrawlEndpoints,
  presets,
  serverBrand,
  wolframAuthMode,
} from "./contracts";
import {
  listServers,
  saveServer,
  removeServer,
  connectServer,
  toggleWolfram,
} from "./mcp.functions";

export function McpSection({ open }: { open: boolean }) {
  const [servers, setServers] =
    useState<Awaited<ReturnType<typeof listServers>>>();
  const [draft, setDraft] = useState<ServerDraft>();
  const [busy, setBusy] = useState(false);
  const [attempt, retry] = useState(0);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    void listServers({ signal: controller.signal }).then(
      (value) => {
        if (!controller.signal.aborted) {
          setServers(value);
          setFailed(false);
        }
      },
      () => {
        if (!controller.signal.aborted) setFailed(true);
      },
    );
    return () => controller.abort();
  }, [open, attempt]);
  async function run(action: () => Promise<void>) {
    setBusy(true);
    try {
      await action();
      setServers(await listServers());
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "MCP request failed.");
    } finally {
      setBusy(false);
    }
  }
  function test(id: string) {
    void run(async () => {
      const url = await connectServer({ data: id });
      if (url) window.location.assign(url);
      else toast.success("Connection verified.");
    });
  }
  if (failed)
    return (
      <Button onClick={() => retry(attempt + 1)}>Retry loading servers</Button>
    );
  if (!servers) return <p role="status">Loading servers…</p>;
  const wolframEnabled = servers.some(
    (server) =>
      wolframAuthMode(server.url) === "none" &&
      server.mode === "none" &&
      server.enabled,
  );
  const otherServers = servers.filter(
    (server) => wolframAuthMode(server.url) !== "none",
  );
  return (
    <fieldset disabled={busy} className="space-y-4">
      <div className="flex items-center gap-3 rounded-xl border p-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-muted">
          <ServerIcon brand="Wolfram" />
        </span>
        <div className="min-w-0 flex-1">
          <label htmlFor="mcp-wolfram" className="text-sm font-medium">
            Wolfram|Alpha
          </label>
          <p
            id="mcp-wolfram-description"
            className="text-xs text-muted-foreground"
          >
            Let your agent solve complex math problems, convert units, and look
            up scientific facts.
          </p>
        </div>
        <Switch
          id="mcp-wolfram"
          aria-describedby="mcp-wolfram-description"
          checked={wolframEnabled}
          disabled={busy}
          onCheckedChange={(enabled) =>
            void run(() => toggleWolfram({ data: enabled }))
          }
        />
      </div>
      {otherServers.length > 0 && (
        <ul
          aria-label="MCP servers"
          className="divide-y rounded-xl border px-3"
        >
          {otherServers.map((server) => (
            <li
              key={server.id}
              className="flex min-w-0 items-center gap-3 py-3"
            >
              <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-muted">
                <ServerIcon brand={serverBrand(server.url)} />
              </span>
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-medium">
                  {server.name}
                </div>
                <p
                  className="truncate text-xs text-muted-foreground"
                  title={server.url}
                >
                  {server.url}
                </p>
                <p className="text-xs text-muted-foreground">
                  {server.enabled ? "Enabled" : "Disabled"}
                  {server.mode === "oauth" &&
                    (server.authorized
                      ? " · Authorized"
                      : " · Authorization required")}
                </p>
              </div>
              {server.mode === "oauth" && !server.authorized && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => test(server.id)}
                >
                  Authorize
                </Button>
              )}
              <DropdownMenu>
                <DropdownMenuTrigger
                  render={
                    <Button
                      aria-label={`Manage ${server.name}`}
                      size="icon"
                      variant="ghost"
                    />
                  }
                >
                  <MoreHorizontalIcon />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem
                    onClick={() =>
                      setDraft({
                        ...server,
                        mode: wolframAuthMode(server.url) ?? server.mode,
                      })
                    }
                  >
                    Edit
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => test(server.id)}>
                    Test connection
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    variant="destructive"
                    onClick={() =>
                      void run(async () => {
                        await removeServer({ data: server.id });
                        if (draft?.id === server.id) setDraft(undefined);
                      })
                    }
                  >
                    Remove
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </li>
          ))}
        </ul>
      )}
      {draft ? (
        <ServerForm
          draft={draft}
          original={servers.find((server) => server.id === draft.id)}
          busy={busy}
          onChange={setDraft}
          onCancel={() => setDraft(undefined)}
          onSave={() =>
            void run(async () => {
              await saveServer({
                data: {
                  ...draft,
                  mode: wolframAuthMode(draft.url) ?? draft.mode,
                },
              });
              setDraft(undefined);
            })
          }
        />
      ) : (
        <div className="flex flex-wrap gap-2">
          {[...presets, { name: "", url: "" }].map((p) => (
            <Button
              key={p.name}
              variant="outline"
              onClick={() =>
                setDraft({
                  ...p,
                  id: crypto.randomUUID(),
                  enabled: true,
                  mode: "oauth",
                  firecrawlPreset: p.url === firecrawlEndpoints.oauth,
                })
              }
            >
              <ServerIcon brand={serverBrand(p.url)} />
              Add {p.name || "custom server"}
            </Button>
          ))}
        </div>
      )}
    </fieldset>
  );
}
