import { CodeBlock } from "./code-block";

function parseJson(text: string) {
  try {
    return { value: JSON.parse(text) as unknown };
  } catch {
    return undefined;
  }
}

export function McpPayload({
  label,
  text,
  parameters = false,
  cloudflare = false,
}: {
  label: string;
  text: string;
  parameters?: boolean;
  cloudflare?: boolean;
}) {
  const fence =
    !parameters &&
    /^\s*```([\w+-]+)[^\S\n]*\r?\n([\s\S]*?)\r?\n```\s*$/.exec(text);
  const content = fence ? fence[2] : text;
  const parsed = parseJson(content);
  const value = parsed?.value;
  const source =
    parameters &&
    cloudflare &&
    value &&
    typeof value === "object" &&
    "code" in value &&
    typeof value.code === "string"
      ? value.code
      : undefined;
  const language = parsed
    ? "json"
    : fence
      ? fence[1].toLowerCase()
      : parameters || /^\s*[[{]/.test(text)
        ? "json"
        : "text";
  return (
    <>
      <CodeBlock
        label={label}
        language={language}
        code={parsed ? JSON.stringify(value, null, 2) : content}
        copyText={text}
      />
      {source && (
        <CodeBlock label="code parameter" language="javascript" code={source} />
      )}
    </>
  );
}
