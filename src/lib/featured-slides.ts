import { getToolById, TOOLS, type ToolDefinition } from '@/lib/tools-config';

/** Configuration for a Microsoft Store-style hero spotlight slide. */
export interface FeaturedSlide {
  toolId: string;
  badge: string;
  headline: string;
  summary: string;
  ctaLabel: string;
  gradientClass: string;
  iconBgClass: string;
}

/** A spotlight slide paired with its resolved tool definition. */
export interface ResolvedFeaturedSlide extends FeaturedSlide {
  tool: ToolDefinition;
}

/** Ranked tool recommendation returned for active search queries. */
export interface RecommendedTool {
  tool: ToolDefinition;
  reason: string;
  score: number;
}

export const FEATURED_SLIDES: FeaturedSlide[] = [
  {
    toolId: 'merge-pdf',
    badge: 'Most Popular',
    headline: 'Merge PDF',
    summary: 'Combine multiple PDFs, Word docs, or images into one cleanly ordered document in seconds.',
    ctaLabel: 'Merge Files',
    gradientClass: 'from-[#881337] via-[#be123c] to-[#e11d48]',
    iconBgClass: 'from-rose-400 to-rose-600',
  },
  {
    toolId: 'edit-pdf',
    badge: 'Featured Studio',
    headline: 'Edit PDF (Visual Studio)',
    summary: 'Click existing text to edit in place, insert images, draw freehand ink, highlight, and add shapes.',
    ctaLabel: 'Open Studio',
    gradientClass: 'from-[#4c1d95] via-[#5b21b6] to-[#7c3aed]',
    iconBgClass: 'from-violet-400 to-violet-600',
  },
  {
    toolId: 'compress-pdf',
    badge: 'Top Utility',
    headline: 'Compress PDF',
    summary: 'Dramatically reduce oversized PDFs for fast sharing and uploads without losing readability.',
    ctaLabel: 'Compress Now',
    gradientClass: 'from-[#14532d] via-[#15803d] to-[#16a34a]',
    iconBgClass: 'from-emerald-400 to-green-600',
  },
  {
    toolId: 'pdf-to-word',
    badge: 'Most Used Converter',
    headline: 'PDF to Word',
    summary: 'Convert PDF pages into editable Word (.docx) documents while keeping text and layout intact.',
    ctaLabel: 'Convert to Word',
    gradientClass: 'from-[#1e3a8a] via-[#1d4ed8] to-[#2563eb]',
    iconBgClass: 'from-sky-400 to-blue-600',
  },
  {
    toolId: 'word-to-pdf',
    badge: 'Office Converter',
    headline: 'Word to PDF',
    summary: 'Turn DOC and DOCX documents into clean, universal, print-ready PDF files in one click.',
    ctaLabel: 'Convert to PDF',
    gradientClass: 'from-[#172554] via-[#1e40af] to-[#3b82f6]',
    iconBgClass: 'from-blue-400 to-indigo-600',
  },
  {
    toolId: 'powerpoint-to-pdf',
    badge: 'Presentation Converter',
    headline: 'PowerPoint to PDF',
    summary: 'Convert PPT and PPTX slide decks into crisp, shareable PDF documents ready for any device.',
    ctaLabel: 'Convert Slides',
    gradientClass: 'from-[#7c2d12] via-[#c2410c] to-[#ea580c]',
    iconBgClass: 'from-amber-400 to-orange-600',
  },
  {
    toolId: 'split-pdf',
    badge: 'Essential Tool',
    headline: 'Split PDF',
    summary: 'Extract specific pages or break large multi-page PDFs into separate, ready-to-share files.',
    ctaLabel: 'Split Pages',
    gradientClass: 'from-[#9a3412] via-[#ea580c] to-[#f97316]',
    iconBgClass: 'from-orange-400 to-amber-600',
  },
  {
    toolId: 'sign-pdf',
    badge: 'E-Signature',
    headline: 'Sign PDF',
    summary: 'Draw, type, or upload your signature and place it anywhere on contracts and forms in seconds.',
    ctaLabel: 'Sign Document',
    gradientClass: 'from-[#312e81] via-[#4338ca] to-[#4f46e5]',
    iconBgClass: 'from-indigo-400 to-indigo-600',
  },
  {
    toolId: 'ocr-pdf',
    badge: 'Smart Scan',
    headline: 'OCR PDF',
    summary: 'Turn scanned PDFs and document photos into searchable, selectable, copy-ready text offline.',
    ctaLabel: 'Run OCR',
    gradientClass: 'from-[#064e3b] via-[#047857] to-[#10b981]',
    iconBgClass: 'from-teal-400 to-emerald-600',
  },
  {
    toolId: 'ai-summarizer',
    badge: 'AI & Smart',
    headline: 'AI Summarizer',
    summary: 'Instantly extract clear bullet-point summaries and key takeaways from lengthy PDFs locally.',
    ctaLabel: 'Summarize PDF',
    gradientClass: 'from-[#701a75] via-[#a21caf] to-[#d946ef]',
    iconBgClass: 'from-fuchsia-400 to-purple-600',
  },
];

const TOOL_ALIASES: Record<string, string[]> = {
  'merge-pdf': ['combine', 'join', 'append', 'binder', 'bundle'],
  'split-pdf': ['extract', 'separate', 'divide', 'cut', 'pages'],
  'compress-pdf': ['shrink', 'reduce', 'smaller', 'optimize', 'size'],
  'compress-image': ['photo', 'picture', 'jpg', 'png', 'webp', 'shrink', 'size'],
  'pdf-to-word': ['doc', 'docx', 'document', 'editable', 'msword'],
  'word-to-pdf': ['doc', 'docx', 'document', 'msword', 'office'],
  'powerpoint-to-pdf': ['ppt', 'pptx', 'slides', 'presentation', 'deck'],
  'pdf-to-powerpoint': ['ppt', 'pptx', 'slides', 'presentation', 'deck'],
  'pdf-to-excel': ['xls', 'xlsx', 'csv', 'spreadsheet', 'table'],
  'excel-to-pdf': ['xls', 'xlsx', 'csv', 'spreadsheet', 'table'],
  'edit-pdf': ['annotate', 'draw', 'highlight', 'text', 'canva', 'studio', 'whiteout', 'shapes'],
  'pdf-to-jpg': ['image', 'photo', 'picture', 'jpeg', 'png', 'export'],
  'jpg-to-pdf': ['image', 'photo', 'picture', 'jpeg', 'png'],
  'sign-pdf': ['signature', 'esign', 'autograph', 'initial'],
  'watermark': ['stamp', 'logo', 'brand', 'draft', 'confidential'],
  'rotate-pdf': ['turn', 'orientation', 'landscape', 'portrait', 'flip'],
  'protect-pdf': ['password', 'encrypt', 'lock', 'secure'],
  'unlock-pdf': ['password', 'decrypt', 'unprotect', 'remove lock'],
  'redact-pdf': ['hide', 'censor', 'blackout', 'sensitive', 'privacy'],
  'ocr-pdf': ['scan', 'searchable', 'recognize', 'text'],
  'ai-summarizer': ['summary', 'tldr', 'key points', 'notes', 'ai'],
  'translate-pdf': ['language', 'spanish', 'french', 'german', 'ai'],
  'pdf-to-markdown': ['md', 'llm', 'notes', 'obsidian', 'notion'],
  'universal-file-viewer': ['view', 'open', 'inspect', 'preview', 'hex'],
};

const POPULAR_FALLBACK_IDS = ['merge-pdf', 'edit-pdf', 'compress-pdf', 'pdf-to-word'];

/** Resolve all configured spotlight slides against the master TOOLS catalog. */
export function getFeaturedSlides(): ResolvedFeaturedSlide[] {
  return FEATURED_SLIDES.flatMap((slide) => {
    const tool = getToolById(slide.toolId);
    return tool ? [{ ...slide, tool }] : [];
  });
}

/** Score a tool against a search query using title, alias, category, description, and extension signals. */
export function scoreToolForQuery(tool: ToolDefinition, rawQuery: string): { score: number; reason: string } {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return { score: 0, reason: '' };

  const tokens = q.split(/\s+/).filter(Boolean);
  const titleLower = tool.title.toLowerCase();
  const descLower = tool.desc.toLowerCase();
  const catLower = tool.category.toLowerCase();
  const acceptLower = tool.accept.toLowerCase();
  const aliases = TOOL_ALIASES[tool.id] || [];

  let score = 0;
  let reason = '';

  if (titleLower === q) {
    score += 120;
    reason = 'Exact tool match';
  } else if (titleLower.startsWith(q)) {
    score += 95;
    reason = 'Top title match';
  } else if (titleLower.includes(q)) {
    score += 75;
    reason = 'Title match';
  }

  for (const tok of tokens) {
    if (titleLower.includes(tok)) {
      score += 30;
      if (!reason) reason = 'Matches title';
    }
    if (aliases.some((alias) => alias.includes(tok) || tok.includes(alias))) {
      score += 28;
      if (!reason) reason = 'Smart keyword match';
    }
    if (acceptLower.includes(tok)) {
      score += 20;
      if (!reason) reason = `Supports ${tok.toUpperCase()}`;
    }
    if (catLower.includes(tok)) {
      score += 15;
      if (!reason) reason = `${tool.category} tool`;
    }
    if (descLower.includes(tok)) {
      score += 12;
      if (!reason) reason = 'Matches feature description';
    }
  }

  return { score, reason };
}

/** Return true when a tool matches the typed search query directly or via smart aliases. */
export function matchesToolQuery(tool: ToolDefinition, rawQuery: string): boolean {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return true;
  if (q === 'new' || q === 'ai') {
    if (tool.isNew) return true;
  }
  return scoreToolForQuery(tool, q).score > 0;
}

/** Return top ranked tool recommendations for the user's typed search query. */
export function getRecommendedTools(rawQuery: string, limit = 4): RecommendedTool[] {
  const q = rawQuery.trim();
  if (!q) return [];

  const ranked = TOOLS.map((tool) => {
    const { score, reason } = scoreToolForQuery(tool, q);
    return { tool, score, reason };
  })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);

  if (ranked.length > 0) {
    return ranked;
  }

  return POPULAR_FALLBACK_IDS.flatMap((id) => {
    const tool = getToolById(id);
    return tool ? [{ tool, score: 1, reason: 'Popular PDFMaxx tool' }] : [];
  }).slice(0, limit);
}
