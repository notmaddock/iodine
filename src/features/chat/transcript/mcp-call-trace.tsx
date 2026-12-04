import { McpPayload } from "./mcp-payload";
import { mcpCallDetails, serverBrand } from "#/features/settings/mcp/contracts";
import type { ServerConfig } from "#/features/settings/mcp/contracts";
import { ServerIcon } from "#/features/settings/mcp/server-icon";
import type { ToolCallPart } from "@tanstack/ai";
import { TraceStep } from "./trace-step";

export function McpCallTrace({
  part,
  servers,
  streaming,
}: {
  part: ToolCallPart;
  servers?: ServerConfig[];
  streaming: boolean;
}) {
  const details = mcpCallDetails.safeParse(part.resultMetadata).data;
  const [, prefix] = part.name.split("_");
  const server = details
    ? undefined
    : servers?.find((item) => item.id.replaceAll("-", "").startsWith(prefix));
  const name = details?.tool ?? part.name.replace(/^mcp_[a-f0-9]+_\d+_/, "");
  const serverName = details?.server ?? server?.name;
  const brand = details?.brand ?? serverBrand(server?.url ?? "");
  const failed = part.state === "error" || details?.failed;
  const running = streaming && part.state !== "complete" && !failed;
  const response =
    details?.response ??
    (typeof part.output === "string"
      ? part.output
      : part.output !== undefined
        ? JSON.stringify(part.output, null, 2)
        : undefined);
  const args =
    part.arguments ||
    (part.input !== undefined ? JSON.stringify(part.input) : undefined);
  return (
    <TraceStep
      icon={<ServerIcon brand={brand} />}
      title={
        <>
          {failed
            ? "Failed to call"
            : running
              ? "Calling"
              : part.state === "complete"
                ? "Called"
                : "Interrupted"}{" "}
          <code>{name}</code>
          {serverName && <> on {serverName}</>}
        </>
      }
      status={failed ? "error" : running ? "running" : undefined}
    >
      {args || response !== undefined ? (
        <>
          {args && (
            <McpPayload
              label="Parameters"
              text={args}
              parameters
              cloudflare={brand === "Cloudflare"}
            />
          )}
          {response !== undefined && (
            <McpPayload label="Server response" text={response} />
          )}
        </>
      ) : undefined}
    </TraceStep>
  );
}
