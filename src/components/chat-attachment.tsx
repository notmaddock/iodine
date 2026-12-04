import { Button } from "#/components/ui/button";
import { FileImage, FileText, X } from "lucide-react";

export function ChatAttachmentCard({
  name,
  image,
  onRemove,
  savedType,
}: {
  name: string;
  image?: string;
  onRemove?: () => void;
  savedType?: "image" | "document";
}) {
  if (image && !onRemove) {
    return (
      <img
        src={image}
        alt={name}
        className="max-h-64 max-w-full self-end rounded-2xl border object-contain"
      />
    );
  }

  const Icon = savedType === "image" ? FileImage : FileText;
  return (
    <div className="flex min-w-0 max-w-full items-center gap-2 rounded-xl border bg-muted/50 p-1.5">
      {image ? (
        <img
          src={image}
          alt=""
          className="size-9 shrink-0 rounded-lg object-cover"
        />
      ) : (
        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-background text-muted-foreground">
          <Icon className="size-4" aria-hidden="true" />
        </span>
      )}
      <div className="min-w-0 pr-1">
        <div title={name} className="max-w-40 truncate text-sm font-medium">
          {name}
        </div>
        <div className="text-xs text-muted-foreground">
          {savedType ? "File no longer available" : image ? "Image" : "PDF"}
        </div>
      </div>
      {onRemove && (
        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          className="shrink-0 self-start rounded-full"
          aria-label={`Remove ${name}`}
          onClick={onRemove}
        >
          <X />
        </Button>
      )}
    </div>
  );
}
