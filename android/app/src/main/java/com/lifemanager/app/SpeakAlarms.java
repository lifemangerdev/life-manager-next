package com.lifemanager.app;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import com.getcapacitor.JSArray;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * 🗣️ Reminders read out loud when the app is closed: each one's words are handed to Android's alarm clock with it, and
 * SpeakReceiver says them with the phone's text-to-speech when it rings. set() replaces the whole list.
 */
@CapacitorPlugin(name = "SpeakAlarms")
public class SpeakAlarms extends Plugin {
    static final String PREFS = "speak_alarms";

    @PluginMethod
    public void set(PluginCall call) {
        JSArray list = call.getArray("alarms", new JSArray());
        try {
            schedule(getContext(), list.toString());
            call.resolve();
        } catch (Exception e) {
            call.reject("Could not set the spoken reminders: " + e.getMessage());
        }
    }

    /** Cancels the ones set before and sets these ({ id, at, text }); kept, so they're set again after a restart. */
    static void schedule(Context c, String json) throws JSONException {
        SharedPreferences prefs = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;
        JSONArray old = new JSONArray(prefs.getString("list", "[]"));
        for (int i = 0; i < old.length(); i++) am.cancel(intent(c, old.getJSONObject(i).optInt("id"), ""));
        JSONArray list = new JSONArray(json), kept = new JSONArray();
        long now = System.currentTimeMillis();
        for (int i = 0; i < list.length(); i++) {
            JSONObject a = list.getJSONObject(i);
            long at = a.optLong("at");
            String text = a.optString("text", "");
            if (at <= now || text.trim().isEmpty()) continue;
            PendingIntent pi = intent(c, a.optInt("id"), text);
            if (Build.VERSION.SDK_INT >= 31 && !am.canScheduleExactAlarms()) am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi);
            else am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi);
            kept.put(a);
        }
        prefs.edit().putString("list", kept.toString()).apply();
    }

    static PendingIntent intent(Context c, int id, String text) {
        Intent i = new Intent(c, SpeakReceiver.class).setAction("com.lifemanager.app.SPEAK").putExtra("text", text);
        return PendingIntent.getBroadcast(c, id, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }
}
