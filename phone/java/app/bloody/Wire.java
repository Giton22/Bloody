package app.bloody;

import android.content.Context;
import android.content.SharedPreferences;
import android.os.Build;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import java.util.List;
import java.util.TimeZone;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.ScheduledFuture;
import java.util.concurrent.TimeUnit;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;
import org.bloodlang.ui.BloodView;
import org.json.JSONObject;

/** The line to the server, and the key for it. What to ask and what the answers mean is up to Blood. */
final class Wire {
    // The codes that phone/state.blood knows.
    private static final int HELLO = 1, SAID = 2, PAIRED = 3, TROUBLE = 4, TENDED = 5, UNTENDED = 6, SHARED = 7, UNSEEN = 8, HEARD = 9, MISSED = 10, SEEN = 11, NOTICE = 12, FILED = 13, PHONE = 14, EAR = 15, SETTINGS = 16, HOME = 17, CHOSEN = 18, RETRIED = 19, UNCHOSEN = 20, KNOWN = 21, THUMB = 22, LOUD = 23, RESTS = 24, CALLED = 25, POCKET = 26, OLD = 27, FOUND = 28, EXTRA = 29, EXTRA_SAID = 30, FORMED = 31, UNFORMED = 32, DID = 33, DID_NOT = 34;
    private static final String COOKIE = "__Host-bloody";
    private static final int MOST = 8 << 20;

    private static final ScheduledExecutorService line = Executors.newSingleThreadScheduledExecutor();
    private static Main owner;
    private static BloodView view;
    private static SharedPreferences kept;
    private static boolean dark, shown, chat, called;
    private static Context app;
    private static String shared = "";
    private static ScheduledFuture<?> look;

    private Wire() {}

    static synchronized void open(Main main, BloodView to, boolean isDark) {
        owner = main;
        view = to;
        dark = isDark;
        chat = false;
        Clips.open(main);
        kept(main);
    }

    /** Also without the page: the service that stays connected starts by itself after the phone did. */
    static synchronized SharedPreferences kept(Context at) {
        if (kept == null) { app = at.getApplicationContext(); kept = app.getSharedPreferences("server", Context.MODE_PRIVATE); }
        return kept;
    }
    static synchronized boolean onScreen() { return shown; }
    /** The chat itself is in front of the person, and not another page of the app. Blood says so. */
    static synchronized boolean chatShown() { return shown && chat; }

    /** One time of being connected. `sealed` is another one each time, so an answer from before never counts for what came after. */
    static final class Pass {
        final String address, sealed, key;
        Pass(String address, String sealed, String key) { this.address = address; this.sealed = sealed; this.key = key; }
    }
    static synchronized Pass pass(Context at) {
        kept(at);
        String address = kept.getString("address", ""), sealed = kept.getString("key", ""), key = key();
        return address.isEmpty() || key.isEmpty() ? null : new Pass(address, sealed, key);
    }
    static boolean paired(Context at) { return !kept(at).getString("key", "").isEmpty(); }
    static synchronized boolean current(Context at, Pass with) { return with.sealed.equals(kept(at).getString("key", "")); }

    /** A line that the server keeps open. */
    static HttpURLConnection watch(Pass with, int patience) throws IOException { return post(with.address, "/api/link/watch", with.key, "{}", patience); }

    /** The server does not know this key any more. If there is another one by now, that one stays. */
    static void forgotten(Context at, Pass with) {
        // Together with what the service does about it, so that this never stops the line of the next pairing.
        synchronized (Calls.class) {
            synchronized (Wire.class) {
                if (!current(at, with)) return;
                kept.edit().remove("key").commit();
                tell(PAIRED, "");
            }
            Calls.cast(at);
        }
    }

    /** What is on the screen changed. Nobody listens behind a page that has no button to stop it. */
    private static synchronized void sight(boolean on) {
        chat = on;
        if (view != null && !on) { view.post(Ear::leave); line.execute(() -> Calls.again(app)); }
    }

    /** What Android allows and what the person switched on. */
    private static JSONObject phone(JSONObject say) throws org.json.JSONException {
        boolean on = Calls.wanted(owner);
        return say.put("calls", on).put("held", Calls.held(owner)).put("denied", (on || Main.refused) && !Calls.allowed(owner)).put("hears", Ear.there(owner));
    }
    static synchronized void phone() {
        if (owner == null) return;
        try { tell(PHONE, phone(new JSONObject()).toString()); } catch (org.json.JSONException e) { throw new IllegalStateException(e); }
    }

    /** The person may come from a page of Android where they let notifications through again. */
    static void back() { line.execute(() -> Calls.again(app)); }

    /** What the microphone heard: `said` so far while it is on, and in the end all of it. */
    static void heard(boolean on, String said, String why) {
        try { tell(EAR, new JSONObject().put("on", on).put("said", said).put("why", why).toString()); } catch (org.json.JSONException e) { throw new IllegalStateException(e); }
    }

    /** How loud it is, from 0 to 10. */
    static void loud(int now) { tell(LOUD, String.valueOf(now)); }

    static void notice(String why) { tell(NOTICE, why); }

    /** A small picture of a file, as its ID and its pixels. */
    static synchronized void thumb(byte[] what) { if (view != null) view.postEvent(THUMB, what); }

    /** A picture for the screen, with its mark and its size in front, and what else there is to say about one. */
    static synchronized void extra(BloodView from, byte[] what) { if (view != null && from == view) view.postEvent(EXTRA, what); }
    static void extra(BloodView from, String said) { answer(from, EXTRA_SAID, said); }
    /** The page that asked, if it is still in front of the person. */
    static synchronized Main page(BloodView from) { return shown && from == view ? owner : null; }

    /** What the server has for an ID. Only a good answer comes back. */
    static HttpURLConnection extra(Context at, String body) throws IOException {
        Pass with = pass(at);
        if (with == null) throw new Clips.Refused("This phone is not connected to a server");
        HttpURLConnection to = post(with.address, "/api/link/extra", with.key, body, 60000);
        int status = to.getResponseCode();
        if (status == 200) return to;
        if (status == 401) forgotten(at, with);
        throw new Clips.Refused(problem(to));
    }

    // ---------- What was typed and not sent, for when the app is closed. Android itself forgets it then.

    private static java.io.File draft() { return new java.io.File(app.getFilesDir(), "draft"); }
    private static void keep(String text) {
        java.io.File to = draft(), fresh = new java.io.File(app.getFilesDir(), "draft.new");
        if (text.isEmpty()) { to.delete(); return; }
        try (java.io.OutputStream out = new java.io.FileOutputStream(fresh)) { out.write(text.getBytes(StandardCharsets.UTF_8)); } catch (IOException e) { return; }
        fresh.renameTo(to);
    }
    private static String kept() {
        java.io.File from = draft();
        if (!from.isFile()) return "";
        try (InputStream in = new java.io.FileInputStream(from)) { return new String(read(in), StandardCharsets.UTF_8); } catch (IOException e) { return ""; }
    }

    static synchronized void close(Main main) {
        if (owner != main) return;
        owner = null;
        view = null;
        if (look != null) look.cancel(false);
    }

    static synchronized void look(boolean isDark) {
        if (dark == isDark) return;
        dark = isDark;
        if (shown && view != null) view.post(Wire::hello);
    }

    /** Nothing asks the server while nobody looks at the app. */
    static synchronized void shown(boolean now) {
        shown = now;
        if (look != null) look.cancel(false);
        look = null;
        if (!now) { Ear.leave(); if (view != null) view.postEvent(RESTS, new byte[0]); line.execute(() -> Calls.again(app)); return; }
        view.post(Wire::hello);
        // The page to connect says itself that this phone is not connected any more.
        line.execute(() -> { if (!paired(app)) Calls.seen(app); });
        Calls.start(owner);
    }

    private static synchronized void hello() {
        if (view == null) return;
        long now = System.currentTimeMillis();
        try {
            JSONObject say = phone(new JSONObject()).put("address", key().isEmpty() ? "" : kept.getString("address", "")).put("now_ms", now)
                .put("zone_ms", TimeZone.getDefault().getOffset(now)).put("dark", dark).put("draft", kept());
            // A view that is not on the screen yet takes no event.
            if (!view.postEvent(HELLO, say.toString().getBytes(StandardCharsets.UTF_8))) { view.postDelayed(Wire::hello, 30); return; }
            // The event only waits in line, so the draft stays until Blood writes another one or none.
            if (!shared.isEmpty() && view.postEvent(SHARED, shared.getBytes(StandardCharsets.UTF_8))) shared = "";
            if (called && view.postEvent(CALLED, new byte[0])) called = false;
            Clips.tell(one -> view.postEvent(FILED, one.getBytes(StandardCharsets.UTF_8)));
        } catch (Exception e) { throw new IllegalStateException(e); }
    }

    /** Text from another app. It waits until the app is on the screen, and then it only stands in the field. */
    static synchronized void share(String text) {
        String some = text.length() > 20000 ? text.substring(0, 20000) : text;
        shared = shared.isEmpty() ? some : shared + "\n" + some;
        if (shown && view != null) view.post(Wire::hello);
    }

    /** The person pressed a notification. */
    static synchronized void called() { called = true; if (shown && view != null) view.post(Wire::hello); }

    /** There is a file to tell Blood of. */
    static synchronized void filed() { if (shown && view != null) view.post(Wire::hello); }

    /** Opens a page in the browser. Nothing else than a page can be opened. */
    private static synchronized void browse(String address) {
        android.net.Uri page = android.net.Uri.parse(address);
        if (owner == null || !"https".equals(page.getScheme())) return;
        try { owner.startActivity(new android.content.Intent(android.content.Intent.ACTION_VIEW, page).addCategory(android.content.Intent.CATEGORY_BROWSABLE)); }
        catch (android.content.ActivityNotFoundException e) { tell(NOTICE, "There is no browser on this phone"); }
    }

    /** Puts words on the clipboard. Android itself shows what was copied. */
    private static synchronized void copy(String text) {
        if (owner != null) owner.getSystemService(android.content.ClipboardManager.class).setPrimaryClip(android.content.ClipData.newPlainText("Bloody", text));
    }

    /** Called by Blood on the thread of the view. */
    static void ask(byte[] text) {
        try {
            JSONObject ask = new JSONObject(new String(text, StandardCharsets.UTF_8));
            if (ask.optString("what").equals("took")) { Clips.took(ask.optString("body")); return; }
            // At once, because Blood says which files it still needs, and a later one is not in that list.
            if (ask.optString("what").equals("keep")) { Clips.keep(new org.json.JSONArray(ask.optString("body"))); return; }
            if (ask.optString("what").equals("thumb")) { Clips.thumb(ask.optString("body")); return; }
            if (ask.optString("what").equals("extra")) { BloodView by; synchronized (Wire.class) { by = view; } Extras.take(app, by, new JSONObject(ask.optString("body"))); return; }
            if (ask.optString("what").equals("draft")) { keep(ask.optString("body")); return; }
            if (ask.optString("what").equals("sight")) { sight(ask.optString("body").equals("on")); return; }
            // These need the page, and Android wants them on its thread.
            if (List.of("calls", "ear", "pick").contains(ask.optString("what"))) { Main at = owner; if (at != null) at.runOnUiThread(() -> at.press(ask.optString("what"), ask.optString("body"))); return; }
            long wait = ask.optLong("wait_ms");
            BloodView from;
            synchronized (Wire.class) {
                from = view;
                // Of the looks only the last one counts. An order is never dropped.
                if (wait > 0) {
                    if (look != null) look.cancel(false);
                    look = shown ? line.schedule(() -> carry(ask, from), wait, TimeUnit.MILLISECONDS) : null;
                    return;
                }
            }
            line.execute(() -> carry(ask, from));
        } catch (Exception e) { tell(TROUBLE, "Something went wrong in the app"); }
    }

    private static final List<String> MODELS = java.util.Arrays.asList("settings", "home", "list", "choose", "retry", "save");
    private static final List<String> FORMS = java.util.Arrays.asList("change", "soul", "make");
    private static final List<String> SMALL = java.util.Arrays.asList("job", "news", "undo", "redo");

    /** `from` is the view that asks. One that took its place knows nothing of the order, and would take the answer for its own. */
    private static void carry(JSONObject ask, BloodView from) {
        // Each order has an answer of its own, so that a look in between does not count as one.
        String what = ask.optString("what");
        int bad = what.equals("code") ? UNTENDED : what.equals("changes") ? UNSEEN : what.equals("chat") ? MISSED : what.equals("web") ? NOTICE : MODELS.contains(what) ? UNCHOSEN : FORMS.contains(what) ? UNFORMED : SMALL.contains(what) ? DID_NOT : TROUBLE;
        try {
            switch (what) {
                case "pair": pair(ask.optString("address"), ask.optString("code")); break;
                case "look": order(from, talk(ask.optString("body")), ask.optString("body"), SAID, bad); break;
                case "chat": order(from, talk(ask.optString("body")), with_files(ask.optString("body")), HEARD, bad); break;
                case "pocket": order(from, "/api/link/pocket", ask.optString("body"), POCKET, bad); break;
                // The search of the server goes on by itself, and this asks how far it is.
                case "seek": order(from, "/api/do/search", ask.optString("body"), 0, bad); order(from, "/api/found", null, FOUND, bad); break;
                case "found": order(from, "/api/found", null, FOUND, bad); break;
                case "changes": order(from, "/api/do/code", ask.optString("body"), SEEN, bad); break;
                case "code": order(from, "/api/do/code", ask.optString("body"), TENDED, bad); break;
                case "settings": order(from, "/api/settings", null, SETTINGS, bad); break;
                case "home": order(from, "/api/home", null, HOME, bad); break;
                // Nobody waits for it, so nothing is said if it does not come.
                case "know": order(from, "/api/home", null, KNOWN, 0); break;
                case "save": order(from, "/api/do/change-bot", ask.optString("body"), CHOSEN, bad); break;
                case "change": order(from, "/api/do/change-bot", ask.optString("body"), FORMED, bad); break;
                case "soul": order(from, "/api/do/change-soul", ask.optString("body"), FORMED, bad); break;
                case "make": order(from, "/api/do/make-bot", ask.optString("body"), FORMED, bad); break;
                case "job": order(from, "/api/do/let-job", ask.optString("body"), DID, bad); break;
                case "news": order(from, "/api/do/set", ask.optString("body"), DID, bad); break;
                case "undo": case "redo": order(from, "/api/do/" + what, ask.optString("body"), DID, bad); break;
                // Its list shows up on the page, also why there is none.
                case "list": order(from, "/api/do/look", ask.optString("body"), 0, 0); break;
                case "choose": order(from, "/api/do/choose-model", ask.optString("body"), CHOSEN, bad); break;
                case "retry": order(from, "/api/do/retry", ask.optString("body"), RETRIED, bad); break;
                case "web": browse(ask.optString("body")); break;
                case "copy": copy(ask.optString("body")); break;
                case "leave": leave(); break;
            }
        } catch (java.net.SocketTimeoutException e) { answer(from, bad, bad == UNTENDED ? "Your server did not answer. Look whether it got through before you try again" : "No connection to your server"); }
        catch (Clips.Refused e) { answer(from, bad, e.getMessage()); }
        catch (IOException e) { answer(from, bad, "No connection to your server"); }
        catch (Exception e) { answer(from, bad, "Something went wrong in the app"); }
    }

    private static void leave() {
        Main at;
        synchronized (Wire.class) { at = owner; }
        if (at != null) Calls.want(at, false);
        synchronized (Wire.class) { kept.edit().clear().commit(); draft().delete(); }
        Extras.clear(app, true);
        phone();
    }

    private static void pair(String address, String code) throws Exception {
        String name = Build.MODEL;
        HttpURLConnection to = post(address, "/api/pair", "", new JSONObject().put("code", code).put("name", name).toString());
        try {
            if (to.getResponseCode() != 200) { tell(TROUBLE, problem(to)); return; }
            String found = "";
            List<String> cookies = to.getHeaderFields().get("Set-Cookie");
            if (cookies != null) for (String one : cookies) if (one.startsWith(COOKIE + "=")) found = one.substring(COOKIE.length() + 1).split(";")[0];
            if (found.isEmpty()) { tell(TROUBLE, "This is not a Bloody server"); return; }
            String sealed = seal(found);
            synchronized (Calls.class) {
                synchronized (Wire.class) { kept.edit().putString("address", address).putString("key", sealed).commit(); }
                tell(PAIRED, address);
                Calls.start(app);
            }
        } finally { to.disconnect(); }
    }

    /** The chat has a way of its own, which every server knows. Other sessions came later. */
    private static String talk(String body) throws org.json.JSONException { return new JSONObject(body).optString("session").isEmpty() ? "/api/link/chat" : "/api/link/talk"; }

    private static void order(BloodView from, String path, String body, int good, int bad) throws Exception {
        Pass with = pass(app);
        if (with == null) { answer(from, bad, "This phone is not connected to a server"); return; }
        long since = android.os.SystemClock.elapsedRealtime();
        // Without a body it only reads a page.
        HttpURLConnection to = body == null ? open(with.address, path, with.key, "application/json", 20000) : post(with.address, path, with.key, body);
        if (body == null) { to.setDoOutput(false); to.setRequestMethod("GET"); }
        int status = to.getResponseCode();
        if (status == 200) {
            String said = new String(read(to.getInputStream()), StandardCharsets.UTF_8);
            if (good == HEARD && !new JSONObject(said).optString("problem").isEmpty()) Clips.again();
            // A look also says which session it was for, since another one may be open by now.
            answer(from, good, good == HOME || good == KNOWN ? some(said) : good == SAID ? new JSONObject(body).optString("session") + "\n" + said : said);
            boolean here;
            synchronized (Wire.class) { here = from == view && shown && chat; }
            if (here && path.equals("/api/link/chat")) Calls.saw(app, since);
            return;
        }
        if ((status == 404 || status == 405) && (path.equals("/api/link/talk") || path.equals("/api/link/pocket"))) {
            answer(from, OLD, "");
            if (bad == MISSED) answer(from, bad, "Your server needs a newer Bloody for this");
            return;
        }
        // A server that does not know this phone any more is one to connect with again.
        if (status == 401) forgotten(app, with);
        answer(from, bad, problem(to));
    }

    /** What the app needs of the page of the server. The rest has every session of every bot, and would only hold up the screen. */
    private static String some(String page) throws org.json.JSONException {
        JSONObject all = new JSONObject(page), out = new JSONObject();
        for (String key : List.of("config", "services", "catalogs", "actions", "chat")) if (all.has(key)) out.put(key, all.get(key));
        org.json.JSONArray bots = all.optJSONArray("bots"), rows = new org.json.JSONArray();
        for (int i = 0; bots != null && i < bots.length(); i++) rows.put(new JSONObject().put("bot", bots.getJSONObject(i).get("bot")));
        return out.put("bots", rows).toString();
    }

    /** Brings the files of a message to the server first, and puts the names that they have there into the message. */
    private static String with_files(String body) throws Exception {
        JSONObject say = new JSONObject(body);
        org.json.JSONArray files = say.optJSONArray("files");
        if (files == null || files.length() == 0) return body;
        String address = kept.getString("address", ""), key = key(), bot = say.optString("bot");
        if (address.isEmpty() || key.isEmpty() || !bot.matches("[A-Za-z0-9_-]+")) return body;
        for (int i = 0; i < files.length(); i++) {
            JSONObject one = files.getJSONObject(i);
            if (!one.optString("path").startsWith(Clips.HERE)) continue;
            String id = one.getString("path").substring(Clips.HERE.length()), there = Clips.there(id);
            if (there.isEmpty()) {
                java.io.File file = Clips.file(id);
                HttpURLConnection to = open(address, "/api/bots/" + bot + "/files/" + java.net.URLEncoder.encode(one.optString("name", "File"), "UTF-8").replace("+", "%20"), key, "application/octet-stream", 120000);
                to.setFixedLengthStreamingMode(file.length());
                try (InputStream in = new java.io.FileInputStream(file); java.io.OutputStream out = to.getOutputStream()) { byte[] some = new byte[65536]; for (int n; (n = in.read(some)) > 0;) out.write(some, 0, n); }
                if (to.getResponseCode() != 200) throw new Clips.Refused(problem(to));
                String path = new JSONObject(new String(read(to.getInputStream()), StandardCharsets.UTF_8)).optString("path");
                there = path.substring(path.lastIndexOf('/') + 1);
                if (there.isEmpty()) throw new Clips.Refused("Your server did not answer like Bloody");
                Clips.went(id, there);
            }
            one.put("path", there);
        }
        return say.toString();
    }

    private static HttpURLConnection post(String address, String path, String key, String body) throws IOException { return post(address, path, key, body, 20000); }
    private static HttpURLConnection post(String address, String path, String key, String body, int patience) throws IOException {
        HttpURLConnection to = open(address, path, key, "application/json", patience);
        byte[] bytes = body.getBytes(StandardCharsets.UTF_8);
        to.setFixedLengthStreamingMode(bytes.length);
        to.getOutputStream().write(bytes);
        return to;
    }

    private static HttpURLConnection open(String address, String path, String key, String type, int patience) throws IOException {
        // Without https only this phone itself, which is how a trial reaches a server on the desk.
        String host = address.split(":")[0], start = (host.equals("localhost") ? "http://" : "https://") + address;
        HttpURLConnection to = (HttpURLConnection) new URL(start + path).openConnection();
        to.setInstanceFollowRedirects(false);
        to.setConnectTimeout(8000);
        to.setReadTimeout(patience);
        to.setRequestMethod("POST");
        to.setDoOutput(true);
        to.setRequestProperty("Content-Type", type);
        to.setRequestProperty("Origin", start);
        // What is packed on the way would come in lumps.
        if (path.endsWith("/watch")) to.setRequestProperty("Accept-Encoding", "identity");
        if (!key.isEmpty()) to.setRequestProperty("Cookie", COOKIE + "=" + key);
        return to;
    }

    private static String problem(HttpURLConnection to) {
        try {
            String text = new String(read(to.getErrorStream()), StandardCharsets.UTF_8);
            JSONObject said = new JSONObject(text), error = said.optJSONObject("error");
            String words = error != null ? error.optString("message") : said.optString("message");
            if (!words.isEmpty() && words.length() < 300) return words;
        } catch (Exception e) { /* It was no answer of Bloody. */ }
        return "Your server did not answer like Bloody";
    }

    private static byte[] read(InputStream from) throws IOException {
        if (from == null) return new byte[0];
        ByteArrayOutputStream all = new ByteArrayOutputStream();
        byte[] some = new byte[16384];
        for (int n; (n = from.read(some)) > 0;) { all.write(some, 0, n); if (all.size() > MOST) throw new IOException("too much"); }
        from.close();
        return all.toByteArray();
    }

    private static synchronized void answer(BloodView from, int code, String text) { if (from == view) tell(code, text); }

    private static synchronized void tell(int code, String text) {
        if (view != null) view.postEvent(code, text.getBytes(StandardCharsets.UTF_8));
    }

    // ---------- The key lies sealed, and what opens it never leaves the chip of the phone.

    private static SecretKey seal() throws Exception {
        KeyStore store = KeyStore.getInstance("AndroidKeyStore");
        store.load(null);
        if (store.getKey("server", null) instanceof SecretKey) return (SecretKey) store.getKey("server", null);
        KeyGenerator maker = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
        maker.init(new KeyGenParameterSpec.Builder("server", KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).build());
        return maker.generateKey();
    }

    private static String seal(String key) throws Exception {
        Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
        cipher.init(Cipher.ENCRYPT_MODE, seal());
        byte[] text = cipher.doFinal(key.getBytes(StandardCharsets.UTF_8));
        return Base64.encodeToString(cipher.getIV(), Base64.NO_WRAP) + "." + Base64.encodeToString(text, Base64.NO_WRAP);
    }

    private static String key() {
        String[] sealed = kept.getString("key", "").split("\\.");
        if (sealed.length != 2) return "";
        try {
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.DECRYPT_MODE, seal(), new GCMParameterSpec(128, Base64.decode(sealed[0], Base64.NO_WRAP)));
            return new String(cipher.doFinal(Base64.decode(sealed[1], Base64.NO_WRAP)), StandardCharsets.UTF_8);
        } catch (Exception e) { return ""; }
    }
}
