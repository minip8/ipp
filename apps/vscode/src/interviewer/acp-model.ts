/**
 * A `ModelClient` for the interviewer on top of an agent spoken to over ACP. Each call is its own
 * session: the interviewer already sends the whole conversation every time.
 */
import { type ChildProcess, execFileSync, spawn } from 'node:child_process';
import { Readable, Writable } from 'node:stream';
import {
  client,
  methods,
  ndJsonStream,
  PROTOCOL_VERSION,
  type SessionUpdate,
} from '@agentclientprotocol/sdk/unstable';
import {
  type ModelClient,
  ModelError,
  type ModelRequest,
  type ModelResponse,
} from '@ipp/interviewer';
import type { AgentLaunch } from './agents';
import { extractJson, flatten } from './prompt';

const IDLE_MS = 10 * 60_000;
const AUTH_REQUIRED = -32000;
const NO_USAGE = {
  inputTokens: 0,
  outputTokens: 0,
  cacheReadInputTokens: 0,
  cacheCreationInputTokens: 0,
};

export class SignInRequired extends ModelError {
  constructor() {
    super('permanent', 'The interviewer is not signed in.');
  }
}

type Connection = ReturnType<ReturnType<typeof client>['connect']>;

interface Agent {
  child: ChildProcess;
  connection: Connection;
  ready: Promise<unknown>;
  listeners: Map<string, (u: SessionUpdate) => void>;
  exited: Promise<never>;
}

interface Spare {
  key: string;
  agent: Agent;
  session: Promise<string>;
}

export class AcpModelClient implements ModelClient {
  readonly model: string;
  /** Why the last call failed; null once one has succeeded. */
  lastError: ModelError | null = null;
  private agent: Agent | null = null;
  private spare: Spare | null = null;
  private idle: NodeJS.Timeout | undefined;
  private active = 0;

  constructor(
    label: string,
    private readonly launch: () => AgentLaunch,
    private readonly log: (line: string) => void = () => {},
  ) {
    this.model = label;
  }

  async call(req: ModelRequest): Promise<ModelResponse> {
    try {
      const res = await this.ask(req);
      this.lastError = null;
      return res;
    } catch (err) {
      if (err instanceof ModelError && err.kind !== 'aborted') this.lastError = err;
      throw err;
    }
  }

  private async ask(req: ModelRequest): Promise<ModelResponse> {
    const started = performance.now();
    const { system, user } = flatten(req);
    if (req.signal?.aborted) throw new ModelError('aborted', 'aborted');
    clearTimeout(this.idle);
    this.active++;
    let ttft: number | null = null;
    let text = '';
    let usedTool = false;
    let stopped: 'aborted' | 'timeout' | null = null;
    let release = () => {};
    let agent: Agent | null = null;
    let sessionId: string | null = null;
    let timer: NodeJS.Timeout | undefined;

    // An agent may be slow to honour a cancel, so the caller does not wait for it.
    const interrupted = new Promise<never>((_, reject) => {
      const stop = (why: 'aborted' | 'timeout') => {
        stopped = why;
        if (agent && sessionId)
          void agent.connection.agent
            .notify(methods.agent.session.cancel, { sessionId })
            .catch(() => {});
        reject(new Error(why));
      };
      const onAbort = () => stop('aborted');
      req.signal?.addEventListener('abort', onAbort, { once: true });
      timer = setTimeout(() => stop('timeout'), req.timeoutMs);
      release = () => {
        clearTimeout(timer);
        req.signal?.removeEventListener('abort', onAbort);
      };
    });
    interrupted.catch(() => {});

    try {
      const taken = this.takeSession(system, req.effort);
      agent = taken.agent;
      taken.session.catch(() => {});
      sessionId = await Promise.race([taken.session, agent.exited, interrupted]);
      agent.listeners.set(sessionId, (u) => {
        if (u.sessionUpdate === 'tool_call') {
          usedTool = true;
          void agent?.connection.agent
            .notify(methods.agent.session.cancel, { sessionId: sessionId as string })
            .catch(() => {});
        }
        if (u.sessionUpdate !== 'agent_message_chunk' || u.content.type !== 'text' || usedTool)
          return;
        ttft ??= performance.now() - started;
        text += u.content.text;
        if (!req.schema) req.onText?.(u.content.text);
      });
      const res = await Promise.race([
        agent.connection.agent.request(methods.agent.session.prompt, {
          sessionId,
          prompt: [{ type: 'text', text: user }],
        }),
        agent.exited,
        interrupted,
      ]);
      if (usedTool) throw new ModelError('permanent', 'The agent tried to use a tool.');
      return {
        text: req.schema ? extractJson(text) : text,
        stopReason: res.stopReason,
        refused: res.stopReason === 'refusal',
        model: this.model,
        usage: NO_USAGE,
        latencyMs: performance.now() - started,
        ttftMs: ttft,
        fallback: false,
      };
    } catch (err) {
      if (stopped === 'aborted') throw new ModelError('aborted', 'aborted');
      if (stopped === 'timeout')
        throw new ModelError('transient', `timed out after ${req.timeoutMs} ms`);
      if (usedTool) throw new ModelError('permanent', 'The agent tried to use a tool.');
      if (err instanceof ModelError) throw err;
      const { code, message } = err as { code?: number; message?: string };
      if (code === AUTH_REQUIRED) {
        this.dispose(); // a new process reads the login the user is about to make
        throw new SignInRequired();
      }
      throw new ModelError('transient', message ?? String(err));
    } finally {
      release();
      this.active--;
      if (agent && sessionId) {
        agent.listeners.delete(sessionId);
        void agent.connection.agent
          .request(methods.agent.session.close, { sessionId })
          .catch(() => {});
      }
      if (this.active === 0) {
        this.idle = setTimeout(() => this.dispose(), IDLE_MS);
        this.idle.unref();
      }
    }
  }

  /**
   * Starting a session takes a second or two, so after each call the next one is opened early. The
   * system prompt never changes within an interview; the effort does, and then the spare is not used.
   */
  private takeSession(system: string, effort: string): { agent: Agent; session: Promise<string> } {
    const agent = this.connect();
    const key = `${effort}\0${system}`;
    const open = () => this.openSession(agent, system, effort);
    const hit = this.spare?.agent === agent && this.spare.key === key ? this.spare : null;
    // A spare that failed to open must not fail the call.
    const session = hit ? hit.session.catch(open) : open();
    if (hit || !this.spare || this.spare.agent !== agent) {
      const next = session.then(open);
      next.catch(() => {
        if (this.spare?.session === next) this.spare = null;
      });
      this.spare = { key, agent, session: next };
    }
    return { agent, session };
  }

  private async openSession(agent: Agent, system: string, effort: string): Promise<string> {
    await agent.ready;
    const spec = this.launch();
    const { sessionId } = await agent.connection.agent.request(methods.agent.session.new, {
      cwd: spec.cwd,
      mcpServers: [],
      systemPrompt: { mode: spec.systemMode, content: [{ type: 'text', text: system }] },
      _meta: spec.sessionMeta(effort),
    });
    return sessionId;
  }

  private connect(): Agent {
    if (this.agent) return this.agent;
    let spec: AgentLaunch;
    try {
      spec = this.launch();
    } catch (err) {
      throw new ModelError('permanent', (err as Error).message);
    }
    const child = spawn(spec.command, spec.args, {
      cwd: spec.cwd,
      env: spec.env,
      stdio: ['pipe', 'pipe', 'pipe'],
      // Its own group, so that the CLI it starts can be stopped with it. Windows has no groups, and
      // would open a console.
      detached: process.platform !== 'win32',
      windowsHide: true,
    });
    const listeners: Agent['listeners'] = new Map();
    const app = client({ name: 'interview++' })
      .onRequest(methods.client.session.requestPermission, () => ({
        outcome: { outcome: 'cancelled' as const },
      }))
      .onNotification(methods.client.session.update, ({ params }) => {
        if (params.update.sessionUpdate === 'notice')
          this.log(`${params.update.title} ${params.update.description ?? ''}`.trim());
        else listeners.get(params.sessionId)?.(params.update);
      });
    const connection = app.connect(
      ndJsonStream(
        Writable.toWeb(child.stdin) as WritableStream<Uint8Array>,
        Readable.toWeb(child.stdout) as ReadableStream<Uint8Array>,
      ),
    );
    child.stderr.on('data', (d: Buffer) => this.log(d.toString('utf8').trimEnd()));
    const exited = new Promise<never>((_, reject) => {
      const gone = (why: string) => {
        if (this.agent?.child === child) this.agent = null;
        reject(new ModelError('transient', why));
      };
      child.on('error', (e) => gone(`could not start the agent: ${e.message}`));
      child.on('exit', (code, signal) => gone(`the agent stopped (${signal ?? code})`));
    });
    exited.catch(() => {});
    const ready = connection.agent.request(methods.agent.initialize, {
      protocolVersion: PROTOCOL_VERSION,
      // Otherwise the adapters write their own warnings into the interviewer's reply.
      clientCapabilities: { session: { notices: {} } },
      clientInfo: { name: 'interviewpp', title: 'interview++', version: '0.0.1' },
    });
    ready.catch(() => {});
    this.agent = { child, connection, ready, listeners, exited };
    return this.agent;
  }

  /** Synchronous, because VS Code gives a closing window little time. */
  dispose(): void {
    clearTimeout(this.idle);
    const agent = this.agent;
    this.agent = null;
    this.spare = null;
    if (!agent?.child.pid) return;
    try {
      if (process.platform === 'win32')
        execFileSync('taskkill', ['/pid', String(agent.child.pid), '/T', '/F'], {
          stdio: 'ignore',
          windowsHide: true,
        });
      else process.kill(-agent.child.pid, 'SIGKILL');
    } catch {
      // already gone
    }
  }
}
