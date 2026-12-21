# Financial Data Analyst

Explore CSV files and text-based PDFs in a Next.js chat application. Preview the
data, ask a question, and inspect streamed answers and inline charts. Check all
figures against the source before using them for decisions.

## Run locally

Use Node.js 22.13 or newer on a supported LTS release. Install with npm and keep
the lockfile in sync.

```bash
git clone https://github.com/Danush-Aries/financial-data-analyst.git
cd financial-data-analyst
npm ci
npm run dev -- --hostname 127.0.0.1
```

Open http://127.0.0.1:3000. Try a CSV named `sample.csv` with these rows.

```csv
month,revenue,cost
January,120,80
February,140,92
```

Without a provider key, enter a numeric column name such as `revenue` to see
statistics across all CSV rows and a chart of the first 20 numeric entries.
Only plain numbers count; blanks, currency symbols and percentages are skipped.
For a PDF, enter a phrase to search the extracted text. Local mode makes no
provider requests. To enable AI summaries and chat, copy `.env.example` to `.env.local`, set
`ANTHROPIC_API_KEY` there and restart the server. Never commit keys.

## Data handling

- Only upload files you have permission to process. With a key configured,
  uploading triggers an automatic summary request to Anthropic. Haiku receives
  the file name and up to 4,000 characters of extracted data.
- CSV parsing runs in the browser. The preview shows ten rows per page. AI chat
  receives column names, row count and **at most the first 50 data rows**.
  Totals and trends for larger files may be incomplete.
- PDFs are parsed on the server. The preview shows up to 2,000 characters.
  Chat receives the extracted text. Image-only scans require OCR elsewhere.
- Each AI chat request sends the file context and conversation history again.
  The server caps JSON requests at 20 MiB.
  Large inputs may exceed the model context limit or incur additional costs.
- Keep this demo on loopback. Before shared deployment, add authentication,
  rate limits, usage budgets, reverse proxy request limits and CPU and memory
  limits for PDF parsing. The app caps individual uploads at 10 MiB.

## Verify a production build

Use a clean checkout without a provider key or local environment files. Run
`npm run lint`, `npm test`, `npm run typecheck`, `npm run build` and `npm audit`. Then run
`ANTHROPIC_API_KEY= npm start -- --hostname 127.0.0.1` and use another terminal for these checks.

```bash
node tests/chat-smoke.cjs
node tests/provider-smoke.cjs
```

The first script exercises both PDF routes, CSV metadata, malformed and oversized
uploads, invalid chat requests and missing-key responses on port 3000. The
second starts its own loopback server on port 3176 and uses a local Anthropic
test double for summary, follow-up context, streaming and rate-limit responses.
Neither test requires a paid account. HTTP 503 indicates a missing key in the
provider routes. HTTP 422 indicates an unreadable PDF.

## How it works

- **Financial system prompt** — instructs Claude to prefer KPIs (percentages, deltas, anomalies, specific numbers) over generic prose, and to embed a ```chart``` fenced block whenever a visualisation would clarify the answer.
- **Chart extractor** — scans the streamed response for fenced `chart` blocks, parses the JSON spec, splits the message into text + chart parts, and renders both in the same bubble.
- **`ChartRenderer.tsx` dispatcher** — one component that switches on `spec.type` and dispatches to the right Recharts primitive (Line / Bar / Pie / Area / Scatter / Radar). Adding a new chart type is a single case.
- **Export to image** — `html-to-image` snapshots any rendered chart to PNG for pasting into a deck.

```mermaid
flowchart LR
    F[CSV / PDF upload] -->|papaparse / pdf-parse| P[Parsed data]
    Q[User question] --> API[POST /api/chat]
    P --> API
    API -->|system prompt + data| C[Claude API]
    C -->|markdown + chart JSON| EX[Chart extractor]
    EX -->|JSON spec| CR[Recharts renderer]
    EX -->|cleaned text| MSG[Message bubble]
    CR --> UI[Chat UI]
    MSG --> UI
```

## Example prompts

- *"What were the top 3 revenue months last year and how did they trend?"*
- *"Compare expenses across categories — which one grew fastest?"*
- *"Plot revenue vs cost per quarter."*
- *"Find any anomalies in this monthly burn rate."*

## Models

Chat answers use `claude-sonnet-4-6` (`app/api/chat/route.ts`); the initial file summary uses `claude-haiku-4-5-20251001` (`app/api/analyze/route.ts`).

## Environment

| Variable | Required | Description |
|---|---|---|
| `ANTHROPIC_API_KEY` | For summaries and chat | Get it at [console.anthropic.com](https://console.anthropic.com) |

## Project structure

```
├── app/
│   ├── api/chat/route.ts   # Claude API route with financial system prompt (streaming)
│   ├── api/analyze/route.ts # File upload: PDF text extraction + quick summary
│   ├── api/upload/route.ts  # Upload endpoint
│   ├── page.tsx            # Select local or provider mode on the server
│   ├── Workspace.tsx       # Chat UI + file upload + data preview
│   ├── layout.tsx          # Root layout
│   └── globals.css         # Tailwind base + CSS variables
├── components/
│   ├── FileUpload.tsx      # Drag-drop CSV / PDF
│   ├── DataTable.tsx       # Preview parsed rows
│   └── ChartRenderer.tsx   # Recharts dispatcher (line / bar / pie / area / scatter / radar)
└── lib/
    ├── localAnalysis.ts    # CSV statistics and PDF text search
    ├── requestBody.ts      # Bounded JSON and multipart request parsing
    ├── upload.ts           # Shared upload validation and PDF extraction
    └── fileParser.ts       # CSV (papaparse) + PDF (via API route) parsers
```

## Stack

Next.js 16 (App Router) · TypeScript · `@anthropic-ai/sdk` · Recharts · Tailwind CSS + Radix UI · lucide-react icons · `papaparse` + `pdf-parse` · `html-to-image`.

## Contributing

PRs welcome. New chart types go in `components/ChartRenderer.tsx` (one `case` in the dispatcher + a Recharts primitive). New file formats plug into `lib/fileParser.ts` — return the full `ParsedData` shape, including raw text, file type and name.

## License

MIT — see [LICENSE](./LICENSE).
