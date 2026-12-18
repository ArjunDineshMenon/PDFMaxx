import { describe, expect, it } from 'vitest';
import { computeTopUsedTools, DEFAULT_TOP_TOOL_IDS, getQuickActionMeta } from '@/lib/tool-usage';
import { getToolById } from '@/lib/tools-config';

describe('tool-usage top 6 tracking', () => {
  it('returns the 6 default tools when usage history is empty', () => {
    const top = computeTopUsedTools({}, 6);
    expect(top).toHaveLength(6);
    expect(top.map((t) => t.id)).toEqual([...DEFAULT_TOP_TOOL_IDS]);
  });

  it('ranks heavily used tools first and backfills remaining slots without duplicates', () => {
    const top = computeTopUsedTools(
      {
        'split-pdf': 10,
        'word-to-pdf': 6,
        'merge-pdf': 3,
        'unknown-tool': 99,
      },
      6,
    );
    expect(top).toHaveLength(6);
    const ids = top.map((t) => t.id);
    expect(ids[0]).toBe('split-pdf');
    expect(ids[1]).toBe('word-to-pdf');
    expect(ids[2]).toBe('merge-pdf');
    expect(new Set(ids).size).toBe(6);
  });

  it('provides clean label and Material icon metadata for any tool', () => {
    const split = getToolById('split-pdf')!;
    const meta = getQuickActionMeta(split);
    expect(meta.label).toBe('Split PDF');
    expect(meta.icon).toBe('content_cut');
  });
});
