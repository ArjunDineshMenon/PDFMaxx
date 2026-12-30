package com.arjundineshmenon.pdfmaxx;

import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;

@CapacitorPlugin(name = "AppUpdater")
public class AppUpdaterPlugin extends Plugin {

    private static final String ALLOWED_PREFIX =
        "https://github.com/ArjunDineshMenon/PDFMaxx/releases/";

    @PluginMethod
    public void getAppVersionCode(PluginCall call) {
        try {
            PackageManager pm = getContext().getPackageManager();
            PackageInfo info = pm.getPackageInfo(getContext().getPackageName(), 0);
            long code = Build.VERSION.SDK_INT >= Build.VERSION_CODES.P
                ? info.getLongVersionCode()
                : info.versionCode;
            JSObject ret = new JSObject();
            ret.put("versionCode", code);
            ret.put("versionName", info.versionName != null ? info.versionName : "2.0.0");
            call.resolve(ret);
        } catch (Exception e) {
            call.reject("Unable to read package version", e);
        }
    }

    @PluginMethod
    public void fetchUpdateManifest(PluginCall call) {
        final String urlStr = call.getString("url", "");
        if (urlStr == null || !urlStr.startsWith(ALLOWED_PREFIX)) {
            call.reject("Invalid manifest URL");
            return;
        }

        new Thread(() -> {
            HttpURLConnection conn = null;
            try {
                String currentUrl = urlStr;
                int redirects = 0;
                while (redirects < 6) {
                    URL url = new URL(currentUrl);
                    conn = (HttpURLConnection) url.openConnection();
                    conn.setInstanceFollowRedirects(false);
                    conn.setConnectTimeout(10000);
                    conn.setReadTimeout(15000);
                    conn.setRequestProperty("Accept", "application/json");
                    int code = conn.getResponseCode();
                    if (
                        code == HttpURLConnection.HTTP_MOVED_TEMP ||
                        code == HttpURLConnection.HTTP_MOVED_PERM ||
                        code == HttpURLConnection.HTTP_SEE_OTHER ||
                        code == 307 ||
                        code == 308
                    ) {
                        String next = conn.getHeaderField("Location");
                        conn.disconnect();
                        if (next == null || next.isEmpty()) {
                            call.reject("Empty redirect target while fetching manifest");
                            return;
                        }
                        currentUrl = next;
                        redirects++;
                        continue;
                    }
                    break;
                }

                if (conn == null || conn.getResponseCode() < 200 || conn.getResponseCode() >= 300) {
                    int status = conn != null ? conn.getResponseCode() : -1;
                    call.reject("Manifest fetch failed with HTTP status " + status);
                    return;
                }

                try (InputStream in = conn.getInputStream()) {
                    byte[] raw = in.readAllBytes();
                    String jsonText = new String(raw, "UTF-8");
                    JSObject ret = new JSObject(jsonText);
                    call.resolve(ret);
                }
            } catch (Exception e) {
                call.reject("Manifest fetch failed: " + e.getMessage(), e);
            } finally {
                if (conn != null) {
                    conn.disconnect();
                }
            }
        }).start();
    }

    @PluginMethod
    public void downloadAndInstallApk(PluginCall call) {
        final String urlStr = call.getString("url", "");
        if (urlStr == null || !urlStr.startsWith(ALLOWED_PREFIX)) {
            call.reject("Invalid APK update URL");
            return;
        }

        new Thread(() -> {
            HttpURLConnection conn = null;
            try {
                String currentUrl = urlStr;
                int redirects = 0;
                while (redirects < 6) {
                    URL url = new URL(currentUrl);
                    conn = (HttpURLConnection) url.openConnection();
                    conn.setInstanceFollowRedirects(false);
                    conn.setConnectTimeout(15000);
                    conn.setReadTimeout(30000);
                    int code = conn.getResponseCode();
                    if (
                        code == HttpURLConnection.HTTP_MOVED_TEMP ||
                        code == HttpURLConnection.HTTP_MOVED_PERM ||
                        code == HttpURLConnection.HTTP_SEE_OTHER ||
                        code == 307 ||
                        code == 308
                    ) {
                        String next = conn.getHeaderField("Location");
                        conn.disconnect();
                        if (next == null || next.isEmpty()) {
                            call.reject("Empty redirect target while downloading APK");
                            return;
                        }
                        currentUrl = next;
                        redirects++;
                        continue;
                    }
                    break;
                }

                if (conn == null || conn.getResponseCode() < 200 || conn.getResponseCode() >= 300) {
                    int status = conn != null ? conn.getResponseCode() : -1;
                    call.reject("APK download failed with HTTP status " + status);
                    return;
                }

                File outFile = new File(getContext().getCacheDir(), "pdfmaxx-update.apk");
                if (outFile.exists()) {
                    outFile.delete();
                }

                try (
                    InputStream in = conn.getInputStream();
                    FileOutputStream out = new FileOutputStream(outFile)
                ) {
                    byte[] buf = new byte[16384];
                    int n;
                    while ((n = in.read(buf)) != -1) {
                        out.write(buf, 0, n);
                    }
                    out.flush();
                }

                Uri apkUri = FileProvider.getUriForFile(
                    getContext(),
                    getContext().getPackageName() + ".fileprovider",
                    outFile
                );

                Intent installIntent = new Intent(Intent.ACTION_VIEW);
                installIntent.setDataAndType(apkUri, "application/vnd.android.package-archive");
                installIntent.addFlags(
                    Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_GRANT_READ_URI_PERMISSION
                );

                getActivity().runOnUiThread(() -> {
                    getContext().startActivity(installIntent);
                    JSObject ret = new JSObject();
                    ret.put("started", true);
                    ret.put("status", "installer_launched");
                    call.resolve(ret);
                });
            } catch (Exception e) {
                call.reject("APK update download failed: " + e.getMessage(), e);
            } finally {
                if (conn != null) {
                    conn.disconnect();
                }
            }
        }).start();
    }
}
