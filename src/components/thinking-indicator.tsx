import { Trace, TraceIcon, TraceLine, TraceTitle } from "#/components/ui/trace";

import { LoaderCircleIcon } from "lucide-react";

export function ThinkingIndicator() {
  return (
    <Trace>
      <TraceLine status="running">
        <TraceIcon>
          <LoaderCircleIcon className="animate-spin" />
        </TraceIcon>
        <TraceTitle>Thinking</TraceTitle>
      </TraceLine>
    </Trace>
  );
}
