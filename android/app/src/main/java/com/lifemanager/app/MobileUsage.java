package com.lifemanager.app;

import android.app.AppOpsManager;
import android.app.usage.UsageEvents;
import android.app.usage.UsageStatsManager;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Process;
import android.provider.Settings;
import android.webkit.WebView;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import java.util.Calendar;
import java.util.Collections;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.Executors;
import java.util.concurrent.ExecutorService;

final class MobileUsage {
    private static final ExecutorService worker = Executors.newSingleThreadExecutor();

    static void attach(MainActivity activity, WebView web) {
        if (!WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) return;
        // Keep app usage on an origin-scoped channel even when Capacitor uses its legacy bridge.
        WebViewCompat.addWebMessageListener(web, "lifeManagerMobileUsage",
            Collections.singleton("https://life-manager-next.vercel.app"),
            (view, message, origin, mainFrame, reply) -> {
                if (!mainFrame) return;
                String request = message.getData();
                if ("settings".equals(request)) {
                    try {
                        activity.startActivity(new Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS));
                    } catch (RuntimeException error) {
                        reply.postMessage(new JSObject().put("status", "settings-error").toString());
                    }
                    return;
                }
                if (!"today".equals(request) && !"yesterday".equals(request)) return;
                worker.execute(() -> {
                    JSObject response;
                    try {
                        response = read(activity, "yesterday".equals(request));
                    } catch (RuntimeException error) {
                        response = new JSObject().put("status", "error");
                    }
                    String data = response.put("period", request).toString();
                    web.post(() -> reply.postMessage(data));
                });
            });
    }

    @SuppressWarnings("deprecation")
    private static JSObject read(MainActivity activity, boolean yesterday) {
        AppOpsManager ops = activity.getSystemService(AppOpsManager.class);
        if (ops.checkOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(),
                activity.getPackageName()) != AppOpsManager.MODE_ALLOWED) {
            return new JSObject().put("status", "permission");
        }

        long now = System.currentTimeMillis();
        Calendar midnight = Calendar.getInstance();
        midnight.setTimeInMillis(now);
        midnight.set(Calendar.HOUR_OF_DAY, 0);
        midnight.set(Calendar.MINUTE, 0);
        midnight.set(Calendar.SECOND, 0);
        midnight.set(Calendar.MILLISECOND, 0);
        long end = yesterday ? midnight.getTimeInMillis() : now;
        if (yesterday) midnight.add(Calendar.DATE, -1);
        long start = midnight.getTimeInMillis();
        // Read the preceding day to recover activities already open at midnight.
        midnight.add(Calendar.DATE, -1);
        UsageStatsManager stats = activity.getSystemService(UsageStatsManager.class);
        UsageEvents events = stats.queryEvents(midnight.getTimeInMillis(), end);
        if (events == null) return new JSObject().put("status", "error");

        Map<String, Set<String>> foreground = new HashMap<>();
        Map<String, Long> totals = new HashMap<>();
        boolean interactive = true;
        boolean locked = false;
        long previous = start;
        UsageEvents.Event event = new UsageEvents.Event();
        while (events.hasNextEvent() && events.getNextEvent(event)) {
            long time = Math.max(start, Math.min(end, event.getTimeStamp()));
            if (interactive && !locked) accumulate(totals, foreground.keySet(), time - previous);
            previous = time;
            String name = event.getPackageName();
            switch (event.getEventType()) {
                case UsageEvents.Event.ACTIVITY_RESUMED:
                    if (name != null) foreground.computeIfAbsent(name, ignored -> new HashSet<>()).add(event.getClassName());
                    break;
                case UsageEvents.Event.ACTIVITY_PAUSED:
                case UsageEvents.Event.ACTIVITY_STOPPED:
                    Set<String> activities = foreground.get(name);
                    if (activities != null) {
                        activities.remove(event.getClassName());
                        if (activities.isEmpty()) foreground.remove(name);
                    }
                    break;
                case UsageEvents.Event.SCREEN_NON_INTERACTIVE: interactive = false; break;
                case UsageEvents.Event.SCREEN_INTERACTIVE: interactive = true; break;
                case UsageEvents.Event.KEYGUARD_SHOWN: locked = true; break;
                case UsageEvents.Event.KEYGUARD_HIDDEN: locked = false; break;
                case UsageEvents.Event.DEVICE_SHUTDOWN:
                case UsageEvents.Event.DEVICE_STARTUP: foreground.clear(); break;
                default: break;
            }
        }
        if (interactive && !locked) accumulate(totals, foreground.keySet(), end - previous);

        PackageManager packages = activity.getPackageManager();
        JSArray apps = new JSArray();
        totals.entrySet().stream()
            .sorted(Map.Entry.<String, Long>comparingByValue().reversed().thenComparing(Map.Entry.comparingByKey()))
            .forEach(entry -> {
                String name = entry.getKey();
                CharSequence label = name;
                try {
                    label = packages.getApplicationLabel(packages.getApplicationInfo(name, 0));
                } catch (PackageManager.NameNotFoundException ignored) {
                    // Usage may include a removed app or a package outside launcher visibility.
                }
                apps.put(new JSObject().put("id", name).put("label", label.toString()).put("ms", entry.getValue()));
            });
        return new JSObject().put("status", "ready").put("apps", apps);
    }

    private static void accumulate(Map<String, Long> totals, Set<String> packages, long elapsed) {
        if (elapsed <= 0) return;
        for (String name : packages) totals.merge(name, elapsed, Long::sum);
    }
}
