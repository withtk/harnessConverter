export type PermissionMode = 'default' | 'acceptEdits' | 'plan' | 'bypassPermissions';

export interface Settings {
  projectDir: string;
  recentProjects: string[];
  claudePath: string;
  resolvedClaudePath: string;
  sdk: { version: string | null; platform: string; bundled: string | null };
  authMode: 'cli' | 'apiKey';
  hasApiKey: boolean;
  model: string;
  permissionMode: PermissionMode;
  autoApprove: boolean;
  autoAnswerQuestions: boolean;
  denyRules: string[];
  mdDir: string;
  saveResultMd: boolean;
  extraEnv: string;
}

export interface McpServer {
  name: string;
  status: 'connected' | 'failed' | 'needs-auth' | 'pending' | 'disabled';
  scope?: string;
  source?: string;
  transport?: string;
  error?: string;
  serverInfo?: { name: string; version: string };
  tools: { name: string; description?: string }[];
}

export interface Command { name: string; description: string; argumentHint: string; builtin: boolean; source: string }

export interface Inspect {
  ok: boolean;
  error?: string;
  checkedAt: number;
  projectDir: string;
  version?: string | null;
  account?: { email?: string; organization?: string; subscriptionType?: string; apiKeySource?: string; apiProvider?: string };
  models?: { value: string; displayName: string; description: string }[];
  outputStyle?: string;
  agents?: { name: string; description?: string }[];
  skills?: Command[];
  builtinCommands?: Command[];
  mcp?: McpServer[];
}

export interface HistoryEntry {
  id: string;
  prompt: string;
  startedAt: number;
  endedAt?: number;
  status: 'running' | 'done' | 'error' | 'stopped';
  projectDir: string;
  sessionId: string | null;
  resumedFrom: string | null;
  model?: string;
  costUsd?: number;
  durationMs?: number;
  numTurns?: number;
  resultPreview?: string;
  mdFile?: string;
}

export interface PendingApproval {
  id: string;
  runId: string;
  toolName: string;
  input: Record<string, unknown>;
  kind: 'permission' | 'question';
  reason?: string;
  createdAt: number;
}

export interface Status {
  running: {
    id: string; prompt: string; startedAt: number; sessionId: string | null; currentTool: string | null; model: string | null;
    phase: 'thinking' | 'tool' | 'approval' | 'compacting' | 'retrying';
    turns: number; outputTokens: number;
  } | null;
  pending: PendingApproval[];
}

export type RunEvent = { t: number } & (
  | { kind: 'user'; text: string }
  | { kind: 'init'; sessionId: string; model: string; permissionMode: string; tools?: number; skills?: number; cwd: string; mcp?: { name: string; status: string }[] }
  | { kind: 'text'; text: string; sub?: boolean }
  | { kind: 'tool_use'; id: string; name: string; input: string; sub?: boolean }
  | { kind: 'tool_result'; toolUseId: string; isError: boolean; text: string; sub?: boolean }
  | { kind: 'approval-request'; approvalId: string; toolName: string; input: string }
  | { kind: 'approval'; approvalId?: string; toolName: string; input: string; decision: 'allow' | 'deny'; by: 'auto' | 'user'; note?: string }
  | { kind: 'result'; subtype: string; isError: boolean; text: string; costUsd?: number; durationMs?: number; numTurns?: number }
  | { kind: 'error'; text: string }
  | { kind: 'info'; text: string }
);

export interface LlmState {
  baseUrl: string;
  reachable: boolean | null;
  latencyMs: number | null;
  checkedAt: number | null;
  checkError: string;
  skipped: string;
  retry: { attempt: number; max: number; delayMs: number; errorStatus: number | null; error: string; at: number } | null;
  rateLimit: { status: 'allowed' | 'allowed_warning' | 'rejected'; resetsAt?: number; rateLimitType?: string; utilization?: number; isUsingOverage?: boolean; unifiedWindows?: Record<string, { utilization?: number; resetsAt?: number; status?: string }>; at: number } | null;
  lastError: { code: string; label: string; at: number } | null;
}

export interface ServerInfo { startedAt: number; pid: number; port: number }

export interface DocFile { path: string; size: number; mtime: number; title: string }

export type ServerEvent =
  | { type: 'status'; data: Status }
  | { type: 'settings'; data: Settings }
  | { type: 'inspect'; data: Inspect }
  | { type: 'history'; data: Partial<HistoryEntry> & { id: string } }
  | { type: 'history-cleared' }
  | { type: 'run-event'; runId: string; event: RunEvent }
  | { type: 'docs-changed' }
  | { type: 'llm'; data: LlmState };
