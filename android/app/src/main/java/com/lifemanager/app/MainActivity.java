package com.lifemanager.app;

import android.graphics.Color;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.View;
import android.view.ViewGroup;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import android.webkit.WebView;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    /** Whether the app is on screen: then its own pop-up reads the reminder out, so SpeakReceiver stays quiet. */
    static volatile boolean visible = false;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(SpeakAlarms.class);
        registerPlugin(Dnd.class);
        registerPlugin(LiveTimer.class);
        registerPlugin(SharePhotos.class);
        super.onCreate(savedInstanceState);
        // ◀ Back goes to the previous screen of the app (page, tab, opened item); on the first one the app goes to the
        // background (kept as it was) instead of closing
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                WebView web = getBridge() != null ? getBridge().getWebView() : null;
                if (web != null && web.canGoBack()) web.goBack();
                else moveTaskToBack(true);
            }
        });
        fitBetweenBars();
    }

    @Override
    protected void load() {
        WebView web = findViewById(com.getcapacitor.android.R.id.webview);
        if (web != null) MobileUsage.attach(this, web);
        super.load();
    }

    /*
     * 📱 Android 15 draws the app edge to edge (under the status bar and the navigation bar), and this WebView reports no
     * safe-area insets to the page, so the app's top bar ran into the phone's. The page is kept between the bars (and
     * above the keyboard), and the bars take the page's own background colour (light or dark theme).
     */
    private final Handler barTimer = new Handler(Looper.getMainLooper());
    private int barColor = 0;

    private void fitBetweenBars() {
        WebView web = getBridge() != null ? getBridge().getWebView() : null;
        if (web == null) return;
        ViewCompat.setOnApplyWindowInsetsListener(web, (v, insets) -> {
            Insets bars = insets.getInsets(WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout());
            Insets ime = insets.getInsets(WindowInsetsCompat.Type.ime());
            ViewGroup.LayoutParams lp = v.getLayoutParams();
            if (lp instanceof ViewGroup.MarginLayoutParams) {
                ViewGroup.MarginLayoutParams m = (ViewGroup.MarginLayoutParams) lp;
                m.setMargins(bars.left, bars.top, bars.right, Math.max(bars.bottom, ime.bottom));
                v.setLayoutParams(m);
            }
            return WindowInsetsCompat.CONSUMED;
        });
        ViewCompat.requestApplyInsets(web);
        paintBars(Color.rgb(0xf6, 0xf5, 0xf1));
        barTimer.post(new Runnable() {
            @Override public void run() {
                WebView w = getBridge() != null ? getBridge().getWebView() : null;
                if (w != null) w.evaluateJavascript("getComputedStyle(document.body||document.documentElement).backgroundColor", (css) -> {
                    if (css == null || css.contains(", 0)")) return; // see-through: keep the colour we have
                    Matcher mt = Pattern.compile("(\\d+),\\s*(\\d+),\\s*(\\d+)").matcher(css == null ? "" : css);
                    if (mt.find()) paintBars(Color.rgb(Integer.parseInt(mt.group(1)), Integer.parseInt(mt.group(2)), Integer.parseInt(mt.group(3))));
                });
                barTimer.postDelayed(this, 2000);
            }
        });
    }

    private void paintBars(int color) {
        if (color == barColor) return;
        barColor = color;
        getWindow().getDecorView().setBackgroundColor(color);
        boolean light = (Color.red(color) * 299 + Color.green(color) * 587 + Color.blue(color) * 114) / 1000 > 140;
        WindowInsetsControllerCompat c = WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        c.setAppearanceLightStatusBars(light);
        c.setAppearanceLightNavigationBars(light);
    }

    @Override
    public void onResume() { super.onResume(); visible = true; }

    @Override
    public void onPause() { super.onPause(); visible = false; }
}
