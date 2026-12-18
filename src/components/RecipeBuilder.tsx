'use client';

import { useCallback, useRef, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { STUDIO_HOME_PATH } from '@/lib/app-routes';
import { formatBytes, inspectUploadedFile } from '@/lib/pdf-engine';
import type { ToolRunOptions } from '@/lib/processor';
import {
  BUILTIN_RECIPES,
  deleteSavedRecipe,
  getRecipePipelineTools,
  loadSavedRecipes,
  runWorkflowRecipe,
  saveCustomRecipe,
  type RecipeRunReport,
  type RecipeStep,
  type WorkflowRecipe,
} from '@/lib/recipes';
import { generateSampleFilesForTool } from '@/lib/sample-loader';
import { downloadOrSaveOutputFile, isNativeMobile, isTauriDesktop, shareOutputFile } from '@/lib/native-bridge';
import { getToolById } from '@/lib/tools-config';
import { saveToVault } from '@/lib/vault';
import { extractSupportedFilesFromZip } from '@/lib/zip-extractor';
import { useAppStore } from '@/store/useAppStore';
import { ToolOptionsPanel } from './ToolOptionsPanel';

const EMPTY_RECIPES: WorkflowRecipe[] = [];
const recipeListeners = new Set<() => void>();
let cachedRawRecipes: string | null | undefined;
let cachedParsedRecipes: WorkflowRecipe[] = EMPTY_RECIPES;

function notifyRecipeSubscribers() {
  cachedRawRecipes = undefined;
  recipeListeners.forEach((cb) => cb());
}

function subscribeRecipes(cb: () => void) {
  recipeListeners.add(cb);
  const onStorage = (e: StorageEvent) => {
    if (!e.key || e.key === 'pdfmaxx_recipes_v1') {
      cachedRawRecipes = undefined;
      cb();
    }
  };
  window.addEventListener('storage', onStorage);
  return () => {
    recipeListeners.delete(cb);
    window.removeEventListener('storage', onStorage);
  };
}

function getSavedRecipesSnapshot(): WorkflowRecipe[] {
  if (typeof window === 'undefined') return EMPTY_RECIPES;
  const raw = window.localStorage.getItem('pdfmaxx_recipes_v1');
  if (raw !== cachedRawRecipes) {
    cachedRawRecipes = raw;
    cachedParsedRecipes = loadSavedRecipes();
  }
  return cachedParsedRecipes;
}

function getServerRecipesSnapshot(): WorkflowRecipe[] {
  return EMPTY_RECIPES;
}

export function RecipeBuilder() {
  const savedRecipes = useSyncExternalStore(subscribeRecipes, getSavedRecipesSnapshot, getServerRecipesSnapshot);

  const files = useAppStore((s) => s.files);
  const lastOutput = useAppStore((s) => s.lastOutput);
  const signatureDataUrl = useAppStore((s) => s.signatureDataUrl);
  const visualEdits = useAppStore((s) => s.visualEdits);
  const formFields = useAppStore((s) => s.formFields);

  const setFiles = useAppStore((s) => s.setFiles);
  const addFiles = useAppStore((s) => s.addFiles);
  const clearFiles = useAppStore((s) => s.clearFiles);
  const removeFile = useAppStore((s) => s.removeFile);
  const setLastOutput = useAppStore((s) => s.setLastOutput);
  const setVaultEntries = useAppStore((s) => s.setVaultEntries);
  const incrementFilesProcessedLocally = useAppStore((s) => s.incrementFilesProcessedLocally);
  const showToast = useAppStore((s) => s.showToast);

  const pipelineTools = getRecipePipelineTools();

  const [recipeName, setRecipeName] = useState(BUILTIN_RECIPES[0].name);
  const [recipeDesc, setRecipeDesc] = useState(BUILTIN_RECIPES[0].description);
  const [steps, setSteps] = useState<RecipeStep[]>(() =>
    BUILTIN_RECIPES[0].steps.map((s) => ({ ...s, options: { ...s.options } }))
  );
  const [expandedStepId, setExpandedStepId] = useState<string | null>(BUILTIN_RECIPES[0].steps[0].id);
  const [toolToAdd, setToolToAdd] = useState<string>('compress-pdf');

  const [isRunning, setIsRunning] = useState(false);
  const [progressLabel, setProgressLabel] = useState<string | null>(null);
  const [lastReport, setLastReport] = useState<RecipeRunReport | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const loadPresetIntoEditor = useCallback(
    (preset: WorkflowRecipe) => {
      const cloned = preset.steps.map((s, idx) => ({
        id: `step_${Date.now()}_${idx}`,
        toolId: s.toolId,
        options: { ...s.options },
      }));
      setRecipeName(preset.builtIn ? `${preset.name} (Custom)` : preset.name);
      setRecipeDesc(preset.description);
      setSteps(cloned);
      setExpandedStepId(cloned[0]?.id ?? null);
      showToast(`Loaded "${preset.name}" (${cloned.length} steps) into pipeline`, '#6366F1');
    },
    [showToast]
  );

  const handleAddStep = () => {
    const newId = `step_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`;
    setSteps((prev) => [...prev, { id: newId, toolId: toolToAdd, options: {} }]);
    setExpandedStepId(newId);
  };

  const handleMoveStep = (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= steps.length) return;
    const next = [...steps];
    [next[index], next[target]] = [next[target], next[index]];
    setSteps(next);
  };

  const handleRemoveStep = (id: string) => {
    setSteps((prev) => prev.filter((s) => s.id !== id));
    if (expandedStepId === id) setExpandedStepId(null);
  };

  const handleUpdateStepOptions = (id: string, patch: Partial<ToolRunOptions>) => {
    setSteps((prev) =>
      prev.map((s) => (s.id === id ? { ...s, options: { ...s.options, ...patch } } : s))
    );
  };

  const handleSaveRecipe = () => {
    if (steps.length === 0) {
      showToast('Add at least one step before saving a recipe.', '#E11D48');
      return;
    }
    saveCustomRecipe({
      name: recipeName,
      description: recipeDesc,
      steps,
    });
    notifyRecipeSubscribers();
    showToast(`Saved custom recipe "${recipeName}" locally!`, '#10B981');
  };

  const handleDeleteCustomRecipe = (id: string, name: string) => {
    deleteSavedRecipe(id);
    notifyRecipeSubscribers();
    showToast(`Deleted recipe "${name}"`, '#64748B');
  };

  const handleUploadedFiles = async (fileList: FileList | File[]) => {
    const raw = Array.from(fileList);
    if (raw.length === 0) return;

    const expanded: File[] = [];
    for (const f of raw) {
      if (f.name.toLowerCase().endsWith('.zip')) {
        const inner = await extractSupportedFilesFromZip(f, '*/*');
        expanded.push(...inner);
      } else {
        expanded.push(f);
      }
    }
    if (expanded.length === 0) {
      showToast('No supported files found in upload.', '#F59E0B');
      return;
    }

    const inspected = await Promise.all(expanded.map((f) => inspectUploadedFile(f, { onToast: showToast })));
    addFiles(inspected);
    setLastOutput(null);
    setLastReport(null);
    showToast(`Loaded ${inspected.length} file${inspected.length > 1 ? 's' : ''} into pipeline`, '#6366F1');
  };

  const handleLoadSample = async () => {
    const samples = await generateSampleFilesForTool('compress-pdf');
    setFiles(samples);
    setLastOutput(null);
    setLastReport(null);
    showToast('Loaded 3-page sample executive PDF for testing', '#6366F1');
  };

  const handleRunRecipe = async (recipeOverride?: WorkflowRecipe) => {
    const activeRecipe = recipeOverride ?? { name: recipeName || 'Custom Pipeline', steps };
    if (activeRecipe.steps.length === 0) {
      showToast('Add at least one tool step to run!', '#E11D48');
      return;
    }

    const targetFiles = files;
    if (targetFiles.length === 0) {
      showToast('Please select or drop files first (or click Load Sample PDF).', '#E11D48');
      fileInputRef.current?.click();
      return;
    }

    setIsRunning(true);
    setProgressLabel(`Starting "${activeRecipe.name}"...`);
    try {
      const report = await runWorkflowRecipe(
        activeRecipe,
        targetFiles,
        {
          signatureDataUrl,
          visualEdits,
          formFields,
        },
        (msg) => setProgressLabel(msg)
      );
      setLastOutput(report.output);
      setLastReport(report);
      incrementFilesProcessedLocally(targetFiles.length);
      saveToVault({
        toolId: 'recipes',
        toolTitle: `Recipe: ${activeRecipe.name}`,
        filename: report.output.filename,
        mime: report.output.mime,
        ext: report.output.ext,
        size: report.output.bytes.length,
        summary: report.output.summary,
        bytes: report.output.bytes,
      })
        .then((entries) => {
          if (entries.length > 0) setVaultEntries(entries);
        })
        .catch(() => {});
      showToast(`Recipe "${activeRecipe.name}" completed!`, '#10B981');
    } catch (err) {
      showToast(`Pipeline error: ${(err as Error).message}`, '#E11D48');
    } finally {
      setIsRunning(false);
      setProgressLabel(null);
    }
  };

  return (
    <section className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-gray-900 p-4 rounded-2xl border border-slate-200 dark:border-gray-800 shadow-sm">
        <div className="flex items-center gap-3">
          <Link
            href={STUDIO_HOME_PATH}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-gray-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-gray-700 transition-colors"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
            </svg>
            <span>All Tools</span>
          </Link>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white flex items-center justify-center font-bold shadow-sm">
              ⚡
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-extrabold text-slate-900 dark:text-white">Workflow Recipes</h1>
                <span className="px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider rounded-full bg-indigo-600 text-white">
                  Automation
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Chain multiple tools into 1-click offline pipelines saved locally in your browser.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Built-in & Custom Recipe Gallery */}
      <div className="bg-white dark:bg-gray-900 rounded-2xl border border-slate-200 dark:border-gray-800 p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">Starter &amp; Saved Recipes</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Load any recipe to customize its steps or run it directly on your queued files.
            </p>
          </div>
          <span className="text-[11px] font-mono text-slate-400">
            {BUILTIN_RECIPES.length} built-in • {savedRecipes.length} saved locally
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
          {[...savedRecipes, ...BUILTIN_RECIPES].map((r) => (
            <div
              key={r.id}
              className="rounded-xl border border-slate-200 dark:border-gray-800 bg-slate-50/70 dark:bg-gray-800/40 p-3.5 flex flex-col justify-between gap-3"
            >
              <div className="space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-xs font-extrabold text-slate-900 dark:text-white">{r.name}</h3>
                  <span
                    className={`px-1.5 py-0.5 rounded text-[10px] font-bold shrink-0 ${
                      r.builtIn
                        ? 'bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300'
                        : 'bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300'
                    }`}
                  >
                    {r.builtIn ? 'Starter' : 'Custom'}
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2">{r.description}</p>
                <div className="flex flex-wrap items-center gap-1 pt-1">
                  {r.steps.map((st, idx) => {
                    const t = getToolById(st.toolId);
                    return (
                      <span
                        key={`${r.id}_${st.id}_${idx}`}
                        className="px-1.5 py-0.5 rounded bg-white dark:bg-gray-900 border border-slate-200 dark:border-gray-700 text-[10px] font-semibold text-slate-600 dark:text-slate-300"
                      >
                        {idx + 1}. {t?.title || st.toolId}
                      </span>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center gap-1.5 pt-1">
                <button
                  type="button"
                  onClick={() => loadPresetIntoEditor(r)}
                  className="flex-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-white dark:bg-gray-900 border border-slate-200 dark:border-gray-700 text-slate-700 dark:text-slate-200 hover:border-indigo-400 transition-colors"
                >
                  Edit Steps
                </button>
                <button
                  type="button"
                  disabled={isRunning}
                  onClick={() => handleRunRecipe(r)}
                  className="px-3 py-1.5 rounded-lg text-[11px] font-bold bg-indigo-600 hover:bg-indigo-700 text-white disabled:opacity-50 transition-colors"
                >
                  Run
                </button>
                {!r.builtIn && (
                  <button
                    type="button"
                    onClick={() => handleDeleteCustomRecipe(r.id, r.name)}
                    aria-label={`Delete recipe ${r.name}`}
                    className="px-2 py-1.5 rounded-lg text-[11px] text-slate-400 hover:text-rose-500"
                  >
                    🗑
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Main Two-Column Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Visual Pipeline Builder */}
        <div className="lg:col-span-7 bg-white dark:bg-gray-900 rounded-2xl border border-slate-200 dark:border-gray-800 p-5 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">Pipeline Builder ({steps.length} Steps)</h2>
            <button
              type="button"
              onClick={handleSaveRecipe}
              className="px-3 py-1.5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm transition-colors"
            >
              Save Recipe Locally
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div>
              <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">Recipe Name</label>
              <input
                type="text"
                value={recipeName}
                onChange={(e) => setRecipeName(e.target.value)}
                placeholder="e.g. Contract Review Packet"
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-gray-800 border border-slate-200 dark:border-gray-700 font-semibold"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">Short Description</label>
              <input
                type="text"
                value={recipeDesc}
                onChange={(e) => setRecipeDesc(e.target.value)}
                placeholder="Describe what this pipeline automates"
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-gray-800 border border-slate-200 dark:border-gray-700"
              />
            </div>
          </div>

          {/* Steps Stack */}
          <div className="space-y-2.5">
            {steps.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 dark:border-gray-700 p-6 text-center text-xs text-slate-500">
                No pipeline steps yet. Add a tool below to start chaining actions.
              </div>
            ) : (
              steps.map((step, index) => {
                const tool = getToolById(step.toolId);
                if (!tool) return null;
                const isExpanded = expandedStepId === step.id;
                return (
                  <div
                    key={step.id}
                    className="rounded-xl border border-slate-200 dark:border-gray-800 bg-slate-50/70 dark:bg-gray-800/50 overflow-hidden"
                  >
                    <div className="flex items-center justify-between gap-2 p-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="w-6 h-6 rounded-lg text-white text-xs font-extrabold flex items-center justify-center shrink-0"
                          style={{ backgroundColor: tool.color }}
                        >
                          {index + 1}
                        </span>
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-slate-900 dark:text-white truncate">{tool.title}</div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{tool.desc}</div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0 text-xs">
                        <button
                          type="button"
                          onClick={() => handleMoveStep(index, -1)}
                          disabled={index === 0}
                          className="px-2 py-1 rounded-lg bg-white dark:bg-gray-900 border border-slate-200 dark:border-gray-700 disabled:opacity-35"
                          title="Move Step Up"
                        >
                          ↑
                        </button>
                        <button
                          type="button"
                          onClick={() => handleMoveStep(index, 1)}
                          disabled={index === steps.length - 1}
                          className="px-2 py-1 rounded-lg bg-white dark:bg-gray-900 border border-slate-200 dark:border-gray-700 disabled:opacity-35"
                          title="Move Step Down"
                        >
                          ↓
                        </button>
                        <button
                          type="button"
                          onClick={() => setExpandedStepId(isExpanded ? null : step.id)}
                          className="px-2.5 py-1 rounded-lg font-semibold bg-white dark:bg-gray-900 border border-slate-200 dark:border-gray-700 text-indigo-600 dark:text-indigo-400"
                        >
                          {isExpanded ? 'Hide Options' : 'Options'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRemoveStep(step.id)}
                          aria-label={`Remove ${tool.title}`}
                          className="px-2 py-1 rounded-lg text-slate-400 hover:text-rose-500"
                        >
                          ✕
                        </button>
                      </div>
                    </div>

                    {isExpanded && (
                      <div className="p-3.5 border-t border-slate-200 dark:border-gray-800 bg-white dark:bg-gray-900/80">
                        <ToolOptionsPanel
                          tool={tool}
                          options={step.options}
                          onChange={(patch) => handleUpdateStepOptions(step.id, patch)}
                        />
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>

          {/* Add Step Picker */}
          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 dark:border-gray-800 text-xs">
            <select
              value={toolToAdd}
              onChange={(e) => setToolToAdd(e.target.value)}
              className="flex-1 min-w-[200px] px-3 py-2 rounded-xl bg-slate-50 dark:bg-gray-800 border border-slate-200 dark:border-gray-700 font-semibold"
            >
              {pipelineTools.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title} ({t.category})
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={handleAddStep}
              className="px-4 py-2 rounded-xl font-bold bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:opacity-90 transition-opacity"
            >
              + Add Step
            </button>
          </div>
        </div>

        {/* Right: Files & Execution Output */}
        <div className="lg:col-span-5 space-y-5">
          <div className="bg-white dark:bg-gray-900 rounded-2xl border border-slate-200 dark:border-gray-800 p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">Input Files</h2>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleLoadSample}
                  className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800"
                >
                  Load Sample PDF
                </button>
                {files.length > 0 && (
                  <button
                    type="button"
                    onClick={clearFiles}
                    className="px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-gray-800 text-slate-500 hover:text-rose-500"
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>

            <div
              onClick={() => fileInputRef.current?.click()}
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                if (e.dataTransfer.files?.length) handleUploadedFiles(e.dataTransfer.files);
              }}
              className={`border-2 border-dashed rounded-2xl p-5 text-center cursor-pointer transition-colors ${
                isDragging
                  ? 'border-indigo-500 bg-indigo-50/40 dark:bg-indigo-950/20'
                  : 'border-slate-300 dark:border-gray-700 bg-slate-50/70 dark:bg-gray-800/40'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept=".pdf,.docx,.xlsx,.pptx,.txt,.md,.html,.jpg,.jpeg,.png,.webp,.zip"
                onChange={(e) => {
                  if (e.target.files?.length) handleUploadedFiles(e.target.files);
                  e.target.value = '';
                }}
                className="hidden"
              />
              <p className="text-xs font-bold text-slate-800 dark:text-slate-100">
                Drop PDFs, Office files, Images, or .ZIP archives
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                Every step runs sequentially inside your browser
              </p>
            </div>

            {files.length > 0 && (
              <div className="space-y-1.5 max-h-40 overflow-y-auto custom-scrollbar">
                {files.map((f, idx) => (
                  <div
                    key={f.id}
                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-50 dark:bg-gray-800/70 border border-slate-200/80 dark:border-gray-700 text-xs"
                  >
                    <span className="truncate font-semibold text-slate-800 dark:text-slate-200">{f.name}</span>
                    <div className="flex items-center gap-2 shrink-0 text-[11px] text-slate-500">
                      <span>{formatBytes(f.size)}</span>
                      <button
                        type="button"
                        onClick={() => removeFile(idx)}
                        className="text-slate-400 hover:text-rose-500"
                        aria-label={`Remove ${f.name}`}
                      >
                        ✕
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <button
              type="button"
              disabled={isRunning || steps.length === 0}
              onClick={() => handleRunRecipe()}
              className="w-full py-3 px-4 rounded-xl text-sm font-extrabold bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 text-white shadow-md disabled:opacity-50 transition-all"
            >
              {isRunning ? progressLabel || 'Running Pipeline...' : `Run ${steps.length}-Step Recipe`}
            </button>
          </div>

          {lastReport && lastOutput && (
            <div className="bg-white dark:bg-gray-900 rounded-2xl border border-emerald-200 dark:border-emerald-900/60 p-5 shadow-sm space-y-3 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-extrabold text-emerald-600 dark:text-emerald-400">Pipeline Complete</span>
                <span className="font-mono text-slate-500">{formatBytes(lastOutput.bytes.length)}</span>
              </div>
              <p className="text-slate-600 dark:text-slate-300">{lastOutput.summary}</p>

              <div className="space-y-1">
                {lastReport.stepLogs.map((log) => (
                  <div
                    key={log.stepIndex}
                    className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-gray-800/70 text-[11px]"
                  >
                    <span className="font-semibold text-slate-700 dark:text-slate-200 truncate">
                      {log.stepIndex}. {log.toolTitle}
                    </span>
                    <span className="font-mono text-slate-500 shrink-0">
                      {formatBytes(log.outputSize)} ({log.durationMs}ms)
                    </span>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <a
                  href={lastOutput.blobUrl}
                  download={lastOutput.filename}
                  onClick={async (e) => {
                    if (!isTauriDesktop() && !isNativeMobile()) return;
                    e.preventDefault();
                    try {
                      const res = await downloadOrSaveOutputFile({
                        filename: lastOutput.filename,
                        bytes: lastOutput.bytes,
                        mimeType: lastOutput.mime,
                        blobUrl: lastOutput.blobUrl,
                        title: `Recipe: ${recipeName}`,
                      });
                      if (res === 'tauri' || res === 'download') {
                        showToast(`Saved ${lastOutput.filename}!`, '#10B981');
                      } else if (res === 'capacitor') {
                        showToast(`Ready to save or share ${lastOutput.filename}`, '#10B981');
                      }
                    } catch (err) {
                      showToast(`Save failed: ${(err as Error).message}`, '#E11D48');
                    }
                  }}
                  className="flex-1 min-w-[180px] text-center py-2.5 px-4 rounded-xl font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm transition-colors"
                >
                  Download {lastOutput.filename}
                </a>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      const outcome = await shareOutputFile({
                        filename: lastOutput.filename,
                        bytes: lastOutput.bytes,
                        mimeType: lastOutput.mime,
                        title: `Recipe: ${recipeName}`,
                      });
                      if (outcome === 'tauri') {
                        showToast(`Saved ${lastOutput.filename}!`, '#10B981');
                      } else if (outcome === 'capacitor' || outcome === 'webshare') {
                        showToast('Shared file!', '#0284C7');
                      } else if (outcome === 'download') {
                        await downloadOrSaveOutputFile({
                          filename: lastOutput.filename,
                          bytes: lastOutput.bytes,
                          mimeType: lastOutput.mime,
                          blobUrl: lastOutput.blobUrl,
                        });
                        showToast(`Downloaded ${lastOutput.filename}`, '#0284C7');
                      }
                    } catch (err) {
                      if ((err as Error).name !== 'AbortError') {
                        showToast(`Share failed: ${(err as Error).message}`, '#E11D48');
                      }
                    }
                  }}
                  className="py-2.5 px-3.5 rounded-xl font-bold bg-sky-600 hover:bg-sky-700 text-white shadow-sm transition-colors"
                >
                  Share
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
