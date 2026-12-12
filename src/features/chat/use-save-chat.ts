import type { AgentId } from "./agents";
import { saveChat } from "#/features/chat/chat-history.functions";
import { savedChatContent } from "#/features/chat/chat-history";
import type { ChatThroughput } from "./chat-throughput";
import type { TurnVersions } from "#/features/chat/chat-turn-versions";
import type { ChatSummary } from "#/features/chat/chat-history";
import type { UIMessage } from "@tanstack/ai";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

export function useSaveChat({
  agent,
  threadId,
  userId,
  initialRevision,
  title,
  messages,
  versions,
  throughputByMessage,
  isLoading,
  onSaved,
  onSaveFailed,
}: {
  agent?: AgentId;
  threadId: string;
  userId?: string;
  initialRevision: string | null;
  title?: string;
  messages: readonly UIMessage[];
  versions?: TurnVersions;
  throughputByMessage: Partial<Record<string, ChatThroughput>>;
  isLoading: boolean;
  onSaved: (chat: ChatSummary) => void;
  onSaveFailed: () => void;
}) {
  const previousRevision = useRef(initialRevision);
  const [initialTranscript] = useState(() =>
    JSON.stringify(
      savedChatContent.safeParse({ agent, messages, versions }).data,
    ),
  );
  const savedTranscript = useRef(initialTranscript);
  const pendingSave = useRef<{ transcript: string; revision: string }>(null);
  const [saving, setSaving] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    if (!userId || isLoading || messages.length === 0) return;
    const owner = userId;
    const parsed = savedChatContent.safeParse({ agent, messages, versions });
    if (parsed.success) {
      for (const turn of [
        parsed.data.messages,
        ...(parsed.data.versions?.alternatives ?? []),
      ]) {
        for (const message of turn) {
          const duration = throughputByMessage[message.id]?.wallTime;
          if (duration !== undefined && message.role === "assistant") {
            message.metadata = {
              ...message.metadata,
              attachments: message.metadata?.attachments ?? [],
              workDurationMs: duration,
              thoughtDurations:
                throughputByMessage[message.id]?.thoughtDurations,
            };
          }
        }
      }
    }
    const transcript = parsed.success ? JSON.stringify(parsed.data) : "";
    if (transcript === savedTranscript.current) return;

    if (pendingSave.current?.transcript !== transcript) {
      pendingSave.current = { transcript, revision: crypto.randomUUID() };
    }
    const { revision } = pendingSave.current;
    setSaving(true);
    setSaveFailed(false);

    let current = true;
    async function persist() {
      try {
        if (!parsed.success) {
          throw new Error("This chat contains messages that can’t be saved.");
        }
        const result = await saveChat({
          data: {
            id: threadId,
            userId: owner,
            ...parsed.data,
            revision,
            previousRevision: previousRevision.current,
            title,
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
        if (result.status === "storage-error") {
          throw new Error(
            "Couldn’t save this chat. Chat storage is unavailable.",
          );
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
          setSaveFailed(true);
          onSaveFailed();
          toast.error(
            saveFailure instanceof Error
              ? saveFailure.message
              : "Couldn’t save this chat.",
            {
              id: `save-chat-${threadId}`,
              duration: Infinity,
              action: {
                label: "Retry save",
                onClick: () => setRetry((attempt) => attempt + 1),
              },
            },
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
  }, [
    agent,
    isLoading,
    messages,
    onSaved,
    onSaveFailed,
    retry,
    threadId,
    throughputByMessage,
    title,
    userId,
    versions,
  ]);

  useEffect(
    () => () => {
      toast.dismiss(`save-chat-${threadId}`);
    },
    [threadId],
  );

  return { saving, saveFailed };
}
