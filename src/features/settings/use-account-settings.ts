import {
  getAccountSettings,
  saveGenerativeUiSetting,
  saveWebSearchSettings,
} from "#/features/settings/settings.functions";
import type { SearchProvider } from "#/features/settings/web-search/contracts";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

type Settings = Awaited<ReturnType<typeof getAccountSettings>>;
type SettingsChange = Partial<
  Pick<Settings["webSearch"], "enabled" | "provider">
> & {
  keys?: Partial<Record<SearchProvider, string | null>>;
};

export function useAccountSettings(userId: string, open: boolean) {
  const [settings, setSettings] = useState<Settings>();
  const [loadFailed, setLoadFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const [savingGenerativeUi, setSavingGenerativeUi] = useState(false);
  const savingGenerativeUiRef = useRef(false);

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

  async function save(change: SettingsChange) {
    if (!settings || savingRef.current) return false;
    savingRef.current = true;
    setSaving(true);
    try {
      const updated = await saveWebSearchSettings({
        data: {
          userId,
          enabled: change.enabled ?? settings.webSearch.enabled,
          provider: change.provider ?? settings.webSearch.provider,
          keys: change.keys ?? {},
        },
      });
      setSettings(
        (previous) => previous && { ...previous, webSearch: updated },
      );
      return true;
    } catch {
      toast.error("Couldn’t save web search settings. Try again.", {
        id: "web-search-save",
      });
      return false;
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  async function saveGenerativeUi(enabled: boolean) {
    if (!settings || savingGenerativeUiRef.current) return;
    savingGenerativeUiRef.current = true;
    setSavingGenerativeUi(true);
    try {
      const updated = await saveGenerativeUiSetting({
        data: { userId, enabled },
      });
      setSettings(
        (previous) => previous && { ...previous, generativeUi: updated },
      );
    } catch {
      toast.error("Couldn’t save Generative UI settings. Try again.", {
        id: "generative-ui-save",
      });
    } finally {
      savingGenerativeUiRef.current = false;
      setSavingGenerativeUi(false);
    }
  }

  return {
    settings,
    loadFailed,
    retryLoad,
    webSearch: { saving, save },
    generativeUi: { saving: savingGenerativeUi, save: saveGenerativeUi },
  };
}
