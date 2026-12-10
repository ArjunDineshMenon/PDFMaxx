import { describe, expect, it } from 'vitest';
import { CATEGORIES, getToolById, TOOLS } from '@/lib/tools-config';

describe('tools-config', () => {
  it('defines 33 tools with unique IDs and required metadata', () => {
    expect(TOOLS).toHaveLength(33);
    const ids = new Set(TOOLS.map((t) => t.id));
    expect(ids.size).toBe(TOOLS.length);

    for (const tool of TOOLS) {
      expect(tool.title.trim().length).toBeGreaterThan(0);
      expect(tool.desc.trim().length).toBeGreaterThan(0);
      expect(tool.color).toMatch(/^#[0-9A-Fa-f]{6}$/);
      expect(tool.icon).toContain('<path');
    }
  });

  it('resolves known tools via getToolById and returns undefined for unknown IDs', () => {
    expect(getToolById('merge-pdf')?.title).toBe('Merge PDF');
    expect(getToolById('edit-pdf')?.category).toBe('Edit & Annotate');
    expect(getToolById('nonexistent-tool')).toBeUndefined();
  });

  it('every tool category is represented in CATEGORIES', () => {
    const validCats = new Set(CATEGORIES.map((c) => c.id));
    for (const tool of TOOLS) {
      expect(validCats.has(tool.category)).toBe(true);
    }
  });
});
