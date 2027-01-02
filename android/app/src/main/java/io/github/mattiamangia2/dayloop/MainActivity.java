package io.github.mattiamangia2.dayloop;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.appwidget.AppWidgetManager;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ComponentName;
import android.content.ContentValues;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.content.res.Configuration;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.MediaStore;
import android.provider.Settings;
import android.util.Base64;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.lang.ref.WeakReference;
import java.nio.charset.StandardCharsets;
import java.util.Collections;

/** Shows the Dayloop web app from files inside the APK, so it works offline. */
public final class MainActivity extends Activity {
    static final String VIEW = "view";
    /** Reserved by Google for in-app pages; it never goes to the network. */
    private static final String HOST = "appassets.androidplatform.net";
    private static final int PICK = 1, SAVE = 2, ASK = 3;

    private static WeakReference<MainActivity> live = new WeakReference<>(null);

    private WebView web;
    private FrameLayout root;
    private ValueCallback<Uri[]> picking;
    private String saving;

    static void reloadState() {
        MainActivity a = live.get();
        if (a != null && a.web != null) a.web.evaluateJavascript("window.dispatchEvent(new Event('dayloop:native-change'))", null);
    }

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        web = new WebView(this);
        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setDomStorageEnabled(true);
        web.getSettings().setAllowFileAccess(false);
        web.addJavascriptInterface(new Bridge(), "DayloopNative");
        web.setWebViewClient(new Client());
        web.setWebChromeClient(new Chrome());

        root = new FrameLayout(this);
        root.addView(web);
        root.setOnApplyWindowInsetsListener((View v, WindowInsets in) -> {
            Insets i = in.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
            v.setPadding(i.left, i.top, i.right, i.bottom);
            return WindowInsets.CONSUMED;
        });
        getWindow().setDecorFitsSystemWindows(false);
        setContentView(root);
        paint();

        if (Build.VERSION.SDK_INT >= 33)
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(0, this::back);
        live = new WeakReference<>(this);
        web.loadUrl("https://" + HOST + "/index.html" + hash(getIntent()));
    }

    /** Ground and system bars in the theme picked in the app. The start screen takes it from the next start on. */
    private void paint() {
        boolean light = Look.light(this);
        int ground = getColor(light ? R.color.app_bg_light : R.color.app_bg);
        root.setBackgroundColor(ground);
        web.setBackgroundColor(ground);
        WindowInsetsController bars = getWindow().getInsetsController();
        int dark = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS | WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
        if (bars != null) bars.setSystemBarsAppearance(light ? dark : 0, dark);
        getSplashScreen().setSplashScreenTheme(light ? R.style.AppTheme_Light : R.style.AppTheme);
    }

    private static boolean night(Configuration k) {
        return (k.uiMode & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES;
    }

    @Override public void onConfigurationChanged(Configuration k) {
        super.onConfigurationChanged(k);
        web.evaluateJavascript("window.dispatchEvent(new Event('dayloop:night'))", null);
    }

    private static String hash(Intent i) {
        String v = i == null ? null : i.getStringExtra(VIEW);
        return v != null && v.matches("today|habits|year|insights") ? "#" + v : "";
    }

    @Override protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        String h = hash(i);
        if (h.isEmpty()) return;
        String url = web.getUrl();
        if (url != null && url.contains("/week/")) web.loadUrl("https://" + HOST + "/index.html" + h);
        else web.evaluateJavascript("location.hash='" + h + "';window.dispatchEvent(new Event('dayloop:open'))", null);
    }

    private void back() {
        if (web.canGoBack()) web.goBack();
        else moveTaskToBack(true);
    }

    /** Android 12 only. Newer versions use the callback registered in onCreate. */
    @SuppressLint("GestureBackNavigation")
    @SuppressWarnings("deprecation")
    @Override public void onBackPressed() { back(); }

    @Override protected void onDestroy() {
        if (live.get() == this) live = new WeakReference<>(null);
        web.destroy();
        web = null;
        super.onDestroy();
    }

    // ---- called from the web page (src/native.ts) ----
    private final class Bridge {
        @JavascriptInterface public String getState() { return Store.readRaw(MainActivity.this); }

        @JavascriptInterface public void saveState(String json) {
            if (Store.writeRaw(MainActivity.this, json)) {
                Widgets.updateAll(getApplicationContext());
                Reminders.sync(getApplicationContext());
            }
        }

        @JavascriptInterface public String reminderStatus() { return Reminders.status(MainActivity.this); }

        /** Asks for what reminders still need: first to show them, then to send them on time. */
        @JavascriptInterface public void allowReminders() {
            runOnUiThread(() -> {
                String s = Reminders.status(MainActivity.this);
                if (s.equals("off")) askToNotify();
                else if (s.equals("late")) open(new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, Uri.fromParts("package", getPackageName(), null)));
            });
        }

        @JavascriptInterface public boolean calendarAllowed() { return Agenda.allowed(MainActivity.this); }

        @JavascriptInterface public void allowCalendar() {
            runOnUiThread(() -> ask(Manifest.permission.READ_CALENDAR, 31,
                    new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", getPackageName(), null))));
        }

        @JavascriptInterface public String calendars() { return Agenda.calendars(MainActivity.this); }

        @JavascriptInterface public String events(String day) { return Agenda.events(MainActivity.this, day); }

        /** Opens the calendar app on a new event. The person saves it there. */
        @JavascriptInterface public void addToCalendar(String habit) {
            Intent i = Agenda.insert(habit);
            if (i == null) return;
            runOnUiThread(() -> {
                try { startActivity(i); } catch (ActivityNotFoundException e) { toast(R.string.no_calendar_app); }
            });
        }

        @JavascriptInterface public boolean isNight() { return night(getResources().getConfiguration()); }

        @JavascriptInterface public void setLook(String lang, boolean light) {
            if (!lang.equals("it") && !lang.equals("en")) return;
            boolean words = !lang.equals(Look.lang(MainActivity.this));
            if (!words && light == Look.light(MainActivity.this)) return;
            Look.save(MainActivity.this, lang, light);
            if (words) {
                Widgets.updateAll(getApplicationContext());
                Reminders.sync(getApplicationContext());
            }
            runOnUiThread(() -> { if (web != null) paint(); });
        }

        @JavascriptInterface public void saveFile(String name, String text) {
            runOnUiThread(() -> {
                saving = text;
                try {
                    startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                            .setType("application/json").putExtra(Intent.EXTRA_TITLE, name), SAVE);
                } catch (ActivityNotFoundException e) {
                    toast(R.string.no_files_app);
                }
            });
        }

        /** Saves a PNG in Pictures/Dayloop and opens the share screen. */
        @JavascriptInterface public void shareImage(String name, String base64) {
            ContentValues v = new ContentValues();
            v.put(MediaStore.Images.Media.DISPLAY_NAME, name.endsWith(".png") ? name : name + ".png");
            v.put(MediaStore.Images.Media.MIME_TYPE, "image/png");
            v.put(MediaStore.Images.Media.RELATIVE_PATH, "Pictures/Dayloop");
            Uri uri = null;
            try {
                byte[] png = Base64.decode(base64, Base64.DEFAULT);
                uri = getContentResolver().insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, v);
                if (uri == null) throw new IOException("no place to save");
                try (OutputStream out = getContentResolver().openOutputStream(uri)) { out.write(png); }
            } catch (IOException | RuntimeException e) {
                if (uri != null) getContentResolver().delete(uri, null, null);
                runOnUiThread(() -> toast(R.string.picture_failed));
                return;
            }
            Intent send = new Intent(Intent.ACTION_SEND).setType("image/png").putExtra(Intent.EXTRA_STREAM, uri)
                    .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            send.setClipData(ClipData.newRawUri(null, uri));
            runOnUiThread(() -> startActivity(Intent.createChooser(send, null)));
        }

        /** Asks the home screen to add a widget. False when this home screen can't do it. */
        @JavascriptInterface public boolean addWidget(String name) {
            AppWidgetManager m = AppWidgetManager.getInstance(MainActivity.this);
            return m.isRequestPinAppWidgetSupported()
                    && m.requestPinAppWidget(new ComponentName(MainActivity.this, Widgets.byName(name)), null, null);
        }
    }

    private void askToNotify() {
        ask("android.permission.POST_NOTIFICATIONS", 33,
                new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, getPackageName()));
    }

    /** After a clear no, Android doesn't show the question again: only a page in its settings can change it. */
    private void ask(String permission, int since, Intent settings) {
        SharedPreferences asked = getPreferences(MODE_PRIVATE);
        boolean canAsk = Build.VERSION.SDK_INT >= since && checkSelfPermission(permission) != PackageManager.PERMISSION_GRANTED
                && (!asked.getBoolean(permission, false) || shouldShowRequestPermissionRationale(permission));
        if (canAsk) {
            asked.edit().putBoolean(permission, true).apply();
            requestPermissions(new String[] {permission}, ASK);
        } else {
            open(settings);
        }
    }

    private void open(Intent i) {
        try { startActivity(i); } catch (ActivityNotFoundException e) { /* this phone has no such page */ }
    }

    /** Also runs after a permission question closes. */
    @Override protected void onResume() {
        super.onResume();
        Reminders.sync(getApplicationContext());
        web.evaluateJavascript("window.dispatchEvent(new Event('dayloop:resume'))", null);
    }

    @Override protected void onActivityResult(int req, int res, Intent data) {
        if (req == PICK && picking != null) {
            picking.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(res, data));
            picking = null;
        } else if (req == SAVE && saving != null) {
            if (res == RESULT_OK && data != null && data.getData() != null) {
                try (OutputStream out = getContentResolver().openOutputStream(data.getData(), "wt")) {
                    out.write(saving.getBytes(StandardCharsets.UTF_8));
                    toast(R.string.backup_saved);
                } catch (IOException | RuntimeException e) {
                    toast(R.string.file_failed);
                }
            }
            saving = null;
        }
    }

    private void toast(int text) { Toast.makeText(this, Look.words(this).getString(text), Toast.LENGTH_SHORT).show(); }

    private final class Chrome extends WebChromeClient {
        @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
            if (picking != null) picking.onReceiveValue(null);
            picking = cb;
            String[] types = p.getAcceptTypes();
            boolean images = types.length > 0 && types[0].startsWith("image/");
            // Backups come from other apps with all kinds of file types, so only filter pictures.
            Intent i = new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE)
                    .setType(images ? "image/*" : "*/*")
                    .putExtra(Intent.EXTRA_ALLOW_MULTIPLE, p.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE);
            try {
                startActivityForResult(i, PICK);
                return true;
            } catch (ActivityNotFoundException e) {
                picking = null;
                return false;
            }
        }
    }

    private final class Client extends WebViewClient {
        @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
            if (HOST.equals(r.getUrl().getHost())) return false;
            try { startActivity(new Intent(Intent.ACTION_VIEW, r.getUrl())); } catch (ActivityNotFoundException e) { /* no browser */ }
            return true;
        }

        @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
            Uri u = r.getUrl();
            if (!HOST.equals(u.getHost())) return null;
            String path = u.getPath() == null ? "/" : u.getPath();
            if (path.endsWith("/")) path += "index.html";
            try {
                InputStream in = getAssets().open("www" + path);
                return new WebResourceResponse(mime(path), "utf-8", in);
            } catch (IOException e) {
                return new WebResourceResponse("text/plain", "utf-8", 404, "Not found", Collections.emptyMap(), null);
            }
        }
    }

    private static String mime(String p) {
        switch (p.substring(p.lastIndexOf('.') + 1)) {
            case "html": return "text/html";
            case "js": return "text/javascript";
            case "css": return "text/css";
            case "svg": return "image/svg+xml";
            case "png": return "image/png";
            case "webmanifest": return "application/manifest+json";
            default: return "application/octet-stream";
        }
    }
}
