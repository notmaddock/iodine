import { saveChat } from "#/lib/chat-history.functions";
import { transcript as transcriptSchema } from "#/lib/chat-history";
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
    const owner = userId;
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
        const parsed = transcriptSchema.safeParse(messages);
        if (!parsed.success) {
          throw new Error("This chat contains messages that can’t be saved.");
        }
        const result = await saveChat({
          data: {
            id: threadId,
            userId: owner,
            messages: parsed.data,
            revision,
            previousRevision: previousRevision.current,
          },
        });
        if (result.status === "conflict") {
          throw new Error(
            "This chat changed elsewhere. Reopen it from the sidebar.",
          );
        }
        if (result.status === "too-large") {
          throw new Error("This chat is too large to save.");
        }
        if (result.status === "unauthorized") {
          throw new Error("Your session changed. Sign in again to save chats.");
        }
        if (result.status !== "saved") {
          throw new Error("Couldn’t save this chat. Try again.");
        }
        if (!current) return;
        previousRevision.current = revision;
        savedTranscript.current = transcript;
        onSaved(result.chat);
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
