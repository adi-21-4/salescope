import { useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Pencil } from "lucide-react";
import { uploadDataset, type UploadedDataset } from "@/api/datasets";
import RenameForm from "@/components/RenameForm";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useWorkspace } from "@/hooks/useWorkspace";
import { datasetLabel } from "@/lib/datasets";

const STATUS_LABEL: Record<UploadedDataset["status"], string> = {
  uploaded: "Uploaded",
  mapping_pending: "Needs column review",
  mapping_confirmed: "Mapping confirmed",
  cleaned: "Ready",
  failed: "Failed",
};

export default function Upload() {
  const navigate = useNavigate();
  const { datasets, loadFailed, refreshDatasets, renameDataset } = useWorkspace();
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  async function handleFile(file: File) {
    setError(null);
    setIsUploading(true);
    setProgress(0);
    try {
      const dataset = await uploadDataset(file, setProgress);
      navigate(`/datasets/${dataset.id}/mapping`);
    } catch (err: any) {
      setError(err?.response?.data?.detail ?? "Upload failed");
    } finally {
      setIsUploading(false);
    }
  }

  function onDrop(e: React.DragEvent) {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) handleFile(file);
  }

  return (
    <div className="flow-page-enter mx-auto max-w-3xl space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Upload sales data</CardTitle>
        </CardHeader>
        <CardContent>
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={onDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`flex cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed p-10 text-center transition-colors ${
              isDragging ? "border-[var(--accent)] bg-[var(--accent-soft)]" : "border-[hsl(var(--border))] hover:border-[var(--accent)] hover:bg-[var(--accent-soft)]"
            }`}
          >
            <p className="font-medium">Drag & drop a CSV or Excel file here</p>
            <p className="mt-1 text-sm text-[hsl(var(--muted-foreground))]">or click to browse</p>
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,.xlsx,.xls"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleFile(file);
                e.target.value = "";
              }}
            />
          </div>
          {isUploading && (
            <div className="mt-4">
              <div className="h-2 w-full overflow-hidden rounded-full bg-[hsl(var(--muted))]">
                <div
                  className="h-full origin-left bg-[var(--accent)] transition-transform duration-300 ease-out"
                  style={{ transform: `scaleX(${progress / 100})` }}
                />
              </div>
              <p className="mt-1 text-sm text-[hsl(var(--muted-foreground))]">Uploading… {progress}%</p>
            </div>
          )}
          {error && <p className="mt-4 text-sm text-[hsl(var(--destructive))]">{error}</p>}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Past uploads</CardTitle>
        </CardHeader>
        <CardContent>
          {loadFailed && <p className="mb-3 text-sm text-[hsl(var(--destructive))]">Could not load past uploads</p>}
          {!datasets?.length ? (
            !loadFailed && <p className="text-sm text-[hsl(var(--muted-foreground))]">{datasets ? "No uploads yet." : "Loading…"}</p>
          ) : (
            <ul className="divide-y divide-[hsl(var(--border))]">
              {datasets.map((d) => (
                <li key={d.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3 text-sm">
                  <div className="min-w-0 flex-1 basis-60">
                    {renamingId === d.id ? <RenameForm dataset={d} onRename={renameDataset} onClose={() => setRenamingId(null)} /> : <p className="flex items-center gap-1 font-medium">
                      <span className="truncate" title={d.original_filename}>{datasetLabel(d)}</span>
                      <button type="button" className="upload-rename" aria-label={`Rename ${datasetLabel(d)}`} title="Rename" onClick={() => setRenamingId(d.id)}><Pencil size={14} /></button>
                    </p>}
                    <p className="text-[hsl(var(--muted-foreground))]">
                      {d.display_name && <>{d.original_filename} · </>}
                      {d.status === "cleaned"
                        ? `${d.row_count_clean ?? 0} of ${d.row_count_raw ?? "?"} rows`
                        : `${d.row_count_raw ?? "?"} rows`}{" "}
                      · {new Date(d.uploaded_at).toLocaleString()}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-[hsl(var(--muted))] px-3 py-1 text-xs">
                      {STATUS_LABEL[d.status]}
                    </span>
                    {d.status === "cleaned" && (d.row_count_clean ?? 0) > 0 && (
                      <Link to={`/dashboard/${d.id}`} className="font-medium text-[var(--accent-text)] hover:underline">
                        View dashboard
                      </Link>
                    )}
                    {d.status === "mapping_pending" && (
                      <Link to={`/datasets/${d.id}/mapping`} className="font-medium text-[var(--accent-text)] hover:underline">
                        Review mapping
                      </Link>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
          <div className="mt-4">
            <Button variant="outline" onClick={refreshDatasets}>
              Refresh
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
