package app.bloody;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.ServiceInfo;
import android.net.ConnectivityManager;
import android.net.Network;
import android.os.Build;
import android.os.IBinder;
import android.os.PowerManager;
import android.os.SystemClock;
import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.nio.charset.StandardCharsets;
import org.json.JSONObject;

/**
 * Stays connected to the server while the app is closed, if the person wants that, and tells when the assistant asks or has
 * answered. The words come from the server and say nothing of the chat. Nobody else carries them, and nothing can be answered
 * from a notification: a tap opens the app.
 */
public final class Calls extends Service {
    private static final String LINE = "line", RINGS = "rings", ON = "calls", TOLD = "told";
    private static final int STANDING = 1, RING = 2;
    /** The server says something every two minutes. Without two of those the line is dead, whatever Android thinks. */
    private static final int QUIET = 290000;
    private static final long CHECK = 15 * 60000L, SHORT = 2000, LONG = 300000;

    private static Calls running;

    /** What the server said and nobody was told of yet: the chat was on the screen, or Android shows nothing right now. */
    private static final class Ring {
        final String mark, text; final Wire.Pass with; final long at = SystemClock.elapsedRealtime();
        Ring(String mark, String text, Wire.Pass with) { this.mark = mark; this.text = text; this.with = with; }
    }
    private static Ring waits;
    /** When the notification came that may stand there: 1 if that was before the app started, 0 if there is none. */
    private static long rang = 1;

    private final Object lock = new Object();
    private boolean over, hurry;
    /** Counts the networks, so that a line that began on one from before is seen as that. */
    private int net;
    private HttpURLConnection open;
    private long heard;
    private Network on;
    private String stands = "";
    private PowerManager.WakeLock awake;
    private final ConnectivityManager.NetworkCallback nets = new ConnectivityManager.NetworkCallback() {
        @Override public void onAvailable(Network now) {
            synchronized (lock) {
                if (now.equals(on)) return;
                on = now;
                net++;
                stayAwake();
                // What is open went over the network from before, also if that one is gone for a while already.
                if (open == null) { hurry = true; lock.notifyAll(); } else renew();
            }
        }
        @Override public void onLost(Network gone) { synchronized (lock) { if (gone.equals(on)) on = null; } }
    };

    // ---------- For the app

    static boolean wanted(Context at) { return Wire.kept(at).getBoolean(ON, false); }

    static void want(Context at, boolean on) {
        // Together with `tell`, so that nothing rings after this.
        synchronized (Calls.class) {
            Wire.kept(at).edit().putBoolean(ON, on).commit();
            if (on) { start(at); return; }
            waits = null;
            at.stopService(new Intent(at, Calls.class));
            seen(at);
        }
    }

    /** Android refuses some of these while the app is closed. Then it goes on the next time that the person opens it. */
    static void start(Context at) {
        if (!wanted(at) || !Wire.paired(at)) return;
        try { at.startForegroundService(new Intent(at, Calls.class)); } catch (RuntimeException e) { /* Not now. */ }
    }

    /** The chat is on the screen the way that it stood after `since`. Only that shows what rang before, and not the chat from an hour ago. */
    static void saw(Context at, long since) {
        synchronized (Calls.class) {
            if (waits != null) {
                if (waits.at > since) return;
                if (Wire.current(at, waits.with)) Wire.kept(at).edit().putString(TOLD, waits.mark).commit();
                waits = null;
            }
            if (rang != 0 && rang <= since) seen(at);
        }
    }

    /** The chat went away before the person can have seen it there, or Android shows notifications again. */
    static void again(Context at) {
        synchronized (Calls.class) {
            if (waits == null || Wire.chatShown() || !wanted(at) || !allowed(at)) return;
            Ring one = waits;
            waits = null;
            if (Wire.current(at, one.with)) tell(at, one);
        }
    }

    private static void tell(Context at, Ring one) {
        if (one.text.isEmpty()) return;
        ring(at, one.text.length() > 120 ? one.text.substring(0, 120) : one.text);
        Wire.kept(at).edit().putString(TOLD, one.mark).commit();
    }

    static void seen(Context at) {
        synchronized (Calls.class) { rang = 0; at.getSystemService(NotificationManager.class).cancel(RING); }
    }

    /** Android can hide all of the app, or only what rings. */
    static boolean allowed(Context at) {
        NotificationManager to = at.getSystemService(NotificationManager.class);
        NotificationChannel rings = to.getNotificationChannel(RINGS);
        return to.areNotificationsEnabled() && (rings == null || rings.getImportance() != NotificationManager.IMPORTANCE_NONE);
    }
    static boolean held(Context at) { return !at.getSystemService(PowerManager.class).isIgnoringBatteryOptimizations(at.getPackageName()); }

    /** The alarm: a phone that slept does not notice by itself that a line is dead. */
    static void check(Context at) {
        Calls now;
        synchronized (Calls.class) { now = running; }
        if (now == null) { start(at); return; }
        now.arm();
        synchronized (now.lock) {
            now.stayAwake();
            if (now.open == null) { now.hurry = true; now.lock.notifyAll(); }
            else if (SystemClock.elapsedRealtime() - now.heard > QUIET) now.renew();
        }
    }

    // ---------- The service

    @Override public IBinder onBind(Intent intent) { return null; }

    @Override
    public void onCreate() {
        super.onCreate();
        NotificationManager to = getSystemService(NotificationManager.class);
        NotificationChannel line = new NotificationChannel(LINE, "Connection to your server", NotificationManager.IMPORTANCE_MIN);
        line.setShowBadge(false);
        to.createNotificationChannel(line);
        to.createNotificationChannel(new NotificationChannel(RINGS, "Your assistant", NotificationManager.IMPORTANCE_HIGH));
        awake = getSystemService(PowerManager.class).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "bloody:calls");
        awake.setReferenceCounted(false);
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int id) {
        try {
            // Also whenever somebody opens the app, and then the line may be there for a long time.
            String now;
            synchronized (lock) { now = stands; }
            Notification stand = standing(now.isEmpty() ? "Connects to your server" : now);
            if (Build.VERSION.SDK_INT >= 34) startForeground(STANDING, stand, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE); else startForeground(STANDING, stand);
        } catch (RuntimeException e) { stopSelf(); return START_NOT_STICKY; }
        if (!wanted(this) || !Wire.paired(this)) { stopSelf(); return START_NOT_STICKY; }
        synchronized (Calls.class) {
            if (running == this) return START_STICKY;
            running = this;
        }
        arm();
        getSystemService(ConnectivityManager.class).registerDefaultNetworkCallback(nets);
        new Thread(this::stay, "calls").start();
        return START_STICKY;
    }

    @Override
    public void onDestroy() {
        boolean mine;
        synchronized (Calls.class) { mine = running == this; if (mine) running = null; }
        if (mine) {
            getSystemService(ConnectivityManager.class).unregisterNetworkCallback(nets);
            getSystemService(AlarmManager.class).cancel(alarm());
        }
        synchronized (lock) { over = true; renew(); }
        if (awake.isHeld()) awake.release();
        super.onDestroy();
    }

    private void stay() {
        long rest = SHORT;
        for (;;) {
            // Without a server there is nothing to try again.
            synchronized (Calls.class) { if (!Wire.paired(this)) { stopSelf(); return; } }
            long began = SystemClock.elapsedRealtime();
            String why;
            try { why = listen(); } catch (Exception e) { why = "No connection to your server"; }
            synchronized (lock) {
                open = null;
                if (over) return;
                show(why);
                if (SystemClock.elapsedRealtime() - began > 60000) rest = SHORT;
                try { if (!hurry) lock.wait(rest); } catch (InterruptedException e) { return; }
                if (over) return;
                rest = hurry ? SHORT : Math.min(rest * 2, LONG);
                hurry = false;
            }
        }
    }

    /** One line, from its beginning to its end. Returns why it ended. */
    private String listen() throws Exception {
        Wire.Pass with = Wire.pass(this);
        if (with == null) throw new java.io.IOException("not connected");
        int began;
        synchronized (lock) { began = net; }
        HttpURLConnection to = Wire.watch(with, QUIET);
        try {
            synchronized (lock) { if (over) return ""; if (began != net) { hurry = true; return ""; } open = to; heard = SystemClock.elapsedRealtime(); }
            int status = to.getResponseCode();
            if (status == 401) { Wire.forgotten(this, with); return "No connection to your server"; }
            if (status == 404) return "Your server needs a newer Bloody for this";
            if (status != 200) return "No connection to your server";
            show("Connected to your server");
            BufferedReader from = new BufferedReader(new InputStreamReader(to.getInputStream(), StandardCharsets.UTF_8), 4096);
            for (String line; (line = from.readLine()) != null;) {
                synchronized (lock) { heard = SystemClock.elapsedRealtime(); if (over) return ""; }
                if (line.startsWith("data: ")) { stayAwake(); tell(new JSONObject(line.substring(6)), with); }
            }
            return "No connection to your server";
        } finally { to.disconnect(); }
    }

    /** A mark counts as told only if the person saw the chat or Android showed the notification. */
    private void tell(JSONObject one, Wire.Pass with) {
        String mark = one.optString("mark"), text = one.optString("text");
        synchronized (Calls.class) {
            synchronized (lock) { if (over) return; }
            if (!wanted(this) || !Wire.current(this, with)) return;
            SharedPreferences kept = Wire.kept(this);
            waits = null;
            if (mark.isEmpty()) { kept.edit().remove(TOLD).commit(); seen(this); return; }
            if (mark.equals(kept.getString(TOLD, ""))) return;
            Ring now = new Ring(mark, text, with);
            if (Wire.chatShown() || !allowed(this)) waits = now; else tell(this, now);
        }
    }

    /** The server does not know this phone any more. Whoever counts on being told has to hear of that, unless the app says it. */
    static void cast(Context at) {
        synchronized (Calls.class) {
            waits = null;
            if (!wanted(at)) return;
            at.stopService(new Intent(at, Calls.class));
            if (Wire.onScreen()) seen(at); else ring(at, "This phone is not connected to your server any more");
        }
    }

    private static void ring(Context at, String text) {
        Notification.Builder quiet = new Notification.Builder(at, RINGS).setSmallIcon(R.drawable.note).setContentTitle("Bloody");
        Notification one = new Notification.Builder(at, RINGS).setSmallIcon(R.drawable.note).setContentTitle(text).setContentIntent(page(at)).setAutoCancel(true)
            .setCategory(Notification.CATEGORY_MESSAGE).setVisibility(Notification.VISIBILITY_PRIVATE).setPublicVersion(quiet.build()).build();
        rang = SystemClock.elapsedRealtime();
        at.getSystemService(NotificationManager.class).notify(RING, one);
    }

    private Notification standing(String text) {
        return new Notification.Builder(this, LINE).setSmallIcon(R.drawable.note).setContentTitle(text).setContentIntent(page(this)).setOngoing(true).setShowWhen(false)
            .setCategory(Notification.CATEGORY_SERVICE).setVisibility(Notification.VISIBILITY_SECRET).build();
    }

    private void show(String text) {
        synchronized (lock) {
            if (over || text.isEmpty()) return;
            stands = text;
            getSystemService(NotificationManager.class).notify(STANDING, standing(text));
        }
    }

    /** A notification is about the chat, so that is what it opens. */
    static final String CHAT = "app.bloody.CHAT";
    private static PendingIntent page(Context at) {
        Intent to = new Intent(at, Main.class).setAction(CHAT).setFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        return PendingIntent.getActivity(at, 0, to, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    private PendingIntent alarm() { return PendingIntent.getBroadcast(this, 0, new Intent(this, Woke.class).setAction(Woke.CHECK), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT); }
    private void arm() { getSystemService(AlarmManager.class).setAndAllowWhileIdle(AlarmManager.ELAPSED_REALTIME_WAKEUP, SystemClock.elapsedRealtime() + CHECK, alarm()); }

    /** Long enough for one try, so that the phone does not fall asleep in the middle of it. */
    private void stayAwake() { awake.acquire(20000); }

    /** Ends the line that is open, and the next one begins at once. The caller holds the lock. */
    private void renew() {
        HttpURLConnection old = open;
        open = null;
        hurry = true;
        lock.notifyAll();
        // Closing it is talk with the network, which Android forbids on the thread of the app.
        if (old != null) new Thread(old::disconnect, "calls-end").start();
    }
}
