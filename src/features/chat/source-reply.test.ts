import assert from "node:assert/strict";
import test from "node:test";
import { EventType } from "@tanstack/ai";
import type { StreamChunk } from "@tanstack/ai";
import { createSourceReply } from "./source-reply.server.ts";

async function reply(
  source: ReturnType<typeof createSourceReply>,
  ...deltas: string[]
) {
  async function* stream(): AsyncGenerator<StreamChunk> {
    const messageId = "answer";
    yield { type: EventType.TEXT_MESSAGE_START, messageId, role: "assistant" };
    for (const delta of deltas)
      yield { type: EventType.TEXT_MESSAGE_CONTENT, messageId, delta };
    yield { type: EventType.TEXT_MESSAGE_END, messageId };
    yield { type: EventType.RUN_FINISHED, threadId: "chat", runId: "turn" };
  }
  const text = [];
  for await (const chunk of source.filter(stream())) {
    if (chunk.type === "TEXT_MESSAGE_CONTENT") text.push(chunk.delta);
  }
  assert.equal(text.length, 1);
  return text[0];
}

test("selects only existing passages across lookups in this turn", async () => {
  const source = createSourceReply();
  assert.equal(
    source.indexSource("Course A\nCourse B"),
    "[1] Course A\n[2] Course B",
  );
  assert.equal(source.indexSource("Due Friday"), "[3] Due Friday");
  assert.equal(await reply(source, "2,", "3,3"), "> Course B\n\n> Due Friday");
  assert.equal(
    await reply(createSourceReply(), "2,3"),
    "I couldn’t verify an answer in Canvas LMS.",
  );
});

test("rejects fabricated, mixed and missing evidence", async () => {
  const source = createSourceReply();
  source.indexSource("Exam schedule");
  for (const selection of [
    "NONE",
    "",
    "1,2",
    "0",
    "1\nThe exam is on Friday",
    "Paris",
  ]) {
    assert.equal(
      await reply(source, selection),
      "I couldn’t verify an answer in Canvas LMS.",
    );
  }
});

test("renders retrieved markup as literal text", async () => {
  const source = createSourceReply();
  source.indexSource("[link](url)");
  assert.equal(await reply(source, "1"), String.raw`> \[link\]\(url\)`);
});
