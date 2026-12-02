import { cn } from "#/lib/utils";
import hljs from "highlight.js/lib/common";
import { CheckIcon, CopyIcon } from "lucide-react";
import { isValidElement, useEffect, useRef, useState } from "react";
import type { ComponentPropsWithoutRef, ReactNode } from "react";

const languagePattern = /language-([^\s]+)/;

function extractCodeText(children: ReactNode): string {
  if (typeof children === "string") return children;
  if (Array.isArray(children)) {
    return children.map(extractCodeText).join("");
  }
  if (
    isValidElement<{ children?: ReactNode }>(children) &&
    children.props.children !== undefined
  ) {
    return extractCodeText(children.props.children);
  }
  return "";
}

function stripTrailingNewline(code: string) {
  return code.endsWith("\n") ? code.slice(0, -1) : code;
}

type MarkdownCodeProps = ComponentPropsWithoutRef<"code"> & {
  "data-block"?: string;
  node?: unknown;
};

export function MarkdownCode({
  className,
  children,
  "data-block": dataBlock,
  node: _node,
  ...props
}: MarkdownCodeProps) {
  if (dataBlock === undefined) {
    return (
      <code
        className={cn(
          "rounded-md bg-muted/80 px-1.5 py-0.5 font-mono text-[0.875em] text-foreground",
          className,
        )}
        {...props}
      >
        {children}
      </code>
    );
  }

  const language = className?.match(languagePattern)?.[1]?.toLowerCase() ?? "";
  const code = stripTrailingNewline(extractCodeText(children));

  return <CodeBlock code={code} language={language} />;
}

function CodeBlock({ code, language }: { code: string; language: string }) {
  const [copied, setCopied] = useState(false);
  const timeoutRef = useRef<ReturnType<typeof setTimeout>>(null);

  useEffect(() => {
    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, []);

  const highlightedHtml =
    language && hljs.getLanguage(language)
      ? hljs.highlight(code, { language, ignoreIllegals: true }).value
      : null;

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
      timeoutRef.current = setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failures in restricted environments
    }
  }

  return (
    <div
      dir="ltr"
      className="my-4 overflow-hidden rounded-2xl border border-border/60 bg-card/70"
    >
      <div className="flex items-center justify-between gap-2 px-4 pt-2.5 pb-1.5 text-xs text-muted-foreground">
        <span className="font-sans font-medium select-none">{language}</span>
        <button
          type="button"
          onClick={() => void handleCopy()}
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
      <div className="scrollbar-thin overflow-x-auto px-4 pt-1 pb-4">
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
