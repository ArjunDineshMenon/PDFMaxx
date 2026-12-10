using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.IO.Compression;
using System.Net;
using System.Net.Sockets;
using System.Reflection;
using System.Threading;
using System.Windows.Forms;
using Microsoft.Win32;

class PDFMaxxDesktopApp {
    static string EMBEDDED_BUILD_HASH = "__PDFMAXX_BUILD_HASH__";

    static readonly Dictionary<string, string> MimeTypes = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase) {
        { ".html", "text/html; charset=utf-8" },
        { ".htm", "text/html; charset=utf-8" },
        { ".js", "application/javascript; charset=utf-8" },
        { ".mjs", "application/javascript; charset=utf-8" },
        { ".css", "text/css; charset=utf-8" },
        { ".json", "application/json; charset=utf-8" },
        { ".wasm", "application/wasm" },
        { ".png", "image/png" },
        { ".jpg", "image/jpeg" },
        { ".jpeg", "image/jpeg" },
        { ".webp", "image/webp" },
        { ".svg", "image/svg+xml" },
        { ".ico", "image/x-icon" },
        { ".woff2", "font/woff2" },
        { ".woff", "font/woff" },
        { ".ttf", "font/ttf" },
        { ".txt", "text/plain; charset=utf-8" },
        { ".bcmap", "application/octet-stream" },
        { ".properties", "text/plain; charset=utf-8" },
        { ".pfb", "application/octet-stream" }
    };

    [STAThread]
    static void Main() {
        string appBase = Path.Combine(
            Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
            "PDFMaxx"
        );
        string webRoot = Path.Combine(appBase, "app");
        string profileDir = Path.Combine(appBase, "profile");
        try {
            Directory.CreateDirectory(appBase);
            Directory.CreateDirectory(profileDir);
        } catch { }

        // Strategy 1: Sibling Next.js static export out/ directory (Developer mode)
        string exeDir = AppDomain.CurrentDomain.BaseDirectory;
        string devOutDir = Path.Combine(exeDir, "out");
        bool ready = Directory.Exists(devOutDir) && File.Exists(Path.Combine(devOutDir, "index.html"));
        if (ready) {
            webRoot = devOutDir;
        }

        // Strategy 2: Extract embedded Next.js static out_bundle.zip
        if (!ready) {
            string hashFile = Path.Combine(appBase, ".build_hash");
            string currentHash = File.Exists(hashFile) ? File.ReadAllText(hashFile).Trim() : "";
            bool needsExtract = !Directory.Exists(webRoot)
                || !File.Exists(Path.Combine(webRoot, "index.html"))
                || (!EMBEDDED_BUILD_HASH.StartsWith("__PDFMAXX_") && currentHash != EMBEDDED_BUILD_HASH);

            if (needsExtract) {
                try {
                    Assembly asm = Assembly.GetExecutingAssembly();
                    string targetRes = null;
                    foreach (string name in asm.GetManifestResourceNames()) {
                        if (name.IndexOf("out_bundle.zip", StringComparison.OrdinalIgnoreCase) >= 0) {
                            targetRes = name;
                            break;
                        }
                    }
                    if (targetRes != null) {
                        string zipTmp = Path.Combine(appBase, "out_bundle.zip");
                        using (Stream resStream = asm.GetManifestResourceStream(targetRes)) {
                            if (resStream != null) {
                                using (FileStream fs = new FileStream(zipTmp, FileMode.Create, FileAccess.Write, FileShare.None)) {
                                    resStream.CopyTo(fs);
                                }
                            }
                        }
                        if (Directory.Exists(webRoot)) {
                            try { Directory.Delete(webRoot, true); } catch { }
                        }
                        Directory.CreateDirectory(webRoot);
                        ZipFile.ExtractToDirectory(zipTmp, webRoot);
                        try { File.Delete(zipTmp); } catch { }
                        if (!EMBEDDED_BUILD_HASH.StartsWith("__PDFMAXX_")) {
                            File.WriteAllText(hashFile, EMBEDDED_BUILD_HASH);
                        }
                        ready = true;
                    }
                } catch {
                    if (File.Exists(Path.Combine(webRoot, "index.html"))) ready = true;
                }
            } else {
                ready = true;
            }
        }

        if (!ready || !File.Exists(Path.Combine(webRoot, "index.html"))) {
            MessageBox.Show(
                "Could not find or extract the PDFMaxx application files.\n\n" +
                "Please build the Next.js export ('npm run build') or run build_standalone.py.",
                "PDFMaxx Error", MessageBoxButtons.OK, MessageBoxIcon.Error);
            return;
        }

        int port = FindFreePort();
        string baseUrl = "http://127.0.0.1:" + port + "/";
        HttpListener listener = new HttpListener();
        listener.Prefixes.Add(baseUrl);
        listener.Start();

        CancellationTokenSource cts = new CancellationTokenSource();
        Thread serverThread = new Thread(() => ServeLoop(listener, webRoot, cts.Token));
        serverThread.IsBackground = true;
        serverThread.Start();

        string appArgs = "--app=\"" + baseUrl + "\" --user-data-dir=\"" + profileDir + "\" --window-size=1400,900 --disable-features=msWebOOUI";
        Process browserProc = LaunchChromium(appArgs);

        if (browserProc != null) {
            try { browserProc.WaitForExit(); } catch { }
        } else {
            try {
                Process.Start(new ProcessStartInfo(baseUrl) { UseShellExecute = true });
                Thread.Sleep(600000);
            } catch {
                MessageBox.Show(
                    "Could not find Microsoft Edge, Google Chrome, or Brave Browser.",
                    "PDFMaxx — Browser Required", MessageBoxButtons.OK, MessageBoxIcon.Warning);
            }
        }

        cts.Cancel();
        try { listener.Stop(); } catch { }
    }

    static int FindFreePort() {
        TcpListener l = new TcpListener(IPAddress.Loopback, 0);
        l.Start();
        int port = ((IPEndPoint)l.LocalEndpoint).Port;
        l.Stop();
        return port;
    }

    static void ServeLoop(HttpListener listener, string webRoot, CancellationToken token) {
        string fullRoot = Path.GetFullPath(webRoot);
        while (!token.IsCancellationRequested && listener.IsListening) {
            try {
                HttpListenerContext ctx = listener.GetContext();
                ThreadPool.QueueUserWorkItem(_ => HandleRequest(ctx, fullRoot));
            } catch {
                if (token.IsCancellationRequested) break;
            }
        }
    }

    static void HandleRequest(HttpListenerContext ctx, string fullRoot) {
        try {
            string relPath = Uri.UnescapeDataString(ctx.Request.Url.AbsolutePath ?? "/").TrimStart('/');
            relPath = relPath.Replace('/', Path.DirectorySeparatorChar);
            string candidate = Path.GetFullPath(Path.Combine(fullRoot, relPath));

            if (!candidate.StartsWith(fullRoot, StringComparison.OrdinalIgnoreCase)) {
                ctx.Response.StatusCode = 403;
                ctx.Response.Close();
                return;
            }

            if (Directory.Exists(candidate)) {
                candidate = Path.Combine(candidate, "index.html");
            } else if (!File.Exists(candidate) && File.Exists(candidate + ".html")) {
                candidate = candidate + ".html";
            } else if (!File.Exists(candidate)) {
                string fallback = Path.Combine(fullRoot, "404.html");
                candidate = File.Exists(fallback) ? fallback : Path.Combine(fullRoot, "index.html");
                ctx.Response.StatusCode = File.Exists(fallback) ? 404 : 200;
            }

            string ext = Path.GetExtension(candidate);
            string mime;
            if (!MimeTypes.TryGetValue(ext, out mime)) {
                mime = "application/octet-stream";
            }
            ctx.Response.ContentType = mime;

            byte[] data = File.ReadAllBytes(candidate);
            ctx.Response.ContentLength64 = data.Length;
            ctx.Response.OutputStream.Write(data, 0, data.Length);
            ctx.Response.OutputStream.Close();
        } catch {
            try { ctx.Response.Abort(); } catch { }
        }
    }

    static Process LaunchChromium(string appArgs) {
        string browser = FindChromiumBrowser();
        if (!string.IsNullOrEmpty(browser) && File.Exists(browser)) {
            try {
                ProcessStartInfo psi = new ProcessStartInfo();
                psi.FileName = browser;
                psi.Arguments = appArgs;
                psi.UseShellExecute = false;
                return Process.Start(psi);
            } catch { }
        }

        string[] shortNames = new string[] { "msedge.exe", "chrome.exe", "brave.exe" };
        foreach (string name in shortNames) {
            try {
                ProcessStartInfo psi = new ProcessStartInfo();
                psi.FileName = name;
                psi.Arguments = appArgs;
                psi.UseShellExecute = true;
                return Process.Start(psi);
            } catch { }
        }
        return null;
    }

    static string FindChromiumBrowser() {
        string[] appNames = new string[] { "msedge.exe", "chrome.exe", "brave.exe", "vivaldi.exe" };
        foreach (string app in appNames) {
            string p = GetAppPathFromRegistry(app);
            if (!string.IsNullOrEmpty(p) && File.Exists(p)) return p;
        }

        string progFiles = Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles);
        string progFilesX86 = Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86);
        string localAppData = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);

        string[] candidatePaths = new string[] {
            Path.Combine(progFilesX86, @"Microsoft\Edge\Application\msedge.exe"),
            Path.Combine(progFiles, @"Microsoft\Edge\Application\msedge.exe"),
            Path.Combine(localAppData, @"Microsoft\Edge\Application\msedge.exe"),
            Path.Combine(progFiles, @"Google\Chrome\Application\chrome.exe"),
            Path.Combine(progFilesX86, @"Google\Chrome\Application\chrome.exe"),
            Path.Combine(localAppData, @"Google\Chrome\Application\chrome.exe"),
            Path.Combine(progFiles, @"BraveSoftware\Brave-Browser\Application\brave.exe"),
            Path.Combine(progFilesX86, @"BraveSoftware\Brave-Browser\Application\brave.exe"),
            Path.Combine(localAppData, @"BraveSoftware\Brave-Browser\Application\brave.exe"),
        };

        foreach (string path in candidatePaths) {
            if (!string.IsNullOrEmpty(path) && File.Exists(path)) return path;
        }

        try {
            string edgeCoreDir = Path.Combine(progFilesX86, @"Microsoft\EdgeCore");
            if (Directory.Exists(edgeCoreDir)) {
                string[] files = Directory.GetFiles(edgeCoreDir, "msedge.exe", SearchOption.AllDirectories);
                if (files.Length > 0 && File.Exists(files[0])) return files[0];
            }
        } catch { }

        string[] progIdKeys = new string[] {
            @"MSEdgeHTM\shell\open\command",
            @"ChromeHTML\shell\open\command",
            @"BraveHTML\shell\open\command"
        };
        foreach (string regKey in progIdKeys) {
            string p = GetExecutableFromRegistryKey(regKey);
            if (!string.IsNullOrEmpty(p) && File.Exists(p)) return p;
        }

        return null;
    }

    static string GetAppPathFromRegistry(string appName) {
        string subKey = @"SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\" + appName;
        try {
            using (RegistryKey key = Registry.LocalMachine.OpenSubKey(subKey)) {
                if (key != null) {
                    string val = key.GetValue(null) as string;
                    if (!string.IsNullOrEmpty(val)) return CleanPath(val);
                }
            }
        } catch { }
        try {
            using (RegistryKey key = Registry.CurrentUser.OpenSubKey(subKey)) {
                if (key != null) {
                    string val = key.GetValue(null) as string;
                    if (!string.IsNullOrEmpty(val)) return CleanPath(val);
                }
            }
        } catch { }
        return null;
    }

    static string GetExecutableFromRegistryKey(string regKey) {
        try {
            using (RegistryKey key = Registry.ClassesRoot.OpenSubKey(regKey)) {
                if (key != null) {
                    string cmd = key.GetValue(null) as string;
                    if (!string.IsNullOrEmpty(cmd)) return CleanPath(cmd);
                }
            }
        } catch { }
        return null;
    }

    static string CleanPath(string cmd) {
        cmd = cmd.Trim();
        if (cmd.StartsWith("\"")) {
            int q2 = cmd.IndexOf('"', 1);
            if (q2 > 1) return cmd.Substring(1, q2 - 1);
        }
        int space = cmd.IndexOf(' ');
        return (space > 0) ? cmd.Substring(0, space) : cmd;
    }
}
