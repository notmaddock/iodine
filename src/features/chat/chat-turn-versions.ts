import type { UIMessage } from "@tanstack/ai";

export interface TurnVersions {
  index: number;
  alternatives: ReadonlyArray<readonly UIMessage[]>;
}

export interface VersionNavigation {
  index: number;
  count: number;
  select: (index: number) => void;
}

export function turnNavigation(
  turns: ReadonlyArray<readonly UIMessage[]>,
  active: number,
  select: (index: number | undefined) => void,
): { prompt: VersionNavigation; reply: VersionNavigation } {
  const promptId = turns.at(active)?.at(0)?.id;
  const prompts = new Map<string, number>();
  const replies: number[] = [];
  turns.forEach((turn, index) => {
    const prompt = turn.at(0);
    if (!prompt) return;
    prompts.set(prompt.id, index);
    if (prompt.id === promptId && turn.length > 1) replies.push(index);
  });

  const promptIndices = [...prompts.values()];
  return {
    prompt: {
      index: [...prompts.keys()].findIndex((id) => id === promptId),
      count: promptIndices.length,
      select: (index) => select(promptIndices.at(index)),
    },
    reply: {
      index: replies.indexOf(active),
      count: replies.length,
      select: (index) => select(replies.at(index)),
    },
  };
}
