package com.davidwilson.lifesim;

import android.app.Activity;
import android.app.AlertDialog;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.Window;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.webkit.ValueCallback;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.net.Uri;
import java.io.InputStream;
import java.io.IOException;
import java.util.HashMap;
import java.util.Map;

public class MainActivity extends Activity {
    private WebView web;
    private static final String HOST = "appassets.androidplatform.net";
    private static String mimeFor(String p) {
        String l = p.toLowerCase();
        if (l.endsWith(".html")) return "text/html"; if (l.endsWith(".js")) return "application/javascript"; if (l.endsWith(".css")) return "text/css";
        if (l.endsWith(".json")) return "application/json"; if (l.endsWith(".glb")) return "model/gltf-binary"; if (l.endsWith(".jpg") || l.endsWith(".jpeg")) return "image/jpeg";
        if (l.endsWith(".png")) return "image/png"; if (l.endsWith(".webp")) return "image/webp"; return "application/octet-stream";
    }

    public class Bridge {
        @JavascriptInterface public void exitApp() { runOnUiThread(new Runnable() { public void run() { finish(); } }); }
        @JavascriptInterface public String platform() { return "android"; }
    }

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        requestWindowFeature(Window.FEATURE_NO_TITLE);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON | WindowManager.LayoutParams.FLAG_FULLSCREEN);
        if (Build.VERSION.SDK_INT >= 28) {
            getWindow().getAttributes().layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
        }
        web = new WebView(this);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setAllowFileAccess(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setTextZoom(100);
        s.setSupportZoom(false);
        web.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest req) {
                Uri u = req.getUrl();
                if (HOST.equals(u.getHost())) {
                    String path = u.getPath(); if (path == null) path = ""; if (path.startsWith("/")) path = path.substring(1); if (path.isEmpty()) path = "index.html";
                    try {
                        InputStream is = getAssets().open(path); String mime = mimeFor(path);
                        WebResourceResponse r = new WebResourceResponse(mime, (mime.startsWith("text") || mime.contains("javascript") || mime.contains("json")) ? "utf-8" : null, is);
                        Map<String, String> h = new HashMap<>(); h.put("Access-Control-Allow-Origin", "*"); h.put("Cache-Control", "max-age=31536000"); r.setResponseHeaders(h);
                        return r;
                    } catch (IOException e) { return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", null, null); }
                }
                return super.shouldInterceptRequest(v, req);
            }
        });
        web.setWebChromeClient(new WebChromeClient());
        web.addJavascriptInterface(new Bridge(), "AndroidBridge");
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setBackgroundColor(0xFF1b2a1b);
        setContentView(web);
        hideBars();
        if (b != null) web.restoreState(b); else web.loadUrl("https://" + HOST + "/index.html");
    }

    private void hideBars() {
        web.setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN
            | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
            | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN);
    }

    @Override public void onWindowFocusChanged(boolean f) { super.onWindowFocusChanged(f); if (f) hideBars(); }
    @Override protected void onSaveInstanceState(Bundle o) { super.onSaveInstanceState(o); web.saveState(o); }
    @Override protected void onPause() {
        if (web != null) web.evaluateJavascript("window.onAppPause&&window.onAppPause()", null);
        super.onPause();
        if (web != null) web.onPause();
    }
    @Override protected void onResume() { super.onResume(); if (web != null) web.onResume(); }

    @Override public void onBackPressed() {
        web.evaluateJavascript("window.onBackButton?window.onBackButton():'exit'", new ValueCallback<String>() {
            public void onReceiveValue(String v) {
                if (v != null && v.contains("exit")) {
                    new AlertDialog.Builder(MainActivity.this).setTitle("Quit Life Story?")
                        .setMessage("Your game autosaves. Quit now?")
                        .setPositiveButton("Quit", (d, w) -> { web.evaluateJavascript("window.onAppPause&&window.onAppPause()", null); finish(); })
                        .setNegativeButton("Keep playing", null).show();
                }
            }
        });
    }
}
