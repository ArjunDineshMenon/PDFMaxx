@echo off
title PDFMaxx Build ^& Launch
cd /d "%~dp0"

echo.
echo   PDFMaxx — Next.js Build ^& Launch
echo   ===================================

echo [1/3] Building Next.js static export (out\)...
call npm run build
if %ERRORLEVEL% NEQ 0 (
    echo ERROR: Next.js build failed. Ensure Node.js and npm dependencies are installed.
    pause
    exit /b 1
)

echo [2/3] Building self-contained PDFMaxx.exe...
where python >nul 2>nul
if %ERRORLEVEL% EQU 0 (
    python desktop\build_standalone.py
) else (
    echo       Python not found. Attempting developer-mode build with csc...
    set CSC64=%WINDIR%\Microsoft.NET\Framework64\v4.0.30319\csc.exe
    set CSC32=%WINDIR%\Microsoft.NET\Framework\v4.0.30319\csc.exe
    set CSC_EXE=
    if exist "%CSC64%" set CSC_EXE=%CSC64%
    if not defined CSC_EXE if exist "%CSC32%" set CSC_EXE=%CSC32%
    if defined CSC_EXE (
        "%CSC_EXE%" /target:winexe /out:PDFMaxx.exe /win32icon:desktop\pdfmaxx.ico /r:System.Windows.Forms.dll /r:System.IO.Compression.dll /r:System.IO.Compression.FileSystem.dll /optimize+ desktop\PDFMaxxDesktop.cs
    ) else (
        echo ERROR: Neither Python nor C# compiler found.
        pause
        exit /b 1
    )
)

echo [3/3] Launching PDFMaxx...
start "" "%~dp0PDFMaxx.exe"
