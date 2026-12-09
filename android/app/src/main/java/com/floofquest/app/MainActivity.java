package com.floofquest.app;

import android.app.Activity;
import android.content.ContentValues;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import android.webkit.JavascriptInterface;
import android.widget.Toast;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import android.os.Bundle;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import androidx.webkit.WebViewAssetLoader;
import androidx.webkit.WebViewClientCompat;

/** The whole app: one fullscreen WebView running the game from the files packed in the APK. */
public class MainActivity extends Activity {
  // the game is served from a fixed https address (files come from the APK), so its saves (localStorage) stay put between updates
  private static final String HOME = "https://appassets.androidplatform.net/index.html";
  private WebView web;

  @Override protected void onCreate(Bundle saved) {
    super.onCreate(saved);
    final WebViewAssetLoader loader = new WebViewAssetLoader.Builder()
        .addPathHandler("/", new WebViewAssetLoader.AssetsPathHandler(this)).build();
    web = new WebView(this);
    web.setBackgroundColor(0xff1d1209);
    WebSettings s = web.getSettings();
    s.setJavaScriptEnabled(true);
    s.setDomStorageEnabled(true);
    s.setMediaPlaybackRequiresUserGesture(false);
    s.setTextZoom(100);   // the phone's font size setting must not break the board's layout
    s.setAllowFileAccess(false);
    web.setWebViewClient(new WebViewClientCompat() {
      @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) { return loader.shouldInterceptRequest(r.getUrl()); }
      // the app only ever shows its own packed pages; anything else opens in the phone's browser
      @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
        if ("appassets.androidplatform.net".equals(r.getUrl().getHost())) return false;
        try { startActivity(new Intent(Intent.ACTION_VIEW, r.getUrl())); } catch (Exception e) { /* no browser */ }
        return true;
      }
    });
    web.addJavascriptInterface(new Bridge(), "FloofApp");   // the game's "Export log" saves through this (FG.battleLog.download)
    setContentView(web);
    if (saved != null) web.restoreState(saved); else web.loadUrl(HOME);
    immersive();
  }

  /** What the game can ask of the app. */
  private class Bridge {
    // Saves a text file (a battle log) to the phone's Downloads folder; older phones (Android 9 and below) share it instead.
    @JavascriptInterface public void saveFile(String name, String text) {
      runOnUiThread(() -> {
        if (Build.VERSION.SDK_INT >= 29) {
          try {
            ContentValues v = new ContentValues();
            v.put(MediaStore.Downloads.DISPLAY_NAME, name);
            v.put(MediaStore.Downloads.MIME_TYPE, "application/json");
            v.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);
            Uri uri = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
            try (OutputStream out = getContentResolver().openOutputStream(uri)) { out.write(text.getBytes(StandardCharsets.UTF_8)); }
            Toast.makeText(MainActivity.this, "Saved to Downloads: " + name, Toast.LENGTH_LONG).show();
            return;
          } catch (Exception e) { /* fall through to sharing it */ }
        }
        Intent send = new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_SUBJECT, name).putExtra(Intent.EXTRA_TEXT, text);
        startActivity(Intent.createChooser(send, "Send the battle log"));
      });
    }
  }

  private void immersive() {   // hide the status and navigation bars (a swipe from the edge shows them for a moment)
    if (Build.VERSION.SDK_INT >= 30) {
      WindowInsetsController c = getWindow().getInsetsController();
      if (c != null) {
        c.hide(WindowInsets.Type.systemBars());
        c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
      }
    } else {
      getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN
          | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
          | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN);
    }
  }

  @Override public void onWindowFocusChanged(boolean focus) { super.onWindowFocusChanged(focus); if (focus) immersive(); }

  // Back: the game closes what is open (or goes to the title screen); on the title screen the app goes to the background
  @Override public void onBackPressed() {
    web.evaluateJavascript("(window.FG && FG.backButton) ? FG.backButton() : false", v -> { if (!"true".equals(v)) moveTaskToBack(true); });
  }

  // in the background the page is hidden, so the game's own handler stops the sound
  @Override protected void onPause() { super.onPause(); web.onPause(); }
  @Override protected void onResume() { super.onResume(); web.onResume(); }
  @Override protected void onSaveInstanceState(Bundle out) { super.onSaveInstanceState(out); web.saveState(out); }
}
