import { catalog, providerIds, providerBrand } from "./catalog";
import type { ProviderId } from "./catalog";
import { listServers, saveServer, connectServer } from "./mcp.functions";
import { Input } from "#/components/ui/input";
import { ServerIcon } from "./server-icon";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "#/components/ui/button";
import { Switch } from "#/components/ui/switch";

export function McpSection({ open }: { open: boolean }) {
  const [servers, setServers] =
    useState<Awaited<ReturnType<typeof listServers>>>();
  const [keys, setKeys] = useState<Partial<Record<ProviderId, string>>>({});
  const [canvasAccessKey, setCanvasAccessKey] = useState("");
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
  if (failed)
    return (
      <Button onClick={() => retry(attempt + 1)}>Retry loading servers</Button>
    );
  if (!servers) return <p role="status">Loading servers…</p>;
  return (
    <fieldset disabled={busy} className="divide-y">
      {providerIds.map((id) => {
        const provider = catalog[id];
        const row = servers.find((server) => server.id === id);
        const token = keys[id]?.trim();
        const accessKey = id === "canvas" ? canvasAccessKey.trim() : "";
        const canvas = accessKey && token ? { accessKey, token } : undefined;
        function save(enabled: boolean) {
          return run(async () => {
            await saveServer({
              data: {
                id,
                enabled,
                token:
                  provider.mode === "bearer" ? token || undefined : undefined,
                canvas,
              },
            });
            if (id === "canvas") setCanvasAccessKey("");
            setKeys((prev) => ({ ...prev, [id]: "" }));
          });
        }
        return (
          <div key={id} className="flex flex-wrap items-center gap-3 py-3">
            <ServerIcon brand={providerBrand(id)} />
            <label
              htmlFor={"enable-" + id}
              className="flex-1 text-sm font-medium"
            >
              {provider.name}
            </label>
            {provider.mode === "bearer" && (
              <>
                <Input
                  className="w-36"
                  type="password"
                  aria-label={provider.name + " API key"}
                  placeholder={row?.hasBearer ? "Replace key" : "API key"}
                  value={keys[id] ?? ""}
                  onChange={(e) => setKeys({ ...keys, [id]: e.target.value })}
                />
                {token && (
                  <Button size="sm" onClick={() => void save(true)}>
                    Save key
                  </Button>
                )}
              </>
            )}
            {provider.mode === "canvas" && (
              <>
                <Input
                  className="w-36"
                  type="password"
                  aria-label="X-Canvas-Token"
                  placeholder="Canvas token"
                  value={keys[id] ?? ""}
                  onChange={(e) => setKeys({ ...keys, [id]: e.target.value })}
                />
                <Input
                  className="w-36"
                  type="password"
                  aria-label="X-MCP-Access-Key"
                  placeholder="MCP access key"
                  value={canvasAccessKey}
                  onChange={(e) => setCanvasAccessKey(e.target.value)}
                />
                {canvas && (
                  <Button size="sm" onClick={() => void save(true)}>
                    Save credentials
                  </Button>
                )}
              </>
            )}
            {provider.mode === "oauth" && !!row?.enabled && (
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  void run(async () => {
                    const url = await connectServer({ data: id });
                    if (url) window.location.assign(url);
                  })
                }
              >
                {row.authorized ? "Reconnect" : "Authorize"}
              </Button>
            )}
            <Switch
              id={"enable-" + id}
              checked={!!row?.enabled}
              disabled={
                busy ||
                (provider.mode === "bearer" && !row?.hasBearer && !token) ||
                (provider.mode === "canvas" && !row?.hasBearer && !canvas)
              }
              onCheckedChange={(enabled) => void save(enabled)}
            />
          </div>
        );
      })}
    </fieldset>
  );
}
