import { getAccountSettings, savePreference } from "./settings.functions";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

type Settings = Awaited<ReturnType<typeof getAccountSettings>>;
export function useAccountSettings(userId: string, open: boolean) {
  const [settings, setSettings] = useState<Settings>();
  const [loadFailed, setLoadFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  useEffect(() => {
    if (!open || settings) return;
    const controller = new AbortController();
    void getAccountSettings({
      data: { userId },
      signal: controller.signal,
    }).then(
      (value) => {
        if (controller.signal.aborted) return;
        setSettings(value);
        setLoadFailed(false);
      },
      () => {
        if (controller.signal.aborted) return;
        setLoadFailed(true);
        toast.error("Couldn’t load account settings.", {
          id: "account-settings-load",
        });
      },
    );
    return () => controller.abort();
  }, [userId, open, settings, attempt]);

  function retryLoad() {
    setLoadFailed(false);
    setAttempt((value) => value + 1);
  }

  async function save(setting: keyof Settings, enabled: boolean) {
    if (!settings || savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    try {
      await savePreference({ data: { userId, setting, enabled } });
      setSettings(
        (previous) => previous && { ...previous, [setting]: enabled },
      );
    } catch {
      toast.error("Couldn’t save settings. Try again.");
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }
  return { settings, loadFailed, retryLoad, saving, save };
}
