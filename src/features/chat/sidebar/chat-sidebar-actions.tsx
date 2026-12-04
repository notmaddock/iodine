import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "#/components/ui/alert-dialog";
import { Button } from "#/components/ui/button";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuTrigger,
} from "#/components/ui/context-menu";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "#/components/ui/dialog";
import { Input } from "#/components/ui/input";
import { chatTitle } from "#/features/chat/chat-history";
import { PencilIcon, PinIcon, PinOffIcon, Trash2Icon } from "lucide-react";
import { useId, useRef, useState } from "react";
import type { ReactNode } from "react";
import { toast } from "sonner";

export function ChatSidebarActions({
  children,
  title,
  disabled,
  pinned,
  onPin,
  onRename,
  onDelete,
}: {
  children: ReactNode;
  title: string;
  disabled: boolean;
  pinned: boolean;
  onPin: () => Promise<void>;
  onRename: (title: string) => Promise<void>;
  onDelete: () => Promise<void>;
}) {
  const [action, setAction] = useState<"rename" | "delete">();
  const [name, setName] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const rowRef = useRef<HTMLDivElement>(null);
  const parsed = chatTitle.safeParse(name);

  function close(open: boolean) {
    if (!open && !submitting) setAction(undefined);
  }

  async function submit(mutate: () => Promise<void>, error: string) {
    if (submitting) return;
    setSubmitting(true);
    try {
      await mutate();
      setAction(undefined);
    } catch {
      toast.error(error);
    } finally {
      setSubmitting(false);
    }
  }

  if (disabled && !action) return children;

  return (
    <>
      <ContextMenu>
        <ContextMenuTrigger ref={rowRef}>{children}</ContextMenuTrigger>
        <ContextMenuContent>
          <ContextMenuItem
            disabled={disabled || submitting}
            onClick={() =>
              void submit(
                onPin,
                pinned
                  ? "Couldn’t unpin this chat."
                  : "Couldn’t pin this chat.",
              )
            }
          >
            {pinned ? <PinOffIcon /> : <PinIcon />}
            {pinned ? "Unpin" : "Pin"}
          </ContextMenuItem>
          <ContextMenuItem
            disabled={disabled || submitting}
            onClick={() => {
              setName(title);
              setAction("rename");
            }}
          >
            <PencilIcon />
            Rename
          </ContextMenuItem>
          <ContextMenuItem
            disabled={disabled || submitting}
            variant="destructive"
            onClick={() => setAction("delete")}
          >
            <Trash2Icon />
            Delete
          </ContextMenuItem>
        </ContextMenuContent>
      </ContextMenu>
      <Dialog open={action === "rename"} onOpenChange={close}>
        <DialogContent
          initialFocus={inputRef}
          finalFocus={() => rowRef.current?.querySelector("a") ?? false}
          showCloseButton={!submitting}
        >
          <DialogHeader>
            <DialogTitle>Rename chat</DialogTitle>
            <DialogDescription>
              Enter a title of up to 80 characters.
            </DialogDescription>
          </DialogHeader>
          <form
            className="grid gap-4"
            onSubmit={(event) => {
              event.preventDefault();
              if (parsed.success) {
                void submit(
                  () => onRename(parsed.data),
                  "Couldn’t rename this chat.",
                );
              }
            }}
          >
            <label htmlFor={inputId} className="sr-only">
              Chat title
            </label>
            <Input
              id={inputId}
              ref={inputRef}
              value={name}
              onChange={(event) => setName(event.target.value)}
              readOnly={submitting}
              required
            />
            <DialogFooter>
              <DialogClose
                render={<Button variant="outline" disabled={submitting} />}
              >
                Cancel
              </DialogClose>
              <Button
                type="submit"
                disabled={
                  submitting || !parsed.success || parsed.data === title
                }
              >
                {submitting ? "Saving…" : "Save"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      <AlertDialog open={action === "delete"} onOpenChange={close}>
        <AlertDialogContent
          finalFocus={() => rowRef.current?.querySelector("a") ?? false}
        >
          <AlertDialogHeader>
            <AlertDialogTitle>Delete chat?</AlertDialogTitle>
            <AlertDialogDescription className="wrap-anywhere">
              “{title}” and its messages will be permanently deleted.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel
              render={<Button variant="outline" disabled={submitting} />}
            >
              Cancel
            </AlertDialogCancel>
            <Button
              variant="destructive"
              disabled={submitting}
              onClick={() =>
                void submit(onDelete, "Couldn’t delete this chat.")
              }
            >
              {submitting ? "Deleting…" : "Delete"}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
