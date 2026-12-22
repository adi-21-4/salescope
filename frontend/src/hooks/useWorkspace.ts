import { useOutletContext } from "react-router-dom";
import type { UploadedDataset } from "@/api/datasets";

/** What Layout shares with the page inside it, so both show the same files. */
export interface Workspace {
  datasets: UploadedDataset[] | null;
  loadFailed: boolean;
  refreshDatasets: () => void;
  renameDataset: (dataset: UploadedDataset, name: string) => Promise<void>;
  setIsDashboardReady: (isReady: boolean) => void;
}

export const useWorkspace = () => useOutletContext<Workspace>();
