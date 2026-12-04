import type { ReactNode } from "react";
import {
  TraceCollapsible,
  TraceCollapsibleContent,
  TraceCollapsibleTrigger,
  TraceDescription,
  TraceIcon,
  TraceLine,
  TraceTitle,
} from "#/components/ui/trace";

export function TraceStep({
  icon,
  title,
  status,
  description,
  children,
  className,
}: {
  icon: ReactNode;
  title: ReactNode;
  status?: "running" | "error";
  description?: ReactNode;
  children?: ReactNode;
  className?: string;
}) {
  const line = (
    <TraceLine status={status}>
      <TraceIcon>{icon}</TraceIcon>
      <TraceTitle>{title}</TraceTitle>
      {description && <TraceDescription>{description}</TraceDescription>}
    </TraceLine>
  );
  if (children == null) return <div>{line}</div>;
  return (
    <TraceCollapsible>
      <TraceCollapsibleTrigger>{line}</TraceCollapsibleTrigger>
      <TraceCollapsibleContent className={className}>
        {children}
      </TraceCollapsibleContent>
    </TraceCollapsible>
  );
}
