import { CodeBlock } from "#/features/chat/transcript/code-block";
import { createParser, Renderer } from "@openuidev/react-lang";
import { generativeUiLibrary } from "./library";

const schema = generativeUiLibrary.toJSONSchema();

export default function GeneratedUi({
  code,
  isIncomplete,
}: {
  code: string;
  isIncomplete: boolean;
}) {
  if (!isIncomplete) {
    const { root, meta } = createParser(schema, generativeUiLibrary.root).parse(
      code,
    );
    if (
      !root ||
      meta.incomplete ||
      meta.errors.length ||
      meta.unresolved.length
    ) {
      return <CodeBlock code={code} language="openui-lang" />;
    }
  }

  return (
    <Renderer
      response={code}
      library={generativeUiLibrary}
      isStreaming={isIncomplete}
    />
  );
}
