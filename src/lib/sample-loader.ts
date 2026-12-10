'use client';

import { formatBytes, generateSamplePdfBytes } from './pdf-engine';
import type { UploadedFileItem } from '@/store/useAppStore';

export function createSyntheticDocumentImage(titleText: string, accentColor: string): UploadedFileItem {
  const c = document.createElement('canvas');
  c.width = 600;
  c.height = 780;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, 600, 780);
  ctx.fillStyle = accentColor;
  ctx.fillRect(0, 0, 600, 70);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 20px Inter, sans-serif';
  ctx.fillText(titleText, 30, 43);

  ctx.fillStyle = '#1E293B';
  ctx.font = 'bold 15px Inter, sans-serif';
  ctx.fillText('PDFMaxx High-Resolution Document Capture', 30, 115);
  ctx.fillStyle = '#475569';
  ctx.font = '13px Inter, sans-serif';
  ctx.fillText('Date: October 22, 2026   |   Status: Verified Original', 30, 142);

  const rows = [
    ['Item Description', 'Qty', 'Unit Price', 'Line Total'],
    ['Enterprise Cloud PDF License', '10', '$240.00', '$2,400.00'],
    ['AI OCR & Translation Add-On', '1', '$850.00', '$850.00'],
    ['ISO PDF/A Archival Storage', '5', '$120.00', '$600.00'],
    ['Total Balance Due', '', '', '$3,850.00'],
  ];
  rows.forEach((r, idx) => {
    const y = 185 + idx * 42;
    ctx.fillStyle = idx === 0 ? '#F1F5F9' : idx === 4 ? '#ECFDF5' : '#F8FAFC';
    ctx.fillRect(30, y, 540, 36);
    ctx.fillStyle = '#0F172A';
    ctx.font = idx === 0 || idx === 4 ? 'bold 13px Inter, sans-serif' : '13px Inter, sans-serif';
    ctx.fillText(r[0], 42, y + 23);
    ctx.fillText(r[1], 310, y + 23);
    ctx.fillText(r[2], 385, y + 23);
    ctx.fillText(r[3], 475, y + 23);
  });

  const dataUrl = c.toDataURL('image/jpeg', 0.92);
  const binStr = atob(dataUrl.split(',')[1]);
  const bytes = new Uint8Array(binStr.length);
  for (let i = 0; i < binStr.length; i++) bytes[i] = binStr.charCodeAt(i);

  return {
    id: `img_${Math.random().toString(36).slice(2, 7)}`,
    name: `${titleText.toLowerCase().replace(/[^a-z0-9]+/g, '_')}.jpg`,
    size: bytes.length,
    type: 'image/jpeg',
    ext: 'jpg',
    bytes,
    pageCount: 1,
    extractedText: `${titleText}\nEnterprise Cloud PDF License: $2,400.00\nAI OCR & Translation Add-On: $850.00\nISO PDF/A Archival Storage: $600.00\nTotal Balance Due: $3,850.00`,
    pagesMeta: [{ num: 1, rotation: 0, deleted: false }],
    imageUrl: dataUrl,
  };
}

export function createHighResSamplePhoto(): UploadedFileItem {
  const c = document.createElement('canvas');
  c.width = 1920;
  c.height = 1080;
  const ctx = c.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 1920, 1080);
  grad.addColorStop(0, '#0F172A');
  grad.addColorStop(0.3, '#1E293B');
  grad.addColorStop(0.6, '#0369A1');
  grad.addColorStop(0.85, '#0284C7');
  grad.addColorStop(1, '#38BDF8');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1920, 1080);

  ctx.fillStyle = 'rgba(15, 23, 42, 0.7)';
  ctx.beginPath();
  ctx.moveTo(0, 1080);
  ctx.lineTo(250, 680);
  ctx.lineTo(600, 850);
  ctx.lineTo(950, 520);
  ctx.lineTo(1350, 780);
  ctx.lineTo(1700, 480);
  ctx.lineTo(1920, 720);
  ctx.lineTo(1920, 1080);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#090D16';
  ctx.beginPath();
  ctx.moveTo(0, 1080);
  ctx.lineTo(350, 820);
  ctx.lineTo(800, 950);
  ctx.lineTo(1250, 790);
  ctx.lineTo(1650, 910);
  ctx.lineTo(1920, 840);
  ctx.lineTo(1920, 1080);
  ctx.closePath();
  ctx.fill();

  const sunGrad = ctx.createRadialGradient(1550, 320, 20, 1550, 320, 220);
  sunGrad.addColorStop(0, '#FEF08A');
  sunGrad.addColorStop(0.4, '#F59E0B');
  sunGrad.addColorStop(1, 'rgba(245, 158, 11, 0)');
  ctx.fillStyle = sunGrad;
  ctx.beginPath();
  ctx.arc(1550, 320, 220, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 54px Inter, sans-serif';
  ctx.fillText('PDFMaxx High-Res Photography Sample', 100, 200);
  ctx.fillStyle = '#94A3B8';
  ctx.font = '500 28px Inter, sans-serif';
  ctx.fillText('Original 1080p Master (1920 × 1080 px) • Uncompressed Raw Source', 100, 255);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(100, 320, 700, 230, 24);
  } else {
    ctx.rect(100, 320, 700, 230);
  }
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 26px Inter, sans-serif';
  ctx.fillText('Intelligent Image Compression Test', 140, 380);
  ctx.fillStyle = '#E2E8F0';
  ctx.font = '20px Inter, sans-serif';
  ctx.fillText('• 100% Client-Side Canvas & WebP Processing', 140, 425);
  ctx.fillText('• Visually Lossless Fidelity Optimization', 140, 465);
  ctx.fillText('• High-Performance Resampling Pipeline', 140, 505);

  const dataUrl = c.toDataURL('image/jpeg', 0.98);
  const binStr = atob(dataUrl.split(',')[1]);
  const bytes = new Uint8Array(binStr.length);
  for (let i = 0; i < binStr.length; i++) bytes[i] = binStr.charCodeAt(i);

  return {
    id: `img_sample_${Math.random().toString(36).slice(2, 7)}`,
    name: 'High_Resolution_Sunset_Panorama.jpg',
    size: bytes.length,
    type: 'image/jpeg',
    ext: 'jpg',
    bytes,
    pageCount: 1,
    extractedText: `[High-Resolution Sample Image: 1920×1080 px (${formatBytes(bytes.length)})]`,
    pagesMeta: [{ num: 1, rotation: 0, deleted: false }],
    imageUrl: dataUrl,
  };
}

export async function generateSampleFilesForTool(toolId: string): Promise<UploadedFileItem[]> {
  if (toolId === 'merge-pdf' || toolId === 'compare-pdf' || toolId === 'rotate-pdf') {
    const s1 = await generateSamplePdfBytes('executive');
    const s2 = await generateSamplePdfBytes('appendix');
    return [
      {
        id: 'sample_1',
        name: 'Q4_Global_Operations_Report_v1.pdf',
        size: s1.bytes.length,
        type: 'application/pdf',
        ext: 'pdf',
        bytes: s1.bytes,
        pageCount: s1.pageCount,
        extractedText: s1.extractedText,
        tables: s1.tables,
        pagesMeta: Array.from({ length: s1.pageCount }, (_, i) => ({ num: i + 1, rotation: 0, deleted: false })),
      },
      {
        id: 'sample_2',
        name: 'Partner_Addendum_Schedule_v2.pdf',
        size: s2.bytes.length,
        type: 'application/pdf',
        ext: 'pdf',
        bytes: s2.bytes,
        pageCount: s2.pageCount,
        extractedText: s2.extractedText,
        tables: s2.tables,
        pagesMeta: Array.from({ length: s2.pageCount }, (_, i) => ({ num: i + 1, rotation: 0, deleted: false })),
      },
    ];
  }

  if (toolId === 'compress-image') {
    return [createHighResSamplePhoto()];
  }

  if (toolId === 'jpg-to-pdf' || toolId === 'scan-to-pdf') {
    return [
      createSyntheticDocumentImage('Scanned Commercial Invoice #INV-2026-089', '#0284C7'),
      createSyntheticDocumentImage('Signed Delivery Receipt #REC-8841', '#059669'),
    ];
  }

  if (toolId === 'universal-file-viewer') {
    const s1 = await generateSamplePdfBytes('executive');
    return [
      {
        id: 'sample_viewer',
        name: 'Universal_Document_Omni_Viewer_Showcase.pdf',
        size: s1.bytes.length,
        type: 'application/pdf',
        ext: 'pdf',
        bytes: s1.bytes,
        pageCount: s1.pageCount,
        extractedText: s1.extractedText,
        tables: s1.tables,
        pagesMeta: Array.from({ length: s1.pageCount }, (_, i) => ({ num: i + 1, rotation: 0, deleted: false })),
      },
    ];
  }

  const s1 = await generateSamplePdfBytes('executive');
  let sampleName = 'Q4_Global_Operations_Report.pdf';
  if (toolId === 'word-to-pdf') sampleName = 'Enterprise_Master_Agreement.docx';
  if (toolId === 'powerpoint-to-pdf') sampleName = 'Q4_Board_Strategy_Deck.pptx';
  if (toolId === 'excel-to-pdf') sampleName = 'Regional_Revenue_Ledger_2026.xlsx';
  if (toolId === 'html-to-pdf') sampleName = 'Landing_Page_Template.html';

  return [
    {
      id: 'sample_main',
      name: sampleName,
      size: s1.bytes.length,
      type: 'application/pdf',
      ext: sampleName.split('.').pop() || 'pdf',
      bytes: s1.bytes,
      pageCount: s1.pageCount,
      extractedText: s1.extractedText,
      tables: s1.tables,
      pagesMeta: Array.from({ length: s1.pageCount }, (_, i) => ({ num: i + 1, rotation: 0, deleted: false })),
    },
  ];
}
