import type { ParsedData } from "./fileParser";
import type { ChartConfig } from "@/components/ChartRenderer";

const plainNumber = /^[-+]?(?:\d+\.?\d*|\.\d+)$/;

export function numericColumns({ headers, rows }: ParsedData) {
  return headers.filter(h => rows.some(row => plainNumber.test(row[h]?.trim())));
}

export function analyzeLocally(data: ParsedData, question: string): {
  content: string;
  chart?: ChartConfig;
} {
  const query = question.trim().toLowerCase();
  if (data.fileType === "pdf") {
    const lines = data.rawText.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
    const matches = lines.filter(line => line.toLowerCase().includes(query));
    return { content: matches.length
      ? `Found ${matches.length} matching lines. Showing up to five.\n\n${matches.slice(0, 5).join("\n\n")}`
      : "No exact match. Enter a word or phrase from the PDF to find matching lines." };
  }

  // Use every CSV row. Never interpret blanks, currency symbols or percentages as zero.
  const { rows, headers } = data;
  const metric = headers.find(h => h === question.trim()) ??
    headers.find(h => h.trim().toLowerCase() === query);
  if (!metric || !rows.some(row => plainNumber.test(row[metric]?.trim()))) {
    const available = numericColumns(data);
    return { content: available.length
      ? "Enter a numeric column name, for example: " + available.slice(0, 10).join(", ")
      : "No plain numeric values found. Remove currency symbols and percent signs before uploading." };
  }
  const label = headers.find(h => h !== metric);
  let total = 0, count = 0, min = Infinity, max = -Infinity;
  const points = [];
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const raw = row[metric]?.trim();
    if (!raw || !plainNumber.test(raw)) continue;
    const value = Number(raw);
    if (!Number.isFinite(value)) return { content: "Values exceed the supported numeric range." };
    total += value;
    min = Math.min(min, value);
    max = Math.max(max, value);
    count++;
    if (points.length < 20) points.push({ label: (label && row[label]) || String(i + 1), value });
  }
  if (!count || !Number.isFinite(total)) return { content: "Values exceed the supported numeric range." };
  const format = new Intl.NumberFormat("en-US", { maximumFractionDigits: 6 }).format;
  return {
    content: `${metric} · ${count} of ${rows.length} rows contain plain numbers.\nTotal ${format(total)} · Average ${format(total / count)}\nMinimum ${format(min)} · Maximum ${format(max)}`,
    chart: { type: "bar", title: `${metric} · first ${points.length} numeric rows`, data: points, xKey: "label", yKey: "value" },
  };
}
