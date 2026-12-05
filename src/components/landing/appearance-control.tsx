"use client";

import { Segmented } from "@/components/ui/Segmented";
import { useTheme, type ThemeMode } from "@/lib/theme";

/** Appearance is a preference, not a setting: three choices, remembered locally. */
export function AppearanceControl() {
  const { mode, setMode } = useTheme();
  return (
    <div className="flex items-center gap-2">
      <span className="text-caption text-ink-subtle">Appearance</span>
      <Segmented<ThemeMode>
        value={mode}
        onValueChange={setMode}
        label="Appearance"
        options={[
          { value: "auto", label: "Auto" },
          { value: "light", label: "Light" },
          { value: "dark", label: "Dark" },
        ]}
      />
    </div>
  );
}
