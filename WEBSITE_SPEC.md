# PDFMaxx — Complete Website Specification & AI Build Brief

Use this document as the complete specification to design and build the official **PDFMaxx** marketing, product-showcase, and download website.

---

## 1. Product Identity & Core Hook

- **Product Name:** PDFMaxx (v2.0.0)
- **Author / Brand:** Arjun Dinesh Menon (`com.arjundineshmenon.pdfmaxx`)
- **Tagline:** *33-in-1 Private, 100% Client-Side PDF Converter, Visual Editor, Workflow Automation & AI Suite*
- **Primary Hook (Hero Angle):** **"Your PDFs Never Leave Your Device — 0 Bytes Uploaded, Verified Live."**
  Unlike cloud PDF converters (iLovePDF, Smallpdf, Adobe Acrobat Online) that upload sensitive contracts, IDs, financial statements, and medical records to remote servers, **PDFMaxx runs every single PDF, Office, OCR, image, and AI engine locally on your machine** using WebAssembly, Web Workers, and native desktop WebView2.

---

## 2. Verifiable Privacy Architecture (Main Selling Point)

Highlight these real, implemented technical facts from the PDFMaxx codebase:

1. **Live Zero-Upload Telemetry (`0 B Uploaded`)**
   - PDFMaxx includes a built-in `PrivacyBadge` + `network-monitor` that intercepts `window.fetch` and `navigator.sendBeacon` in real time to display exact **Bytes Uploaded (`0 B`)**, **External Requests (`0`)**, and **Local Files Processed**.
   - Visitors don't have to "trust" a privacy policy—the app proves zero external uploads live inside the header.
2. **100% Local WebAssembly & Web Worker Engines**
   - **PDF Parsing & Rendering:** `pdfjs-dist` (local worker, cmaps, and standard fonts bundled on-device)
   - **PDF Creation & Editing:** `pdf-lib`
   - **OCR (Text Recognition):** `Tesseract.js` (runs locally in WebAssembly)
   - **Office Conversions:** `SheetJS (xlsx)`, `PptxGenJS`, `docx-preview`, `JSZip`
3. **On-Device Privacy Vault (`IndexedDB`)**
   - Processed files can be stored in an on-device **Local Privacy Vault** (`pdfmaxx_vault_db` via browser `IndexedDB`, up to 10 recent outputs) for quick re-download or chaining—never synced to any cloud.
4. **True Offline / Air-Gapped Operation**
   - Works with Wi-Fi completely turned off, both as a **Native Windows Desktop App (Tauri 2)** and as an installable **Progressive Web App (PWA)**.
5. **Zero Accounts, Zero Ads, Zero Paywalls**
   - No sign-up, no file size caps, no "2 free tasks per hour" limits, and no forced watermarks.

---

## 3. Standout Features That Beat Other PDF Converters

### A. Edit PDF (Visual Studio) — *Canva-Style In-Browser PDF Editor*
Most free PDF tools only let you stamp new text on top of a page. PDFMaxx's **Visual Studio** lets users:
- **Click existing PDF text to edit it in place** (extracts text runs via PDF.js, samples surrounding background pixel color automatically, covers the original text cleanly, and opens an inline editor).
- Add & style new text boxes (Helvetica, Times, Courier, font size, bold, italic, color).
- Insert, drag, and resize PNG/JPG/WebP images with corner handles.
- Draw freehand ink annotations (mouse & touch), highlight, underline, strikethrough, whiteout, shapes (rectangle, circle, line, arrow), checkmarks, crosses, and custom stamps.
- Full **Undo / Redo** history (up to 40 steps) and client-side `pdf-lib` export.

### B. Workflow Recipes Builder (`/recipes`) — *One-Click Multi-Step Automation*
Chain multiple PDF operations together and run them in a single local pass:
- **Built-in Presets:**
  - *Portal Submission Prep:* Compress under 500 KB → Add `Page X of N` numbers → Apply AES-256 password protection.
  - *Legal Discovery & Bates Stamp:* Auto-redact PII (emails, phone numbers, IDs) → Apply Bates stamps (`DOC-0001`) → Flatten annotations.
- **Custom Recipes:** Users can build, configure per-step options, save locally (`localStorage`), and reuse custom multi-step pipelines anytime.

### C. Universal File Viewer
Preview and inspect almost any file format locally without uploading:
- PDF, Word (`.docx`), PowerPoint (`.pptx`), Excel (`.xlsx`), Images, Code, Audio, Video, Archives (`.zip`), and raw Hex inspection.

### D. Offline AI & Smart Document Tools
- **AI Summarizer:** Extracts key points and concise bullet summaries locally.
- **Translate PDF:** Translates document content while keeping layout intact.
- **PDF to Markdown:** Clean conversion preserving headings, tables, lists, and links—ideal for Obsidian, Notion, and LLM workflows.
- **Interactive PDF Forms:** Detect existing form fields or create fillable text fields, checkboxes, choice lists, and flatten forms.

### E. Batch Processing & Instant "Next Tool" Chaining
- Process multiple files at once with automatic ZIP download (`JSZip`).
- Send any tool's output straight into the **Next Tool** without re-uploading.

### F. Native Windows Desktop App (Tauri 2) + Mobile Ready
- Runs natively on Windows via **Tauri 2 + WebView2** (`pdfmaxx.exe`) with **native Windows Save-As file dialogs** (`@tauri-apps/plugin-dialog` & `@tauri-apps/plugin-fs`).
- Also supports portable `PDFMaxx.exe`, installable PWA, and Capacitor 6 mobile builds (Android & iOS).

---

## 4. Complete Catalog of All 33 Built-In Tools

All 33 tools organized into 7 categories (plus "All Tools"):

### Organize (`Organize PDF`)
1. **Merge PDF** (`#E11D48`) — Combine PDFs, Word docs, spreadsheets, or images in any order.
2. **Split PDF** (`#EA580C`) — Separate pages or page ranges into independent PDF files.
3. **Rotate PDF** (`#DB2777`) — Rotate single or multiple PDFs to the exact orientation needed.
4. **Organize PDF** (`#F97316`) — Reorder, delete, or add PDF pages visually.

### Optimize (`Optimize & Repair`)
5. **Compress PDF** (`#16A34A`) — Reduce file size while preserving sharp visual quality (including target-KB compression).
6. **Compress Image** (`#0284C7`, *New!*) — Compress JPG, PNG, and WebP images with high visual quality.
7. **Repair PDF** (`#65A30D`) — Recover data and fix damaged or corrupt PDF files.
8. **OCR PDF** (`#10B981`) — Convert scanned PDFs and images into searchable, selectable text offline.

### Convert to PDF
9. **Word to PDF** (`#1D4ED8`) — Convert DOC and DOCX files into clean, universal PDFs.
10. **PowerPoint to PDF** (`#C2410C`) — Convert PPT and PPTX slide decks to PDF.
11. **Excel to PDF** (`#15803D`) — Convert XLS, XLSX, and CSV spreadsheets to PDF.
12. **JPG to PDF** (`#EAB308`) — Convert JPG, PNG, and WebP images to PDF with custom orientation & margins.
13. **HTML to PDF** (`#0284C7`) — Convert HTML pages/markup into PDF.
14. **Scan to PDF** (`#0891B2`) — Capture document scans from mobile camera or images into PDF.

### Convert from PDF
15. **PDF to Word** (`#2563EB`) — Convert PDFs into editable Word (`.docx`) documents.
16. **PDF to PowerPoint** (`#D97706`) — Turn PDFs into editable PPT/PPTX slideshows.
17. **PDF to Excel** (`#059669`) — Extract tables and data from PDFs into Excel spreadsheets.
18. **PDF to JPG** (`#CA8A04`) — Convert PDF pages into JPG images or extract embedded images.
19. **PDF to PDF/A** (`#0369A1`) — Convert PDFs into ISO-standardized PDF/A for long-term archiving.

### Edit & Annotate
20. **Edit PDF (Visual Studio)** (`#7C3AED`, *New!*) — Canva-style click-to-edit text in place, images, freehand ink, highlights, shapes & stamps.
21. **Watermark** (`#9333EA`) — Stamp custom text or image watermarks with full typography, opacity, and position controls.
22. **Page numbers** (`#A855F7`) — Add customizable page numbers (`Page X of N`, margins, fonts).
23. **Crop PDF** (`#EC4899`, *New!*) — Crop margins or specific regions across single pages or entire documents.

### PDF Security
24. **Sign PDF** (`#4F46E5`) — Draw, type, or upload electronic signatures.
25. **Protect PDF** (`#0F766E`) — Encrypt PDFs with password protection (AES-256).
26. **Unlock PDF** (`#0D9488`) — Remove password protection from authorized PDFs.
27. **Compare PDF** (`#6366F1`) — Side-by-side comparison to spot differences between document versions.
28. **Redact PDF** (`#BE123C`) — Permanently remove sensitive text, PII, and graphics.

### AI & Smart Tools
29. **PDF Forms** (`#14B8A6`, *New!*) — Auto-detect, fill, or create interactive fillable PDF forms.
30. **AI Summarizer** (`#D946EF`, *New!*) — Generate concise key-point summaries from long documents locally.
31. **Translate PDF** (`#3B82F6`, *New!*) — Translate PDF content while keeping formatting intact.
32. **PDF to Markdown** (`#475569`) — Turn PDFs into clean Markdown for notes, docs, and LLMs.
33. **Universal File Viewer** (`#4F46E5`, *New!*) — Inspect PDFs, Office files, media, code, archives, and Hex locally.

---

## 5. Brand & Visual Design Tokens

Match the existing PDFMaxx design language so the website feels seamlessly unified with the app:

- **Primary Gradient & Accent:**
  - Rose `#E11D48` (`rose-600`) / `#F43F5E` (`rose-500`) → Red `#EF4444` (`red-500`) → Orange `#F97316` (`orange-500`)
  - Secondary Accents: Violet `#7C3AED` (Visual Studio / Recipes), Emerald `#10B981` (Privacy / `0 B Uploaded` proof)
- **Light Mode Surfaces:**
  - Page background: `#F8FAFC` | Card surface: `#FFFFFF` | Border: `#E2E8F0` | Primary text: `#0F172A` | Secondary text: `#475569`
- **Dark Mode Surfaces (`html.dark`):**
  - Page background: `#090D16` | Card surface: `#111827` | Border: `#1F2937` | Primary text: `#F8FAFC` | Secondary text: `#94A3B8`
- **Typography:** `Inter` (UI/headings) & `JetBrains Mono` (code, file extensions, telemetry numbers)
- **App Logo SVG (Use inline in Navbar & Footer):**
  Rounded square `bg-gradient-to-br from-rose-500 via-red-500 to-orange-500` containing:
  ```html
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
    <path stroke-linecap="round" stroke-linejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
  </svg>
  ```

---

## 6. Recommended Website Structure & Sections

Design a high-converting, responsive landing page with these sections:

1. **Sticky Top Navbar**
   - PDFMaxx logo + wordmark, quick anchor links (`Privacy`, `Features`, `33 Tools`, `Compare`, `Download`), Light/Dark toggle, and primary **Download App** + **Launch Web App** CTAs.
2. **Hero Section (Privacy-First Hook)**
   - Eyebrow pill: `"100% Client-Side • 0 Bytes Uploaded • Works Offline"`
   - Headline: *"The Private PDF Suite That Never Uploads Your Files."*
   - Subheadline: Explain that all 33 tools—including Visual Click-to-Edit Studio, OCR, AI Summarizer, Office conversions, and Workflow Recipes—run locally on your device.
   - Primary CTA: **Download for Windows** (scrolls to Download Center / direct `.exe` download)
   - Secondary CTA: **Launch Web App** (opens `/tools` or `/app` directly in browser)
   - Visual Mockup: Interactive/stylized preview card showing the **Zero-Upload Telemetry badge (`0 B Uploaded`, `0 External Requests`)** alongside a mini preview of the Visual Studio & Spotlight UI.
3. **Trust & Privacy Proof Section ("Why PDFMaxx Is Truly Private")**
   - 4 cards explaining: *Zero Server Uploads*, *Live Network Monitor Proof*, *WebAssembly & Web Worker Processing*, and *On-Device IndexedDB Privacy Vault*.
4. **Standout Feature Deep-Dives**
   - Showcase **Edit PDF (Visual Studio)**, **Workflow Recipes Builder**, **Universal File Viewer**, and **Offline AI + Markdown Export** with clear before/after benefits.
5. **Comparison Table: PDFMaxx vs. Cloud PDF Converters**
   - Compare *Server Uploads*, *File Size / Daily Limits*, *Account Required*, *Click-to-Edit Text*, *Multi-Step Workflow Recipes*, *Offline Desktop App*, and *Price / Paywalls*.
6. **Interactive 33-Tool Directory Preview**
   - Filterable by the 7 categories (`Organize`, `Optimize`, `Convert to PDF`, `Convert from PDF`, `Edit & Annotate`, `PDF Security`, `AI & Smart`) showing the color-coded tool cards.
7. **Download Center (`#download`)**
   - **Windows Native Desktop App (Tauri 2):** `.exe` / installer powered by native WebView2 + native Save-As dialogs (GitHub Releases link placeholder: `https://github.com/ArjunDineshMenon/PDFMaxx/releases/latest`).
   - **Portable Windows Launcher (`PDFMaxx.exe`):** Zero-install single executable.
   - **Web / PWA (Any OS):** Launch directly in Chrome, Brave, Edge, or Safari and install offline.
   - **Mobile (Android & iOS):** Powered by Capacitor 6 (`com.arjundineshmenon.pdfmaxx`).
8. **FAQ & Footer**
   - Answer key user questions (*"Are my files really never uploaded?"*, *"Does it work without internet?"*, *"Is there a file size or page limit?"*, *"How does Edit PDF work offline?"*).

---

## 7. Technical Integration Contract (For the AI Generating the Website)

Instruct the AI generating the website code to follow these exact constraints so we can drop the code straight into this project:

- **Framework:** Next.js 16 (App Router) with React 19 and TypeScript (`.tsx`).
- **Styling:** Tailwind CSS v4 utility classes supporting both Light Mode and `dark:` classes (`@custom-variant dark (&:where(.dark, .dark *));` is already configured in `globals.css`).
- **Static Export Compatibility (`output: 'export'`):**
  - Use `'use client'` for any interactive components (tabs, FAQ accordions, theme toggles, animations).
  - Do **not** use server-only APIs (`cookies()`, `headers()`, API routes, `getServerSideProps`).
  - Use `next/link` (`<Link href="...">`) for internal links.
- **Zero Extra Dependencies:** Do **not** import `lucide-react`, `framer-motion`, `shadcn`, or external icon libraries—use **inline SVGs** and pure Tailwind transitions/animations so no extra npm dependencies are required.
- **File Output:** Deliver clean, modular component files (e.g., `LandingPage.tsx` plus optional section subcomponents) with a single main export so it can be mounted directly on `/` or `/about`.
