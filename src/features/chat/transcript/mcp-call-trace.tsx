import { McpPayload } from "./mcp-payload";
import {
  catalog,
  providerId,
  providerBrand,
} from "#/features/settings/mcp/catalog";
import {
  mcpCallDetails,
  skippedToolCall,
} from "#/features/settings/mcp/contracts";
import { ServerIcon } from "#/features/settings/mcp/server-icon";
import type { ToolCallPart } from "@tanstack/ai";
import { TraceStep } from "./trace-step";

export function McpCallTrace({
  part,
  streaming,
}: {
  part: ToolCallPart;
  streaming: boolean;
}) {
  const details = mcpCallDetails.safeParse(part.resultMetadata).data;
  const [, prefix] = part.name.split("_");
  const id = providerId.safeParse(prefix).data;
  const name = details?.tool ?? part.name.replace(/^mcp_[a-z0-9]+_\d+_/, "");
  const serverName = details?.server ?? (id && catalog[id].name);
  const brand = details?.brand ?? (id ? providerBrand(id) : "");
  const skipped = skippedToolCall.safeParse(part.resultMetadata).success;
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
          {skipped
            ? "Skipped"
            : failed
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
