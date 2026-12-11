// From the prototype (tools/mcp-client.mjs). A minimal MCP client over stdio for `solidcraft-cli mcp --headless`: enough to run engine
// commands (`call_command`) on one headless design session. Used by the dev bridge and tests.
import { spawn } from "node:child_process";
import { createInterface } from "node:readline";

export class HeadlessSolidCraft {
  /** @param {{cli?: string, design?: string}} opts */
  constructor({ cli = process.env.SOLIDCRAFT_CLI || "solidcraft-cli", design, allow = [] } = {}) {
    const args = ["mcp", "--headless", ...allow.flatMap((d) => ["--allow-path", d])];
    if (design) args.push("--in", design);
    this.child = spawn(cli, args, { stdio: ["pipe", "pipe", "pipe"] });
    this.nextId = 1;
    this.pending = new Map();
    this.stderr = "";
    this.child.stderr.on("data", (d) => { this.stderr = (this.stderr + d).slice(-4000); });
    this.child.on("exit", (code) => {
      for (const { reject } of this.pending.values()) reject(new Error(`solidcraft-cli exited (${code}): ${this.stderr}`));
      this.pending.clear();
    });
    createInterface({ input: this.child.stdout }).on("line", (line) => {
      let msg;
      try { msg = JSON.parse(line); } catch { return; }
      const p = this.pending.get(msg.id);
      if (!p) return;
      this.pending.delete(msg.id);
      if (msg.error) p.reject(new Error(msg.error.message));
      else p.resolve(msg.result);
    });
    this.ready = this.#rpc("initialize", {
      protocolVersion: "2025-06-18",
      capabilities: {},
      clientInfo: { name: "cadlab", version: "0.1.0" },
    }).then(() => this.#send({ jsonrpc: "2.0", method: "notifications/initialized" }));
    this.ready.catch(() => {}); // reported by the first execute
  }

  #send(msg) { this.child.stdin.write(JSON.stringify(msg) + "\n"); }

  #rpc(method, params) {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.#send({ jsonrpc: "2.0", id, method, params });
    });
  }

  /** Run one engine command; resolves to its result, rejects with the engine's error. */
  async execute(command, params = {}) {
    await this.ready;
    const res = await this.#rpc("tools/call", { name: "call_command", arguments: { id: command, params } });
    const text = (res.content ?? []).filter((c) => c.type === "text").map((c) => c.text).join("\n");
    if (res.isError) throw new Error(text || "command failed");
    try { return JSON.parse(text); } catch { return text; }
  }

  close() { this.child.kill(); }
}
