import type { UploadedDataset } from "@/api/datasets";

/** "june_sales-2026.csv" reads better as "june sales 2026". */
export function filenameLabel(dataset: UploadedDataset) {
  return dataset.original_filename.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim() || dataset.original_filename;
}

export function datasetLabel(dataset: UploadedDataset) {
  return dataset.display_name || filenameLabel(dataset);
}
