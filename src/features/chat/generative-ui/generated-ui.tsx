import { CodeBlock } from "#/features/chat/transcript/code-block";
import { createParser, Renderer } from "@openuidev/react-lang";
import type { ParseResult } from "@openuidev/react-lang";
import { getGenerativeUiLibrary } from "./library";

const generativeUiLibrary = getGenerativeUiLibrary();
const schema = generativeUiLibrary.toJSONSchema();
const chartWithMissingKind =
  /^([ \t]*([A-Za-z_]\w*)[ \t]*=[ \t]*Chart\([ \t]*"(?:[^"\\\r\n]|\\.)*",[ \t]*)"(?:[^"\\\r\n]|\\.)*"[ \t]*,[ \t]*\[/gm;

function isValidProgram({ root, meta }: ParseResult) {
  return Boolean(
    root && !meta.incomplete && !meta.errors.length && !meta.unresolved.length,
  );
}

function getRenderableProgram(code: string) {
  const parser = createParser(schema, generativeUiLibrary.root);
  const result = parser.parse(code);
  if (isValidProgram(result)) return code;
  if (result.meta.incomplete || result.meta.unresolved.length) return null;

  const missingSeries = new Set(
    result.meta.errors
      .filter(
        ({ component, code: errorCode, path }) =>
          component === "Chart" &&
          errorCode === "missing-required" &&
          path === "/series",
      )
      .map(({ statementId }) => statementId),
  );
  const shiftedCharts = new Set(
    result.meta.errors
      .filter(
        ({ component, code: errorCode, path, statementId }) =>
          component === "Chart" &&
          errorCode === "type-mismatch" &&
          path === "/unit" &&
          missingSeries.has(statementId),
      )
      .map(({ statementId }) => statementId),
  );
  const repaired = code.replace(
    chartWithMissingKind,
    (match: string, prefix: string, statementId: string) =>
      shiftedCharts.has(statementId)
        ? prefix + '"line", ' + match.slice(prefix.length)
        : match,
  );

  if (
    repaired !== code &&
    isValidProgram(
      createParser(schema, generativeUiLibrary.root).parse(repaired),
    )
  ) {
    return repaired;
  }
  return null;
}

export default function GeneratedUi({
  code,
  isIncomplete,
}: {
  code: string;
  isIncomplete: boolean;
}) {
  const response = isIncomplete ? code : getRenderableProgram(code);
  if (response === null) {
    return <CodeBlock code={code} language="openui-lang" />;
  }

  return (
    <Renderer
      response={response}
      library={generativeUiLibrary}
      isStreaming={isIncomplete}
    />
  );
}
