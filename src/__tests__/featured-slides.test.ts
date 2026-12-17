import { describe, expect, it } from 'vitest';
import {
  FEATURED_SLIDES,
  getFeaturedSlides,
  getRecommendedTools,
  matchesToolQuery,
} from '@/lib/featured-slides';
import { getToolById } from '@/lib/tools-config';

describe('featured-slides', () => {
  it('resolves all 10 spotlight slides including PDF to Word, Word to PDF, and PowerPoint to PDF', () => {
    const slides = getFeaturedSlides();
    expect(slides).toHaveLength(FEATURED_SLIDES.length);
    expect(slides).toHaveLength(10);

    const ids = slides.map((s) => s.toolId);
    expect(new Set(ids).size).toBe(slides.length);
    expect(ids).toContain('pdf-to-word');
    expect(ids).toContain('word-to-pdf');
    expect(ids).toContain('powerpoint-to-pdf');
    expect(ids).toContain('split-pdf');
    expect(ids).toContain('sign-pdf');
    expect(ids).toContain('ocr-pdf');
    expect(ids).toContain('ai-summarizer');

    for (const slide of slides) {
      expect(slide.headline.trim().length).toBeGreaterThan(0);
      expect(slide.summary.trim().length).toBeGreaterThan(0);
      expect(slide.ctaLabel.trim().length).toBeGreaterThan(0);
      expect(slide.gradientClass).toContain('from-');
      expect(slide.tool.id).toBe(slide.toolId);
    }
  });

  it('ranks exact and alias search recommendations accurately', () => {
    expect(getRecommendedTools('')).toEqual([]);

    const wordRecs = getRecommendedTools('word', 4);
    const wordIds = wordRecs.map((r) => r.tool.id);
    expect(wordIds).toContain('pdf-to-word');
    expect(wordIds).toContain('word-to-pdf');

    const pptRecs = getRecommendedTools('ppt', 4);
    expect(pptRecs.map((r) => r.tool.id)).toContain('powerpoint-to-pdf');

    const exactRecs = getRecommendedTools('Compress PDF', 4);
    expect(exactRecs[0]?.tool.id).toBe('compress-pdf');
  });

  it('falls back gracefully to popular recommendations when query has no direct match', () => {
    const fallback = getRecommendedTools('xyznonexistentquery123', 4);
    expect(fallback.length).toBeGreaterThan(0);
    expect(fallback.length).toBeLessThanOrEqual(4);
  });

  it('matches alias keywords via matchesToolQuery', () => {
    const pptTool = getToolById('powerpoint-to-pdf');
    expect(pptTool).toBeDefined();
    expect(matchesToolQuery(pptTool!, 'slides')).toBe(true);
    expect(matchesToolQuery(pptTool!, '   ')).toBe(true);
  });
});
