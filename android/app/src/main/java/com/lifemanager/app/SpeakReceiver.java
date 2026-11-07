package com.lifemanager.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.media.AudioAttributes;
import android.os.Handler;
import android.os.Looper;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import java.util.Locale;

/** Says a reminder ("Dev, Gym, starts at 9:00 AM, in 2 minutes.") when its alarm rings; after a restart, sets them again. */
public class SpeakReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        final Context c = context.getApplicationContext();
        String action = intent.getAction();
        if (Intent.ACTION_BOOT_COMPLETED.equals(action) || Intent.ACTION_MY_PACKAGE_REPLACED.equals(action)) {
            try { SpeakAlarms.schedule(c, c.getSharedPreferences(SpeakAlarms.PREFS, Context.MODE_PRIVATE).getString("list", "[]")); } catch (Exception ignored) {}
            return;
        }
        final String text = intent.getStringExtra("text");
        // on screen, the app's own pop-up says it
        if (text == null || text.trim().isEmpty() || MainActivity.visible) return;
        final PendingResult result = goAsync();
        final Handler h = new Handler(Looper.getMainLooper());
        final TextToSpeech[] tts = new TextToSpeech[1];
        final boolean[] over = { false };
        final Runnable end = () -> {
            if (over[0]) return;
            over[0] = true;
            try { if (tts[0] != null) tts[0].shutdown(); } catch (Exception ignored) {}
            result.finish();
        };
        // Android gives a woken-up receiver a few seconds
        h.postDelayed(end, 9000);
        tts[0] = new TextToSpeech(c, status -> h.post(() -> {
            TextToSpeech t = tts[0];
            if (status != TextToSpeech.SUCCESS || t == null) { end.run(); return; }
            int lang = t.setLanguage(new Locale("en", "IN"));
            if (lang == TextToSpeech.LANG_MISSING_DATA || lang == TextToSpeech.LANG_NOT_SUPPORTED) t.setLanguage(Locale.getDefault());
            // at alarm loudness, so it's heard like the alarm (even with media turned down)
            t.setAudioAttributes(new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build());
            t.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                @Override public void onStart(String id) {}
                @Override public void onDone(String id) { h.post(end); }
                @Override public void onError(String id) { h.post(end); }
            });
            // a moment after the notification's own sound
            h.postDelayed(() -> { if (!over[0]) t.speak(text, TextToSpeech.QUEUE_FLUSH, null, "reminder"); }, 1500);
        }));
    }
}
