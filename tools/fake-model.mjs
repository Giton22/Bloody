// A stand-in for an OpenAI-compatible model, for trying Bloody without a key or a cost.
// Usage: node tools/fake-model.mjs [port]
// "run: COMMAND" calls run_command. "slow" answers a word at a time. Anything else is echoed.
import { createServer } from "node:http";

const port = Number(process.argv[2] ?? 11999);
const pause = (ms) => new Promise((done) => setTimeout(done, ms));

createServer(async (request, response) => {
  let body = "";
  for await (const chunk of request) body += chunk;
  if (request.method !== "POST" || !request.url.endsWith("/chat/completions")) {
    response.writeHead(404).end();
    return;
  }
  const messages = JSON.parse(body).messages;
  const last = messages.at(-1);
  const text = typeof last.content === "string" ? last.content : JSON.stringify(last.content);
  response.writeHead(200, { "content-type": "text/event-stream" });
  const send = (delta, finish_reason = null) =>
    response.write(`data: ${JSON.stringify({ choices: [{ index: 0, delta, finish_reason }] })}\n\n`);
  const command = last.role === "user" && /^run: (.+)/s.exec(text)?.[1];
  if (command) {
    const call = { name: "run_command", arguments: JSON.stringify({ command }) };
    send({ tool_calls: [{ index: 0, id: `call_${Date.now()}`, type: "function", function: call }] }, "tool_calls");
  } else {
    const answer = last.role === "tool" ? `The tool returned ${text}` : `You said: ${text}`;
    for (const word of answer.split(/(?<= )/)) {
      send({ content: word });
      if (/slow/.test(text)) await pause(400);
    }
    send({}, "stop");
  }
  response.end("data: [DONE]\n\n");
}).listen(port, "127.0.0.1", () => console.log(`http://127.0.0.1:${port}/v1`));
