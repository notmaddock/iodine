import hljs from "highlight.js/lib/common";
import { CheckIcon, CopyIcon } from "lucide-react";
import { useCopyText } from "#/hooks/use-copy-text";

export function CodeBlock({
  code,
  copyText = code,
  language,
  label,
}: {
  code: string;
  copyText?: string;
  language: string;
  label?: string;
}) {
  const { copied, copy } = useCopyText(copyText, 2000);

  const highlightedHtml =
    language && hljs.getLanguage(language)
      ? hljs.highlight(code, { language, ignoreIllegals: true }).value
      : null;

  return (
    <div
      dir="ltr"
      className={`${label ? "my-2" : "my-4"} overflow-hidden rounded-2xl border border-border/60 bg-card/70`}
    >
      <div className="flex items-center justify-between gap-2 px-4 pt-2.5 pb-1.5 text-xs text-muted-foreground">
        <span className="font-sans font-medium select-none">
          {label ?? language}
        </span>
        <button
          type="button"
          onClick={() => void copy()}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-md px-2 py-1 text-xs text-muted-foreground transition-colors hover:bg-muted/70 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none"
          aria-label={copied ? "Copied code" : "Copy code"}
        >
          {copied ? (
            <>
              <CheckIcon className="size-3.5" aria-hidden="true" />
              <span>Copied</span>
            </>
          ) : (
            <>
              <CopyIcon className="size-3.5" aria-hidden="true" />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>
      <div
        className={`${label ? "max-h-72 overflow-auto" : "overflow-x-auto"} px-4 pt-1 pb-4`}
      >
        <pre className="m-0 bg-transparent font-mono text-[0.875rem] leading-6 text-foreground">
          {highlightedHtml !== null ? (
            <code
              className="hljs block w-max min-w-full"
              dangerouslySetInnerHTML={{ __html: highlightedHtml }}
            />
          ) : (
            <code className="block w-max min-w-full">{code}</code>
          )}
        </pre>
      </div>
    </div>
  );
}
