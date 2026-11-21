package com.lifemanager.app;

import android.app.NotificationManager;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.provider.Settings;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * 🔕 Do Not Disturb while you meditate: on() turns it on (Priority only, with your own DND exceptions) and remembers the
 * mode the phone was in; off() puts that mode back, but only if it's still the DND this app turned on (one you changed
 * yourself meanwhile is left as it is). Needs "Do Not Disturb access" for the app (request() opens that screen).
 */
@CapacitorPlugin(name = "Dnd")
public class Dnd extends Plugin {
    static final String PREFS = "dnd", WAS = "was", SET = "set";

    private NotificationManager nm() { return (NotificationManager) getContext().getSystemService(Context.NOTIFICATION_SERVICE); }

    @PluginMethod
    public void status(PluginCall call) {
        JSObject r = new JSObject();
        r.put("granted", nm().isNotificationPolicyAccessGranted());
        r.put("filter", nm().getCurrentInterruptionFilter());
        call.resolve(r);
    }

    @PluginMethod
    public void request(PluginCall call) {
        Intent i = new Intent(Settings.ACTION_NOTIFICATION_POLICY_ACCESS_SETTINGS);
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        getContext().startActivity(i);
        call.resolve();
    }

    @PluginMethod
    public void on(PluginCall call) {
        NotificationManager n = nm();
        if (!n.isNotificationPolicyAccessGranted()) { call.reject("no-access"); return; }
        SharedPreferences p = getContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        int cur = n.getCurrentInterruptionFilter();
        // already in DND (yours, or ours from before): nothing to change, and nothing of yours to put back later
        if (!p.getBoolean(SET, false)) {
            if (cur != NotificationManager.INTERRUPTION_FILTER_ALL) { call.resolve(); return; }
            p.edit().putInt(WAS, cur).putBoolean(SET, true).apply();
        }
        n.setInterruptionFilter(NotificationManager.INTERRUPTION_FILTER_PRIORITY);
        call.resolve();
    }

    @PluginMethod
    public void off(PluginCall call) {
        NotificationManager n = nm();
        SharedPreferences p = getContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        if (p.getBoolean(SET, false)) {
            if (n.isNotificationPolicyAccessGranted() && n.getCurrentInterruptionFilter() == NotificationManager.INTERRUPTION_FILTER_PRIORITY)
                n.setInterruptionFilter(p.getInt(WAS, NotificationManager.INTERRUPTION_FILTER_ALL));
            p.edit().remove(SET).remove(WAS).apply();
        }
        call.resolve();
    }
}
