'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { STUDIO_HOME_PATH } from '@/lib/app-routes';
import {
  downloadOrSaveOutputFile,
  isNativeMobile,
  isTauriDesktop,
  navigateApp,
  shareOutputFile,
  triggerLightHaptic,
} from '@/lib/native-bridge';
import { formatBytes, inspectUploadedFile } from '@/lib/pdf-engine';
import { executeToolWorkflow, type ToolRunOptions } from '@/lib/processor';
import { generateSampleFilesForTool } from '@/lib/sample-loader';
import { getToolById, TOOLS } from '@/lib/tools-config';
import { saveToVault } from '@/lib/vault';
import { recordToolUsage } from '@/lib/tool-usage';
import { extractSupportedFilesFromZip } from '@/lib/zip-extractor';
import { useAppStore } from '@/store/useAppStore';
import { ToolOptionsPanel } from './ToolOptionsPanel';

interface ToolWorkspaceProps {
  toolId: string;
}

export function ToolWorkspace({ toolId }: ToolWorkspaceProps) {
  const router = useRouter();
  const tool = getToolById(toolId) || TOOLS[0];

  const files = useAppStore((s) => s.files);
  const lastOutput = useAppStore((s) => s.lastOutput);
  const signatureDataUrl = useAppStore((s) => s.signatureDataUrl);
  const visualEdits = useAppStore((s) => s.visualEdits);
  const formFields = useAppStore((s) => s.formFields);

  const setFiles = useAppStore((s) => s.setFiles);
  const addFiles = useAppStore((s) => s.addFiles);
  const clearFiles = useAppStore((s) => s.clearFiles);
  const moveFile = useAppStore((s) => s.moveFile);
  const removeFile = useAppStore((s) => s.removeFile);
  const movePageMeta = useAppStore((s) => s.movePageMeta);
  const rotatePageMeta = useAppStore((s) => s.rotatePageMeta);
  const deletePageMeta = useAppStore((s) => s.deletePageMeta);
  const setFormFields = useAppStore((s) => s.setFormFields);
  const setLastOutput = useAppStore((s) => s.setLastOutput);
  const showToast = useAppStore((s) => s.showToast);
  const openViewer = useAppStore((s) => s.openViewer);
  const openEditor = useAppStore((s) => s.openEditor);
  const incrementFilesProcessedLocally = useAppStore((s) => s.incrementFilesProcessedLocally);
  const setVaultEntries = useAppStore((s) => s.setVaultEntries);

  const [options, setOptions] = useState<ToolRunOptions>({});
  const [isProcessing, setIsProcessing] = useState(false);
  const [progressLabel, setProgressLabel] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    recordToolUsage(tool.id, 1);
  }, [tool.id]);

  const updateOptions = useCallback((patch: Partial<ToolRunOptions>) => {
    setOptions((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleUploadedFileList = async (fileList: FileList | File[]) => {
    const rawFiles = Array.from(fileList);
    if (rawFiles.length === 0) return;

    const expandedFiles: File[] = [];
    for (const f of rawFiles) {
      if (f.name.toLowerCase().endsWith('.zip') && tool.id !== 'universal-file-viewer') {
        try {
          const inner = await extractSupportedFilesFromZip(f, tool.accept);
          if (inner.length > 0) {
            expandedFiles.push(...inner);
            showToast(`Extracted ${inner.length} file${inner.length > 1 ? 's' : ''} from ${f.name}`, tool.color);
          } else {
            showToast(`No matching files found inside ${f.name}`, '#F59E0B');
          }
        } catch {
          showToast(`Could not read ZIP archive ${f.name}`, '#E11D48');
        }
      } else {
        expandedFiles.push(f);
      }
    }

    if (expandedFiles.length === 0) return;

    const inspected = await Promise.all(
      expandedFiles.map((f) =>
        inspectUploadedFile(f, {
          onToast: showToast,
          onDetectedFormFields: (fields) => setFormFields(fields.map((fld) => ({ ...fld, isExisting: true })) as typeof formFields),
        })
      )
    );

    if (tool.multiple) {
      addFiles(inspected);
    } else {
      setFiles(inspected.slice(0, 1));
    }
    setLastOutput(null);
    showToast(`Loaded ${inspected.length} file${inspected.length > 1 ? 's' : ''}`, tool.color);

    if (tool.id === 'universal-file-viewer' && inspected[0]) {
      openViewer(inspected[0], { mode: options.viewerDefaultMode || 'render' });
    }
  };

  const handleLoadSample = async (silent = false) => {
    const sampleFiles = await generateSampleFilesForTool(tool.id);
    setFiles(sampleFiles);
    setLastOutput(null);

    if (!silent) {
      showToast(`Loaded sample file(s) for ${tool.title}`, tool.color);
      if (tool.id === 'edit-pdf' && sampleFiles[0]) {
        openEditor(sampleFiles[0], 1);
      } else if (tool.id === 'universal-file-viewer' && sampleFiles[0]) {
        openViewer(sampleFiles[0], { mode: options.viewerDefaultMode || 'render' });
      }
    }
    return sampleFiles;
  };

  const handleRun = async () => {
    let activeFiles = files;
    if (activeFiles.length === 0) {
      if (tool.id === 'html-to-pdf') {
        activeFiles = await handleLoadSample(true);
      } else {
        showToast('Please select or drop your file first!', '#E11D48');
        fileInputRef.current?.click();
        return;
      }
    }

    if (tool.id === 'edit-pdf') {
      const primary = activeFiles[0];
      const fileEdits = primary ? visualEdits[primary.id] : undefined;
      const hasEdits = fileEdits && Object.values(fileEdits).some((arr) => arr && arr.length > 0);
      if (!hasEdits && !options.editUseFallback && primary?.ext === 'pdf') {
        openEditor(primary, 1);
        showToast('Opened Visual Click-to-Edit PDF Studio! Click "Apply & Export PDF" when done.', '#7C3AED');
        return;
      }
    }

    setIsProcessing(true);
    setProgressLabel(`Processing ${tool.title}...`);
    try {
      const result = await executeToolWorkflow(
        tool,
        activeFiles,
        {
          options,
          signatureDataUrl,
          visualEdits,
          formFields,
          onOpenViewer: (file, mode) => openViewer(file, { mode }),
        },
        (msg) => setProgressLabel(msg)
      );
      setLastOutput(result);
      incrementFilesProcessedLocally(activeFiles.length);
      recordToolUsage(tool.id, 2);
      saveToVault({
        toolId: tool.id,
        toolTitle: tool.title,
        filename: result.filename,
        mime: result.mime,
        ext: result.ext,
        size: result.bytes.length,
        summary: result.summary,
        bytes: result.bytes,
      })
        .then((entries) => {
          if (entries.length > 0) setVaultEntries(entries);
        })
        .catch(() => {});
      await triggerLightHaptic();
      showToast(
        result.isBatch
          ? `${tool.title} batch finished! (${result.fileCount} files in ZIP)`
          : `${tool.title} finished! Ready to download.`,
        tool.color
      );
    } catch (err) {
      console.error('Tool processing error:', err);
      showToast(`Error: ${(err as Error).message || 'Check file format'}`, '#E11D48');
    } finally {
      setIsProcessing(false);
      setProgressLabel(null);
    }
  };

  const handleDownloadClick = async (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (!lastOutput || (!isTauriDesktop() && !isNativeMobile())) return;
    e.preventDefault();
    try {
      const res = await downloadOrSaveOutputFile({
        filename: lastOutput.filename,
        bytes: lastOutput.bytes,
        mimeType: lastOutput.mime,
        blobUrl: lastOutput.blobUrl,
        title: tool.title,
      });
      if (res === 'tauri' || res === 'download') {
        showToast(`Saved ${lastOutput.filename}!`, '#10B981');
      } else if (res === 'capacitor') {
        showToast(`Ready to save or share ${lastOutput.filename}`, '#10B981');
      }
    } catch (err) {
      showToast(`Save failed: ${(err as Error).message}`, '#E11D48');
    }
  };

  const handleShare = async () => {
    if (!lastOutput) return;
    try {
      const outcome = await shareOutputFile({
        filename: lastOutput.filename,
        bytes: lastOutput.bytes,
        mimeType: lastOutput.mime,
        title: tool.title,
      });
      if (outcome === 'tauri') {
        showToast(`Saved ${lastOutput.filename}!`, '#10B981');
      } else if (outcome === 'cancelled') {
        return;
      } else if (outcome === 'capacitor') {
        showToast('Shared via native mobile sheet!', '#0284C7');
      } else if (outcome === 'webshare') {
        showToast('File shared!', '#0284C7');
      } else {
        const a = document.createElement('a');
        a.href = lastOutput.blobUrl;
        a.download = lastOutput.filename;
        a.click();
        showToast('Downloaded file (Web Share unsupported on this browser)', '#0284C7');
      }
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        showToast(`Share failed: ${(err as Error).message}`, '#E11D48');
      }
    }
  };

  const handleSendToNextTool = () => {
    if (!lastOutput) return;
    const newFile: typeof files[number] = {
      id: `out_${Date.now()}`,
      name: lastOutput.filename,
      size: lastOutput.bytes.length,
      type: lastOutput.mime,
      ext: lastOutput.ext,
      bytes: lastOutput.bytes,
      pageCount: files[0]?.pageCount || 1,
      extractedText: files[0]?.extractedText || lastOutput.richText || '',
      pagesData: files[0]?.pagesData || [],
      pagesMeta: Array.from({ length: files[0]?.pageCount || 1 }, (_, i) => ({
        num: i + 1,
        rotation: 0,
        deleted: false,
      })),
      imageUrl: lastOutput.dataUrl,
    };
    setFiles([newFile]);
    setLastOutput(null);
    showToast(`Queued ${lastOutput.filename} — pick your next tool!`, '#6366F1');
    navigateApp(STUDIO_HOME_PATH, router);
  };

  const totalPages = files.reduce((acc, f) => acc + (f.pageCount || 1), 0);
  const activePagesCount = files.reduce((sum, f) => sum + f.pagesMeta.filter((p) => !p.deleted).length, 0);

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-gray-900 p-4 rounded-2xl border border-slate-200 dark:border-gray-800 shadow-sm">
        <div className="flex flex-wrap items-center gap-3 min-w-0 flex-1">
          <Link
            href={STUDIO_HOME_PATH}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-gray-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-gray-700 transition-colors shrink-0"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
            </svg>
            <span>All {TOOLS.length} Tools</span>
          </Link>

          <div className="h-6 w-px bg-slate-200 dark:bg-gray-700 hidden sm:block" />

          <div className="flex items-center gap-3 min-w-0 flex-1">
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center text-white font-bold shadow-sm shrink-0"
              style={{ backgroundColor: tool.color }}
            >
              <svg
                className="w-5 h-5"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                viewBox="0 0 24 24"
                dangerouslySetInnerHTML={{ __html: tool.icon }}
              />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="font-display text-xl sm:text-2xl font-extrabold text-light-on-surface dark:text-dark-on-surface">{tool.title}</h1>
                {tool.isNew && (
                  <span className="px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider rounded-full bg-brand-red text-pure-white">
                    New
                  </span>
                )}
                <span className="px-2.5 py-0.5 text-[11px] font-mono font-semibold rounded-full bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  0 B uploaded · {tool.category}
                </span>
              </div>
              <p className="text-xs sm:text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">{tool.desc}</p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto justify-end min-w-0">
          <label htmlFor="quickToolSelect" className="text-xs font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0">
            Switch tool:
          </label>
          <select
            id="quickToolSelect"
            value={tool.id}
            onChange={(e) => navigateApp(`/tools/${e.target.value}`, router)}
            className="min-w-0 flex-1 sm:flex-initial max-w-full sm:max-w-xs px-3 py-2 rounded-xl text-xs font-semibold bg-slate-50 dark:bg-gray-800 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-gray-700 focus:outline-none truncate"
          >
            {TOOLS.map((t) => (
              <option key={t.id} value={t.id}>
                {t.title} ({t.category})
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-5 min-w-0">
          <div className="bg-white dark:bg-gray-900 rounded-2xl border border-slate-200 dark:border-gray-800 p-4 sm:p-5 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
              <div className="min-w-0 flex-1">
                <h2 className="text-sm font-bold text-slate-900 dark:text-white flex flex-wrap items-center gap-2">
                  <span>1. Select or Drop Files</span>
                  <span className="max-w-full break-all px-2 py-0.5 rounded-md text-[11px] font-mono bg-slate-100 dark:bg-gray-800 text-slate-600 dark:text-slate-300">
                    {tool.accept}
                  </span>
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Upload from your device or load a built-in sample file to test immediately.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleLoadSample(false)}
                  style={{ borderColor: tool.color, color: tool.color, backgroundColor: tool.badgeBg }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all shadow-sm"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
                  </svg>
                  <span>
                    {tool.id === 'merge-pdf' || tool.id === 'compare-pdf' ? 'Load 2 Sample PDFs' : 'Load Sample File'}
                  </span>
                </button>
                {files.length > 0 && (
                  <button
                    type="button"
                    onClick={clearFiles}
                    className="px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-gray-800 text-slate-600 dark:text-slate-400 hover:text-rose-600 transition-colors"
                  >
                    Clear All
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
                if (e.dataTransfer.files?.length) {
                  handleUploadedFileList(e.dataTransfer.files);
                }
              }}
              className={`tool-dropzone relative rounded-2xl px-6 py-9 text-center text-pure-white transition-all cursor-pointer ${
                isDragging ? 'scale-[1.01] opacity-95' : 'hover:opacity-95'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept={tool.id === 'universal-file-viewer' || tool.accept === '*/*' ? tool.accept : `${tool.accept},.zip`}
                multiple={tool.multiple}
                onChange={(e) => {
                  if (e.target.files?.length) handleUploadedFileList(e.target.files);
                  e.target.value = '';
                }}
                className="hidden"
              />
              <div className="relative z-10 space-y-3">
                <div className="w-12 h-12 rounded-xl mx-auto flex items-center justify-center bg-pure-white/15 border border-pure-white/25 text-pure-white">
                  <span className="material-symbols-outlined text-[28px]" aria-hidden="true">upload_file</span>
                </div>
                <div>
                  <p className="font-display text-lg sm:text-xl font-extrabold uppercase tracking-tight text-pure-white">
                    {files.length > 0 ? 'Add more files or drop a .zip' : 'Drop your file here'}
                  </p>
                  <p className="text-xs sm:text-sm text-pure-white/90 mt-0.5">
                    It never leaves your device. Click to browse or drop files here.
                  </p>
                </div>
              </div>
            </div>

            {files.length > 0 && (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 px-1">
                  <span className="font-semibold">
                    {files.length} file{files.length > 1 ? 's' : ''} loaded ({totalPages} total page{totalPages > 1 ? 's' : ''})
                  </span>
                  <span>Use arrows to reorder sequence</span>
                </div>
                <div className="space-y-2 max-h-56 overflow-y-auto custom-scrollbar pr-1">
                  {files.map((f, idx) => (
                    <div
                      key={f.id}
                      className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-gray-800/80 border border-slate-200/80 dark:border-gray-700 text-xs"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="w-6 h-6 rounded-lg bg-slate-200 dark:bg-gray-700 text-slate-700 dark:text-slate-200 font-mono font-bold flex items-center justify-center shrink-0">
                          {idx + 1}
                        </span>
                        <div className="truncate">
                          <p className="font-bold text-slate-800 dark:text-slate-100 truncate">{f.name}</p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            {formatBytes(f.size)} • {f.pageCount} page{f.pageCount > 1 ? 's' : ''}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => openViewer(f)}
                          className="p-1.5 rounded-lg hover:bg-indigo-100 dark:hover:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 font-bold"
                          title="Inspect / View File in Omni Viewer"
                        >
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                          </svg>
                        </button>
                        {files.length > 1 && (
                          <>
                            <button
                              type="button"
                              onClick={() => moveFile(idx, -1)}
                              className="p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-gray-700 text-slate-600 dark:text-slate-300"
                              title="Move Up"
                            >
                              ↑
                            </button>
                            <button
                              type="button"
                              onClick={() => moveFile(idx, 1)}
                              className="p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-gray-700 text-slate-600 dark:text-slate-300"
                              title="Move Down"
                            >
                              ↓
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          onClick={() => removeFile(idx)}
                          className="p-1.5 rounded-lg hover:bg-rose-100 dark:hover:bg-rose-950/60 text-rose-600"
                          title="Remove"
                        >
                          ✕
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="bg-white dark:bg-gray-900 rounded-2xl border border-slate-200 dark:border-gray-800 p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-gray-800 pb-3">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">2. Configure Tool Settings</h2>
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">{tool.category} Settings</span>
            </div>

            <ToolOptionsPanel tool={tool} options={options} onChange={updateOptions} />

            <div className="pt-2">
              <button
                type="button"
                disabled={isProcessing}
                onClick={handleRun}
                style={{ backgroundColor: tool.color }}
                className="w-full py-3.5 px-6 rounded-xl font-bold text-white text-sm sm:text-base shadow-lg flex items-center justify-center gap-2.5 transition-all hover:opacity-95 active:scale-[0.99] disabled:opacity-60"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
                </svg>
                <span>{progressLabel || `${tool.title} Now`}</span>
              </button>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 space-y-5">
          <div className="bg-white dark:bg-gray-900 rounded-2xl border border-slate-200 dark:border-gray-800 p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-gray-800 pb-3">
              <div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">Live Document Preview &amp; Inspector</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">Interactive preview updates automatically</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (files[0]) openViewer(files[0]);
                    else showToast('Load or drop a file first to inspect it!', '#4F46E5');
                  }}
                  className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-900 hover:bg-rose-100 dark:hover:bg-rose-900/60 flex items-center gap-1 transition-colors"
                  title="Open Fullscreen Universal File Viewer"
                >
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                  </svg>
                  <span>Omni Viewer</span>
                </button>
                <span className="px-2.5 py-1 rounded-lg text-xs font-mono font-semibold bg-slate-100 dark:bg-gray-800 text-slate-700 dark:text-slate-300">
                  {files.length === 0 ? '0 pages' : `${activePagesCount} active page${activePagesCount !== 1 ? 's' : ''}`}
                </span>
              </div>
            </div>

            <div className="min-h-[300px] max-h-[460px] overflow-y-auto custom-scrollbar rounded-xl bg-slate-100/80 dark:bg-gray-950/80 border border-slate-200/80 dark:border-gray-800 p-4 flex flex-col items-center justify-center text-center">
              {files.length === 0 ? (
                <div className="space-y-2 py-8 text-slate-400">
                  <p className="text-sm font-semibold">No files loaded yet</p>
                  <p className="text-xs">Upload a file or click &quot;Load Sample File&quot; to inspect pages</p>
                </div>
              ) : tool.id === 'compare-pdf' && files.length >= 2 ? (
                <div className="w-full space-y-3 text-left text-xs">
                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="p-3 rounded-xl bg-white dark:bg-gray-900 border border-slate-200 dark:border-gray-700">
                      <span className="px-2 py-0.5 rounded bg-rose-500/10 text-rose-600 font-bold text-[10px]">
                        VERSION A ({files[0].pageCount} PGS)
                      </span>
                      <p className="font-bold mt-1 truncate">{files[0].name}</p>
                      <pre className="text-[10px] text-slate-500 mt-1.5 whitespace-pre-wrap max-h-48 overflow-y-auto">
                        {(files[0].extractedText || '').split('\n').filter(Boolean).slice(0, 12).join('\n')}
                      </pre>
                    </div>
                    <div className="p-3 rounded-xl bg-white dark:bg-gray-900 border border-slate-200 dark:border-gray-700">
                      <span className="px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-600 font-bold text-[10px]">
                        VERSION B ({files[1].pageCount} PGS)
                      </span>
                      <p className="font-bold mt-1 truncate">{files[1].name}</p>
                      <pre className="text-[10px] text-slate-500 mt-1.5 whitespace-pre-wrap max-h-48 overflow-y-auto">
                        {(files[1].extractedText || '').split('\n').filter(Boolean).slice(0, 12).join('\n')}
                      </pre>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="w-full">
                  {tool.id === 'edit-pdf' && files[0]?.ext === 'pdf' && (
                    <div className="w-full mb-2.5 p-2.5 rounded-xl bg-violet-600/10 border border-violet-400/40 flex items-center justify-between gap-2 text-xs text-left">
                      <span className="font-semibold text-violet-800 dark:text-violet-200">
                        Click any page&apos;s ✏️ button to edit text, images, ink &amp; shapes
                      </span>
                      <button
                        type="button"
                        onClick={() => openEditor(files[0], 1)}
                        className="px-3 py-1 rounded-lg bg-violet-600 hover:bg-violet-700 text-white font-bold text-[11px] shrink-0"
                      >
                        Open Studio
                      </button>
                    </div>
                  )}

                  <div className="w-full grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    {files.flatMap((f, fIdx) =>
                      f.pagesMeta.map((p, pIdx) => {
                        if (p.deleted) return null;
                        const pageLineSnippet = f.pagesData?.[p.num - 1]?.plainText?.slice(0, 90) || '';
                        const pageEditsCount = visualEdits[f.id]?.[p.num]?.length || 0;
                        return (
                          <div
                            key={`${f.id}_${p.num}_${pIdx}`}
                            style={{ transform: `rotate(${p.rotation}deg)` }}
                            className={`relative group bg-white dark:bg-gray-900 rounded-xl border ${
                              pageEditsCount > 0
                                ? 'border-violet-500 ring-1 ring-violet-500/30'
                                : 'border-slate-200 dark:border-gray-700'
                            } p-2.5 shadow-sm flex flex-col justify-between text-left transition-transform`}
                          >
                            {tool.id === 'crop-pdf' && (
                              <div className="absolute inset-3 border-2 border-dashed border-pink-500 bg-pink-500/5 pointer-events-none flex items-center justify-center">
                                <span className="px-1.5 py-0.5 rounded bg-pink-600 text-white text-[9px] font-mono">CropBox</span>
                              </div>
                            )}
                            {tool.id === 'watermark' && (
                              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                                <span className="text-[10px] font-extrabold uppercase tracking-widest text-rose-600/50 -rotate-12 border border-rose-500/40 px-1.5 py-0.5 rounded">
                                  {(options.watermarkText || 'CONFIDENTIAL').slice(0, 16)}
                                </span>
                              </div>
                            )}

                            <div>
                              <div className="flex items-center justify-between text-[10px] font-mono text-slate-400 mb-1">
                                <span className="font-bold text-slate-700 dark:text-slate-200">Page {p.num}</span>
                                <span>
                                  {pageEditsCount > 0 ? (
                                    <span className="px-1.5 py-0.5 rounded bg-violet-600 text-white font-sans font-bold text-[9px]">
                                      {pageEditsCount} edit{pageEditsCount > 1 ? 's' : ''}
                                    </span>
                                  ) : p.rotation ? (
                                    `${p.rotation}°`
                                  ) : (
                                    ''
                                  )}
                                </span>
                              </div>
                              {p.thumbDataUrl || f.imageUrl ? (
                                <img
                                  src={(p.thumbDataUrl || f.imageUrl) as string}
                                  alt={`Page ${p.num}`}
                                  className="w-full h-28 object-contain bg-white rounded border border-slate-100 dark:border-gray-800"
                                />
                              ) : pageLineSnippet ? (
                                <div className="h-28 p-1.5 rounded bg-slate-50 dark:bg-gray-800/70 text-[9px] font-mono text-slate-600 dark:text-slate-300 overflow-hidden leading-tight">
                                  {pageLineSnippet}
                                </div>
                              ) : (
                                <div className="space-y-1.5 py-2">
                                  <div className="h-2.5 w-3/4 rounded" style={{ backgroundColor: `${tool.color}40` }} />
                                  <div className="h-1.5 w-full rounded bg-slate-200 dark:bg-gray-700" />
                                  <div className="h-1.5 w-5/6 rounded bg-slate-200 dark:bg-gray-700" />
                                  <div className="h-1.5 w-4/6 rounded bg-slate-200 dark:bg-gray-700" />
                                </div>
                              )}
                            </div>

                            <div className="mt-2 pt-1.5 border-t border-slate-100 dark:border-gray-800 flex items-center justify-between text-[10px]">
                              <div className="flex items-center gap-0.5">
                                <button
                                  type="button"
                                  onClick={() => movePageMeta(fIdx, pIdx, -1)}
                                  className="px-1 py-0.5 rounded bg-slate-100 dark:bg-gray-800 hover:bg-slate-200 font-bold"
                                  title="Move Page Earlier"
                                >
                                  ←
                                </button>
                                <button
                                  type="button"
                                  onClick={() => movePageMeta(fIdx, pIdx, 1)}
                                  className="px-1 py-0.5 rounded bg-slate-100 dark:bg-gray-800 hover:bg-slate-200 font-bold"
                                  title="Move Page Later"
                                >
                                  →
                                </button>
                              </div>
                              <div className="flex items-center gap-1">
                                {f.ext === 'pdf' && (
                                  <button
                                    type="button"
                                    onClick={() => openEditor(f, pIdx + 1)}
                                    className="px-1.5 py-0.5 rounded bg-violet-50 dark:bg-violet-950/60 text-violet-600 dark:text-violet-400 font-bold"
                                    title="Edit Page in Visual PDF Studio"
                                  >
                                    ✏️
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => openViewer(f, { page: pIdx + 1 })}
                                  className="px-1.5 py-0.5 rounded bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 font-bold"
                                  title="Inspect Page in Omni Viewer"
                                >
                                  👁
                                </button>
                                <button
                                  type="button"
                                  onClick={() => rotatePageMeta(fIdx, pIdx, 90)}
                                  className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-gray-800 hover:bg-slate-200 font-bold"
                                  title="Rotate Page 90°"
                                >
                                  ↻
                                </button>
                                {activePagesCount > 1 && (
                                  <button
                                    type="button"
                                    onClick={() => deletePageMeta(fIdx, pIdx)}
                                    className="px-1.5 py-0.5 rounded bg-rose-50 dark:bg-rose-950/60 text-rose-600 font-bold"
                                    title="Delete Page"
                                  >
                                    ✕
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>

          {lastOutput && (
            <div className="bg-emerald-50/90 dark:bg-emerald-950/40 rounded-2xl border-2 border-emerald-500/70 p-5 shadow-md space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-emerald-500 text-white flex items-center justify-center shrink-0 shadow">
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2.4" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                    </svg>
                  </div>
                  <div>
                    <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                      {lastOutput.isBatch
                        ? `${tool.title} Batch Completed! (${lastOutput.fileCount} Files)`
                        : `${tool.title} Completed!`}
                    </h3>
                    <p className="text-xs text-slate-600 dark:text-slate-300">
                      {lastOutput.summary} • Output size: {formatBytes(lastOutput.bytes.length)}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="stamp-badge hidden sm:inline-flex items-center gap-1 px-2.5 py-0.5 rounded-sm border-2 border-brand-red bg-pure-white dark:bg-dark-surface text-brand-red font-mono text-[11px] font-bold uppercase">
                    Done · 0 B uploaded
                  </span>
                  <span className="px-2.5 py-1 rounded-md text-xs font-mono font-bold bg-emerald-600 text-white uppercase">
                    {lastOutput.ext}
                  </span>
                </div>
              </div>

              {lastOutput.dataUrl && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-200">Compressed Output Preview</span>
                    <span className="px-2.5 py-0.5 rounded text-[11px] font-mono font-semibold bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300">
                      {lastOutput.imageBadge}
                    </span>
                  </div>
                  <div className="p-3 rounded-xl bg-white dark:bg-gray-900 border border-slate-200 dark:border-gray-800 flex flex-col items-center justify-center">
                    <img
                      src={lastOutput.dataUrl}
                      alt="Output Preview"
                      className="max-h-72 max-w-full object-contain rounded-lg border border-slate-100 dark:border-gray-800 shadow-sm"
                    />
                  </div>
                </div>
              )}

              {lastOutput.richText && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-200">Generated Output Content</span>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(lastOutput.richText);
                        showToast('Copied output text to clipboard!', '#10B981');
                      }}
                      className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-white dark:bg-gray-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-gray-700 hover:bg-slate-100"
                    >
                      Copy Content
                    </button>
                  </div>
                  <pre className="p-3 rounded-xl bg-white dark:bg-gray-900 border border-slate-200 dark:border-gray-800 text-xs font-mono text-slate-800 dark:text-slate-200 max-h-56 overflow-y-auto custom-scrollbar whitespace-pre-wrap">
                    {lastOutput.richText}
                  </pre>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2.5">
                <a
                  href={lastOutput.blobUrl}
                  download={lastOutput.filename}
                  onClick={handleDownloadClick}
                  className="w-full sm:w-auto sm:flex-1 py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs sm:text-sm text-center shadow flex items-center justify-center gap-2 transition-colors"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                  </svg>
                  <span>Download {lastOutput.filename}</span>
                </a>
                <button
                  type="button"
                  onClick={handleShare}
                  className="py-3 px-3.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-bold text-xs sm:text-sm text-center shadow flex items-center justify-center gap-1.5 transition-colors"
                  title="Share or save to device"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" />
                  </svg>
                  <span>Share</span>
                </button>
                <button
                  type="button"
                  onClick={handleSendToNextTool}
                  className="py-3 px-3.5 rounded-xl bg-white dark:bg-gray-800 hover:bg-slate-100 dark:hover:bg-gray-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-gray-700 font-semibold text-xs transition-colors"
                  title="Use this output as the input for another tool"
                >
                  Next Tool →
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
