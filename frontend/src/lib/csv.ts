type Cell = string | number | null;

function escapeCell(value: Cell) {
  if (value === null) return "";
  if (typeof value === "number") return String(value);
  // Spreadsheets run text starting with these as a formula; a leading ' keeps it as text.
  const text = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

export const toCsv = (rows: Cell[][]) => rows.map((row) => row.map(escapeCell).join(",")).join("\r\n");

export function downloadCsv(filename: string, rows: Cell[][]) {
  // The byte order mark makes Excel read names in any script correctly.
  const url = URL.createObjectURL(new Blob(["\uFEFF", toCsv(rows)], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
