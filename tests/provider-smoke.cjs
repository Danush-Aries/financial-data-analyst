// Run after npm run build. Both the fake provider and Next.js bind only to loopback.
const assert = require("node:assert/strict");
const http = require("node:http");
const { spawn } = require("node:child_process");
const { once } = require("node:events");
const { setTimeout: sleep } = require("node:timers/promises");

const requests = [];
const provider = http.createServer(async (req, res) => {
  let body = "";
  for await (const chunk of req) body += chunk;
  const data = JSON.parse(body);
  requests.push(data);
  if (data.messages.at(-1).content === "simulate limit") {
    res.writeHead(429, { "content-type": "application/json", "x-should-retry": "false" });
    return res.end(JSON.stringify({ type: "error", error: { type: "rate_limit_error", message: "limit" } }));
  }
  if (!data.stream) {
    res.writeHead(200, { "content-type": "application/json" });
    return res.end(JSON.stringify({ content: [{ type: "text", text: "Summary" }] }));
  }
  res.writeHead(200, { "content-type": "text/event-stream" });
  for (const text of ["Revenue", " 100"]) {
    const event = { type: "content_block_delta", index: 0, delta: {type: "text_delta", text} };
    res.write(`event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`);
  }
  res.end('event: message_stop\ndata: {"type":"message_stop"}\n\n');
});

async function main() {
  provider.listen(0, "127.0.0.1");
  await once(provider, "listening");
  const port = process.env.TEST_PORT || "3176";
  const base = "http://127.0.0.1:" + port;
  const app = spawn(process.execPath, [require.resolve("next/dist/bin/next"), "start",
    "--hostname", "127.0.0.1", "--port", port], {
    stdio: "inherit",
    env: {
      PATH: process.env.PATH,
      NEXT_TELEMETRY_DISABLED: "1",
      ANTHROPIC_API_KEY: "test-only",
      ANTHROPIC_BASE_URL: "http://127.0.0.1:" + provider.address().port,
    }
  });

  try {
    for (let i = 0; i < 100; i++) {
      assert.equal(app.exitCode, null, "Next.js failed to start");
      if ((await fetch(base).catch(() => null))?.ok) break;
      await sleep(300);
    }
    const request = (path, method, body) => fetch(base + path, {
      method, headers: { "content-type": "application/json" }, body: JSON.stringify(body)
    });
    const file = {fileName: "sample.csv", fileContent: "Month,Revenue\nJan,100"};
    const summary = await request("/api/analyze", "PUT", file);
    assert.equal(summary.status, 200);
    assert.deepEqual(await summary.json(), {summary: "Summary"});
    assert.match(requests[0].model, /haiku/);
    const messages = [
      {role: "user", content: "What is the total?"},
      {role: "assistant", content: "100"},
      {role: "user", content: "Which month?"}
    ];
    const chat = await request("/api/chat", "POST", {...file, messages});
    assert.equal(chat.status, 200);
    assert.equal(await chat.text(), "Revenue 100");
    assert.match(requests[1].model, /sonnet/);
    assert.match(requests[1].messages[0].content, /Jan,100/);
    assert.deepEqual(requests[1].messages.slice(1), messages.slice(1));

    messages.at(-1).content = "simulate limit";
    const limited = await request("/api/chat", "POST", {...file, messages});
    assert.equal(limited.status, 429);
    assert.deepEqual(await limited.json(), {error: "Rate limited"});
    console.log("PASS: mocked summary, follow-up context, streaming and rate limit");
  } finally {
    app.kill();
    provider.close();
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
