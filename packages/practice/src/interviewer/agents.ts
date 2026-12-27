/**
 * How each agent is started so that it is only a model: no tools, none of the user's own
 * instructions, no saved history. test/agents.test.ts checks what each really sends; an adapter
 * update that opens something up fails there.
 */
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { delimiter, dirname, join } from 'node:path';
import { MissingTool } from '../missing';

export type AgentId = 'claude' | 'codex';

export interface AgentPaths {
  /** The extension's own folder. */
  extension: string;
  /** Private, persistent folder of the extension. */
  storage: string;
  /** From settings; empty: search the PATH. */
  claude?: string;
  codex?: string;
}

export interface AgentLaunch {
  command: string;
  args: string[];
  env: Record<string, string>;
  cwd: string;
  /** `_meta` and prompt mode of every session. */
  sessionMeta: (effort: string) => Record<string, unknown>;
  systemMode: 'override' | 'append';
}

export interface AgentInfo {
  label: string;
  provider: 'anthropic' | 'openai';
  binary: string;
  /** The program it is. */
  program: string;
  help: string;
}

export const AGENTS: Record<AgentId, AgentInfo> = {
  claude: {
    label: 'Claude',
    provider: 'anthropic',
    binary: 'claude',
    program: 'Claude Code',
    help: 'https://code.claude.com',
  },
  codex: {
    label: 'ChatGPT',
    provider: 'openai',
    binary: 'codex',
    program: 'Codex',
    help: 'https://developers.openai.com/codex',
  },
};

export const withWhom = (agent: AgentId | 'none') =>
  agent === 'none' ? 'no interviewer' : `with ${AGENTS[agent].label}`;

/**
 * No API keys: with one set, the agent would quietly bill it instead of using the subscription.
 * No CLAUDECODE-style variables either, which change behaviour when VS Code was started from one.
 */
const PASSED_ON = [
  'PATH',
  'HOME',
  'USER',
  'LOGNAME',
  'SHELL',
  'LANG',
  'LC_ALL',
  'TMPDIR',
  'XDG_CONFIG_HOME',
  'XDG_DATA_HOME',
  'XDG_RUNTIME_DIR',
  'DBUS_SESSION_BUS_ADDRESS',
  'CLAUDE_CONFIG_DIR',
  'HTTPS_PROXY',
  'HTTP_PROXY',
  'NO_PROXY',
  'https_proxy',
  'http_proxy',
  'no_proxy',
  'NODE_EXTRA_CA_CERTS',
  'SSL_CERT_FILE',
  'WSL_DISTRO_NAME',
  'WSL_INTEROP',
  // Windows
  'USERPROFILE',
  'USERNAME',
  'HOMEDRIVE',
  'HOMEPATH',
  'APPDATA',
  'LOCALAPPDATA',
  'PROGRAMDATA',
  'ProgramFiles',
  'SystemRoot',
  'SystemDrive',
  'ComSpec',
  'PATHEXT',
  'TEMP',
  'TMP',
];

/** Everything that would give Codex a way to act. */
const CODEX_FEATURES_OFF = [
  'apps',
  'browser_use',
  'browser_use_external',
  'browser_use_full_cdp_access',
  'code_mode_host',
  'computer_use',
  'goals',
  'hooks',
  'image_generation',
  'in_app_browser',
  'memories',
  'mentions_v2',
  'multi_agent',
  'multi_agent_v2',
  'plugins',
  'remote_plugin',
  'shell_snapshot',
  'shell_tool',
  'skill_search',
  'sleep_tool',
  'tool_suggest',
  'unified_exec',
  'view_image',
  'workspace_dependencies',
];

const CODEX_BASE_INSTRUCTIONS =
  'You take part in a conversation. Follow the developer message. Answer with text only and never call a tool.\n';

/** What npm puts on the PATH in Windows is a script, which cannot be started like a program. */
const NPM_PROGRAMS: Record<AgentId, string[]> = {
  claude: ['@anthropic-ai/claude-code/bin/claude.exe'],
  codex: ['x64', 'arm64'].flatMap((cpu) => {
    const vendor = `vendor/${cpu === 'x64' ? 'x86_64' : 'aarch64'}-pc-windows-msvc`;
    return ['bin', 'codex'].flatMap((d) => [
      `@openai/codex/node_modules/@openai/codex-win32-${cpu}/${vendor}/${d}/codex.exe`,
      `@openai/codex-win32-${cpu}/${vendor}/${d}/codex.exe`,
      `@openai/codex/${vendor}/${d}/codex.exe`,
    ]);
  }),
};

export function findBinary(agent: AgentId, paths: AgentPaths): string | null {
  const windows = process.platform === 'win32';
  const { binary } = AGENTS[agent];
  const names = windows
    ? [`${binary}.exe`, ...NPM_PROGRAMS[agent].map((p) => join('node_modules', p))]
    : [binary];
  const configured = paths[agent];
  if (configured) {
    if (!/\.(cmd|ps1)$/i.test(configured)) return existsSync(configured) ? configured : null;
    return names.map((n) => join(dirname(configured), n)).find((f) => existsSync(f)) ?? null;
  }
  // VS Code started from a desktop menu often lacks the shell's PATH.
  const more = windows
    ? [join(process.env.APPDATA ?? homedir(), 'npm')]
    : ['/opt/homebrew/bin', '/usr/local/bin'];
  const dirs = [
    ...(process.env.PATH ?? '').split(delimiter),
    join(homedir(), '.local', 'bin'),
    ...more,
  ];
  for (const dir of dirs) {
    if (!dir) continue;
    for (const name of names) if (existsSync(join(dir, name))) return join(dir, name);
  }
  return null;
}

export function agentMissing(agent: AgentId): MissingTool {
  const { program, binary, help } = AGENTS[agent];
  return new MissingTool(
    `${program} is not installed.`,
    `Install it, or set interviewpp.${binary}Path if it is somewhere else.`,
    `${binary}Path`,
    help,
  );
}

export function agentEnv(agent: AgentId, paths: AgentPaths): Record<string, string> {
  const env: Record<string, string> = {};
  for (const name of PASSED_ON) {
    const value = process.env[name];
    if (value) env[name] = value;
  }
  // Its own home keeps out the user's AGENTS.md, MCP servers and history, at the price of one login.
  if (agent === 'codex') env.CODEX_HOME = join(paths.storage, 'codex');
  return env;
}

/** Made by scripts/agents.ts. */
const adapter = (agent: AgentId, extension: string) =>
  join(extension, 'dist', 'agents', `${agent}.mjs`);

export function launchSpec(agent: AgentId, paths: AgentPaths): AgentLaunch {
  const binary = findBinary(agent, paths);
  if (!binary) throw agentMissing(agent);
  const cwd = join(paths.storage, 'empty');
  mkdirSync(cwd, { recursive: true, mode: 0o700 });
  const env: Record<string, string> = {
    ...agentEnv(agent, paths),
    // VS Code's own runtime is Electron outside of remote windows.
    ELECTRON_RUN_AS_NODE: '1',
  };

  if (agent === 'claude')
    return {
      command: process.execPath,
      args: [adapter('claude', paths.extension)],
      env: { ...env, CLAUDE_CODE_EXECUTABLE: binary },
      cwd,
      systemMode: 'override',
      sessionMeta: (effort) => ({
        claudeCode: {
          options: {
            tools: [],
            settingSources: [],
            strictMcpConfig: true,
            persistSession: false,
            promptSuggestions: false,
            // Without a title every session spends an extra request on naming itself.
            title: 'interview++',
            effort,
          },
        },
      }),
    };

  const home = env.CODEX_HOME as string;
  mkdirSync(home, { recursive: true, mode: 0o700 });
  const instructions = join(paths.storage, 'codex-instructions.md');
  writeFileSync(instructions, CODEX_BASE_INSTRUCTIONS);
  return {
    command: process.execPath,
    args: [adapter('codex', paths.extension)],
    env: {
      ...env,
      CODEX_PATH: binary,
      INITIAL_AGENT_MODE: 'read-only',
      CODEX_CONFIG: JSON.stringify({
        model_instructions_file: instructions,
        web_search: 'disabled',
        project_doc_max_bytes: 0,
        include_permissions_instructions: false,
        include_apps_instructions: false,
        include_environment_context: false,
        skills: { include_instructions: false },
        agents: { enabled: false },
        features: Object.fromEntries(CODEX_FEATURES_OFF.map((f) => [f, false])),
      }),
    },
    cwd,
    systemMode: 'append',
    sessionMeta: () => ({ codex: { ephemeral: true } }),
  };
}
