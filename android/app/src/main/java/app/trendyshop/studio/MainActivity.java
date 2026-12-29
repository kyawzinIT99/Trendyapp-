package app.trendyshop.studio;

import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.media.MediaScannerConnection;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.CancellationSignal;
import android.os.Environment;
import android.os.ParcelFileDescriptor;
import android.print.PageRange;
import android.print.PrintAttributes;
import android.print.PrintDocumentAdapter;
import android.print.PrintDocumentInfo;
import android.print.PrintManager;
import android.provider.MediaStore;
import android.provider.Settings;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import android.widget.Toast;

import androidx.activity.OnBackPressedCallback;
import androidx.browser.customtabs.CustomTabColorSchemeParams;
import androidx.browser.customtabs.CustomTabsIntent;
import androidx.core.content.FileProvider;

import com.getcapacitor.BridgeActivity;

import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

public class MainActivity extends BridgeActivity {
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        if (this.bridge != null && this.bridge.getWebView() != null) {
            WebView webView = this.bridge.getWebView();
            webView.addJavascriptInterface(new TrendyNativeBridge(), "TrendyNative");
            handleBack(webView);
        }
    }

    // Back closes an open window, then returns to the last screen, and only then leaves the app.
    private void handleBack(WebView webView) {
        final String closeTopWindow = readRaw(R.raw.back);
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                webView.evaluateJavascript(closeTopWindow, closed -> {
                    if ("true".equals(closed)) return;
                    if (webView.canGoBack()) webView.goBack();
                    else moveTaskToBack(true);
                });
            }
        });
    }

    private String readRaw(int id) {
        try (InputStream in = getResources().openRawResource(id); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            byte[] part = new byte[4096];
            for (int n; (n = in.read(part)) > 0; ) out.write(part, 0, n);
            return new String(out.toByteArray(), StandardCharsets.UTF_8);
        } catch (Exception e) {
            return "false";
        }
    }

    private String sanitizeFilename(String input) {
        String name = (input == null ? "trendy-studio.png" : input.trim());
        name = name.replaceAll("[^A-Za-z0-9._-]", "_");
        if (name.isEmpty() || name.startsWith(".")) {
            name = "trendy-studio.png";
        }
        return name;
    }

    private class TrendyNativeBridge {
        @JavascriptInterface
        public String saveFile(String base64Data, String filename, String mimeType) {
            JSONObject out = new JSONObject();
            try {
                if (base64Data == null || base64Data.isEmpty()) {
                    out.put("ok", false);
                    out.put("error", "Empty file data.");
                    return out.toString();
                }

                final String safeName = sanitizeFilename(filename);
                final String safeMime = (mimeType == null || mimeType.trim().isEmpty())
                        ? "application/octet-stream"
                        : mimeType.trim();
                final byte[] bytes = Base64.decode(base64Data, Base64.DEFAULT);

                String savedLocation;
                try (InputStream in = new ByteArrayInputStream(bytes)) {
                    savedLocation = saveStream(in, safeName, safeMime);
                }

                final String label = savedLocation;
                runOnUiThread(() -> Toast.makeText(
                        MainActivity.this,
                        "Saved to " + label + ": " + safeName,
                        Toast.LENGTH_LONG
                ).show());

                out.put("ok", true);
                out.put("location", savedLocation);
                out.put("filename", safeName);
                return out.toString();
            } catch (Exception e) {
                try {
                    out.put("ok", false);
                    out.put("error", e.getMessage() != null ? e.getMessage() : "Save failed.");
                } catch (Exception ignored) {
                }
                return out.toString();
            }
        }

        @JavascriptInterface
        public String shareFile(String base64Data, String filename, String mimeType, String title) {
            JSONObject out = new JSONObject();
            try {
                if (base64Data == null || base64Data.isEmpty()) {
                    out.put("ok", false);
                    out.put("error", "Empty file data.");
                    return out.toString();
                }

                final String safeName = sanitizeFilename(filename);
                final String safeMime = (mimeType == null || mimeType.trim().isEmpty())
                        ? "application/octet-stream"
                        : mimeType.trim();
                final String safeTitle = (title == null || title.trim().isEmpty())
                        ? "Share Trendy Studio"
                        : title.trim();
                final byte[] bytes = Base64.decode(base64Data, Base64.DEFAULT);

                File shareDir = new File(getCacheDir(), "shared");
                if (!shareDir.exists() && !shareDir.mkdirs()) {
                    throw new IllegalStateException("Could not create share folder.");
                }
                final File target = new File(shareDir, safeName);
                try (FileOutputStream fos = new FileOutputStream(target)) {
                    fos.write(bytes);
                    fos.flush();
                }

                final Uri contentUri = FileProvider.getUriForFile(
                        MainActivity.this,
                        getPackageName() + ".fileprovider",
                        target
                );

                runOnUiThread(() -> {
                    try {
                        Intent sendIntent = new Intent(Intent.ACTION_SEND);
                        sendIntent.setType(safeMime);
                        sendIntent.putExtra(Intent.EXTRA_STREAM, contentUri);
                        sendIntent.putExtra(Intent.EXTRA_SUBJECT, safeTitle);
                        sendIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                        Intent chooser = Intent.createChooser(sendIntent, safeTitle);
                        chooser.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                        startActivity(chooser);
                    } catch (Exception err) {
                        Toast.makeText(MainActivity.this, "Could not open Share sheet.", Toast.LENGTH_SHORT).show();
                    }
                });

                out.put("ok", true);
                out.put("method", "android-share");
                return out.toString();
            } catch (Exception e) {
                try {
                    out.put("ok", false);
                    out.put("error", e.getMessage() != null ? e.getMessage() : "Share failed.");
                } catch (Exception ignored) {
                }
                return out.toString();
            }
        }

        @JavascriptInterface
        public String openTranslateWeb(String rawUrl) {
            JSONObject out = new JSONObject();
            try {
                String url = (rawUrl == null ? "" : rawUrl.trim());
                if (!url.startsWith("https://trendyshop.app/translate/")) {
                    out.put("ok", false);
                    out.put("error", "Disallowed URL.");
                    return out.toString();
                }
                final Uri uri = Uri.parse(url);
                runOnUiThread(() -> {
                    try {
                        CustomTabColorSchemeParams darkBar = new CustomTabColorSchemeParams.Builder()
                                .setToolbarColor(Color.parseColor("#0f172a"))
                                .setNavigationBarColor(Color.parseColor("#0f172a"))
                                .build();
                        CustomTabsIntent customTabsIntent = new CustomTabsIntent.Builder()
                                .setDefaultColorSchemeParams(darkBar)
                                .setShowTitle(false)
                                .setUrlBarHidingEnabled(true)
                                .setShareState(CustomTabsIntent.SHARE_STATE_OFF)
                                .build();
                        customTabsIntent.launchUrl(MainActivity.this, uri);
                    } catch (Exception err) {
                        try {
                            Intent fallback = new Intent(Intent.ACTION_VIEW, uri);
                            startActivity(fallback);
                        } catch (Exception ignored) {
                            Toast.makeText(MainActivity.this, "Could not open Live Translate.", Toast.LENGTH_SHORT).show();
                        }
                    }
                });
                out.put("ok", true);
                return out.toString();
            } catch (Exception e) {
                try {
                    out.put("ok", false);
                    out.put("error", e.getMessage() != null ? e.getMessage() : "Open failed.");
                } catch (Exception ignored) {
                }
                return out.toString();
            }
        }

        @JavascriptInterface
        public String getDeviceId() {
            try {
                String raw = Settings.Secure.getString(getContentResolver(), Settings.Secure.ANDROID_ID);
                if (raw != null && !raw.trim().isEmpty()) {
                    return "android-" + raw.trim();
                }
            } catch (Exception ignored) {
            }
            return "";
        }

        /** Prints one finished PDF page. Width and height are the paper size in millimetres. */
        @JavascriptInterface
        public String printFile(String base64Pdf, String jobName, double widthMm, double heightMm) {
            JSONObject out = new JSONObject();
            try {
                final byte[] pdf = Base64.decode(base64Pdf, Base64.DEFAULT);
                if (pdf.length == 0) throw new IllegalArgumentException("Empty file data.");
                final String safeJob = (jobName == null || jobName.trim().isEmpty()) ? "Trendy Studio" : jobName.trim();
                final double shortSide = Math.min(widthMm, heightMm);
                PrintAttributes.MediaSize paper = shortSide < 150 ? PrintAttributes.MediaSize.NA_INDEX_4X6
                        : shortSide > 212 ? PrintAttributes.MediaSize.NA_LETTER : PrintAttributes.MediaSize.ISO_A4;
                final PrintAttributes wish = new PrintAttributes.Builder()
                        .setMediaSize(widthMm > heightMm ? paper.asLandscape() : paper.asPortrait())
                        .setMinMargins(PrintAttributes.Margins.NO_MARGINS)
                        .setColorMode(PrintAttributes.COLOR_MODE_COLOR)
                        .build();
                runOnUiThread(() -> {
                    try {
                        PrintManager printManager = (PrintManager) getSystemService(Context.PRINT_SERVICE);
                        printManager.print(safeJob, new PrintDocumentAdapter() {
                            @Override
                            public void onLayout(PrintAttributes before, PrintAttributes now, CancellationSignal cancel, LayoutResultCallback done, Bundle extras) {
                                if (cancel.isCanceled()) { done.onLayoutCancelled(); return; }
                                done.onLayoutFinished(new PrintDocumentInfo.Builder(sanitizeFilename(safeJob) + ".pdf")
                                        .setContentType(PrintDocumentInfo.CONTENT_TYPE_PHOTO).setPageCount(1).build(), !now.equals(before));
                            }

                            @Override
                            public void onWrite(PageRange[] pages, ParcelFileDescriptor target, CancellationSignal cancel, WriteResultCallback done) {
                                try (OutputStream stream = new FileOutputStream(target.getFileDescriptor())) {
                                    stream.write(pdf);
                                    done.onWriteFinished(new PageRange[]{PageRange.ALL_PAGES});
                                } catch (Exception err) {
                                    done.onWriteFailed(err.getMessage());
                                }
                            }
                        }, wish);
                    } catch (Exception err) {
                        Toast.makeText(MainActivity.this, "Could not open print dialog.", Toast.LENGTH_SHORT).show();
                    }
                });
                out.put("ok", true);
            } catch (Exception e) {
                try {
                    out.put("ok", false);
                    out.put("error", e.getMessage() != null ? e.getMessage() : "Print failed.");
                } catch (Exception ignored) {
                }
            }
            return out.toString();
        }

        @JavascriptInterface
        public String printPage(String jobName) {
            JSONObject out = new JSONObject();
            try {
                final String safeJob = (jobName == null || jobName.trim().isEmpty())
                        ? "Trendy Studio"
                        : jobName.trim();
                runOnUiThread(() -> {
                    try {
                        WebView webView = MainActivity.this.bridge != null
                                ? MainActivity.this.bridge.getWebView()
                                : null;
                        PrintManager printManager = (PrintManager) getSystemService(Context.PRINT_SERVICE);
                        if (webView == null || printManager == null) {
                            Toast.makeText(MainActivity.this, "Print service unavailable.", Toast.LENGTH_SHORT).show();
                            return;
                        }
                        PrintDocumentAdapter adapter = webView.createPrintDocumentAdapter(safeJob);
                        printManager.print(safeJob, adapter, new PrintAttributes.Builder().build());
                    } catch (Exception err) {
                        Toast.makeText(MainActivity.this, "Could not open print dialog.", Toast.LENGTH_SHORT).show();
                    }
                });
                out.put("ok", true);
                return out.toString();
            } catch (Exception e) {
                try {
                    out.put("ok", false);
                    out.put("error", e.getMessage() != null ? e.getMessage() : "Print failed.");
                } catch (Exception ignored) {
                }
                return out.toString();
            }
        }

        @JavascriptInterface
        public String saveBundledFile(String relativePath, String filename, String mimeType) {
            JSONObject out = new JSONObject();
            try {
                if (relativePath == null) {
                    out.put("ok", false);
                    out.put("error", "Missing file path.");
                    return out.toString();
                }
                String trimmed = relativePath.trim();
                while (trimmed.startsWith("/")) {
                    trimmed = trimmed.substring(1);
                }
                if (trimmed.isEmpty() || trimmed.contains("..")) {
                    out.put("ok", false);
                    out.put("error", "Invalid file path.");
                    return out.toString();
                }

                final String safeName = sanitizeFilename(filename);
                final String safeMime = (mimeType == null || mimeType.trim().isEmpty())
                        ? "application/octet-stream"
                        : mimeType.trim();

                String savedLocation;
                try (InputStream in = getAssets().open("public/" + trimmed)) {
                    savedLocation = saveStream(in, safeName, safeMime);
                }

                final String label = savedLocation;
                runOnUiThread(() -> Toast.makeText(
                        MainActivity.this,
                        "Saved to " + label + ": " + safeName,
                        Toast.LENGTH_LONG
                ).show());

                out.put("ok", true);
                out.put("location", savedLocation);
                out.put("filename", safeName);
                return out.toString();
            } catch (Exception e) {
                try {
                    out.put("ok", false);
                    out.put("error", e.getMessage() != null ? e.getMessage() : "Save failed.");
                } catch (Exception ignored) {
                }
                return out.toString();
            }
        }

        private String saveStream(InputStream in, String name, String mime) throws Exception {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                return saveWithMediaStore(in, name, mime);
            }
            return saveLegacyFile(in, name, mime);
        }

        private void copyStream(InputStream in, OutputStream os) throws Exception {
            byte[] buf = new byte[64 * 1024];
            int n;
            while ((n = in.read(buf)) >= 0) {
                if (n > 0) os.write(buf, 0, n);
            }
            os.flush();
        }

        private String saveWithMediaStore(InputStream in, String name, String mime) throws Exception {
            ContentResolver resolver = getContentResolver();
            ContentValues values = new ContentValues();
            values.put(MediaStore.MediaColumns.DISPLAY_NAME, name);
            values.put(MediaStore.MediaColumns.MIME_TYPE, mime);
            values.put(MediaStore.MediaColumns.IS_PENDING, 1);

            Uri collection;
            String relativePath;
            String label;
            boolean isPsd = name.toLowerCase().endsWith(".psd") || mime.toLowerCase().contains("photoshop");
            if (!isPsd && mime.startsWith("image/")) {
                collection = MediaStore.Images.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY);
                relativePath = Environment.DIRECTORY_PICTURES + "/Trendy Studio";
                label = "Gallery (Pictures/Trendy Studio)";
            } else if (mime.startsWith("video/")) {
                collection = MediaStore.Video.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY);
                relativePath = Environment.DIRECTORY_MOVIES + "/Trendy Studio";
                label = "Gallery (Movies/Trendy Studio)";
            } else {
                collection = MediaStore.Downloads.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY);
                relativePath = Environment.DIRECTORY_DOWNLOADS + "/Trendy Studio";
                label = "Downloads/Trendy Studio";
            }

            values.put(MediaStore.MediaColumns.RELATIVE_PATH, relativePath);
            Uri itemUri = resolver.insert(collection, values);
            if (itemUri == null) {
                throw new IllegalStateException("Could not create MediaStore entry.");
            }

            try (OutputStream os = resolver.openOutputStream(itemUri)) {
                if (os == null) {
                    throw new IllegalStateException("Could not open output stream.");
                }
                copyStream(in, os);
            } catch (Exception e) {
                resolver.delete(itemUri, null, null);
                throw e;
            }

            ContentValues doneValues = new ContentValues();
            doneValues.put(MediaStore.MediaColumns.IS_PENDING, 0);
            resolver.update(itemUri, doneValues, null, null);
            return label;
        }

        private String saveLegacyFile(InputStream in, String name, String mime) throws Exception {
            String dirType = mime.startsWith("image/")
                    ? Environment.DIRECTORY_PICTURES
                    : Environment.DIRECTORY_DOWNLOADS;
            File base = new File(Environment.getExternalStoragePublicDirectory(dirType), "Trendy Studio");
            if (!base.exists() && !base.mkdirs()) {
                base = getExternalFilesDir(dirType);
            }
            File target = new File(base, name);
            try (FileOutputStream fos = new FileOutputStream(target)) {
                copyStream(in, fos);
            }
            MediaScannerConnection.scanFile(
                    MainActivity.this,
                    new String[]{target.getAbsolutePath()},
                    new String[]{mime},
                    null
            );
            return mime.startsWith("image/") ? "Pictures/Trendy Studio" : "Downloads/Trendy Studio";
        }
    }
}
