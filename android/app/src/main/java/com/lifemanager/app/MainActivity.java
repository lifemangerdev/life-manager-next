package com.lifemanager.app;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    /** Whether the app is on screen: then its own pop-up reads the reminder out, so SpeakReceiver stays quiet. */
    static volatile boolean visible = false;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(SpeakAlarms.class);
        super.onCreate(savedInstanceState);
    }

    @Override
    public void onResume() { super.onResume(); visible = true; }

    @Override
    public void onPause() { super.onPause(); visible = false; }
}
