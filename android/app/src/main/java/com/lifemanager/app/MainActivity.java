package com.lifemanager.app;

import android.os.Bundle;
import android.webkit.WebView;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    /** Whether the app is on screen: then its own pop-up reads the reminder out, so SpeakReceiver stays quiet. */
    static volatile boolean visible = false;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(SpeakAlarms.class);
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
    }

    @Override
    public void onResume() { super.onResume(); visible = true; }

    @Override
    public void onPause() { super.onPause(); visible = false; }
}
