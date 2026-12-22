import { useRef, useState } from "react";
import type { UploadedDataset } from "@/api/datasets";
import { datasetLabel, filenameLabel } from "@/lib/datasets";

interface Props {
  dataset: UploadedDataset;
  onRename: (dataset: UploadedDataset, name: string) => Promise<void>;
  onClose: () => void;
}

/** Enter or clicking away saves, Escape cancels, and an empty name restores the file's own. */
export default function RenameForm({ dataset, onRename, onClose }: Props) {
  const [name, setName] = useState(() => datasetLabel(dataset));
  const [error, setError] = useState<string | null>(null);
  // Closing the field also blurs it, which must not save a second time.
  const isDone = useRef(false);

  async function save() {
    if (isDone.current) return;
    isDone.current = true;
    if (name.trim() !== datasetLabel(dataset)) {
      try {
        await onRename(dataset, name);
      } catch {
        isDone.current = false;
        setError("Couldn't save. Try again.");
        return;
      }
    }
    onClose();
  }

  return (
    <form className="rename-form" onSubmit={(event) => { event.preventDefault(); save(); }}>
      <input
        autoFocus
        value={name}
        maxLength={120}
        placeholder={filenameLabel(dataset)}
        aria-label={`New name for ${datasetLabel(dataset)}`}
        aria-invalid={!!error}
        onFocus={(event) => event.target.select()}
        onChange={(event) => { setName(event.target.value); setError(null); }}
        onBlur={save}
        onKeyDown={(event) => { if (event.key === "Escape") { isDone.current = true; onClose(); } }}
      />
      <small role={error ? "alert" : undefined}>{error ?? "Enter to save, Esc to cancel"}</small>
    </form>
  );
}
