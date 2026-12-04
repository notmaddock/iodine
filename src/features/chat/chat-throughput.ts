import type { StreamChunk } from "@tanstack/ai";

type Phase = {
  firstAt: number;
  lastAt: number;
  characters: number;
  firstChunkCharacters: number;
};

export type ChatThroughput = ReturnType<
  ReturnType<typeof measureChatThroughput>["finish"]
>;

function recordDelta(phase: Phase | undefined, delta: string, now: number) {
  const characters = Array.from(delta).length;
  if (!phase) {
    return {
      firstAt: now,
      lastAt: now,
      characters,
      firstChunkCharacters: characters,
    };
  }
  return {
    ...phase,
    lastAt: now,
    characters: phase.characters + characters,
  };
}

function tokensPerSecond(tokens: number, durationMs: number) {
  if (tokens <= 0 || !Number.isFinite(tokens) || durationMs < 250) return;
  return (tokens / durationMs) * 1000;
}

function estimatePhase(phase: Phase | undefined) {
  if (!phase) return;
  // A first chunk can contain a burst of text generated before timing began.
  return tokensPerSecond(
    (phase.characters - phase.firstChunkCharacters) / 4,
    phase.lastAt - phase.firstAt,
  );
}

export function measureChatThroughput(startedAt: number) {
  const thoughts = new Map<
    string,
    { start: number; end: number; visible: boolean }
  >();
  let thinking: Phase | undefined;
  let reply: Phase | undefined;
  let inputTokens: number | undefined;
  let outputTokens: number | undefined;
  let reportedThinkingTokens: number | undefined;

  return {
    record(chunk: StreamChunk, now: number) {
      if (
        chunk.type === "REASONING_MESSAGE_START" ||
        chunk.type === "REASONING_MESSAGE_CONTENT" ||
        chunk.type === "REASONING_MESSAGE_END"
      ) {
        const thought = thoughts.get(chunk.messageId) ?? {
          start: now,
          end: now,
          visible: false,
        };
        thought.end = now;
        if (chunk.type === "REASONING_MESSAGE_CONTENT" && chunk.delta)
          thought.visible = true;
        thoughts.set(chunk.messageId, thought);
      }
      if (chunk.type === "REASONING_MESSAGE_CONTENT" && chunk.delta) {
        thinking = recordDelta(thinking, chunk.delta, now);
      }
      if (chunk.type === "TEXT_MESSAGE_CONTENT" && chunk.delta) {
        reply = recordDelta(reply, chunk.delta, now);
      }
      if (
        chunk.type === "RUN_FINISHED" &&
        chunk.usage &&
        !Array.isArray(chunk.usage)
      ) {
        inputTokens = chunk.usage.promptTokens;
        outputTokens = chunk.usage.completionTokens;
        reportedThinkingTokens =
          chunk.usage.completionTokensDetails?.reasoningTokens;
      }
    },
    finish(now: number) {
      const wallTime = now - startedAt;
      const firstTokenAt = thinking?.firstAt ?? reply?.firstAt;
      return {
        thinking: estimatePhase(thinking),
        reply: estimatePhase(reply),
        // The completion total can include hidden thinking. Only use it with
        // the duration of the entire turn.
        overall:
          outputTokens === undefined
            ? undefined
            : tokensPerSecond(outputTokens, wallTime),
        inputTokens,
        outputTokens,
        thinkingTokens:
          reportedThinkingTokens ??
          (thinking ? Math.ceil(thinking.characters / 4) : undefined),
        estimatedThinkingTokens:
          reportedThinkingTokens === undefined && thinking !== undefined,
        ttft: firstTokenAt === undefined ? undefined : firstTokenAt - startedAt,
        replyLatency: reply ? reply.firstAt - startedAt : undefined,
        thoughtDurations: [...thoughts.values()]
          .filter((t) => t.visible)
          .map((t) => t.end - t.start),
        wallTime,
      };
    },
  };
}
