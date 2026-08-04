export interface SessionHostIdentityInput {
  host?: string | null;
  label?: string | null;
  cwd?: string | null;
  localHostname: string;
  localUserRoot: string;
  hasExplicitFleetHost: boolean;
}

/**
 * Normalize legacy inter-session identities before deriving remote fleet hosts.
 * `mac-claude-N` was emitted by the pre-device-prefix client on this machine;
 * without this guard it becomes a fake remote `mac` host with provider mirrors.
 * An explicit fleet report always wins so a real remote host named `mac` is kept.
 */
export function normalizeSessionHostIdentity(input: SessionHostIdentityInput): string {
  const originalHost = input.host?.trim() ?? '';
  const host = originalHost.toLowerCase();
  const localHostname = input.localHostname.toLowerCase();
  const label = input.label?.trim().toLowerCase() ?? '';
  const cwd = input.cwd?.trim() ?? '';
  const localUserRoot = input.localUserRoot.endsWith('/')
    ? input.localUserRoot
    : `${input.localUserRoot}/`;

  if (!host) return originalHost;
  if (
    host === localHostname
    || host.startsWith(`${localHostname}-`)
    || host === 'cli'
    || host === 'nco'
    || /^claude-\d+$/.test(host)
  ) return input.localHostname;

  const legacyLocalMacSession = !input.hasExplicitFleetHost
    && host === 'mac'
    && /^mac-claude-\d+(?:-|$)/.test(label)
    && cwd.startsWith(localUserRoot);
  return legacyLocalMacSession ? input.localHostname : originalHost;
}

interface InferredProviderSelectionInput {
  hasMeasuredFleetAgents: boolean;
  availableProviderIds: readonly string[];
  evidencedProviderIds: ReadonlySet<string>;
}

/**
 * A session-only host proves a CLI session exists, not that every NCO provider
 * is running there. Render inferred mirrors only for providers backed by a live
 * task attribution; measured fleet nodes are rendered through their own path.
 */
export function selectInferredProviderIds(input: InferredProviderSelectionInput): string[] {
  if (input.hasMeasuredFleetAgents || input.evidencedProviderIds.size === 0) return [];
  const evidence = new Set([...input.evidencedProviderIds].map(id => id.trim().toLowerCase()));
  return [...new Set(input.availableProviderIds)]
    .filter(id => evidence.has(id.toLowerCase()));
}
