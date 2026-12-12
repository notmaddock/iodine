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
import { Trash2Icon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

export type ChatManagement = {
  status: "ready" | "loading" | "error";
  total: number;
  pinned: number;
  onDeleteAll?: () => Promise<void>;
};

export function ChatsSection({
  open,
  chats,
}: {
  open: boolean;
  chats: ChatManagement;
}) {
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const { status, total, pinned, onDeleteAll } = chats;

  async function confirmDelete() {
    if (!onDeleteAll || deleting || !total) return;
    setDeleting(true);
    try {
      await onDeleteAll();
      setConfirming(false);
    } catch {
      toast.error("Couldn’t delete all chats.");
    } finally {
      setDeleting(false);
    }
  }

  if (!open) return null;
  if (status !== "ready") {
    return (
      <p role="status" className="text-muted-foreground">
        {status === "loading"
          ? "Loading chats…"
          : "Couldn’t load chat history."}
      </p>
    );
  }

  return (
    <div className="space-y-5">
      <dl className="space-y-4 tabular-nums">
        <div className="flex justify-between">
          <dt className="font-medium">Total chats</dt>
          <dd>{total}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="font-medium">Pinned chats</dt>
          <dd>{pinned}</dd>
        </div>
      </dl>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-5">
        <div>
          <h3 className="font-medium">Delete all chats</h3>
          <p className="text-muted-foreground">
            Permanently remove all saved chats, including pinned chats.
          </p>
        </div>
        <Button
          variant="destructive"
          disabled={!total || !onDeleteAll || deleting}
          onClick={() => setConfirming(true)}
        >
          <Trash2Icon aria-hidden="true" />
          Delete all
        </Button>
      </div>
      <AlertDialog
        open={confirming}
        onOpenChange={(next) => {
          if (!deleting) setConfirming(next);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete all chats?</AlertDialogTitle>
            <AlertDialogDescription>
              All saved chats and their messages will be permanently deleted.
              This can’t be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel
              render={<Button variant="outline" disabled={deleting} />}
            >
              Cancel
            </AlertDialogCancel>
            <Button
              variant="destructive"
              disabled={deleting || !onDeleteAll || !total}
              onClick={() => void confirmDelete()}
            >
              {deleting ? "Deleting…" : "Delete all"}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
