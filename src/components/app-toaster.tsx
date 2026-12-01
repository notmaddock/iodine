import type { CSSProperties } from "react";
import { Toaster } from "sonner";

const toastStyle = {
  "--normal-bg": "var(--popover)",
  "--normal-text": "var(--popover-foreground)",
  "--normal-border": "var(--border)",
  "--border-radius": "var(--radius)",
} as CSSProperties;

export function AppToaster() {
  return (
    <Toaster
      position="top-center"
      theme="system"
      richColors={false}
      style={toastStyle}
    />
  );
}
