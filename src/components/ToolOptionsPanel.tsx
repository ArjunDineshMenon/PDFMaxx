'use client';

import { useEffect, useRef, useState } from 'react';
import { inspectUploadedFile } from '@/lib/pdf-engine';
import type { ToolRunOptions } from '@/lib/processor';
import { createSyntheticDocumentImage } from '@/lib/sample-loader';
import type { ToolDefinition } from '@/lib/tools-config';
import { useAppStore } from '@/store/useAppStore';

interface ToolOptionsPanelProps {
  tool: ToolDefinition;
  options: ToolRunOptions;
  onChange: (patch: Partial<ToolRunOptions>) => void;
}

export function ToolOptionsPanel({ tool, options, onChange }: ToolOptionsPanelProps) {
  const files = useAppStore((s) => s.files);
  const addFiles = useAppStore((s) => s.addFiles);
  const rotateAllPages = useAppStore((s) => s.rotateAllPages);
  const addBlankPage = useAppStore((s) => s.addBlankPage);
  const formFields = useAppStore((s) => s.formFields);
  const updateFormFieldValue = useAppStore((s) => s.updateFormFieldValue);
  const addFormField = useAppStore((s) => s.addFormField);
  const visualEdits = useAppStore((s) => s.visualEdits);
  const setSignatureDataUrl = useAppStore((s) => s.setSignatureDataUrl);
  const showToast = useAppStore((s) => s.showToast);
  const openViewer = useAppStore((s) => s.openViewer);
  const openEditor = useAppStore((s) => s.openEditor);

  const sigCanvasRef = useRef<HTMLCanvasElement>(null);
  const sigDrawingRef = useRef(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const cameraFileInputRef = useRef<HTMLInputElement>(null);
  const [cameraActive, setCameraActive] = useState(false);

  // Initialize wet-ink signature pad when sign-pdf is active
  useEffect(() => {
    if (tool.id !== 'sign-pdf') return;
    const canvas = sigCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = '#1E1B4B';
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(45, 72);
    ctx.bezierCurveTo(75, 22, 115, 88, 150, 48);
    ctx.bezierCurveTo(180, 20, 210, 82, 265, 55);
    ctx.bezierCurveTo(300, 40, 355, 68, 410, 46);
    ctx.stroke();
    setSignatureDataUrl(canvas.toDataURL('image/png'));
  }, [tool.id, setSignatureDataUrl]);

  // Stop camera stream on unmount/tool change
  useEffect(() => {
    const video = videoRef.current;
    return () => {
      if (video?.srcObject) {
        (video.srcObject as MediaStream).getTracks().forEach((t) => t.stop());
        video.srcObject = null;
      }
    };
  }, [tool.id]);

  const clearSignaturePad = () => {
    const canvas = sigCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    setSignatureDataUrl(canvas.toDataURL('image/png'));
  };

  const getSigPos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = sigCanvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: (e.clientX - rect.left) * (canvas.width / rect.width),
      y: (e.clientY - rect.top) * (canvas.height / rect.height),
    };
  };

  const handleSigPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = sigCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    canvas.setPointerCapture(e.pointerId);
    sigDrawingRef.current = true;
    const pos = getSigPos(e);
    ctx.strokeStyle = '#1E1B4B';
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(pos.x, pos.y);
  };

  const handleSigPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!sigDrawingRef.current) return;
    const ctx = sigCanvasRef.current?.getContext('2d');
    if (!ctx) return;
    const pos = getSigPos(e);
    ctx.lineTo(pos.x, pos.y);
    ctx.stroke();
  };

  const handleSigPointerUp = () => {
    if (!sigDrawingRef.current || !sigCanvasRef.current) return;
    sigDrawingRef.current = false;
    setSignatureDataUrl(sigCanvasRef.current.toDataURL('image/png'));
  };

  const startCameraScanner = async () => {
    if (navigator.mediaDevices?.getUserMedia) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } },
        });
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
        setCameraActive(true);
        showToast('Camera active! Click "Simulate Instant Mobile Page Scan" or Process to capture.', tool.color);
        return;
      } catch {
        // Fallback below
      }
    }
    const scanImg = createSyntheticDocumentImage(`Camera Capture Page #${files.length + 1}`, '#0891B2');
    addFiles([scanImg]);
    showToast('Camera unavailable — added simulated high-res scan page!', tool.color);
  };

  const captureCameraFrame = async () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) {
      showToast('Camera stream is still warming up...', '#E11D48');
      return;
    }
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.92));
    if (!blob) return;
    const file = new File([blob], `Mobile_Scan_Page_${files.length + 1}.jpg`, { type: 'image/jpeg' });
    const inspected = await inspectUploadedFile(file);
    addFiles([inspected]);
    showToast(`Captured Photo Page #${files.length + 1}!`, '#10B981');
  };

  const primary = files[0];
  const fileEdits = primary ? visualEdits[primary.id] : undefined;
  const editPageCount = fileEdits ? Object.keys(fileEdits).filter((k) => fileEdits[Number(k)]?.length > 0).length : 0;
  const editTotalAnns = fileEdits ? Object.values(fileEdits).reduce((sum, arr) => sum + (arr?.length || 0), 0) : 0;

  switch (tool.id) {
    case 'merge-pdf':
      return (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <label className="p-3 rounded-xl border border-slate-200 dark:border-gray-700 bg-slate-50 dark:bg-gray-800/60 flex items-center gap-2.5">
              <input type="checkbox" defaultChecked className="rounded text-rose-600" />
              <span className="font-semibold">Preserve Document Bookmarks &amp; TOC</span>
            </label>
            <label className="p-3 rounded-xl border border-slate-200 dark:border-gray-700 bg-slate-50 dark:bg-gray-800/60 flex items-center gap-2.5">
              <input type="checkbox" defaultChecked className="rounded text-rose-600" />
              <span className="font-semibold">Normalize Page Widths to A4/Letter</span>
            </label>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Merged Document Title Metadata</label>
            <input
              type="text"
              value={options.mergeTitle ?? 'Merged_PDFMaxx_Package'}
              onChange={(e) => onChange({ mergeTitle: e.target.value })}
              className="w-full px-3 py-2 rounded-xl text-xs bg-slate-50 dark:bg-gray-800 border border-slate-200 dark:border-gray-700"
            />
          </div>
        </div>
      );

    case 'split-pdf': {
      const splitMode = options.splitMode ?? 'range';
      return (
        <div className="space-y-2.5 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold mb-1">Split Mode</label>
              <select
                value={splitMode}
                onChange={(e) => onChange({ splitMode: e.target.value as ToolRunOptions['splitMode'] })}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-gray-800 border border-slate-200 dark:border-gray-700"
              >
                <option value="range">Extract Custom Page Range (into 1 PDF)</option>
                <option value="zip_all">Split Every Page into Separate PDF Files (.ZIP)</option>
                <option value="bookmarks">Split by Top-Level PDF Bookmarks / Chapters (.ZIP)</option>
                <option value="blank_pages">Split at Blank Separator Pages (.ZIP)</option>
                <option value="first">Extract First Page Only</option>
                <option value="odd">Extract Odd Pages (1, 3, 5...)</option>
                <option value="even">Extract Even Pages (2, 4, 6...)</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold mb-1">Page Range / Numbers (e.g. 1-2 or 1,3)</label>
              <input
                type="text"
                disabled={splitMode !== 'range'}
                value={options.splitRange ?? '1-2'}
                onChange={(e) => onChange({ splitRange: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-gray-800 border border-slate-200 dark:border-gray-700 font-mono disabled:opacity-50"
              />
            </div>
          </div>
          {(splitMode === 'bookmarks' || splitMode === 'blank_pages') && (
            <p className="text-[11px] text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-gray-800/60 border border-slate-200 dark:border-gray-700 rounded-xl px-3 py-2">
              {splitMode === 'bookmarks'
                ? 'Reads top-level PDF outline bookmarks and creates one named PDF per chapter packaged in a ZIP.'
                : 'Detects empty separator pages automatically, removes them, and groups the surrounding pages into packet PDFs in a ZIP.'}
            </p>
          )}
        </div>
      );
    }

    case 'compress-pdf': {
      const level = options.compressLevel ?? 'recommended';
      const targetKb = options.compressTargetKb ?? 500;
      return (
        <div className="space-y-3 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {[
              { val: 'extreme' as const, label: 'Extreme', desc: 'Less quality, highest compression (~68% smaller)' },
              { val: 'recommended' as const, label: 'Recommended', desc: 'Good quality, strong compression (~45% smaller)' },
              { val: 'less' as const, label: 'Lossless Light', desc: 'High quality, stream cleanup (~22% smaller)' },
              { val: 'target' as const, label: 'Target Size (< KB)', desc: 'Auto-tune quality & DPI under a KB limit' },
            ].map((item) => {
              const active = level === item.val;
              return (
                <label
                  key={item.val}
                  className={`p-3 rounded-xl cursor-pointer flex flex-col gap-1 ${
                    active
                      ? 'border-2 border-emerald-500 bg-emerald-50/40 dark:bg-emerald-950/30'
                      : 'border border-slate-200 dark:border-gray-700 bg-slate-50 dark:bg-gray-800/60'
                  }`}
                >
                  <div className="flex items-center gap-2 font-bold text-emerald-600">
                    <input
                      type="radio"
                      name="compressLevel"
                      checked={active}
                      onChange={() => onChange({ compressLevel: item.val })}
                    />
                    {item.label}
                  </div>
                  <span className="text-[11px] text-slate-500">{item.desc}</span>
                </label>
              );
            })}
          </div>

          {level === 'target' && (
            <div className="p-3 rounded-xl bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-900/60 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="font-semibold text-emerald-800 dark:text-emerald-300">
                  Target Maximum PDF Size (KB)
                </label>
                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    min={20}
                    max={50000}
                    step={10}
                    value={targetKb}
                    onChange={(e) => onChange({ compressTargetKb: Math.max(20, parseInt(e.target.value, 10) || 20) })}
                    className="w-24 px-2.5 py-1.5 rounded-lg bg-white dark:bg-gray-900 border border-emerald-300 dark:border-emerald-800 font-mono font-bold text-right"
                  />
                  <span className="font-mono text-slate-500">KB</span>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {[100, 200, 500, 1024].map((kb) => (
                  <button
                    key={kb}
                    type="button"
                    onClick={() => onChange({ compressTargetKb: kb })}
                    className={`px-2.5 py-1 rounded-lg font-mono text-[11px] font-semibold border transition-colors ${
                      targetKb === kb
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-white dark:bg-gray-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-gray-700 hover:border-emerald-400'
                    }`}
                  >
                    {kb >= 1024 ? `${kb / 1024} MB` : `${kb} KB`}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      );
    }

    case 'compress-image': {
      const mode = options.imgCompressMode ?? 'balanced';
      const quality = options.imgQuality ?? 82;
      const imgTargetKb = options.imgTargetKb ?? 200;
      return (
        <div className="space-y-4 text-xs">
          <div>
            <label className="block font-semibold mb-2 text-slate-700 dark:text-slate-300">Compression Preset</label>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {[
                { val: 'balanced' as const, title: 'Recommended (Smart)', desc: '~82% quality, visually lossless, 75-88% smaller', q: 82, resize: '1920' },
                { val: 'high' as const, title: 'High Quality', desc: '~92% quality, full dimensions, 45-60% smaller', q: 92, resize: 'original' },
                { val: 'max' as const, title: 'Maximum Compression', desc: '~60% quality, max 1440px, 85-95% smaller', q: 60, resize: '1280' },
                { val: 'target' as const, title: 'Target Size (< KB)', desc: 'Binary-search quality & size under your KB limit', q: quality, resize: options.imgResize ?? '1920' },
              ].map((item) => {
                const active = mode === item.val;
                return (
                  <label
                    key={item.val}
                    className={`p-3 rounded-xl cursor-pointer flex flex-col gap-1 transition-all ${
                      active
                        ? 'border-2 border-sky-500 bg-sky-50/50 dark:bg-sky-950/30'
                        : 'border border-slate-200 dark:border-gray-700 bg-slate-50 dark:bg-gray-800/60'
                    }`}
                  >
                    <div className={`flex items-center gap-2 font-bold ${active ? 'text-sky-600 dark:text-sky-400' : 'text-slate-700 dark:text-slate-300'}`}>
                      <input
                        type="radio"
                        name="imgCompressMode"
                        checked={active}
                        onChange={() => onChange({ imgCompressMode: item.val, imgQuality: item.q, imgResize: item.resize })}
                        className="accent-sky-600"
                      />
                      {item.title}
                    </div>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">{item.desc}</span>
                  </label>
                );
              })}
            </div>
          </div>

          {mode === 'target' && (
            <div className="p-3 rounded-xl bg-sky-50/50 dark:bg-sky-950/20 border border-sky-200 dark:border-sky-900/60 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="font-semibold text-sky-800 dark:text-sky-300">
                  Target Maximum Image Size (KB)
                </label>
                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    min={10}
                    max={25000}
                    step={10}
                    value={imgTargetKb}
                    onChange={(e) => onChange({ imgTargetKb: Math.max(10, parseInt(e.target.value, 10) || 10) })}
                    className="w-24 px-2.5 py-1.5 rounded-lg bg-white dark:bg-gray-900 border border-sky-300 dark:border-sky-800 font-mono font-bold text-right"
                  />
                  <span className="font-mono text-slate-500">KB</span>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {[100, 200, 500, 1024].map((kb) => (
                  <button
                    key={kb}
                    type="button"
                    onClick={() => onChange({ imgTargetKb: kb })}
                    className={`px-2.5 py-1 rounded-lg font-mono text-[11px] font-semibold border transition-colors ${
                      imgTargetKb === kb
                        ? 'bg-sky-600 text-white border-sky-600'
                        : 'bg-white dark:bg-gray-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-gray-700 hover:border-sky-400'
                    }`}
                  >
                    {kb >= 1024 ? `${kb / 1024} MB` : `${kb} KB`}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <div>
              <label className="block font-semibold mb-1">Output Format</label>
              <select
                value={options.imgFormat ?? 'auto'}
                onChange={(e) => onChange({ imgFormat: e.target.value as ToolRunOptions['imgFormat'] })}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-gray-800 border border-slate-200 dark:border-gray-700"
              >
                <option value="auto">Auto (Smallest file with transparency support)</option>
                <option value="webp">WebP (Modern Standard, Best Compression)</option>
                <option value="jpeg">JPEG (Universal Compatibility)</option>
                <option value="png">PNG (Lossless Optimized)</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold mb-1">Max Resolution (Resize limit)</label>
              <select
                value={options.imgResize ?? '1920'}
                onChange={(e) => onChange({ imgResize: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-gray-800 border border-slate-200 dark:border-gray-700"
              >
                <option value="1920">Full HD (Max 1920 px) — Recommended</option>
                <option value="original">Keep Original Resolution (No resize)</option>
                <option value="3840">4K Ultra HD (Max 3840 px)</option>
                <option value="1280">HD (Max 1280 px)</option>
                <option value="800">Compact / Web (Max 800 px)</option>
              </select>
            </div>
          </div>

          {mode !== 'target' && (
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-gray-800/70 border border-slate-200 dark:border-gray-700/80 space-y-2">
              <div className="flex items-center justify-between">
                <label className="font-semibold text-slate-700 dark:text-slate-300">Fine-Tune Quality Level</label>
                <span className="px-2 py-0.5 rounded text-[11px] font-mono font-bold bg-sky-100 dark:bg-sky-900/60 text-sky-700 dark:text-sky-300">
                  {quality}%
                </span>
              </div>
              <input
                type="range"
                min="10"
                max="100"
                value={quality}
                onChange={(e) => onChange({ imgQuality: parseInt(e.target.value, 10) })}
                className="w-full accent-sky-600 cursor-pointer"
              />
              <div className="flex justify-between text-[10px] text-slate-400">
                <span>10% (Smallest file)</span>
                <span>50%</span>
                <span>82% (Sweet spot)</span>
                <span>100% (Maximum visual fidelity)</span>
              </div>
            </div>
          )}
        </div>
      );
    }

    case 'pdf-to-word':
      return (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div>
            <label className="block font-semibold mb-1">Output Word Format</label>
            <select
              value={options.wordFormat ?? 'docx'}
              onChange={(e) => onChange({ wordFormat: e.target.value as 'docx' | 'doc' })}
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-gray-800 border border-slate-200 dark:border-gray-700"
            >
              <option value="docx">Microsoft Word OpenXML (.docx)</option>
              <option value="doc">Word Rich HTML Document (.doc)</option>
            </select>
          </div>
          <div>
            <label className="block font-semibold mb-1">Reconstruction Mode</label>
            <select
              value={options.wordLayout ?? 'exact'}
              onChange={(e) => onChange({ wordLayout: e.target.value as 'exact' | 'flowing' })}
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-gray-800 border border-slate-200 dark:border-gray-700"
            >
              <option value="exact">Exact Visual Match (100% Identical to PDF)</option>
              <option value="flowing">Flowing Editable Text &amp; Tables</option>
            </select>
          </div>
        </div>
      );

    case 'pdf-to-powerpoint':
      return (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div>
            <label className="block font-semibold mb-1">Slide Layout Mode</label>
            <select
              value={options.pptLayout ?? 'exact'}
              onChange={(e) => onChange({ pptLayout: e.target.value as 'exact' | 'editable' })}
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-gray-800 border border-slate-200 dark:border-gray-700"
            >
              <option value="exact">Exact Visual Match (100% Identical to PDF)</option>
              <option value="editable">Editable Slide Elements (Text &amp; Tables)</option>
            </select>
          </div>
          <div>
            <label className="block font-semibold mb-1">Slide Aspect Ratio</label>
            <select
              value={options.pptRatio ?? 'auto'}
              onChange={(e) => onChange({ pptRatio: e.target.value as 'auto' | '16:9' | '4:3' })}
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-gray-800 border border-slate-200 dark:border-gray-700"
            >
              <option value="auto">Auto (Match Original PDF Size)</option>
              <option value="16:9">Widescreen Presentation (16:9)</option>
              <option value="4:3">Standard Deck (4:3)</option>
            </select>
          </div>
          <div>
            <label className="block font-semibold mb-1">Slide Theme Accent</label>
            <select
              value={options.pptTheme ?? 'executive'}
              onChange={(e) => onChange({ pptTheme: e.target.value as 'executive' | 'tech' | 'minimal' })}
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-gray-800 border border-slate-200 dark:border-gray-700"
            >
              <option value="executive">Executive Slate &amp; Amber</option>
              <option value="tech">Modern Tech Sapphire</option>
              <option value="minimal">Clean White Minimal</option>
            </select>
          </div>
        </div>
      );

    case 'pdf-to-excel':
      return (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div>
            <label className="block font-semibold mb-1">Spreadsheet Output Format</label>
            <select
              value={options.excelFormat ?? 'xlsx'}
              onChange={(e) => onChange({ excelFormat: e.target.value as 'xlsx' | 'csv' })}
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-gray-800 border border-slate-200 dark:border-gray-700"
            >
              <option value="xlsx">Microsoft Excel Workbook (.xlsx)</option>
              <option value="csv">Comma-Separated Values (.csv)</option>
            </select>
          </div>
          <div>
            <label className="block font-semibold mb-1">Table Sheet Grouping</label>
            <select
              value={options.excelGrouping ?? 'single'}
              onChange={(e) => onChange({ excelGrouping: e.target.value as 'single' | 'perpage' })}
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-gray-800 border border-slate-200 dark:border-gray-700"
            >
              <option value="single">Combine All Tables into Single Sheet</option>
              <option value="perpage">Separate Worksheet per PDF Page</option>
            </select>
          </div>
        </div>
      );

    case 'word-to-pdf':
    case 'powerpoint-to-pdf':
    case 'excel-to-pdf':
      return (
        <div className="space-y-3 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold mb-1">Page Orientation</label>
              <select
                value={options.officeOrient ?? (tool.id !== 'word-to-pdf' ? 'landscape' : 'portrait')}
                onChange={(e) => onChange({ officeOrient: e.target.value as 'portrait' | 'landscape' })}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-gray-800 border border-slate-200 dark:border-gray-700"
              >
                <option value="portrait">Portrait (Vertical)</option>
                <option value="landscape">Landscape (Horizontal)</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold mb-1">Page Size</label>
              <select
                value={options.officeSize ?? 'letter'}
                onChange={(e) => onChange({ officeSize: e.target.value as 'letter' | 'a4' })}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-gray-800 border border-slate-200 dark:border-gray-700"
              >
                <option value="letter">US Letter (8.5 × 11 in)</option>
                <option value="a4">ISO A4 (210 × 297 mm)</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block font-semibold mb-1">Editable Document Content to Render into PDF</label>
            <textarea
              rows={4}
              value={options.officeCustomText ?? ''}
              onChange={(e) => onChange({ officeCustomText: e.target.value })}
              placeholder="Leave blank to convert your uploaded file's full content, or type custom text here..."
              className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-gray-800 border border-slate-200 dark:border-gray-700 font-mono text-xs"
            />
          </div>
        </div>
      );

    case 'edit-pdf':
      return (
        <div className="space-y-3 text-xs">
          <div className="p-3.5 rounded-2xl bg-violet-50 dark:bg-violet-950/40 border border-violet-200 dark:border-violet-800 text-violet-900 dark:text-violet-200 flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="space-y-1 text-center sm:text-left">
              <div className="flex items-center justify-center sm:justify-start gap-2">
                <span className="font-extrabold text-sm">Visual Click-to-Edit PDF Studio</span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-violet-600/15 text-violet-700 dark:text-violet-300">
                  {editTotalAnns > 0
                    ? `${editTotalAnns} edit${editTotalAnns > 1 ? 's' : ''} across ${editPageCount} page${editPageCount > 1 ? 's' : ''}`
                    : 'Canva-style Editor'}
                </span>
              </div>
              <span className="text-[11px] opacity-85 block">
                Click existing text to edit in place, move/resize images, draw freehand ink, highlight, underline &amp; insert shapes or checkmarks right on the page.
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                if (files[0]) openEditor(files[0], 1);
                else showToast('Upload a PDF or click "Load Sample File" first!', '#7C3AED');
              }}
              className="px-4 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-700 text-white font-bold text-xs shrink-0 shadow flex items-center gap-1.5 transition-colors"
            >
              <span>✏️ Open Visual PDF Studio</span>
            </button>
          </div>

          <details className="rounded-xl border border-slate-200 dark:border-gray-700 bg-slate-50/70 dark:bg-gray-800/40 p-2.5">
            <summary className="cursor-pointer font-semibold text-slate-600 dark:text-slate-300">
              Quick Stamp / Banner Fallback (optional)
            </summary>
            <div className="mt-3 space-y-2.5">
              <label className="flex items-center gap-2 font-semibold text-slate-700 dark:text-slate-200">
                <input
                  type="checkbox"
                  checked={!!options.editUseFallback}
                  onChange={(e) => onChange({ editUseFallback: e.target.checked })}
                  className="rounded text-violet-600"
                />
                <span>Apply Quick Banner Stamp instead of launching Visual Studio when clicking &quot;Edit PDF Now&quot;</span>
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div className="sm:col-span-2">
                  <label className="block font-semibold mb-1">Annotation Text to Add</label>
                  <input
                    type="text"
                    value={options.editText ?? 'APPROVED FOR RELEASE — OCT 2026'}
                    onChange={(e) => onChange({ editText: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-white dark:bg-gray-800 border border-slate-200 dark:border-gray-700 font-semibold"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Font Size (pt)</label>
                  <input
                    type="number"
                    min={8}
                    max={48}
                    value={options.editFontSize ?? 16}
                    onChange={(e) => onChange({ editFontSize: parseInt(e.target.value, 10) || 16 })}
                    className="w-full px-3 py-2 rounded-xl bg-white dark:bg-gray-800 border border-slate-200 dark:border-gray-700"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <label className="block font-semibold mb-1">Annotation Color</label>
                  <input
                    type="color"
                    value={options.editColor ?? '#7C3AED'}
                    onChange={(e) => onChange({ editColor: e.target.value })}
                    className="w-full h-9 rounded-xl bg-white dark:bg-gray-800 border border-slate-200 dark:border-gray-700 cursor-pointer p-1"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Shape Overlay</label>
                  <select
                    value={options.editShape ?? 'banner'}
                    onChange={(e) => onChange({ editShape: e.target.value as 'banner' | 'highlight' | 'none' })}
                    className="w-full px-3 py-2 rounded-xl bg-white dark:bg-gray-800 border border-slate-200 dark:border-gray-700"
                  >
                    <option value="banner">Framed Callout Box</option>
                    <option value="highlight">Yellow Highlight Bar</option>
                    <option value="none">Text Only (No Shape)</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Vertical Position</label>
                  <select
                    value={options.editPos ?? 'top'}
                    onChange={(e) => onChange({ editPos: e.target.value as 'top' | 'middle' | 'bottom' })}
                    className="w-full px-3 py-2 rounded-xl bg-white dark:bg-gray-800 border border-slate-200 dark:border-gray-700"
                  >
                    <option value="top">Top Margin (Y: 705)</option>
                    <option value="middle">Center Page (Y: 400)</option>
                    <option value="bottom">Bottom Stamp (Y: 85)</option>
                  </select>
                </div>
              </div>
            </div>
          </details>
        </div>
      );

    case 'pdf-to-jpg':
      return (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div>
            <label className="block font-semibold mb-1">Conversion Mode</label>
            <select
              value={options.pdfToJpgMode ?? 'pages'}
              onChange={(e) => onChange({ pdfToJpgMode: e.target.value as 'pages' | 'extract' })}
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-gray-800 border border-slate-200 dark:border-gray-700"
            >
              <option value="pages">Convert Every PDF Page to High-Res JPG</option>
              <option value="extract">Extract Embedded Figures &amp; Charts</option>
            </select>
          </div>
          <div>
            <label className="block font-semibold mb-1">Image Quality (DPI)</label>
            <select
              value={String(options.pdfToJpgDpi ?? 0.95)}
              onChange={(e) => onChange({ pdfToJpgDpi: parseFloat(e.target.value) })}
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-gray-800 border border-slate-200 dark:border-gray-700"
            >
              <option value="0.95">High Print Quality (300 DPI)</option>
              <option value="0.85">Standard Web Quality (150 DPI)</option>
            </select>
          </div>
        </div>
      );

    case 'jpg-to-pdf':
      return (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
          <div>
            <label className="block font-semibold mb-1">Page Orientation</label>
            <select
              value={options.jpgOrient ?? 'portrait'}
              onChange={(e) => onChange({ jpgOrient: e.target.value as 'portrait' | 'landscape' })}
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-gray-800 border border-slate-200 dark:border-gray-700"
            >
              <option value="portrait">Portrait</option>
              <option value="landscape">Landscape</option>
            </select>
          </div>
          <div>
            <label className="block font-semibold mb-1">Page Margin</label>
            <select
              value={String(options.jpgMargin ?? 24)}
              onChange={(e) => onChange({ jpgMargin: parseInt(e.target.value, 10) })}
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-gray-800 border border-slate-200 dark:border-gray-700"
            >
              <option value="24">Small Margin (24 pt)</option>
              <option value="0">No Margin (Full Bleed)</option>
              <option value="48">Large Margin (48 pt)</option>
            </select>
          </div>
          <div>
            <label className="block font-semibold mb-1">Merge Behaviour</label>
            <select
              value={options.jpgMerge ?? 'single'}
              onChange={(e) => onChange({ jpgMerge: e.target.value as 'single' | 'fit' })}
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-gray-800 border border-slate-200 dark:border-gray-700"
            >
              <option value="single">Merge all images in 1 PDF</option>
              <option value="fit">Center &amp; Fit to A4</option>
            </select>
          </div>
        </div>
      );

    case 'sign-pdf':
      return (
        <div className="space-y-3 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold mb-1">Signer Full Name</label>
              <input
                type="text"
                value={options.signName ?? 'Aarav Krishnan'}
                onChange={(e) => onChange({ signName: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-gray-800 border border-slate-200 dark:border-gray-700 font-semibold"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Title / Reason</label>
              <input
                type="text"
                value={options.signReason ?? 'Approved & Verified Dynamically'}
                onChange={(e) => onChange({ signReason: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-gray-800 border border-slate-200 dark:border-gray-700"
              />
            </div>
          </div>
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="font-semibold">Draw Your Wet-Ink Signature Below</label>
              <button type="button" onClick={clearSignaturePad} className="text-[11px] font-semibold text-indigo-600 hover:underline">
                Clear Pad
              </button>
            </div>
            <canvas
              ref={sigCanvasRef}
              width={460}
              height={110}
              onPointerDown={handleSigPointerDown}
              onPointerMove={handleSigPointerMove}
              onPointerUp={handleSigPointerUp}
              onPointerCancel={handleSigPointerUp}
              className="sig-canvas w-full h-28 rounded-xl bg-white border-2 border-indigo-200 dark:border-indigo-800"
            />
          </div>
        </div>
      );

    case 'watermark':
      return (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div>
            <label className="block font-semibold mb-1">Watermark Stamp Text</label>
            <input
              type="text"
              value={options.watermarkText ?? 'CONFIDENTIAL • DO NOT DISTRIBUTE'}
              onChange={(e) => onChange({ watermarkText: e.target.value })}
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-gray-800 border border-slate-200 dark:border-gray-700 font-bold"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">Position &amp; Angle</label>
            <select
              value={options.watermarkPos ?? 'diagonal'}
              onChange={(e) => onChange({ watermarkPos: e.target.value as 'diagonal' | 'header' | 'footer' })}
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-gray-800 border border-slate-200 dark:border-gray-700"
            >
              <option value="diagonal">Diagonal Across Center (45°)</option>
              <option value="header">Top Header Stamp (Horizontal)</option>
              <option value="footer">Bottom Footer Stamp (Horizontal)</option>
            </select>
          </div>
          <div>
            <label className="block font-semibold mb-1">Opacity ({options.watermarkOpacity ?? 30}%)</label>
            <input
              type="range"
              min="10"
              max="90"
              value={options.watermarkOpacity ?? 30}
              onChange={(e) => onChange({ watermarkOpacity: parseInt(e.target.value, 10) })}
              className="w-full accent-purple-600"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">Stamp Color</label>
            <input
              type="color"
              value={options.watermarkColor ?? '#E11D48'}
              onChange={(e) => onChange({ watermarkColor: e.target.value })}
              className="w-full h-9 rounded-xl bg-slate-50 dark:bg-gray-800 border border-slate-200 dark:border-gray-700 p-1"
            />
          </div>
        </div>
      );

    case 'rotate-pdf':
      return (
        <div className="flex flex-wrap items-center gap-2.5 text-xs">
          <button
            type="button"
            onClick={() => {
              rotateAllPages(90);
              showToast('Rotated all pages by 90°', tool.color);
            }}
            className="flex-1 py-2.5 px-3 rounded-xl font-bold bg-pink-50 dark:bg-pink-950/50 text-pink-600 border border-pink-200 dark:border-pink-800 hover:bg-pink-100"
          >
            ↻ Rotate All 90° Clockwise
          </button>
          <button
            type="button"
            onClick={() => {
              rotateAllPages(180);
              showToast('Rotated all pages by 180°', tool.color);
            }}
            className="flex-1 py-2.5 px-3 rounded-xl font-bold bg-slate-100 dark:bg-gray-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-gray-700 hover:bg-slate-200"
          >
            ↕ Rotate All 180°
          </button>
          <button
            type="button"
            onClick={() => {
              rotateAllPages(270);
              showToast('Rotated all pages by 270°', tool.color);
            }}
            className="flex-1 py-2.5 px-3 rounded-xl font-bold bg-slate-100 dark:bg-gray-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-gray-700 hover:bg-slate-200"
          >
            ↺ Rotate All 90° CCW
          </button>
        </div>
      );

    case 'html-to-pdf':
      return (
        <div className="space-y-3 text-xs">
          <div>
            <label className="block font-semibold mb-1">Webpage URL to Convert</label>
            <input
              type="url"
              value={options.htmlUrl ?? 'https://omnipdf.example.com/docs/q4-architecture-report'}
              onChange={(e) => onChange({ htmlUrl: e.target.value })}
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-gray-800 border border-slate-200 dark:border-gray-700 font-mono"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">Or Paste / Edit HTML Snippet Directly</label>
            <textarea
              rows={4}
              value={
                options.htmlSource ??
                `<h1>PDFMaxx Web Capture Report</h1>\n<p>Captured from live URL with full typography, tables, and responsive layout.</p>\n<ul>\n  <li>Viewport: Desktop 1440px Widescreen</li>\n  <li>Vector Text & Links Preserved</li>\n</ul>`
              }
              onChange={(e) => onChange({ htmlSource: e.target.value })}
              className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-gray-800 border border-slate-200 dark:border-gray-700 font-mono text-xs"
            />
          </div>
        </div>
      );

    case 'unlock-pdf':
      return (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div>
            <label className="block font-semibold mb-1">Known Document Password (if open-locked)</label>
            <input
              type="password"
              value={options.unlockPass ?? 'omni2026'}
              onChange={(e) => onChange({ unlockPass: e.target.value })}
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-gray-800 border border-slate-200 dark:border-gray-700 font-mono"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">Restriction Removal Mode</label>
            <select
              value={options.unlockMode ?? 'all'}
              onChange={(e) => onChange({ unlockMode: e.target.value as 'all' | 'rebuild' })}
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-gray-800 border border-slate-200 dark:border-gray-700"
            >
              <option value="all">Unlock Printing, Copying &amp; Editing</option>
              <option value="rebuild">Rebuild Clean Unencrypted XRef Stream</option>
            </select>
          </div>
        </div>
      );

    case 'protect-pdf':
      return (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div>
            <label className="block font-semibold mb-1">Set Open Password</label>
            <input
              type="password"
              value={options.protectPass ?? 'Secure#2026'}
              onChange={(e) => onChange({ protectPass: e.target.value })}
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-gray-800 border border-slate-200 dark:border-gray-700 font-mono"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">Encryption Standard</label>
            <select
              value={options.protectCipher ?? 'AES-256'}
              onChange={(e) => onChange({ protectCipher: e.target.value as 'AES-256' | 'AES-128' })}
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-gray-800 border border-slate-200 dark:border-gray-700"
            >
              <option value="AES-256">256-bit AES High Security (ISO 32000-2)</option>
              <option value="AES-128">128-bit AES Standard</option>
            </select>
          </div>
        </div>
      );

    case 'organize-pdf':
      return (
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs bg-orange-50/70 dark:bg-orange-950/30 p-3 rounded-xl border border-orange-200 dark:border-orange-800">
          <span>
            Use the interactive page cards in the <strong>Live Document Preview</strong> panel on the right to move, rotate, or delete individual pages, or click below to insert a blank separator page.
          </span>
          <button
            type="button"
            onClick={() => {
              if (files[0]) {
                addBlankPage(0);
                showToast('Added blank page to document', tool.color);
              }
            }}
            className="px-3 py-1.5 rounded-lg font-bold bg-orange-500 text-white hover:bg-orange-600 shrink-0"
          >
            + Add Blank Page
          </button>
        </div>
      );

    case 'pdf-to-pdfa':
      return (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div>
            <label className="block font-semibold mb-1">ISO Archival Conformance Level</label>
            <select
              value={options.pdfaLevel ?? 'PDF/A-2b'}
              onChange={(e) => onChange({ pdfaLevel: e.target.value })}
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-gray-800 border border-slate-200 dark:border-gray-700"
            >
              <option value="PDF/A-2b">PDF/A-2b (ISO 19005-2 Recommended)</option>
              <option value="PDF/A-1b">PDF/A-1b (Legacy Archival Visual Integrity)</option>
              <option value="PDF/A-3b">PDF/A-3b (Allows Embedded XML/CSV)</option>
            </select>
          </div>
          <div>
            <label className="block font-semibold mb-1">Color Profile Intent</label>
            <select
              value={options.pdfaProfile ?? 'sRGB'}
              onChange={(e) => onChange({ pdfaProfile: e.target.value })}
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-gray-800 border border-slate-200 dark:border-gray-700"
            >
              <option value="sRGB">IEC 61966-2.1 Default sRGB</option>
              <option value="CMYK">Coated FOGRA39 CMYK Print</option>
            </select>
          </div>
        </div>
      );

    case 'repair-pdf':
      return (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <label className="p-3 rounded-xl border border-slate-200 dark:border-gray-700 bg-slate-50 dark:bg-gray-800/60 flex items-center gap-2">
            <input type="checkbox" defaultChecked className="rounded text-lime-600" />
            <span className="font-semibold">Rebuild Cross-Reference (xref) Table</span>
          </label>
          <label className="p-3 rounded-xl border border-slate-200 dark:border-gray-700 bg-slate-50 dark:bg-gray-800/60 flex items-center gap-2">
            <input type="checkbox" defaultChecked className="rounded text-lime-600" />
            <span className="font-semibold">Recover Orphaned Font &amp; Image Streams</span>
          </label>
        </div>
      );

    case 'page-numbers': {
      const fmt = options.pageNumFormat ?? 'page_of';
      const prefix = options.batesPrefix ?? 'DOC-';
      const digits = options.batesDigits ?? 4;
      const startNum = options.pageNumStart ?? 1;
      const tmpl = options.pageNumTemplate ?? '{filename} | {date} | Page {page} of {total}';
      const previewBates = `${prefix}${String(startNum).padStart(Math.max(1, Math.min(10, digits)), '0')}`;
      return (
        <div className="space-y-3 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div>
              <label className="block font-semibold mb-1">Position</label>
              <select
                value={options.pageNumPos ?? 'bottom-center'}
                onChange={(e) => onChange({ pageNumPos: e.target.value as ToolRunOptions['pageNumPos'] })}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-gray-800 border border-slate-200 dark:border-gray-700"
              >
                <option value="bottom-center">Bottom Center</option>
                <option value="bottom-right">Bottom Right</option>
                <option value="bottom-left">Bottom Left</option>
                <option value="top-right">Top Right</option>
                <option value="top-center">Top Center</option>
                <option value="top-left">Top Left</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold mb-1">Stamp Format</label>
              <select
                value={fmt}
                onChange={(e) => onChange({ pageNumFormat: e.target.value as ToolRunOptions['pageNumFormat'] })}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-gray-800 border border-slate-200 dark:border-gray-700"
              >
                <option value="page_of">Page &#123;n&#125; of &#123;total&#125;</option>
                <option value="bates">Bates Numbering (e.g. DOC-0001)</option>
                <option value="template">Header / Footer Template (&#123;filename&#125;, &#123;date&#125;...)</option>
                <option value="simple">&#123;n&#125;</option>
                <option value="dash">— &#123;n&#125; —</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold mb-1">First Number</label>
              <input
                type="number"
                min={1}
                value={startNum}
                onChange={(e) => onChange({ pageNumStart: Math.max(1, parseInt(e.target.value, 10) || 1) })}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-gray-800 border border-slate-200 dark:border-gray-700"
              />
            </div>
          </div>

          {(fmt === 'bates' || fmt === 'template') && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 p-3 rounded-xl bg-slate-50 dark:bg-gray-800/70 border border-slate-200 dark:border-gray-700">
              <div>
                <label className="block font-semibold mb-1">Bates Prefix</label>
                <input
                  type="text"
                  value={prefix}
                  onChange={(e) => onChange({ batesPrefix: e.target.value })}
                  placeholder="DOC-"
                  className="w-full px-3 py-1.5 rounded-lg bg-white dark:bg-gray-900 border border-slate-200 dark:border-gray-700 font-mono"
                />
              </div>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="font-semibold">Zero-Pad Digits</label>
                  <span className="font-mono text-[11px] font-bold text-indigo-600 dark:text-indigo-400">
                    Next: {previewBates}
                  </span>
                </div>
                <input
                  type="number"
                  min={2}
                  max={8}
                  value={digits}
                  onChange={(e) => onChange({ batesDigits: Math.max(2, Math.min(8, parseInt(e.target.value, 10) || 4)) })}
                  className="w-full px-3 py-1.5 rounded-lg bg-white dark:bg-gray-900 border border-slate-200 dark:border-gray-700 font-mono"
                />
              </div>
            </div>
          )}

          {fmt === 'template' && (
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-gray-800/70 border border-slate-200 dark:border-gray-700 space-y-2">
              <label className="block font-semibold">Custom Header / Footer Template</label>
              <input
                type="text"
                value={tmpl}
                onChange={(e) => onChange({ pageNumTemplate: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-white dark:bg-gray-900 border border-slate-200 dark:border-gray-700 font-mono"
              />
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] text-slate-500">Insert token:</span>
                {['{filename}', '{date}', '{page}', '{total}', '{bates}'].map((tok) => (
                  <button
                    key={tok}
                    type="button"
                    onClick={() => onChange({ pageNumTemplate: `${tmpl ? `${tmpl} ` : ''}${tok}` })}
                    className="px-2 py-0.5 rounded-md bg-white dark:bg-gray-900 border border-slate-200 dark:border-gray-700 font-mono text-[11px] hover:border-indigo-400"
                  >
                    {tok}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      );
    }

    case 'scan-to-pdf':
      return (
        <div className="space-y-3 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={startCameraScanner} className="px-3.5 py-2 rounded-xl font-bold bg-cyan-600 text-white hover:bg-cyan-700">
              📷 Open Live Camera
            </button>
            <button
              type="button"
              onClick={() => cameraFileInputRef.current?.click()}
              className="px-3.5 py-2 rounded-xl font-bold bg-indigo-600 text-white hover:bg-indigo-700"
            >
              📱 Phone Camera Capture
            </button>
            <input
              ref={cameraFileInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                const inspected = await inspectUploadedFile(f);
                addFiles([inspected]);
                showToast(`Added camera photo: ${f.name}`, '#10B981');
                e.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={() => {
                const pageNum = files.length + 1;
                const scanImg = createSyntheticDocumentImage(`Mobile Scan Page #${pageNum}`, '#0891B2');
                addFiles([scanImg]);
                showToast(`Captured Mobile Scan Page #${pageNum}`, tool.color);
              }}
              className="px-3.5 py-2 rounded-xl font-bold bg-slate-100 dark:bg-gray-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-gray-700"
            >
              + Simulate Scan Page
            </button>
          </div>
          {cameraActive && (
            <div className="space-y-2">
              <video ref={videoRef} autoPlay playsInline muted className="block w-full max-h-56 rounded-xl bg-black object-cover" />
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={captureCameraFrame}
                  className="flex-1 py-2.5 px-4 rounded-xl font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm"
                >
                  📸 Snap Photo to Queue
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (videoRef.current?.srcObject) {
                      (videoRef.current.srcObject as MediaStream).getTracks().forEach((t) => t.stop());
                      videoRef.current.srcObject = null;
                    }
                    setCameraActive(false);
                  }}
                  className="py-2.5 px-3 rounded-xl font-semibold bg-slate-200 dark:bg-gray-800 text-slate-700 dark:text-slate-200"
                >
                  Stop
                </button>
              </div>
            </div>
          )}
          <div>
            <label className="block font-semibold mb-1">Scan Image Enhancement Filter</label>
            <select
              value={options.scanFilter ?? 'bw'}
              onChange={(e) => onChange({ scanFilter: e.target.value as 'bw' | 'color' })}
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-gray-800 border border-slate-200 dark:border-gray-700"
            >
              <option value="bw">High-Contrast Magic B&amp;W Document</option>
              <option value="color">Auto-Deskew Enhanced Color</option>
            </select>
          </div>
        </div>
      );

    case 'ocr-pdf':
      return (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div>
            <label className="block font-semibold mb-1">Document Recognition Language</label>
            <select
              value={options.ocrLang ?? 'eng'}
              onChange={(e) => onChange({ ocrLang: e.target.value })}
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-gray-800 border border-slate-200 dark:border-gray-700"
            >
              <option value="eng">English (Latin + Financial Tables)</option>
              <option value="spa">Spanish (Español)</option>
              <option value="fra">French (Français)</option>
              <option value="deu">German (Deutsch)</option>
              <option value="hin">Hindi (हिन्दी)</option>
              <option value="tam">Tamil (தமிழ்)</option>
            </select>
          </div>
          <div>
            <label className="block font-semibold mb-1">OCR Output Layer</label>
            <select
              value={options.ocrLayer ?? 'searchable'}
              onChange={(e) => onChange({ ocrLayer: e.target.value as 'searchable' | 'text' })}
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-gray-800 border border-slate-200 dark:border-gray-700"
            >
              <option value="searchable">Searchable PDF + Selectable Text Overlay</option>
              <option value="text">Extract Pure Text + Confidence Report</option>
            </select>
          </div>
        </div>
      );

    case 'compare-pdf':
      return (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div>
            <label className="block font-semibold mb-1">Comparison Mode</label>
            <select
              value={options.compareMode ?? 'semantic'}
              onChange={(e) => onChange({ compareMode: e.target.value })}
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-gray-800 border border-slate-200 dark:border-gray-700"
            >
              <option value="semantic">Semantic Text &amp; Clause Diff</option>
              <option value="visual">Visual Overlay &amp; Table Delta</option>
            </select>
          </div>
          <div>
            <label className="block font-semibold mb-1">Highlight Color Scheme</label>
            <select
              value={options.compareTheme ?? 'standard'}
              onChange={(e) => onChange({ compareTheme: e.target.value })}
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-gray-800 border border-slate-200 dark:border-gray-700"
            >
              <option value="standard">Green Additions / Crimson Deletions</option>
              <option value="legal">Legal Redline Strike-Through</option>
            </select>
          </div>
        </div>
      );

    case 'redact-pdf':
      return (
        <div className="space-y-3 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <label className="p-2.5 rounded-xl border border-slate-200 dark:border-gray-700 bg-slate-50 dark:bg-gray-800/60 flex items-center gap-2">
              <input
                type="checkbox"
                checked={options.redactEmail !== false}
                onChange={(e) => onChange({ redactEmail: e.target.checked })}
                className="rounded text-rose-600"
              />
              <span className="font-semibold">Redact Emails</span>
            </label>
            <label className="p-2.5 rounded-xl border border-slate-200 dark:border-gray-700 bg-slate-50 dark:bg-gray-800/60 flex items-center gap-2">
              <input
                type="checkbox"
                checked={options.redactPhone !== false}
                onChange={(e) => onChange({ redactPhone: e.target.checked })}
                className="rounded text-rose-600"
              />
              <span className="font-semibold">Redact Phone #s</span>
            </label>
            <label className="p-2.5 rounded-xl border border-slate-200 dark:border-gray-700 bg-slate-50 dark:bg-gray-800/60 flex items-center gap-2">
              <input
                type="checkbox"
                checked={options.redactIds !== false}
                onChange={(e) => onChange({ redactIds: e.target.checked })}
                className="rounded text-rose-600"
              />
              <span className="font-semibold">Redact Account IDs</span>
            </label>
          </div>
          <div>
            <label className="block font-semibold mb-1">Custom Words or Phrases to Permanently Black-Out (comma separated)</label>
            <input
              type="text"
              value={options.redactCustom ?? 'ACC-99482-X, $14.8M, Dr. Elena Vance'}
              onChange={(e) => onChange({ redactCustom: e.target.value })}
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-gray-800 border border-slate-200 dark:border-gray-700 font-mono"
            />
          </div>
        </div>
      );

    case 'crop-pdf':
      return (
        <div className="space-y-3 text-xs">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div>
              <label className="block font-semibold mb-1">Top Margin (pt)</label>
              <input
                type="number"
                min={0}
                max={200}
                value={options.cropTop ?? 36}
                onChange={(e) => onChange({ cropTop: parseInt(e.target.value, 10) || 0 })}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-gray-800 border border-slate-200 dark:border-gray-700 font-mono"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Bottom (pt)</label>
              <input
                type="number"
                min={0}
                max={200}
                value={options.cropBottom ?? 36}
                onChange={(e) => onChange({ cropBottom: parseInt(e.target.value, 10) || 0 })}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-gray-800 border border-slate-200 dark:border-gray-700 font-mono"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Left (pt)</label>
              <input
                type="number"
                min={0}
                max={200}
                value={options.cropLeft ?? 32}
                onChange={(e) => onChange({ cropLeft: parseInt(e.target.value, 10) || 0 })}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-gray-800 border border-slate-200 dark:border-gray-700 font-mono"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Right (pt)</label>
              <input
                type="number"
                min={0}
                max={200}
                value={options.cropRight ?? 32}
                onChange={(e) => onChange({ cropRight: parseInt(e.target.value, 10) || 0 })}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-gray-800 border border-slate-200 dark:border-gray-700 font-mono"
              />
            </div>
          </div>
          <div>
            <label className="block font-semibold mb-1">Apply Crop Box To</label>
            <select
              value={options.cropScope ?? 'all'}
              onChange={(e) => onChange({ cropScope: e.target.value as 'all' | 'first' })}
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-gray-800 border border-slate-200 dark:border-gray-700"
            >
              <option value="all">All Pages in Document</option>
              <option value="first">First Page Only</option>
            </select>
          </div>
        </div>
      );

    case 'pdf-forms':
      return (
        <div className="space-y-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-bold text-slate-700 dark:text-slate-200">
              Interactive Fillable AcroForm Fields ({formFields.length})
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => addFormField('text')}
                className="px-2.5 py-1 rounded-lg bg-teal-50 dark:bg-teal-950/60 text-teal-600 dark:text-teal-300 border border-teal-200 dark:border-teal-800 font-semibold"
              >
                + Text Field
              </button>
              <button
                type="button"
                onClick={() => addFormField('checkbox')}
                className="px-2.5 py-1 rounded-lg bg-teal-50 dark:bg-teal-950/60 text-teal-600 dark:text-teal-300 border border-teal-200 dark:border-teal-800 font-semibold"
              >
                + Checkbox
              </button>
            </div>
          </div>
          <div className="space-y-2 max-h-48 overflow-y-auto custom-scrollbar pr-1">
            {formFields.map((f, idx) => (
              <div key={f.id} className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-gray-800 border border-slate-200 dark:border-gray-700">
                <div className="flex-1 min-w-0">
                  <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-teal-500/10 text-teal-600 dark:text-teal-400 font-bold">
                    {f.type}
                  </span>
                  <span className="font-bold ml-1.5 text-slate-800 dark:text-slate-100 truncate">{f.label}</span>
                </div>
                <div className="w-44">
                  {f.type === 'checkbox' ? (
                    <input
                      type="checkbox"
                      checked={Boolean(f.value)}
                      onChange={(e) => updateFormFieldValue(idx, e.target.checked)}
                      className="rounded text-teal-600"
                    />
                  ) : f.type === 'select' ? (
                    <select
                      value={String(f.value)}
                      onChange={(e) => updateFormFieldValue(idx, e.target.value)}
                      className="w-full px-2 py-1 rounded-lg bg-white dark:bg-gray-900 border border-slate-200 dark:border-gray-700"
                    >
                      {(f.options || []).map((o) => (
                        <option key={o} value={o}>
                          {o}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type="text"
                      value={String(f.value)}
                      onChange={(e) => updateFormFieldValue(idx, e.target.value)}
                      className="w-full px-2 py-1 rounded-lg bg-white dark:bg-gray-900 border border-slate-200 dark:border-gray-700"
                    />
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      );

    case 'ai-summarizer':
      return (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div>
            <label className="block font-semibold mb-1">AI Summary Format</label>
            <select
              value={options.summaryStyle ?? 'executive'}
              onChange={(e) => onChange({ summaryStyle: e.target.value })}
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-gray-800 border border-slate-200 dark:border-gray-700"
            >
              <option value="executive">Executive Key Takeaways &amp; Action Items</option>
              <option value="structured">Section-by-Section Analytical Breakdown</option>
              <option value="concise">1-Paragraph Abstract + Core Metrics</option>
            </select>
          </div>
          <div>
            <label className="block font-semibold mb-1">Summary Depth</label>
            <select
              value={options.summaryLength ?? 'detailed'}
              onChange={(e) => onChange({ summaryLength: e.target.value })}
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-gray-800 border border-slate-200 dark:border-gray-700"
            >
              <option value="detailed">Detailed (Key Figures + Context)</option>
              <option value="brief">High-Speed 5-Bullet Digest</option>
            </select>
          </div>
        </div>
      );

    case 'translate-pdf':
      return (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div>
            <label className="block font-semibold mb-1">Source Language</label>
            <select defaultValue="auto" className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-gray-800 border border-slate-200 dark:border-gray-700">
              <option value="auto">Auto-Detect (English Detected)</option>
            </select>
          </div>
          <div>
            <label className="block font-semibold mb-1">Target Language</label>
            <select
              value={options.transTarget ?? 'es'}
              onChange={(e) => onChange({ transTarget: e.target.value })}
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-gray-800 border border-slate-200 dark:border-gray-700"
            >
              <option value="es">Spanish (Español)</option>
              <option value="fr">French (Français)</option>
              <option value="de">German (Deutsch)</option>
              <option value="hi">Hindi (हिन्दी)</option>
              <option value="ta">Tamil (தமிழ்)</option>
              <option value="ja">Japanese (日本語)</option>
            </select>
          </div>
        </div>
      );

    case 'pdf-to-markdown':
      return (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <label className="p-3 rounded-xl border border-slate-200 dark:border-gray-700 bg-slate-50 dark:bg-gray-800/60 flex items-center gap-2">
            <input
              type="checkbox"
              checked={options.mdTables !== false}
              onChange={(e) => onChange({ mdTables: e.target.checked })}
              className="rounded text-slate-700"
            />
            <span className="font-semibold">Format Data Grids as Pipe Tables (| Col |)</span>
          </label>
          <label className="p-3 rounded-xl border border-slate-200 dark:border-gray-700 bg-slate-50 dark:bg-gray-800/60 flex items-center gap-2">
            <input
              type="checkbox"
              checked={options.mdFrontmatter !== false}
              onChange={(e) => onChange({ mdFrontmatter: e.target.checked })}
              className="rounded text-slate-700"
            />
            <span className="font-semibold">Include YAML Metadata Frontmatter</span>
          </label>
        </div>
      );

    case 'universal-file-viewer':
      return (
        <div className="space-y-3 text-xs">
          <div className="p-3.5 rounded-2xl bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 text-indigo-900 dark:text-indigo-200 flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="space-y-0.5 text-center sm:text-left">
              <span className="font-extrabold text-sm block">Universal File Viewer &amp; Inspector</span>
              <span className="text-[11px] opacity-80">
                Inspect documents, office files, code, images, audio, video &amp; raw binary hex dumps 100% offline.
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                if (files[0]) openViewer(files[0], { mode: options.viewerDefaultMode || 'render' });
                else showToast('Upload a file or click "Load Sample File" to view', '#4F46E5');
              }}
              className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shrink-0 shadow flex items-center gap-1.5 transition-colors"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
              </svg>
              <span>Launch Full Viewer</span>
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold mb-1">Default Inspection Mode</label>
              <select
                value={options.viewerDefaultMode ?? 'render'}
                onChange={(e) => onChange({ viewerDefaultMode: e.target.value as ToolRunOptions['viewerDefaultMode'] })}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-gray-800 border border-slate-200 dark:border-gray-700"
              >
                <option value="render">Rendered High-Fidelity View</option>
                <option value="text">Extracted Document Text</option>
                <option value="hex">Binary Hex Dump &amp; Magic Bytes</option>
                <option value="meta">File Architecture &amp; Metadata</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold mb-1">Spreadsheet / Code Preview Limit</label>
              <select defaultValue="500" className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-gray-800 border border-slate-200 dark:border-gray-700">
                <option value="500">First 500 rows / lines</option>
                <option value="1000">First 1,000 rows / lines</option>
                <option value="all">Full Document / Uncapped</option>
              </select>
            </div>
          </div>
        </div>
      );

    default:
      return <p className="text-xs text-slate-500">Ready to process your file with optimal settings.</p>;
  }
}
