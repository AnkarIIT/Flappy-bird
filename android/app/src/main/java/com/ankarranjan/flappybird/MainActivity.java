package com.ankarranjan.flappybird;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

public class MainActivity extends Activity {

    private static final String PACKAGE_NAME = "com.ankarranjan.flappybird";
    private static final String STORE_URL =
            "https://play.google.com/store/apps/details?id=" + PACKAGE_NAME;

    private WebView webView;

    // Game ke Share / Rate buttons ke liye native bridge (web version me ye
    // object nahi hota, game.js waha apna purana fallback use karta hai).
    private class NativeBridge {
        @JavascriptInterface
        public void shareApp() {
            runOnUiThread(() -> {
                Intent intent = new Intent(Intent.ACTION_SEND);
                intent.setType("text/plain");
                intent.putExtra(Intent.EXTRA_SUBJECT, "Flappy Bird");
                intent.putExtra(Intent.EXTRA_TEXT, "Play Flappy Bird: " + STORE_URL);
                startActivity(Intent.createChooser(intent, "Share App"));
            });
        }

        @JavascriptInterface
        public void rateApp() {
            runOnUiThread(() -> {
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW,
                            Uri.parse("market://details?id=" + PACKAGE_NAME)));
                } catch (ActivityNotFoundException e) {
                    startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(STORE_URL)));
                }
            });
        }

        @JavascriptInterface
        public void openLink(String url) {
            runOnUiThread(() -> {
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)));
                } catch (ActivityNotFoundException ignored) {
                }
            });
        }
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        webView = new WebView(this);
        webView.setLayerType(View.LAYER_TYPE_HARDWARE, null);
        webView.setVerticalScrollBarEnabled(false);
        webView.setHorizontalScrollBarEnabled(false);
        webView.setOverScrollMode(View.OVER_SCROLL_NEVER);

        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true); // localStorage: best score + settings yahi save hote hain
        settings.setDatabaseEnabled(true);
        settings.setLoadsImagesAutomatically(true);
        settings.setUseWideViewPort(true);
        settings.setLoadWithOverviewMode(true);
        settings.setSupportZoom(false);
        settings.setBuiltInZoomControls(false);
        settings.setCacheMode(WebSettings.LOAD_DEFAULT);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setAllowFileAccess(true);
        webView.setWebViewClient(new WebViewClient());
        webView.addJavascriptInterface(new NativeBridge(), "FlappyNative");
        webView.setOnLongClickListener(v -> true); // long-press par callout/menu nahi chahiye
        setContentView(webView);

        webView.loadUrl("file:///android_asset/index.html");
        applyImmersive();
    }

    private void applyImmersive() {
        Window window = getWindow();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            WindowInsetsController controller = window.getInsetsController();
            if (controller != null) {
                controller.hide(WindowInsets.Type.statusBars() | WindowInsets.Type.navigationBars());
                controller.setSystemBarsBehavior(
                        WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            }
        } else {
            window.getDecorView().setSystemUiVisibility(
                    View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                            | View.SYSTEM_UI_FLAG_FULLSCREEN
                            | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                            | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                            | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                            | View.SYSTEM_UI_FLAG_LAYOUT_STABLE);
        }

        try {
            android.view.WindowManager.LayoutParams params = window.getAttributes();
            params.preferredRefreshRate = 120f;
            window.setAttributes(params);
        } catch (Exception ignored) {}
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) applyImmersive();
    }

    // Back button: pehle game ko mauka do (settings band karo / pause karo),
    // menu jaisi screen par ho to app band karo.
    @Override
    public void onBackPressed() {
        if (webView == null) {
            super.onBackPressed();
            return;
        }
        String script =
                "(function(){"
                + "function vis(id){var e=document.getElementById(id);return e&&e.className.indexOf('hidden')<0;}"
                + "function click(id){var e=document.getElementById(id);if(e){e.click();return true;}return false;}"
                + "if(vis('confirmScr'))return click('cancelResetBtn');"
                + "if(vis('aboutScr'))return click('aboutBack');"
                + "if(vis('settingsScr'))return click('settingsBack');"
                + "if(vis('overScr'))return click('homeBtnOver');"
                + "if(vis('pauseScr'))return click('homeBtnPause');"
                + "if(vis('pauseBtn')){"
                + "document.dispatchEvent(new KeyboardEvent('keydown',{code:'Escape',key:'Escape',bubbles:true}));"
                + "return true;}"
                + "return false;})()";
        webView.evaluateJavascript(script, new ValueCallback<String>() {
            @Override
            public void onReceiveValue(String value) {
                if (!"true".equals(value)) finish();
            }
        });
    }

    @Override
    protected void onPause() {
        super.onPause();
        if (webView != null) webView.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (webView != null) webView.onResume();
    }

    @Override
    protected void onDestroy() {
        if (webView != null) {
            webView.destroy();
            webView = null;
        }
        super.onDestroy();
    }
}
