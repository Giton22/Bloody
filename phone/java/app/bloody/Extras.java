package app.bloody;

import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ComponentName;
import android.content.ContentProvider;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.database.Cursor;
import android.database.MatrixCursor;
import android.graphics.Bitmap;
import android.graphics.BitmapShader;
import android.graphics.Canvas;
import android.graphics.ImageDecoder;
import android.graphics.Paint;
import android.graphics.Shader;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.MediaStore;
import android.provider.OpenableColumns;
import android.webkit.MimeTypeMap;
import java.io.File;
import java.io.FileNotFoundException;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.util.List;
import java.util.Locale;
import java.util.UUID;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.bloodlang.ui.BloodView;
import org.json.JSONException;
import org.json.JSONObject;

/** The pictures and files that a bot made. They come from the server by their ID. Another app opens, saves or gets one only after a press, and by an address that is good for this one file. */
public final class Extras extends ContentProvider {
    private static final String PLACE = "app.bloody.extras";
    private static final long MOST = 50_000_000, DAY = 24 * 3600 * 1000L;
    /** The kinds that the gallery of a phone takes. */
    private static final List<String> PHOTOS = List.of("image/jpeg", "image/png", "image/webp", "image/gif");

    /** Pictures for the screen wait in a line of their own, so that a large file never holds them up. */
    private static final ExecutorService looks = Executors.newSingleThreadExecutor(), files = Executors.newSingleThreadExecutor();

    /** Called by Blood: `way` is "tile" or "large" for the screen, and "open", "share" or "save" for the file. */
    static void take(Context at, BloodView from, JSONObject one) {
        String way = one.optString("way");
        if (way.equals("tile") || way.equals("large")) looks.execute(() -> look(at, from, one));
        else files.execute(() -> give(at, from, one));
    }

    // ---------- On the screen

    private static void look(Context at, BloodView from, JSONObject one) {
        String mark = one.optString("mark");
        try {
            float dense = at.getResources().getDisplayMetrics().density;
            int w = Math.round((float) one.optDouble("w") * dense), h = Math.round((float) one.optDouble("h") * dense);
            if (w < 1 || h < 1 || (long) w * h > 12_000_000) throw new Clips.Refused("Cannot be shown");
            Bitmap picture = decode(at, fetch(at, one, one.optString("way")), w, h);
            // Blood draws a picture as it is, so the round corners are part of it.
            Bitmap box = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888), ready = box;
            float scale = Math.min((float) w / picture.getWidth(), (float) h / picture.getHeight());
            // A small one stays as it is instead of getting soft.
            scale = Math.min(scale, dense);
            // One that nearly fits fills its place, and loses less than a sixth at two sides.
            float fill = Math.max((float) w / picture.getWidth(), (float) h / picture.getHeight());
            if (one.optString("way").equals("tile") && scale < dense && fill < scale * 1.2f && !one.optBoolean("svg")) scale = fill;
            float wide = picture.getWidth() * scale, high = picture.getHeight() * scale, x = (w - wide) / 2, y = (h - high) / 2;
            if (one.optBoolean("svg") && one.optString("way").equals("tile")) box.eraseColor(android.graphics.Color.WHITE);
            new Canvas(box).drawBitmap(picture, null, new android.graphics.RectF(x, y, x + wide, y + high), new Paint(Paint.FILTER_BITMAP_FLAG));
            float round = (float) one.optDouble("round") * dense;
            if (round > 0) {
                ready = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
                Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
                paint.setShader(new BitmapShader(box, Shader.TileMode.CLAMP, Shader.TileMode.CLAMP));
                new Canvas(ready).drawRoundRect(0, 0, w, h, round, round, paint);
            }
            int[] dots = new int[w * h];
            ready.getPixels(dots, 0, w, 0, 0, w, h);
            byte[] name = mark.getBytes(StandardCharsets.US_ASCII);
            // First how long the mark is, then the mark, then how wide and how high, then the pixels.
            ByteBuffer out = ByteBuffer.allocate(9 + name.length + w * h * 4);
            out.put((byte) name.length).put(name).putInt(w).putInt(h);
            for (int dot : dots) out.putInt(dot << 8 | dot >>> 24);
            Wire.extra(from, out.array());
        } catch (Clips.Refused e) { said(from, one, e.getMessage(), true, false); }
        catch (IOException e) { said(from, one, "No connection to your server", true, true); }
        catch (Exception | OutOfMemoryError e) { said(from, one, "Cannot be shown", true, false); }
    }

    private static Bitmap decode(Context at, byte[] data, int w, int h) throws IOException {
        if (drawing(data)) {
            Bitmap drawn = Drawing.draw(at, data, w, h);
            // Right after an update Android needs very long for the first one.
            if (drawn == null) drawn = Drawing.draw(at, data, w, h);
            if (drawn == null) throw new Clips.Refused("Cannot be shown");
            return drawn;
        }
        return ImageDecoder.decodeBitmap(ImageDecoder.createSource(ByteBuffer.wrap(data)), (from, about, source) -> {
            int wide = about.getSize().getWidth(), high = about.getSize().getHeight();
            float less = Math.min(1, Math.min((float) w / wide, (float) h / high));
            from.setAllocator(ImageDecoder.ALLOCATOR_SOFTWARE);
            from.setTargetSize(Math.max(1, Math.round(wide * less)), Math.max(1, Math.round(high * less)));
        });
    }

    private static boolean drawing(byte[] data) { return new String(data, 0, Math.min(data.length, 65536), StandardCharsets.UTF_8).contains("<svg"); }

    // ---------- As a file

    private static void give(Context at, BloodView from, JSONObject one) {
        String way = one.optString("way"), id = UUID.randomUUID().toString();
        File file = file(at, id);
        try {
            clear(at, false);
            String name = name(one.optString("name"));
            fetch(at, one, file);
            // Other apps know little about a drawing in SVG, but all of them know a picture. "Open" still gives the file itself.
            if (one.optBoolean("svg") && !way.equals("open")) {
                byte[] all = Files.readAllBytes(file.toPath());
                Bitmap drawn = Drawing.draw(at, all, 1600, 1600);
                if (drawn != null) {
                    try (OutputStream out = new FileOutputStream(file)) { drawn.compress(Bitmap.CompressFormat.PNG, 100, out); }
                    name = name.replaceAll("(?i)\\.svg$", "") + ".png";
                }
            }
            if (way.equals("save")) { String where = save(at.getContentResolver(), file, name); file.delete(); said(from, one, "Saved in " + where, false, false); return; }
            Uri to = new Uri.Builder().scheme("content").authority(PLACE).appendPath(id).appendPath(name).build();
            Intent go;
            if (way.equals("open")) go = new Intent(Intent.ACTION_VIEW).setDataAndType(to, type(name));
            else {
                Intent send = new Intent(Intent.ACTION_SEND).setType(type(name)).putExtra(Intent.EXTRA_STREAM, to);
                send.setClipData(ClipData.newRawUri(name, to));
                send.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                go = Intent.createChooser(send, null).putExtra(Intent.EXTRA_EXCLUDE_COMPONENTS, new ComponentName[] {new ComponentName(at, Main.class)});
            }
            go.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            // Whoever left the app meanwhile does not want another one to jump up.
            Main page = Wire.page(from);
            if (page == null) { said(from, one, "", false, false); return; }
            page.runOnUiThread(() -> {
                String why = "";
                try { page.startActivity(go); } catch (ActivityNotFoundException | SecurityException e) { why = "No app on this phone opens this kind of file. You can save or share it"; }
                said(from, one, why, false, false);
            });
        } catch (Clips.Refused e) { file.delete(); said(from, one, e.getMessage(), false, false); }
        catch (IOException e) { file.delete(); said(from, one, "It did not get here. Try again", false, false); }
        catch (Exception | OutOfMemoryError e) { file.delete(); said(from, one, "This phone could not do that", false, false); }
    }

    /** Puts a copy where the person finds it, and says where. */
    private static String save(ContentResolver to, File file, String name) throws IOException {
        String type = type(name);
        boolean photo = PHOTOS.contains(type);
        ContentValues about = new ContentValues();
        about.put(MediaStore.MediaColumns.DISPLAY_NAME, name);
        about.put(MediaStore.MediaColumns.MIME_TYPE, type);
        about.put(MediaStore.MediaColumns.RELATIVE_PATH, photo ? "Pictures/Bloody" : "Download");
        about.put(MediaStore.MediaColumns.IS_PENDING, 1);
        Uri row = to.insert(photo ? MediaStore.Images.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY) : MediaStore.Downloads.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY), about);
        if (row == null) throw new Clips.Refused("This phone could not save it");
        try (OutputStream out = to.openOutputStream(row)) {
            Files.copy(file.toPath(), out);
        } catch (IOException | RuntimeException e) { to.delete(row, null, null); throw new Clips.Refused("This phone could not save it"); }
        ContentValues done = new ContentValues();
        done.put(MediaStore.MediaColumns.IS_PENDING, 0);
        to.update(row, done, null, null);
        return photo ? "Pictures" : "Downloads";
    }

    // ---------- From the server

    private static byte[] fetch(Context at, JSONObject one, String size) throws Exception {
        java.io.ByteArrayOutputStream all = new java.io.ByteArrayOutputStream();
        fetch(at, one, size, all, 32_000_000);
        return all.toByteArray();
    }
    private static void fetch(Context at, JSONObject one, File to) throws Exception {
        to.getParentFile().mkdirs();
        try (OutputStream out = new FileOutputStream(to)) { fetch(at, one, "whole", out, MOST); }
    }
    private static void fetch(Context at, JSONObject one, String size, OutputStream out, long most) throws Exception {
        JSONObject ask = new JSONObject().put("bot", one.optString("bot")).put("session", one.optString("session")).put("id", one.optString("id")).put("size", size);
        HttpURLConnection from = Wire.extra(at, ask.toString());
        try (InputStream in = from.getInputStream()) {
            byte[] some = new byte[65536];
            long all = 0;
            for (int n; (n = in.read(some)) > 0;) { all += n; if (all > most) throw new Clips.Refused("Too large for the phone"); out.write(some, 0, n); }
            if (from.getContentLengthLong() > all) throw new IOException("cut off");
        } finally { from.disconnect(); }
    }

    private static void said(BloodView from, JSONObject one, String words, boolean look, boolean again) {
        try { Wire.extra(from, new JSONObject().put("mark", one.optString("mark")).put("look", look).put("again", again).put("said", words).toString()); }
        catch (JSONException e) { throw new IllegalStateException(e); }
    }

    // ---------- For the app that gets a file

    private static File folder(Context at) { return new File(at.getCacheDir(), "extras"); }
    private static File file(Context at, String id) { return new File(folder(at), UUID.fromString(id).toString()); }

    /** What went to another app stays for a day, since nobody says when that app is done with it. */
    static void clear(Context at, boolean all) {
        File[] old = folder(at).listFiles();
        if (old != null) for (File one : old) if (all || one.lastModified() < System.currentTimeMillis() - DAY) one.delete();
    }

    private static String name(String name) {
        name = name.replaceAll("[\\p{Cntrl}/\\\\:*?\"<>|]", "_").trim();
        if (name.length() > 120) name = name.substring(name.length() - 120);
        return name.matches("\\.*") ? "File" : name;
    }
    private static String type(String name) {
        int dot = name.lastIndexOf('.');
        String type = dot < 0 ? null : MimeTypeMap.getSingleton().getMimeTypeFromExtension(name.substring(dot + 1).toLowerCase(Locale.ROOT));
        return type != null ? type : name.toLowerCase(Locale.ROOT).endsWith(".md") ? "text/markdown" : "application/octet-stream";
    }

    @Override public boolean onCreate() { return true; }
    private File asked(Uri which) throws FileNotFoundException {
        try {
            File one = file(getContext(), which.getPathSegments().get(0));
            if (which.getPathSegments().size() == 2 && one.isFile()) return one;
        } catch (RuntimeException e) { /* It is no address of ours. */ }
        throw new FileNotFoundException();
    }
    @Override
    public ParcelFileDescriptor openFile(Uri which, String how) throws FileNotFoundException {
        if (!how.equals("r")) throw new FileNotFoundException("read only");
        return ParcelFileDescriptor.open(asked(which), ParcelFileDescriptor.MODE_READ_ONLY);
    }
    @Override public String getType(Uri which) { return type(String.valueOf(which.getLastPathSegment())); }
    @Override
    public Cursor query(Uri which, String[] what, String where, String[] with, String order) {
        String[] names = what != null ? what : new String[] {OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE};
        MatrixCursor out = new MatrixCursor(names);
        try {
            File one = asked(which);
            Object[] row = new Object[names.length];
            for (int i = 0; i < names.length; i++) row[i] = OpenableColumns.DISPLAY_NAME.equals(names[i]) ? which.getLastPathSegment() : OpenableColumns.SIZE.equals(names[i]) ? (Object) one.length() : null;
            out.addRow(row);
        } catch (FileNotFoundException e) { /* No row says that it is gone. */ }
        return out;
    }
    @Override public Uri insert(Uri which, ContentValues what) { return null; }
    @Override public int delete(Uri which, String where, String[] with) { return 0; }
    @Override public int update(Uri which, ContentValues what, String where, String[] with) { return 0; }
}
