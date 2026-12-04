import { CodeBlock } from "#/features/chat/transcript/code-block";
import { cn } from "#/lib/utils";
import { isValidElement } from "react";
import type { ComponentPropsWithoutRef, ReactNode } from "react";
import { defaultComponents } from "streamdown";
import type { ExtraProps } from "streamdown";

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

type MarkdownCodeProps = ComponentPropsWithoutRef<"code"> &
  ExtraProps & {
    "data-block"?: string;
  };

export function MarkdownCode({
  className,
  children,
  "data-block": dataBlock,
  node,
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
  if (language === "mermaid") {
    return (
      <defaultComponents.code
        {...props}
        className={className}
        data-block={dataBlock}
        node={node}
      >
        {children}
      </defaultComponents.code>
    );
  }
  const code = stripTrailingNewline(extractCodeText(children));

  return <CodeBlock code={code} language={language} />;
}
