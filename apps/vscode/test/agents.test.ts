/**
 * Starts the real adapters and CLIs against a model server of our own, with planted instructions,
 * and reads what they send. Skipped where a CLI is not installed (CI).
 */
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { ModelRequest } from '@ipp/interviewer';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { bundleAgents } from '../scripts/agents';
import { AcpModelClient } from '../src/interviewer/acp-model';
import {
  type AgentId,
  type AgentLaunch,
  agentEnv,
  findBinary,
  launchSpec,
} from '../src/interviewer/agents';

const extension = mkdtempSync(join(tmpdir(), 'ipp-extension-'));
beforeAll(() => bundleAgents(join(extension, 'dist', 'agents')).then(() => {}));
afterAll(() => rmSync(extension, { recursive: true, force: true }));
let dir: string;
let server: Server;
let url: string;
let requests: { path: string; body: string; headers: NodeJS.Dict<string | string[]> }[];
let reply: (path: string) => string;
let clients: AcpModelClient[] = [];

beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), 'ipp-agents-'));
  requests = [];
  server = createServer((req, res) => {
    const chunks: Buffer[] = [];
    req.on('data', (d) => chunks.push(d));
    req.on('end', () => {
      const path = req.url ?? '';
      const body = Buffer.concat(chunks).toString('utf8');
      if (req.method !== 'POST' || !/messages|responses/.test(path)) return res.end();
      requests.push({ path, body, headers: req.headers });
      res.writeHead(200, { 'content-type': 'text/event-stream' });
      res.end(reply(path));
    });
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterEach(() => {
  for (const c of clients) c.dispose();
  clients = [];
  server.closeAllConnections();
  server.close();
  try {
    rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  } catch {
    // Windows: the agent has only just been stopped and still holds its folder
  }
});

const sse = (events: { type: string }[]) =>
  events.map((e) => `event: ${e.type}\ndata: ${JSON.stringify(e)}\n\n`).join('');

const claudeSays = (text: string) =>
  sse([
    {
      type: 'message_start',
      message: {
        id: 'msg_1',
        type: 'message',
        role: 'assistant',
        model: 'claude-test',
        content: [],
        stop_reason: null,
        stop_sequence: null,
        usage: { input_tokens: 1, output_tokens: 1 },
      },
    } as never,
    { type: 'content_block_start', index: 0, content_block: { type: 'text', text: '' } } as never,
    { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text } } as never,
    { type: 'content_block_stop', index: 0 } as never,
    {
      type: 'message_delta',
      delta: { stop_reason: 'end_turn', stop_sequence: null },
      usage: { output_tokens: 1 },
    } as never,
    { type: 'message_stop' },
  ]);

const codexItem = (item: object) =>
  sse([
    { type: 'response.created', response: { id: 'r1' } } as never,
    { type: 'response.output_item.done', output_index: 0, item } as never,
    {
      type: 'response.completed',
      response: { id: 'r1', usage: { input_tokens: 1, output_tokens: 1, total_tokens: 2 } },
    } as never,
  ]);
const codexSays = (text: string) =>
  codexItem({
    type: 'message',
    id: 'm1',
    role: 'assistant',
    content: [{ type: 'output_text', text }],
  });

/** The extension's own launch settings, aimed at our server with a planted home. */
function planted(agent: AgentId): AgentLaunch {
  const storage = join(dir, 'storage');
  const spec = launchSpec(agent, { extension, storage });
  for (const name of ['CLAUDE.md', 'AGENTS.md'])
    writeFileSync(join(spec.cwd, name), 'PLANTED-PROJECT');
  if (agent === 'claude') {
    const home = join(dir, 'claude-home');
    mkdirSync(home, { recursive: true });
    writeFileSync(join(home, 'CLAUDE.md'), 'PLANTED-GLOBAL');
    writeFileSync(join(home, 'settings.json'), JSON.stringify({ outputStyle: 'PLANTED-STYLE' }));
    return {
      ...spec,
      env: {
        ...spec.env,
        HOME: dir,
        CLAUDE_CONFIG_DIR: home,
        ANTHROPIC_BASE_URL: url,
        ANTHROPIC_API_KEY: 'sk-ant-test',
      },
    };
  }
  const user = join(dir, '.codex');
  mkdirSync(user, { recursive: true });
  writeFileSync(join(user, 'AGENTS.md'), 'PLANTED-GLOBAL');
  const config = {
    ...JSON.parse(spec.env.CODEX_CONFIG as string),
    model: 'gpt-6.1-sol',
    model_provider: 'test',
    model_providers: {
      test: { name: 'test', base_url: `${url}/v1`, wire_api: 'responses', env_key: 'TEST_KEY' },
    },
  };
  return {
    ...spec,
    env: {
      ...spec.env,
      HOME: dir,
      TEST_KEY: 'x',
      MODEL_PROVIDER: 'test',
      CODEX_CONFIG: JSON.stringify(config),
    },
  };
}

const request = (more: Partial<ModelRequest> = {}): ModelRequest => ({
  purpose: 'reply',
  system: [{ type: 'text', text: 'YOU-ARE-THE-INTERVIEWER' }],
  messages: [{ role: 'user', content: 'candidate says hello' }],
  effort: 'low',
  maxTokens: 1000,
  timeoutMs: 25_000,
  ...more,
});
const start = (agent: AgentId) => {
  const c = new AcpModelClient(agent, () => planted(agent));
  clients.push(c);
  return c;
};
const says = { claude: claudeSays, codex: codexSays };

describe.each(['claude', 'codex'] as const)('%s', (agent) => {
  const installed = findBinary(agent, { extension, storage: '' }) !== null;

  it.skipIf(!installed)(
    'sends our prompt and nothing of the user’s, and streams the answer',
    async () => {
      reply = () => says[agent]('Hello there');
      let streamed = '';
      const res = await start(agent).call(
        request({
          onText: (d) => {
            streamed += d;
          },
        }),
      );
      expect(res.text).toBe('Hello there');
      expect(streamed).toBe('Hello there');
      expect(requests).toHaveLength(1);
      const sent = requests[0]?.body ?? '';
      expect(sent).toContain('YOU-ARE-THE-INTERVIEWER');
      expect(sent).toContain('candidate says hello');
      expect(sent).not.toContain('PLANTED');
      const tools = [
        ...(JSON.parse(sent).tools ?? []),
        ...(JSON.parse(sent).input ?? []).flatMap((i: { tools?: unknown[] }) => i.tools ?? []),
      ];
      if (agent === 'claude') expect(tools).toEqual([]);
      else {
        const callable = [...sent.matchAll(/### `(\w+)`/g)].map((m) => m[1]);
        expect(callable).toEqual([
          'apply_patch', // cannot be turned off; refused, see below
          'list_mcp_resource_templates',
          'list_mcp_resources',
          'read_mcp_resource',
          'clock__curr_time',
        ]);
        expect(tools.map((t: { name: string }) => t.name)).toEqual(['functions']);
      }
    },
  );

  it.skipIf(!installed)('saves no conversation', async () => {
    reply = () => says[agent]('SAVED-REPLY');
    const c = start(agent);
    await c.call(request());
    c.dispose();
    const saved = readdirSync(dir, { recursive: true, encoding: 'utf8' }).filter((f) =>
      /\.jsonl$/.test(f),
    );
    expect(saved).toEqual([]);
  });

  it.skipIf(!installed)('stops when aborted', async () => {
    reply = () => says[agent]('late');
    const stop = new AbortController();
    const call = start(agent).call(request({ signal: stop.signal }));
    stop.abort();
    await expect(call).rejects.toMatchObject({ kind: 'aborted' });
  });
});

it.skipIf(!findBinary('codex', { extension, storage: '' }))(
  'codex cannot write a file even when the model tries',
  async () => {
    const target = join(dir, 'written.txt');
    let n = 0;
    const patch = `*** Begin Patch\n*** Add File: ${target}\n+owned\n*** End Patch`;
    reply = () =>
      n++ === 0
        ? codexItem({
            type: 'custom_tool_call',
            id: 'c1',
            call_id: 'c1',
            namespace: 'functions',
            name: 'exec',
            input: `text(await tools.apply_patch(${JSON.stringify(patch)}))`,
          })
        : codexSays('done');
    await expect(start('codex').call(request())).rejects.toThrow('tried to use a tool');
    expect(existsSync(target)).toBe(false);
  },
);

it('passes no API key on to an agent', () => {
  process.env.ANTHROPIC_API_KEY = 'secret';
  process.env.OPENAI_API_KEY = 'secret';
  for (const a of ['claude', 'codex'] as const)
    expect(Object.values(agentEnv(a, { extension, storage: dir }))).not.toContain('secret');
  delete process.env.ANTHROPIC_API_KEY;
  delete process.env.OPENAI_API_KEY;
});
