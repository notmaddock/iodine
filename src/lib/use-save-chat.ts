import type { ChatSummary } from "#/lib/chat-history";
import type { UIMessage } from "@tanstack/ai";
import { useEffect, useRef, useState } from "react";

export function useSaveChat({
  threadId,
  userId,
  initialRevision,
  messages,
  isLoading,
  onSaved,
}: {
  threadId: string;
  userId?: string;
  initialRevision: string | null;
  messages: readonly UIMessage[];
  isLoading: boolean;
  onSaved: (chat: ChatSummary) => void;
}) {
  const previousRevision = useRef(initialRevision);
  const savedTranscript = useRef(JSON.stringify(messages));
  const pendingSave = useRef<{ transcript: string; revision: string }>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    if (!userId || isLoading || messages.length === 0) return;
    const transcript = JSON.stringify(messages);
    if (transcript === savedTranscript.current) return;

    if (pendingSave.current?.transcript !== transcript) {
      pendingSave.current = { transcript, revision: crypto.randomUUID() };
    }
    const { revision } = pendingSave.current;
    setSaving(true);
    setSaveError("");

    let current = true;
    async function persist() {
      try {
        const response = await fetch("/api/chat-history", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            id: threadId,
            userId,
            messages,
            revision,
            previousRevision: previousRevision.current,
          }),
        });
        if (response.status === 409) {
          throw new Error(
            "This chat changed elsewhere. Reopen it from the sidebar.",
          );
        }
        if (response.status === 413) {
          throw new Error("This chat is too large to save.");
        }
        if (!response.ok)
          throw new Error("Couldn’t save this chat. Try again.");
        const summary = await response.json<ChatSummary>();
        if (!current) return;
        previousRevision.current = revision;
        savedTranscript.current = transcript;
        onSaved(summary);
      } catch (saveFailure) {
        if (current) {
          setSaveError(
            saveFailure instanceof Error
              ? saveFailure.message
              : "Couldn’t save this chat.",
          );
        }
      } finally {
        if (current) setSaving(false);
      }
    }
    void persist();
    return () => {
      current = false;
    };
  }, [isLoading, messages, onSaved, retry, threadId, userId]);

  return {
    saving,
    saveError,
    retrySave: () => setRetry((attempt) => attempt + 1),
  };
}
