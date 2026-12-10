'use client';

import { formatBytes, inspectUploadedFile } from './pdf-engine';
import { executeToolWorkflow, type ProcessContext, type ToolRunOptions } from './processor';
import { getToolById, TOOLS, type ToolDefinition } from './tools-config';
import { extractSupportedFilesFromZip } from './zip-extractor';
import type { FormFieldItem, OutputResult, UploadedFileItem } from '@/store/useAppStore';

export interface RecipeStep {
  id: string;
  toolId: string;
  options: ToolRunOptions;
}

export interface WorkflowRecipe {
  id: string;
  name: string;
  description: string;
  builtIn?: boolean;
  createdAt: number;
  steps: RecipeStep[];
}

export const RECIPES_STORAGE_KEY = 'pdfmaxx_recipes_v1';

export const PIPELINE_TOOL_IDS = [
  // Intake / Combine / Organize
  'merge-pdf',
  'jpg-to-pdf',
  'word-to-pdf',
  'excel-to-pdf',
  'pptx-to-pdf',
  'html-to-pdf',
  'rotate-pdf',
  'delete-pages',
  'reorder-pages',
  'crop-pdf',
  // Annotate, Redact & Stamp
  'watermark',
  'page-numbers',
  'redact-pdf',
  'sign-pdf',
  'fill-forms',
  'flatten-pdf',
  // Optimize, OCR & Security
  'ocr-pdf',
  'compress-pdf',
  'compress-image',
  'repair-pdf',
  'pdfa-convert',
  'protect-pdf',
  'unlock-pdf',
  // Final Export / Split
  'split-pdf',
  'pdf-to-word',
  'pdf-to-excel',
  'pdf-to-powerpoint',
  'pdf-to-jpg',
  'pdf-to-text',
  'pdf-to-markdown',
  'ai-summarizer',
  'ai-translate',
] as const;

export function getRecipePipelineTools(): ToolDefinition[] {
  return PIPELINE_TOOL_IDS.map((id) => getToolById(id)).filter((t): t is ToolDefinition => Boolean(t));
}

export const BUILTIN_RECIPES: WorkflowRecipe[] = [
  {
    id: 'builtin_portal_pack',
    name: 'Portal Submission Prep',
    description: 'Compress under 500 KB, stamp Page X of N numbers, and apply AES-256 protection in one pass.',
    builtIn: true,
    createdAt: 1700000001000,
    steps: [
      { id: 's1', toolId: 'compress-pdf', options: { compressLevel: 'target', compressTargetKb: 500 } },
      { id: 's2', toolId: 'page-numbers', options: { pageNumFormat: 'page_of', pageNumPos: 'bottom-center', pageNumStart: 1 } },
      { id: 's3', toolId: 'protect-pdf', options: { protectCipher: 'AES-256', protectPass: 'PDFMaxx2026' } },
    ],
  },
  {
    id: 'builtin_legal_bates',
    name: 'Legal Discovery & Bates Stamp',
    description: 'Auto-redact PII, apply continuous Bates stamps (DOC-0001), and flatten annotations.',
    builtIn: true,
    createdAt: 1700000002000,
    steps: [
      { id: 's1', toolId: 'redact-pdf', options: { redactEmail: true, redactPhone: true, redactIds: true } },
      {
        id: 's2',
        toolId: 'page-numbers',
        options: {
          pageNumFormat: 'bates',
          batesPrefix: 'DOC-',
          batesDigits: 4,
          pageNumStart: 1,
          pageNumPos: 'bottom-right',
        },
      },
      { id: 's3', toolId: 'flatten-pdf', options: {} },
    ],
  },
  {
    id: 'builtin_confidential_archive',
    name: 'Confidential Archival Release',
    description: 'Stamp diagonal CONFIDENTIAL watermark, custom footer metadata, and PDF/A archival cleanup.',
    builtIn: true,
    createdAt: 1700000003000,
    steps: [
      { id: 's1', toolId: 'watermark', options: { watermarkText: 'CONFIDENTIAL', watermarkPos: 'diagonal', watermarkOpacity: 28 } },
      {
        id: 's2',
        toolId: 'page-numbers',
        options: {
          pageNumFormat: 'template',
          pageNumTemplate: '{filename} | {date} | Page {page} of {total}',
          pageNumPos: 'bottom-center',
          pageNumStart: 1,
        },
      },
      { id: 's3', toolId: 'pdfa-convert', options: { pdfaLevel: 'PDF/A-2b' } },
    ],
  },
  {
    id: 'builtin_scan_ocr_shrink',
    name: 'Searchable OCR + Shrink',
    description: 'Add a searchable OCR text layer and optimize PDF streams cleanly.',
    builtIn: true,
    createdAt: 1700000004000,
    steps: [
      { id: 's1', toolId: 'ocr-pdf', options: { ocrLang: 'eng', ocrLayer: 'searchable' } },
      { id: 's2', toolId: 'compress-pdf', options: { compressLevel: 'recommended' } },
    ],
  },
];

export function loadSavedRecipes(): WorkflowRecipe[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(RECIPES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (r): r is WorkflowRecipe =>
        Boolean(r && typeof r.id === 'string' && typeof r.name === 'string' && Array.isArray(r.steps))
    );
  } catch {
    return [];
  }
}

export function saveCustomRecipe(recipe: Omit<WorkflowRecipe, 'id' | 'createdAt' | 'builtIn'>): WorkflowRecipe[] {
  const existing = loadSavedRecipes();
  const nextRecipe: WorkflowRecipe = {
    id: `recipe_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name: recipe.name.trim() || 'Untitled Recipe',
    description: recipe.description.trim() || `${recipe.steps.length}-step custom pipeline`,
    builtIn: false,
    createdAt: Date.now(),
    steps: recipe.steps.map((s, idx) => ({
      id: s.id || `step_${idx + 1}`,
      toolId: s.toolId,
      options: { ...s.options },
    })),
  };
  const updated = [nextRecipe, ...existing].slice(0, 30);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(RECIPES_STORAGE_KEY, JSON.stringify(updated));
    } catch {
      // Ignore storage quota issues
    }
  }
  return updated;
}

export function deleteSavedRecipe(id: string): WorkflowRecipe[] {
  const updated = loadSavedRecipes().filter((r) => r.id !== id);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(RECIPES_STORAGE_KEY, JSON.stringify(updated));
    } catch {
      // Ignore storage errors
    }
  }
  return updated;
}

export function clearSavedRecipes(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(RECIPES_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export interface RecipeRunReport {
  output: OutputResult;
  stepLogs: Array<{
    stepIndex: number;
    toolId: string;
    toolTitle: string;
    outputFilename: string;
    outputSize: number;
    durationMs: number;
  }>;
}

export async function runWorkflowRecipe(
  recipe: Pick<WorkflowRecipe, 'name' | 'steps'>,
  initialFiles: UploadedFileItem[],
  ctx: {
    signatureDataUrl: string | null;
    visualEdits: Record<string, Record<number, unknown[]>>;
    formFields: FormFieldItem[];
    inspectFile?: (file: File) => Promise<UploadedFileItem>;
  },
  onProgress?: (msg: string) => void
): Promise<RecipeRunReport> {
  if (!recipe.steps || recipe.steps.length === 0) {
    throw new Error('Add at least one tool step to run a recipe.');
  }
  if (!initialFiles || initialFiles.length === 0) {
    throw new Error('Upload or load at least one file before running a recipe.');
  }

  let currentFiles = initialFiles;
  let lastOutput: OutputResult | null = null;
  const stepLogs: RecipeRunReport['stepLogs'] = [];
  const inspectFn = ctx.inspectFile ?? ((f: File) => inspectUploadedFile(f));

  for (let i = 0; i < recipe.steps.length; i++) {
    const step = recipe.steps[i];
    const tool = getToolById(step.toolId) || TOOLS.find((t) => t.id === step.toolId);
    if (!tool) {
      throw new Error(`Unknown tool "${step.toolId}" in step ${i + 1}.`);
    }

    const t0 = Date.now();
    onProgress?.(`Step ${i + 1}/${recipe.steps.length}: ${tool.title}...`);

    const stepCtx: ProcessContext = {
      options: step.options || {},
      signatureDataUrl: ctx.signatureDataUrl,
      visualEdits: ctx.visualEdits,
      formFields: ctx.formFields,
    };

    const res = await executeToolWorkflow(tool, currentFiles, stepCtx, (sub) => {
      onProgress?.(`Step ${i + 1}/${recipe.steps.length} (${tool.title}): ${sub}`);
    });

    stepLogs.push({
      stepIndex: i + 1,
      toolId: tool.id,
      toolTitle: tool.title,
      outputFilename: res.filename,
      outputSize: res.bytes.length,
      durationMs: Date.now() - t0,
    });

    const isLast = i === recipe.steps.length - 1;
    if (!isLast) {
      if (lastOutput?.blobUrl) {
        try {
          URL.revokeObjectURL(lastOutput.blobUrl);
        } catch {
          // Ignore revoke issues in non-DOM envs
        }
      }

      const nextTool = getToolById(recipe.steps[i + 1].toolId);
      if (res.ext === 'zip') {
        const zipFile = new File([new Uint8Array(res.bytes)], res.filename, { type: 'application/zip' });
        const unpacked = await extractSupportedFilesFromZip(zipFile, nextTool?.accept || '.pdf,.jpg,.jpeg,.png');
        if (unpacked.length === 0) {
          throw new Error(
            `Step ${i + 1} (${tool.title}) produced ${res.filename}, which contained no compatible files for ${nextTool?.title || 'the next step'}.`
          );
        }
        currentFiles = await Promise.all(unpacked.map((f) => inspectFn(f)));
      } else {
        const nextFile = new File([new Uint8Array(res.bytes)], res.filename, {
          type: res.mime || 'application/octet-stream',
        });
        currentFiles = [await inspectFn(nextFile)];
      }
    }

    lastOutput = res;
  }

  if (!lastOutput) {
    throw new Error('Recipe completed with no output.');
  }

  const pipelineTrace = stepLogs
    .map(
      (s) =>
        `${s.stepIndex}. ${s.toolTitle.padEnd(28)} → ${s.outputFilename} (${formatBytes(s.outputSize)}, ${s.durationMs}ms)`
    )
    .join('\n');

  const combinedOutput: OutputResult = {
    ...lastOutput,
    summary: `Completed "${recipe.name}" (${stepLogs.length} steps) → ${lastOutput.filename} (${formatBytes(lastOutput.bytes.length)}).`,
    richText: [
      `PDFMaxx Workflow Recipe Execution Report: ${recipe.name}`,
      '========================================================================',
      pipelineTrace,
      '------------------------------------------------------------------------',
      lastOutput.richText ? `\nFinal Step Details:\n${lastOutput.richText}` : '',
    ]
      .filter(Boolean)
      .join('\n'),
  };

  return {
    output: combinedOutput,
    stepLogs,
  };
}
