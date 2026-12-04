import { FlameIcon, PlugIcon } from "lucide-react";

import { siCloudflare, siGithub, siWolfram } from "simple-icons";

const paths = new Map([
  [siGithub.title, siGithub.path],
  [siCloudflare.title, siCloudflare.path],
  [siWolfram.title, siWolfram.path],
]);

export function ServerIcon({ brand }: { brand: string }) {
  if (brand === "Firecrawl")
    return <FlameIcon aria-hidden="true" className="size-4 shrink-0" />;

  const path = paths.get(brand);
  return path ? (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="currentColor"
      className="size-4 shrink-0"
    >
      <path d={path} />
    </svg>
  ) : (
    <PlugIcon aria-hidden="true" className="size-4 shrink-0" />
  );
}
