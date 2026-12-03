import { useTheme } from "#/lib/theme";
import type { CSSProperties } from "react";
import { Toaster } from "sonner";

const toastStyle = {
  "--normal-bg": "var(--popover)",
  "--normal-text": "var(--popover-foreground)",
  "--normal-border": "var(--border)",
  "--border-radius": "var(--radius)",
} as CSSProperties;

export function AppToaster() {
  const { theme } = useTheme();

  return (
    <Toaster
      position="top-center"
      theme={theme}
      richColors={false}
      style={toastStyle}
    />
  );
}
