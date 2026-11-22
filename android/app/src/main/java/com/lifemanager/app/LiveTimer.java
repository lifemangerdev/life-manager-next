package com.lifemanager.app;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * ⏱️ The running timer in the notification bar: an ongoing, silent notification with the task and a live clock (counting
 * down to the planned end, or up from the start). Tapping it opens the app. show() puts it up or updates it; clear() takes
 * it away.
 */
@CapacitorPlugin(name = "LiveTimer")
public class LiveTimer extends Plugin {
    static final String CHANNEL = "live_timer";
    static final int ID = 4242;

    @PluginMethod
    public void show(PluginCall call) {
        Context c = getContext();
        String title = call.getString("title", "Timer");
        String text = call.getString("text", "");
        long start = call.getLong("start", System.currentTimeMillis());
        long end = call.getLong("end", 0L);
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm.getNotificationChannel(CHANNEL) == null) {
            NotificationChannel ch = new NotificationChannel(CHANNEL, "Running timer", NotificationManager.IMPORTANCE_LOW);
            ch.setDescription("The timer that's running, with its time");
            ch.setShowBadge(false);
            ch.setSound(null, null);
            ch.enableVibration(false);
            nm.createNotificationChannel(ch);
        }
        Intent open = new Intent(c, MainActivity.class);
        open.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent tap = PendingIntent.getActivity(c, ID, open, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        boolean down = end > System.currentTimeMillis();
        NotificationCompat.Builder b = new NotificationCompat.Builder(c, CHANNEL)
            .setSmallIcon(R.drawable.ic_stat_timer)
            .setContentTitle(title)
            .setContentText(text)
            .setSubText(down ? "Time left" : "Running")
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setSilent(true)
            .setShowWhen(true)
            .setUsesChronometer(true)
            .setChronometerCountDown(down)
            .setWhen(down ? end : start)
            .setCategory(NotificationCompat.CATEGORY_STOPWATCH)
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setContentIntent(tap);
        try {
            NotificationManagerCompat.from(c).notify(ID, b.build());
            call.resolve();
        } catch (SecurityException e) {
            call.reject("no-permission");
        }
    }

    @PluginMethod
    public void clear(PluginCall call) {
        NotificationManagerCompat.from(getContext()).cancel(ID);
        call.resolve();
    }
}
