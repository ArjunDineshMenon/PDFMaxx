import { getToolById, TOOL_MATERIAL_ICONS, TOOLS, type ToolDefinition } from '@/lib/tools-config';

export const TOOL_USAGE_STORAGE_KEY = 'pdfmaxx_tool_usage_v1';

export const DEFAULT_TOP_TOOL_IDS = [
  'edit-pdf',
  'merge-pdf',
  'compress-pdf',
  'sign-pdf',
  'pdf-to-word',
  'ocr-pdf',
] as const;

export const SHORT_TOOL_LABELS: Record<string, string> = {
  'edit-pdf': 'Edit',
  'merge-pdf': 'Merge',
  'compress-pdf': 'Compress',
  'sign-pdf': 'Sign',
  'pdf-to-word': 'Convert',
  'ocr-pdf': 'OCR',
};

export type ToolUsageMap = Record<string, number>;

const usageListeners = new Set<() => void>();
let cachedRawUsage: string | null | undefined;
let cachedTopTools: ToolDefinition[] | null = null;

const DEFAULT_TOP_TOOLS: ToolDefinition[] = DEFAULT_TOP_TOOL_IDS
  .map((id) => getToolById(id))
  .filter((t): t is ToolDefinition => Boolean(t));

function notifyUsageSubscribers() {
  cachedRawUsage = undefined;
  cachedTopTools = null;
  usageListeners.forEach((cb) => cb());
}

/** Read the persisted tool usage map safely from localStorage. */
export function loadToolUsage(): ToolUsageMap {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(TOOL_USAGE_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const result: ToolUsageMap = {};
    for (const [key, val] of Object.entries(parsed)) {
      if (typeof val === 'number' && Number.isFinite(val) && val > 0) {
        result[key] = val;
      }
    }
    return result;
  } catch {
    return {};
  }
}

/** Increment usage count for a tool and notify listeners. */
export function recordToolUsage(toolId: string, weight = 1): void {
  if (typeof window === 'undefined' || !getToolById(toolId) || weight <= 0) return;
  try {
    const map = loadToolUsage();
    map[toolId] = (map[toolId] || 0) + weight;
    window.localStorage.setItem(TOOL_USAGE_STORAGE_KEY, JSON.stringify(map));
    notifyUsageSubscribers();
  } catch {
    // Ignore storage quota / privacy errors
  }
}

/** Compute the top N most-used tools from a usage map, filling remaining slots from defaults. */
export function computeTopUsedTools(usage: ToolUsageMap, limit = 6): ToolDefinition[] {
  const rankedIds = Object.entries(usage)
    .filter(([id, count]) => count > 0 && Boolean(getToolById(id)))
    .sort((a, b) => {
      if (b[1] !== a[1]) return b[1] - a[1];
      const idxA = TOOLS.findIndex((t) => t.id === a[0]);
      const idxB = TOOLS.findIndex((t) => t.id === b[0]);
      return idxA - idxB;
    })
    .map(([id]) => id);

  const combinedIds: string[] = [];
  for (const id of [...rankedIds, ...DEFAULT_TOP_TOOL_IDS]) {
    if (!combinedIds.includes(id)) {
      combinedIds.push(id);
    }
    if (combinedIds.length >= limit) break;
  }

  return combinedIds
    .map((id) => getToolById(id))
    .filter((t): t is ToolDefinition => Boolean(t))
    .slice(0, limit);
}

/** Subscribe to local tool usage updates for useSyncExternalStore. */
export function subscribeToolUsage(cb: () => void): () => void {
  usageListeners.add(cb);
  const onStorage = (e: StorageEvent) => {
    if (!e.key || e.key === TOOL_USAGE_STORAGE_KEY) {
      cachedRawUsage = undefined;
      cachedTopTools = null;
      cb();
    }
  };
  if (typeof window !== 'undefined') {
    window.addEventListener('storage', onStorage);
  }
  return () => {
    usageListeners.delete(cb);
    if (typeof window !== 'undefined') {
      window.removeEventListener('storage', onStorage);
    }
  };
}

/** Cached client snapshot returning the user's top 6 most-used tools. */
export function getTopUsedToolsSnapshot(): ToolDefinition[] {
  if (typeof window === 'undefined') return DEFAULT_TOP_TOOLS;
  try {
    const raw = window.localStorage.getItem(TOOL_USAGE_STORAGE_KEY);
    if (cachedTopTools && raw === cachedRawUsage) {
      return cachedTopTools;
    }
    cachedRawUsage = raw;
    cachedTopTools = computeTopUsedTools(loadToolUsage(), 6);
    return cachedTopTools;
  } catch {
    return DEFAULT_TOP_TOOLS;
  }
}

/** Stable server snapshot matching initial SSR markup. */
export function getDefaultTopToolsSnapshot(): ToolDefinition[] {
  return DEFAULT_TOP_TOOLS;
}

/** Display label & icon helper for a quick-action tool button. */
export function getQuickActionMeta(tool: ToolDefinition): { label: string; icon: string } {
  return {
    label: SHORT_TOOL_LABELS[tool.id] || tool.title,
    icon: TOOL_MATERIAL_ICONS[tool.id] || 'description',
  };
}
