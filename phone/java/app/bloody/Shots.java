package app.bloody;

import android.content.ContentProvider;
import android.content.ContentValues;
import android.content.Context;
import android.database.Cursor;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import java.io.File;
import java.io.FileNotFoundException;
import java.util.UUID;

/** Where the camera puts a picture that the person takes for a message. Nobody can open it but the app that gets the address with the order. */
public final class Shots extends ContentProvider {
    private static final String PLACE = "app.bloody.shots";

    static Uri at(String id) { return new Uri.Builder().scheme("content").authority(PLACE).appendPath(id).build(); }
    static File file(Context at, String id) { return new File(new File(at.getCacheDir(), "shots"), UUID.fromString(id).toString()); }

    @Override public boolean onCreate() { return true; }

    @Override
    public ParcelFileDescriptor openFile(Uri which, String how) throws FileNotFoundException {
        File to;
        try { to = file(getContext(), which.getLastPathSegment()); } catch (RuntimeException e) { throw new FileNotFoundException(); }
        to.getParentFile().mkdirs();
        return ParcelFileDescriptor.open(to, how.contains("w") ? ParcelFileDescriptor.MODE_READ_WRITE | ParcelFileDescriptor.MODE_CREATE | ParcelFileDescriptor.MODE_TRUNCATE : ParcelFileDescriptor.MODE_READ_ONLY);
    }

    @Override public String getType(Uri which) { return "image/jpeg"; }
    @Override public Cursor query(Uri which, String[] what, String where, String[] with, String order) { return null; }
    @Override public Uri insert(Uri which, ContentValues what) { return null; }
    @Override public int delete(Uri which, String where, String[] with) { return 0; }
    @Override public int update(Uri which, ContentValues what, String where, String[] with) { return 0; }
}
