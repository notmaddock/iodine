import { useEffect, useState } from "react";

export function useSessionDraft(storageKey: string) {
  const [draft, setDraft] = useState("");

  useEffect(() => {
    try {
      const savedDraft = sessionStorage.getItem(storageKey);
      if (savedDraft !== null) {
        sessionStorage.removeItem(storageKey);
        setDraft(savedDraft);
      }
    } catch {
      // Storage is optional so don't just explode if its not available
    }
  }, [storageKey]);

  function saveDraft() {
    if (!draft) return;

    try {
      sessionStorage.setItem(storageKey, draft);
    } catch {
      // Same thing don't explode if draft can't be saved
    }
  }

  return { draft, setDraft, saveDraft };
}
