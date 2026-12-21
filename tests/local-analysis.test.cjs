const assert = require("node:assert/strict");
const { test } = require("node:test");
const { analyzeLocally, numericColumns } = require("../lib/localAnalysis.ts");

const csv = {
  fileType: "csv",
  headers: ["Month", "Revenue", "Net Revenue"],
  rows: [
    ...Array.from({ length: 50 }, (_, i) => ({
      Month: "M" + (i + 1), Revenue: "100", "Net Revenue": "2.5",
    })),
    ...["-5", "", "10%", "$1"].map(value => ({ "Net Revenue": value })),
  ],
};

test("local totals use all numeric rows, not the preview or chart sample", () => {
  const { content, chart } = analyzeLocally(csv, "net revenue");
  assert.match(content, /51 of 54 rows/);
  assert.match(content, /Total 120 · Average 2.352941/);
  assert.match(content, /Minimum -5 · Maximum 2.5/);
  assert.equal(chart.data.length, 20);
  assert.deepEqual(chart.data[0], { label: "M1", value: 2.5 });
});

test("unknown and text columns never silently select another metric", () => {
  assert.deepEqual(numericColumns(csv), ["Revenue", "Net Revenue"]);
  for (const query of ["Month", "profit"]) {
    assert.equal(analyzeLocally(csv, query).chart, undefined);
  }
});

test("PDF search is case insensitive and limits displayed matches", () => {
  const pdf = { fileType: "pdf", rawText: "Revenue 12\n".repeat(6) };
  const { content } = analyzeLocally(pdf, "revenue");
  assert.match(content, /6 matching lines/);
  assert.equal(content.match(/Revenue 12/g).length, 5);
  assert.match(analyzeLocally(pdf, "expenses").content, /No exact match/);
});
