#!/usr/bin/env python3
"""
PDFMaxx Standalone Builder (Next.js Static Export -> PDFMaxx.exe)
------------------------------------------------------------------
1. Ensures Next.js static export exists in out/ (runs `npm run build` if missing or --rebuild)
2. Packages out/ into desktop/out_bundle.zip
3. Compiles PDFMaxx.exe with the zip embedded as an assembly resource and a local HttpListener launcher

Usage:
    python desktop/build_standalone.py          # Build self-contained PDFMaxx.exe
    python desktop/build_standalone.py --dev    # Build developer-mode PDFMaxx.exe (uses local out/ folder)
"""
import hashlib
import os
import shutil
import subprocess
import sys
import zipfile

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_DIR = os.path.join(ROOT_DIR, "out")
DESKTOP_DIR = os.path.join(ROOT_DIR, "desktop")
CS_TEMPLATE = os.path.join(DESKTOP_DIR, "PDFMaxxDesktop.cs")
CS_GENERATED = os.path.join(DESKTOP_DIR, "_PDFMaxxDesktop_Generated.cs")
ZIP_BUNDLE = os.path.join(DESKTOP_DIR, "out_bundle.zip")
ICO_PATH = os.path.join(DESKTOP_DIR, "pdfmaxx.ico")
EXE_OUTPUT = os.path.join(ROOT_DIR, "PDFMaxx.exe")

DEV_MODE = "--dev" in sys.argv
REBUILD = "--rebuild" in sys.argv


def step(num, total, msg):
    print(f"  [{num}/{total}] {msg}")


def ensure_nextjs_export():
    if REBUILD or not os.path.exists(os.path.join(OUT_DIR, "index.html")):
        npm_cmd = "npm.cmd" if os.name == "nt" else "npm"
        res = subprocess.run([npm_cmd, "run", "build"], cwd=ROOT_DIR)
        if res.returncode != 0:
            print("        ERROR: Next.js static build failed.")
            sys.exit(1)


def create_out_zip():
    if os.path.exists(ZIP_BUNDLE):
        os.remove(ZIP_BUNDLE)
    with zipfile.ZipFile(ZIP_BUNDLE, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=6) as zf:
        for root, _, files in os.walk(OUT_DIR):
            for fname in files:
                full_path = os.path.join(root, fname)
                rel_path = os.path.relpath(full_path, OUT_DIR)
                zf.write(full_path, rel_path)
    h = hashlib.sha256()
    with open(ZIP_BUNDLE, "rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()[:16]


def find_csc():
    windir = os.environ.get("WINDIR", r"C:\Windows")
    candidates = [
        os.path.join(windir, "Microsoft.NET", "Framework64", "v4.0.30319", "csc.exe"),
        os.path.join(windir, "Microsoft.NET", "Framework", "v4.0.30319", "csc.exe"),
    ]
    for c in candidates:
        if os.path.exists(c):
            return c
    return None


def main():
    total = 4
    mode_label = "Developer" if DEV_MODE else "Standalone (self-contained Next.js)"
    print(f"\n  PDFMaxx Build — {mode_label} Mode")
    print(f"  {'=' * 45}")

    step(1, total, "Checking Next.js static export (out/)...")
    ensure_nextjs_export()

    build_hash = "dev"
    if not DEV_MODE:
        step(2, total, "Packaging out/ into out_bundle.zip...")
        build_hash = create_out_zip()
        zip_kb = os.path.getsize(ZIP_BUNDLE) / 1024
        print(f"        Bundle size: {zip_kb:.0f} KB (hash: {build_hash})")
    else:
        step(2, total, "Skipping bundle zip (developer mode)")

    with open(CS_TEMPLATE, "r", encoding="utf-8") as f:
        cs_source = f.read().replace("__PDFMAXX_BUILD_HASH__", build_hash)
    with open(CS_GENERATED, "w", encoding="utf-8") as f:
        f.write(cs_source)

    step(3, total, "Locating .NET Framework C# compiler...")
    csc = find_csc()
    if not csc:
        print("        ERROR: Could not find csc.exe (.NET Framework 4.5+ required on Windows)")
        sys.exit(1)

    step(4, total, "Compiling PDFMaxx.exe...")
    cmd = [
        csc,
        "/target:winexe",
        f"/out:{EXE_OUTPUT}",
        "/r:System.Windows.Forms.dll",
        "/r:System.IO.Compression.dll",
        "/r:System.IO.Compression.FileSystem.dll",
        "/optimize+",
    ]
    if not DEV_MODE:
        cmd.append(f"/resource:{ZIP_BUNDLE},PDFMaxx.out_bundle.zip")
    if os.path.exists(ICO_PATH):
        cmd.append(f"/win32icon:{ICO_PATH}")
    cmd.append(CS_GENERATED)

    result = subprocess.run(cmd, capture_output=True, text=True)
    if os.path.exists(CS_GENERATED):
        os.remove(CS_GENERATED)
    if os.path.exists(ZIP_BUNDLE):
        os.remove(ZIP_BUNDLE)

    if result.returncode != 0:
        print(f"        COMPILE ERROR:\n{result.stderr}\n{result.stdout}")
        sys.exit(1)

    exe_size = os.path.getsize(EXE_OUTPUT)
    exe_size_str = f"{exe_size / (1024*1024):.1f} MB" if exe_size > 1024 * 1024 else f"{exe_size / 1024:.0f} KB"
    print(f"        Built PDFMaxx.exe: {exe_size_str}\n")


if __name__ == "__main__":
    main()
