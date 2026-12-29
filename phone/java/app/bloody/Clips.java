package app.bloody;

import android.content.ContentResolver;
import android.content.Context;
import android.database.Cursor;
import android.net.Uri;
import android.provider.OpenableColumns;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.function.Predicate;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** Files that another app shared, as copies in the folder of this app. They stay until Blood says that nobody needs them any more. */
final class Clips {
    /** How Blood marks a file that still lies here. */
    static final String HERE = "here:";
    /** What the server takes in at once. */
    private static final long MOST = 25L << 20;
    private static final int MANY = 10;

    static final class Refused extends IOException { Refused(String why) { super(why); } }

    private static final ExecutorService hands = Executors.newSingleThreadExecutor();
    /** What Blood has not heard of yet, and which copies belong to that. */
    private static final List<String> news = new ArrayList<>();
    private static final HashSet<String> coming = new HashSet<>();
    /** The names that files have on the server by now, so that a second try does not bring them there twice. */
    private static final HashMap<String, String> gone = new HashMap<>();
    private static File folder;

    private Clips() {}

    static void bring(Context at, List<Uri> all) {
        ContentResolver from = at.getApplicationContext().getContentResolver();
        String own = at.getPackageName();
        for (int i = 0; i < Math.min(all.size(), MANY); i++) {
            Uri one = all.get(i);
            String id = UUID.randomUUID().toString();
            synchronized (Clips.class) { coming.add(id); }
            hands.execute(() -> copy(from, one, id, own));
        }
        if (all.size() > MANY) say(new String[] { "problem", MANY + " files go with one message. The others did not come along" });
    }

    private static void copy(ContentResolver from, Uri one, String id, String own) {
        String name = "File";
        File to = new File(folder, id);
        try {
            // Another app could name a file of ours, and it would go to the server as if the person had chosen it.
            if (!"content".equals(one.getScheme()) || one.getAuthority() == null || one.getAuthority().contains(own)) throw new IOException("not shared");
            name = name(from, one);
            folder.mkdirs();
            long all = 0;
            try (InputStream in = from.openInputStream(one); OutputStream out = new FileOutputStream(to)) {
                if (in == null) throw new IOException("nothing there");
                byte[] some = new byte[65536];
                for (int n; (n = in.read(some)) > 0;) { all += n; if (all > MOST) throw new Refused("“" + name + "” is larger than 25 MB, so it did not come along"); out.write(some, 0, n); }
            }
            if (all == 0) throw new Refused("“" + name + "” is empty");
            say(new String[] { "id", id, "name", name });
        } catch (Exception e) {
            to.delete();
            synchronized (Clips.class) { coming.remove(id); }
            say(new String[] { "problem", e instanceof Refused ? e.getMessage() : "“" + name + "” could not be read" });
        }
    }

    private static String name(ContentResolver from, Uri one) {
        String name = "";
        try (Cursor row = from.query(one, new String[] { OpenableColumns.DISPLAY_NAME }, null, null, null)) {
            if (row != null && row.moveToFirst() && row.getString(0) != null) name = row.getString(0);
        } catch (RuntimeException e) { /* It has no name, and the type says enough. */ }
        name = name.replaceAll("[\\p{Cntrl}/\\\\:]", "_").trim();
        if (name.length() > 120) name = name.substring(name.length() - 120);
        if (name.matches("\\.*")) name = "";
        if (!name.contains(".")) {
            String type = from.getType(one), end = type == null ? null : android.webkit.MimeTypeMap.getSingleton().getExtensionFromMimeType(type);
            name = (name.isEmpty() ? type != null && type.startsWith("image/") ? "Picture" : "File" : name) + (end == null ? "" : "." + end);
        }
        return name;
    }

    private static void say(String[] pairs) {
        try {
            JSONObject one = new JSONObject();
            for (int i = 0; i < pairs.length; i += 2) one.put(pairs[i], pairs[i + 1]);
            synchronized (Clips.class) { news.add(one.toString()); }
        } catch (JSONException e) { throw new IllegalStateException(e); }
        Wire.filed();
    }

    /** Tells Blood what is new. What it did not take stays for the next time. */
    static void tell(Predicate<String> to) throws JSONException {
        while (true) {
            String one;
            synchronized (Clips.class) { if (news.isEmpty()) return; one = news.get(0); }
            if (!to.test(one)) return;
            synchronized (Clips.class) { news.remove(one); coming.remove(new JSONObject(one).optString("id")); }
        }
    }

    /** Deletes every copy that Blood does not name, except those that it has not heard of yet. */
    static synchronized void keep(JSONArray ids) {
        HashSet<String> stay = new HashSet<>(coming);
        for (int i = 0; i < ids.length(); i++) stay.add(ids.optString(i));
        gone.keySet().retainAll(stay);
        File[] all = folder == null ? null : folder.listFiles();
        if (all != null) for (File one : all) if (!stay.contains(one.getName())) one.delete();
    }

    static synchronized void open(Context at) { folder = new File(at.getFilesDir(), "shared"); }

    static synchronized String there(String id) { String name = gone.get(id); return name == null ? "" : name; }
    static synchronized void went(String id, String name) { gone.put(id, name); }

    /** The server said no, and perhaps because a file is gone there. The next try brings them again. */
    static synchronized void again() { gone.clear(); }

    static File file(String id) throws Refused {
        File one;
        synchronized (Clips.class) { one = new File(folder, UUID.fromString(id).toString()); }
        if (!one.isFile()) throw new Refused("A file is not on this phone any more. Share it once more");
        return one;
    }
}
