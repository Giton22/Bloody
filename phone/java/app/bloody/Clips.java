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
import java.util.LinkedHashMap;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.function.Predicate;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** Files that another app shared or that the person chose here, as copies in the folder of this app. They stay until Blood says that nobody needs them any more. */
final class Clips {
    /** How Blood marks a file that still lies here. */
    static final String HERE = "here:";
    /** What the server takes in at once. */
    private static final long MOST = 25L << 20;
    static final int MANY = 10;

    static final class Refused extends IOException { Refused(String why) { super(why); } }

    private static final ExecutorService hands = Executors.newSingleThreadExecutor();
    /** What Blood has not heard of yet, and which copies belong to that. */
    private static final LinkedHashMap<String, String> news = new LinkedHashMap<>();
    private static final HashSet<String> coming = new HashSet<>();
    /** The names that files have on the server by now, so that a second try does not bring them there twice. */
    private static final HashMap<String, String> gone = new HashMap<>();
    private static File folder;

    private Clips() {}

    /** `asked` are those that the person chose here. They belong to the session that is open, and what another app shares to the chat. */
    static void bring(Context at, List<Uri> all, boolean asked) {
        ContentResolver from = at.getApplicationContext().getContentResolver();
        String own = at.getPackageName();
        for (int i = 0; i < Math.min(all.size(), MANY); i++) {
            Uri one = all.get(i);
            String id = UUID.randomUUID().toString();
            synchronized (Clips.class) { coming.add(id); }
            hands.execute(() -> copy(from, one, id, own, asked));
        }
        if (all.size() > MANY) say(UUID.randomUUID().toString(), asked, "problem", MANY + " files go with one message. The others did not come along");
    }

    private static void copy(ContentResolver from, Uri one, String id, String own, boolean asked) {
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
            say(id, asked, "name", name);
        } catch (Exception e) {
            to.delete();
            say(id, asked, "problem", e instanceof Refused ? e.getMessage() : "“" + name + "” could not be read");
        }
    }

    /** A picture that the person just took. It lies in our own folder, so it comes in here and not as an address. */
    static void took(File shot, String name) {
        String id = UUID.randomUUID().toString();
        synchronized (Clips.class) { coming.add(id); }
        hands.execute(() -> {
            folder.mkdirs();
            if (shot.length() == 0) say(id, true, "problem", "The camera gave no picture");
            else if (shot.length() > MOST) say(id, true, "problem", "This picture is larger than 25 MB, so it did not come along");
            else if (shot.renameTo(new File(folder, id))) { say(id, true, "name", name); return; }
            else say(id, true, "problem", "The picture could not be kept");
            shot.delete();
        });
    }

    /** How many pixels a small picture has on each side, as Blood knows it. */
    private static final int TILE = 192, ROUND = 37;
    /** The middle of a picture, small, for next to the field. If it cannot be drawn, the field shows an icon. */
    static void thumb(String id) {
        hands.execute(() -> {
            try {
                android.graphics.Bitmap middle = android.graphics.ImageDecoder.decodeBitmap(android.graphics.ImageDecoder.createSource(file(id)), (from, about, source) -> {
                    int w = about.getSize().getWidth(), h = about.getSize().getHeight(), less = Math.min(w, h);
                    int wide = Math.max(TILE, Math.round((float) w * TILE / less)), high = Math.max(TILE, Math.round((float) h * TILE / less));
                    from.setAllocator(android.graphics.ImageDecoder.ALLOCATOR_SOFTWARE);
                    // One that is very long would still be large here, and its middle says nothing.
                    if (Math.max(wide, high) > 20 * TILE) throw new IllegalArgumentException("too long");
                    from.setTargetSize(wide, high);
                    int x = (wide - TILE) / 2, y = (high - TILE) / 2;
                    from.setCrop(new android.graphics.Rect(x, y, x + TILE, y + TILE));
                });
                // Blood draws a picture as it is, so the round corners are part of it.
                android.graphics.Bitmap small = android.graphics.Bitmap.createBitmap(TILE, TILE, android.graphics.Bitmap.Config.ARGB_8888);
                android.graphics.Paint paint = new android.graphics.Paint(android.graphics.Paint.ANTI_ALIAS_FLAG);
                paint.setShader(new android.graphics.BitmapShader(middle, android.graphics.Shader.TileMode.CLAMP, android.graphics.Shader.TileMode.CLAMP));
                new android.graphics.Canvas(small).drawRoundRect(0, 0, TILE, TILE, ROUND, ROUND, paint);
                int[] dots = new int[TILE * TILE];
                small.getPixels(dots, 0, TILE, 0, 0, TILE, TILE);
                java.nio.ByteBuffer out = java.nio.ByteBuffer.allocate(36 + TILE * TILE * 4);
                out.put(id.getBytes(java.nio.charset.StandardCharsets.US_ASCII));
                for (int dot : dots) out.putInt(dot << 8 | dot >>> 24);
                if (id.length() == 36 && out.position() == out.capacity()) Wire.thumb(out.array());
            } catch (Exception | OutOfMemoryError e) { /* It stays an icon. */ }
        });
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

    private static void say(String id, boolean asked, String what, String words) {
        try {
            String one = new JSONObject().put("id", id).put("asked", asked).put(what, words).toString();
            synchronized (Clips.class) { news.put(id, one); }
        } catch (JSONException e) { throw new IllegalStateException(e); }
        Wire.filed();
    }

    /** Tells Blood what is new. The event only waits in line then, so all of it stays news until Blood says that it has it. */
    static void tell(Predicate<String> to) {
        List<String> all;
        synchronized (Clips.class) { all = new ArrayList<>(news.values()); }
        for (String one : all) if (!to.test(one)) return;
    }

    /** Blood knows of this one now. From here on its own list says how long the copy stays. */
    static synchronized void took(String id) { news.remove(id); coming.remove(id); }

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
