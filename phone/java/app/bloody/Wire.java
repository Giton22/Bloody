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
    private static final int HELLO = 1, SAID = 2, PAIRED = 3, TROUBLE = 4, TENDED = 5, UNTENDED = 6, SHARED = 7, UNSEEN = 8, HEARD = 9, MISSED = 10, SEEN = 11, NOTICE = 12, FILED = 13;
    private static final String COOKIE = "__Host-bloody";
    private static final int MOST = 8 << 20;

    private static final ScheduledExecutorService line = Executors.newSingleThreadScheduledExecutor();
    private static Main owner;
    private static BloodView view;
    private static SharedPreferences kept;
    private static boolean dark, shown;
    private static String shared = "";
    private static ScheduledFuture<?> look;

    private Wire() {}

    static synchronized void open(Main main, BloodView to, boolean isDark) {
        owner = main;
        view = to;
        dark = isDark;
        Clips.open(main);
        kept = main.getApplicationContext().getSharedPreferences("server", Context.MODE_PRIVATE);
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
        if (now) view.post(Wire::hello);
    }

    private static synchronized void hello() {
        if (view == null) return;
        long now = System.currentTimeMillis();
        try {
            JSONObject say = new JSONObject().put("address", key().isEmpty() ? "" : kept.getString("address", "")).put("now_ms", now)
                .put("zone_ms", TimeZone.getDefault().getOffset(now)).put("dark", dark);
            // A view that is not on the screen yet takes no event.
            if (!view.postEvent(HELLO, say.toString().getBytes(StandardCharsets.UTF_8))) { view.postDelayed(Wire::hello, 30); return; }
            if (!shared.isEmpty() && view.postEvent(SHARED, shared.getBytes(StandardCharsets.UTF_8))) shared = "";
            Clips.tell(one -> view.postEvent(FILED, one.getBytes(StandardCharsets.UTF_8)));
        } catch (Exception e) { throw new IllegalStateException(e); }
    }

    /** Text from another app. It waits until the app is on the screen, and then it only stands in the field. */
    static synchronized void share(String text) {
        String some = text.length() > 20000 ? text.substring(0, 20000) : text;
        shared = shared.isEmpty() ? some : shared + "\n" + some;
        if (shown && view != null) view.post(Wire::hello);
    }

    /** There is a file to tell Blood of. */
    static synchronized void filed() { if (shown && view != null) view.post(Wire::hello); }

    /** Opens a page in the browser. Nothing else than a page can be opened. */
    private static synchronized void browse(String address) {
        android.net.Uri page = android.net.Uri.parse(address);
        if (owner == null || !"https".equals(page.getScheme())) return;
        try { owner.startActivity(new android.content.Intent(android.content.Intent.ACTION_VIEW, page).addCategory(android.content.Intent.CATEGORY_BROWSABLE)); }
        catch (android.content.ActivityNotFoundException e) { tell(NOTICE, "There is no browser on this phone"); }
    }

    /** Called by Blood on the thread of the view. */
    static void ask(byte[] text) {
        try {
            JSONObject ask = new JSONObject(new String(text, StandardCharsets.UTF_8));
            if (ask.optString("what").equals("took")) { Clips.took(ask.optString("body")); return; }
            // At once, because Blood says which files it still needs, and a later one is not in that list.
            if (ask.optString("what").equals("keep")) { Clips.keep(new org.json.JSONArray(ask.optString("body"))); return; }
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

    /** `from` is the view that asks. One that took its place knows nothing of the order, and would take the answer for its own. */
    private static void carry(JSONObject ask, BloodView from) {
        // Each order has an answer of its own, so that a look in between does not count as one.
        String what = ask.optString("what");
        int bad = what.equals("code") ? UNTENDED : what.equals("changes") ? UNSEEN : what.equals("chat") ? MISSED : what.equals("web") ? NOTICE : TROUBLE;
        try {
            switch (what) {
                case "pair": pair(ask.optString("address"), ask.optString("code")); break;
                case "look": order(from, "/api/link/chat", ask.optString("body"), SAID, bad); break;
                case "chat": order(from, "/api/link/chat", with_files(ask.optString("body")), HEARD, bad); break;
                case "changes": order(from, "/api/do/code", ask.optString("body"), SEEN, bad); break;
                case "code": order(from, "/api/do/code", ask.optString("body"), TENDED, bad); break;
                case "web": browse(ask.optString("body")); break;
                case "leave": kept.edit().clear().commit(); break;
            }
        } catch (java.net.SocketTimeoutException e) { answer(from, bad, bad == UNTENDED ? "Your server did not answer. Look whether it got through before you try again" : "No connection to your server"); }
        catch (Clips.Refused e) { answer(from, bad, e.getMessage()); }
        catch (IOException e) { answer(from, bad, "No connection to your server"); }
        catch (Exception e) { answer(from, bad, "Something went wrong in the app"); }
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
            kept.edit().putString("address", address).putString("key", seal(found)).commit();
            tell(PAIRED, address);
        } finally { to.disconnect(); }
    }

    private static void order(BloodView from, String path, String body, int good, int bad) throws Exception {
        String address = kept.getString("address", ""), key = key();
        if (address.isEmpty() || key.isEmpty()) { answer(from, bad, "This phone is not connected to a server"); return; }
        HttpURLConnection to = post(address, path, key, body);
        int status = to.getResponseCode();
        if (status == 200) {
            String said = new String(read(to.getInputStream()), StandardCharsets.UTF_8);
            if (good == HEARD && !new JSONObject(said).optString("problem").isEmpty()) Clips.again();
            answer(from, good, said);
            return;
        }
        // A server that does not know this phone any more is one to connect with again.
        if (status == 401) { kept.edit().remove("key").commit(); tell(PAIRED, ""); }
        answer(from, bad, problem(to));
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

    private static HttpURLConnection post(String address, String path, String key, String body) throws IOException {
        HttpURLConnection to = open(address, path, key, "application/json", 20000);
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
