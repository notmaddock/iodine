import { SettingsSelect } from "#/features/settings/settings-select";
import { useTheme } from "#/lib/theme";
import type { Theme } from "#/lib/theme";

const themes: { value: Theme; label: string }[] = [
  { value: "system", label: "System" },
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
];

export function AppearanceSection() {
  const { theme, setTheme } = useTheme();

  return (
    <SettingsSelect
      label="Theme"
      items={themes}
      value={theme}
      onChange={setTheme}
    />
  );
}
