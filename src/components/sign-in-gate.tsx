import { Alert, AlertDescription, AlertTitle } from "#/components/ui/alert";
import { useEffect, useId, useRef } from "react";
import type { ReactNode } from "react";

export function SignInGate({ children }: { children: ReactNode }) {
  const titleId = useId();
  const descriptionId = useId();
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    containerRef.current?.focus();
  }, []);

  return (
    <Alert
      className="flex w-full flex-col gap-4 rounded-3xl px-6 py-5 shadow-sm outline-none animate-in fade-in-0 slide-in-from-bottom-2 duration-200 motion-reduce:animate-none sm:flex-row sm:items-center sm:justify-between"
      role="group"
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      tabIndex={-1}
      ref={containerRef}
    >
      <div className="grid gap-1">
        <AlertTitle id={titleId} className="text-base">
          Keep the conversation going
        </AlertTitle>
        <AlertDescription id={descriptionId}>
          Sign in to Iodine to continue.
        </AlertDescription>
      </div>
      <div className="shrink-0">{children}</div>
    </Alert>
  );
}
