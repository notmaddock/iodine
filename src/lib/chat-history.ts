import type { UIMessage } from "@tanstack/ai";

export interface ChatSummary {
  id: string;
  title: string;
  updatedAt: number;
}

export interface SavedChat {
  id: string;
  messages: UIMessage[];
  revision: string;
}

export async function readChatHistory<T>(url: string, signal?: AbortSignal) {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error("Couldn’t load chat history.");
  return (await response.json()) as T;
}
