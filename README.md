<p align="center">
  <img src="https://raw.githubusercontent.com/ArjunDineshMenon/PDFMaxx/main/desktop/pdfmaxx_icon_preview.png" alt="PDFMaxx Icon" width="128" />
</p>

<h1 align="center">PDFMaxx</h1>
<p align="center"><strong>All-in-One 33-Tool PDF Converter, Editor, Workflow Recipes &amp; AI Suite</strong></p>

<p align="center">
  <a href="https://github.com/ArjunDineshMenon/PDFMaxx/releases/latest/download/PDFMaxx.exe">
    <img src="https://img.shields.io/badge/⬇_Download-PDFMaxx.exe-E11D48?style=for-the-badge&logo=windows&logoColor=white" alt="Download PDFMaxx.exe" />
  </a>
  &nbsp;
  <img src="https://img.shields.io/badge/size-~1.2_MB-38BDF8?style=for-the-badge" alt="Size" />
  &nbsp;
  <img src="https://img.shields.io/badge/platform-Windows_10/11-0078D4?style=for-the-badge&logo=windows&logoColor=white" alt="Platform" />
  &nbsp;
  <img src="https://img.shields.io/badge/license-Proprietary_(All_Rights_Reserved)-E11D48?style=for-the-badge" alt="License" />
</p>

<p align="center">
  <em>No installation required • 100% offline & client-side • Your files never leave your device</em>
</p>

---

## ⬇️ Download & Run

### Direct Download Links:

| Source | Download Link | Description |
|--------|---------------|-------------|
| 🚀 **GitHub Release** | [**Download PDFMaxx.exe (Latest Release)**](https://github.com/ArjunDineshMenon/PDFMaxx/releases/latest/download/PDFMaxx.exe) | Recommended standalone build |
| ⚡ **Direct Repo Mirror** | [**Download PDFMaxx.exe (Direct Mirror)**](https://github.com/ArjunDineshMenon/PDFMaxx/raw/main/PDFMaxx.exe) | Instant direct download from repo |
| 📦 **All Releases** | [**View GitHub Releases**](https://github.com/ArjunDineshMenon/PDFMaxx/releases) | Release notes, changelog & tags |

### How to use:
1. **Download** `PDFMaxx.exe` (only ~1.2 MB — self-contained, no installer!)
2. **Double-click** to launch — works on any Windows PC
3. If Windows SmartScreen appears on first run, click **"More info"** → **"Run anyway"**
4. The app opens in your browser (Google Chrome, Microsoft Edge, or Brave) in standalone desktop app mode

> **Requirements:** Windows 10/11 with Google Chrome, Microsoft Edge, or Brave Browser installed. Runs **100% offline** with zero external CDN requests — all libraries & Web Workers are bundled inside the Next.js static export.

---

## ✨ Features — 33 Built-In Tools + Workflow Automation

| Category | Tools |
|----------|-------|
| **📁 Organize** | Merge PDF, Split PDF (Ranges, Bookmarks &amp; Blank Separator Pages), Rotate Pages, Delete Pages, Reorder Pages, Page Numbers &amp; Bates Stamping |
| **🔄 Convert from PDF** | PDF → Word, PDF → Excel, PDF → PowerPoint, PDF → Images, PDF → Text, PDF → Markdown |
| **📥 Convert to PDF** | Images → PDF, Word → PDF, Excel → PDF, PowerPoint → PDF, HTML → PDF |
| **✏️ Edit & Annotate** | Visual Click-to-Edit PDF Studio, Add Watermark, Redact Text, Add Signature, Fill PDF Forms, Flatten PDF |
| **🔐 Security** | Encrypt PDF, Unlock PDF |
| **📊 Optimize & View** | Compress PDF &amp; Image (with **Target Size `&lt; KB`**), Repair PDF, Compare PDFs, Omni Viewer (PDF, DOCX, XLSX, PPTX, Images, Code, Hex) |
| **🤖 AI & Smart** | AI Summarizer, OCR (Text Recognition), PDF Translator, PDF/A Archival, Auto-Crop, Batch Convert |

### Power Features (Phases 3–4)
- ⚡ **Workflow Recipes (`/recipes`)**: Chain multiple tools into 1-click saved automation pipelines (e.g., Compress → Bates Stamp → Watermark → Encrypt)
- 🛡️ **Zero-Upload Privacy Badge & Telemetry**: Live session proof showing `0 B Uploaded` and local worker activity
- 🗜️ **Smart Target File Size Compression**: Binary-search quality & resolution under a user-defined KB limit
- 📦 **Direct `.zip` Input Extraction**: Drop or select `.zip` archives to unpack supported files automatically
- 🗄️ **Local IndexedDB Vault**: Auto-saves your 10 most recent outputs locally with 1-click re-download, tool chaining, and **Wipe All Local Data**

---

## 🖼️ Screenshots

The app features a beautiful, modern UI with **dark mode** and **light mode** support:

- 🎨 Color-coded tool cards for each category
- 🔍 Instant search to find any tool
- 📄 Live document preview with page thumbnails
- ⚡ Drag & drop file upload
- 📦 **Batch File Conversion & ZIP Download**: Upload multiple files at once to convert them simultaneously, automatically packaged into a ready-to-extract ZIP archive
- 📱 Fully responsive layout

---

## 🏗️ How It Works

PDFMaxx is a **single-file Windows executable** (~1.2 MB) that contains the entire application embedded inside it:

1. On launch, it extracts the embedded Next.js static export (`out/`) to `%LOCALAPPDATA%\PDFMaxx\app\` and starts an ephemeral `127.0.0.1` HTTP server
2. Opens it in your Chromium browser (Chrome/Edge/Brave) in **app mode** — no browser tabs, just a clean window
3. All PDF, OCR, Office, and Image processing runs **100% client-side in local Web Workers & WebAssembly** — your files never leave your computer
4. Libraries (`pdf-lib`, `pdfjs-dist`, `jszip`, `xlsx`, `pptxgenjs`, `docx-preview`, `tesseract.js`) and workers are bundled via `npm` with zero runtime CDNs

### Tech Stack
- **Framework**: Next.js 16 (App Router, Static Export `output: 'export'`), React 19, TypeScript, Tailwind CSS v4, Zustand
- **PDF Engine**: [pdf-lib](https://pdf-lib.js.org/) + [PDF.js](https://mozilla.github.io/pdf.js/) (local worker + CMaps + standard fonts)
- **OCR**: [Tesseract.js](https://tesseract.projectnaptha.com/) (local WASM + worker)
- **Office Export**: [JSZip](https://stuk.github.io/jszip/) + [SheetJS (`xlsx`)](https://sheetjs.com/) + [PptxGenJS](https://gitbrent.github.io/PptxGenJS/) + `docx-preview`
- **Desktop Wrapper**: .NET Framework C# (`HttpListener` + Chrome/Edge `--app` mode)

---

## 🛠️ For Developers

### Project Structure

```text
PDFMaxx/
├── src/
│   ├── app/                      # Next.js App Router (/, /recipes, /tools/[slug])
│   ├── components/               # React workspace, Header, VaultDrawer, PrivacyBadge, RecipeBuilder
│   ├── lib/                      # TypeScript PDF/Office/OCR engines, Viewer, Editor, Vault & Recipes
│   ├── store/                    # Zustand global state & cross-route file queue
│   └── __tests__/                # Vitest unit tests (7 suites)
├── public/                       # Manifest, PWA sw.js, icons, synced local workers
├── scripts/sync-workers.mjs      # Copies pdfjs-dist & tesseract.js workers into public/workers/
├── desktop/
│   ├── PDFMaxxDesktop.cs         # C# desktop launcher serving out/ over 127.0.0.1
│   ├── pdfmaxx.ico               # Application icon
│   ├── build_standalone.py       # Packages out/ into PDFMaxx.exe
│   └── main.js                   # Electron wrapper (alternative)
├── out/                          # Next.js production static export (gitignored)
├── .github/workflows/            # CI/CD (GitHub Pages PWA & Windows PDFMaxx.exe)
├── Build_and_Launch_PDFMaxx.bat  # One-click build & launch
└── package.json                  # Next.js, Capacitor & test scripts
```

### Build & Test from Source

```bash
# Install dependencies (Node.js 20+)
npm install

# Run local dev server
npm run dev

# Run verification checks
npm run typecheck && npm run lint && npm test

# Build Next.js static export into out/
npm run build

# Build standalone Windows EXE (on Windows)
python desktop/build_standalone.py
```

### VS Code Integration

- **`Ctrl+Shift+B`** — Build & launch PDFMaxx.exe
- **`F5`** — Launch in Edge debugger / Electron
- Edit any file in `src/` and changes take effect on next launch (dev mode)

### Requirements for Building
- **Python 3.8+** (for the build scripts)
- **Windows 10/11** with .NET Framework 4 (included in Windows)
- No other dependencies needed!

---

## 📱 Mobile App (Android & iOS)

PDFMaxx includes a native mobile implementation powered by **Capacitor 6** and **Ionic**:

- **Package ID**: `com.arjundineshmenon.pdfmaxx`
- **Native Android Project**: [`android/`](android/) (Google Play Store ready)
- **Native iOS Project**: [`ios/`](ios/) (Apple App Store ready)
- **Native Plugins**: Document Camera Scanner, Native Share Sheet, Device Filesystem, Status Bar & Splash Screen

```bash
# Sync web build to native Android and iOS projects
npm run mobile:prepare

# Open in Android Studio
npm run mobile:android

# Open in Xcode (on macOS)
npm run mobile:ios
```

📖 **Detailed step-by-step instructions for publishing to Google Play and Apple App Store**: [**Mobile Deployment Guide (`MOBILE_GUIDE.md`)**](MOBILE_GUIDE.md)

---

## Features I plan on Implementing:

1. Killer Features Competitors Put Behind Paywalls
Visual "Click-to-Edit" PDF Editor (Canva-style)
Right now most free tools only append text/stamps. Let users click directly on existing text blocks, move/resize images, draw freehand annotations, highlight/underline text, and insert shapes or checkmarks right on the rendered PDF canvas.
True AES-256 Password Encryption & Removal
Many browser tools only add metadata or fail on real encrypted PDFs. Integrating a WebAssembly build of qpdf (qpdf-wasm) gives you real cryptographic PDF encryption/decryption, linearization (fast web view), and deep PDF repair that matches desktop Adobe Acrobat.
Smart "Target File Size" Compression (e.g., "Compress under 200 KB")
Instead of just "Low / Medium / High", let users type an exact target size (like "< 500 KB for government/university portals"). PDFMaxx can binary-search DPI and JPEG quality automatically to hit just under that exact limit.
Real Interactive Form Filler & Signer (with Saved Signatures)
Auto-detect checkboxes, radio buttons, dropdowns, and text fields on any uploaded PDF so users can fill them directly on the preview, save their handwritten/typed signature locally in IndexedDB, and flatten the final PDF.


2. Workflow & Automation Features (Nobody Else Has These Free)
Visual Pipeline / Workflow Builder ("Recipes")
Let users chain tools into a 1-click macro—for example: Scan/Images → OCR → Compress under 2MB → Add Watermark → Encrypt.
Save custom workflows locally so repetitive office/school tasks take 1 click instead of 5 separate uploads.
Local "Chat with PDF" & Semantic Search (100% Offline)
Upgrade AI Summarizer/Translate using WebGPU / WebLLM or lightweight local embeddings (Transformers.js) so users can ask questions across a 100-page textbook or contract and get cited page-number answers with zero API keys and zero cloud data leaks.
Visual Side-by-Side Diff (Pixel + Text Highlight)
Upgrade Compare PDF to render two versions side-by-side with red/green visual highlights directly over changed words, numbers, or shifted diagrams—huge for legal contracts, assignments, and invoices.
Split by Bookmarks / Blank Pages / Page Size
Beyond page ranges, let users split a giant scanned packet automatically whenever a blank separator page or a top-level PDF bookmark/chapter appears.


3. Batch & Power-User Upgrades
ZIP Input Support (Drop a .zip directly)
You already output .zip for batch conversions. Let users also drop a .zip folder in, auto-extract supported files inside, run a batch conversion/merge, and hand back the processed .zip.
Batch Watermarking, Bates Numbering & Header/Footer Templates
Lawyers, students, and businesses love Bates stamping (DOC-0001, DOC-0002 across 50 files) and dynamic variables like {filename}, {date}, {page} of {total} in headers/footers.
Folder Watch / Right-Click Context Menu (Windows .exe)
In the Windows desktop build, add a "Right-click any file → Open with PDFMaxx / Convert to PDF" shell integration, or a watched "Drop Folder" that auto-converts anything placed inside it.


4. Mobile-First Features (Capacitor iOS/Android Edge)
Multi-Page Edge-Detection Document Scanner
Use the camera with automatic perspective cropping (4-corner drag), shadow removal, and contrast boosting (like CamScanner/Adobe Scan) straight into PDFMaxx—without CamScanner's watermarks or subscription.
OS Share Sheet Target ("Open In / Share to PDFMaxx")
Register PDFMaxx as a share target on Android/iOS so when someone receives a PDF, Word doc, or photo on WhatsApp, Gmail, or Files, they can tap Share → PDFMaxx to view, sign, compress, or convert it immediately.


5. Trust & Polish That Wins Users Instantly
Zero-Upload Privacy Badge + Live Network Monitor Proof
Add a small "100% Offline / 0 Bytes Uploaded" indicator in the workspace header. Privacy-conscious users (lawyers, doctors, students, finance) will choose PDFMaxx over iLovePDF purely because sensitive files never leave their device.
Local Recent History & File Vault (IndexedDB)
Let users optionally keep their last 10 processed files in local browser/device storage for quick re-downloading or chaining, with a 1-click "Wipe All Local Data" button.

---

## 📄 License

Proprietary (All Rights Reserved) — see [LICENSE](LICENSE) for details.

Built by [Arjun Dinesh Menon](https://github.com/ArjunDineshMenon)
