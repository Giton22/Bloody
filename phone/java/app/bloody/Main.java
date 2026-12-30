package app.bloody;

import android.Manifest;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.res.Configuration;
import android.graphics.Color;
import android.graphics.Rect;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.view.MotionEvent;
import android.view.View;
import android.view.WindowInsetsController;
import android.widget.EditText;
import java.util.ArrayList;
import org.bloodlang.ui.BloodView;

/** The one page of the app. Blood draws all of it. */
public final class Main extends Activity {
    static final String NO_MIC = "Android does not let Bloody use the microphone. You can change that in its settings";
    private static final int CALLS = 1, EAR = 2, PICK = 3, SHOT = 4;
    /** The person wanted notifications, and Android said no. */
    static boolean refused;
    private BloodView view;
    /** The file for the picture that the camera takes right now. */
    private String shot = "";
    /** This finger came down where a field is cut off. */
    private boolean beside;

    static { System.loadLibrary("bloody"); }

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        if (state != null) shot = state.getString("shot", "");
        getWindow().setDecorFitsSystemWindows(false);
        getWindow().setStatusBarColor(Color.TRANSPARENT);
        getWindow().setNavigationBarColor(Color.TRANSPARENT);
        view = new BloodView(this, BloodView.Blending.SRGB);
        view.setId(R.id.blood);
        view.setDarkStatusBarIcons(!isDark());
        setContentView(view);
        for (int i = 0; i < view.getChildCount(); i++) if (view.getChildAt(i) instanceof EditText field) field.addTextChangedListener(new Lists.Watch());
        Wire.open(this, view, isDark());
        // After a turn of the phone the same intent comes again.
        // So it does when somebody opens the app from the list of recent ones.
        if (state == null && (getIntent().getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) == 0) take(getIntent());
    }

    /**
     * Android gives a field every touch within its size, also where it is cut off and something else is seen. Without this
     * a press on "Save" would only move the line in a long text that goes on underneath.
     */
    @Override
    public boolean dispatchTouchEvent(MotionEvent event) {
        if (event.getActionMasked() == MotionEvent.ACTION_DOWN) beside = isBeside(event.getX(), event.getY());
        return beside ? view.onTouchEvent(event) : super.dispatchTouchEvent(event);
    }

    private boolean isBeside(float x, float y) {
        for (int i = 0; i < view.getChildCount(); i++) {
            View one = view.getChildAt(i);
            Rect seen = one.getClipBounds();
            if (!(one instanceof EditText) || one.getVisibility() != View.VISIBLE || seen == null) continue;
            float in = x - one.getX(), down = y - one.getY();
            if (in >= 0 && down >= 0 && in < one.getWidth() && down < one.getHeight() && !seen.contains((int) in, (int) down)) return true;
        }
        return false;
    }

    /** Android would start the page again for a change to the dark look, and attach the view before it has its words back. */
    @Override
    public void onConfigurationChanged(Configuration now) {
        super.onConfigurationChanged(now);
        view.setDarkStatusBarIcons(!isDark());
        Wire.look(isDark());
    }

    @Override
    protected void onNewIntent(Intent intent) { super.onNewIntent(intent); take(intent); }

    /** Text, pictures and files that another app shares. They only stand next to the field until the person sends them. */
    private void take(Intent intent) {
        if (intent == null) return;
        if (Calls.CHAT.equals(intent.getAction())) { Wire.called(); return; }
        try {
            ArrayList<Uri> all = new ArrayList<>();
            boolean single = Intent.ACTION_SEND.equals(intent.getAction()), more = Intent.ACTION_SEND_MULTIPLE.equals(intent.getAction());
            if (single || more) {
                CharSequence text = intent.getCharSequenceExtra(Intent.EXTRA_TEXT);
                if (text != null) Wire.share(text.toString());
            }
            if (single) {
                Uri one = intent.getParcelableExtra(Intent.EXTRA_STREAM);
                if (one != null) all.add(one);
            } else if (more) {
                ArrayList<Uri> some = intent.getParcelableArrayListExtra(Intent.EXTRA_STREAM);
                if (some != null) all.addAll(some);
            }
            Clips.bring(this, all, false);
        } catch (RuntimeException e) { /* Another app can put anything into an intent, and this was nothing to share. */ }
    }

    /** A press that needs something from Android. It asks the person itself, and only when they switch that thing on. */
    void press(String what, String how) {
        if (what.equals("ear")) {
            if (!how.equals("on")) Ear.stop();
            else if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) Ear.listen(this);
            else requestPermissions(new String[] {Manifest.permission.RECORD_AUDIO}, EAR);
            return;
        }
        if (what.equals("pick")) { pick(how); return; }
        try {
            switch (how) {
                case "on":
                    if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) requestPermissions(new String[] {Manifest.permission.POST_NOTIFICATIONS}, CALLS);
                    else turnOn();
                    return;
                case "off": Calls.want(this, false); break;
                case "sleep": startActivity(new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:" + getPackageName()))); break;
                case "settings": startActivity(new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, getPackageName())); break;
            }
        } catch (ActivityNotFoundException e) { /* This Android has no such page. */ }
        Wire.phone();
    }

    /** Photos, files or the camera. Each is an app of Android, so Bloody sees only what the person chooses there. */
    private void pick(String from) {
        try {
            if (from.equals("camera")) {
                shot = java.util.UUID.randomUUID().toString();
                Uri to = Shots.at(shot);
                Intent take = new Intent(android.provider.MediaStore.ACTION_IMAGE_CAPTURE).putExtra(android.provider.MediaStore.EXTRA_OUTPUT, to).addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION);
                take.setClipData(android.content.ClipData.newRawUri("", to));
                startActivityForResult(take, SHOT);
            } else if (from.equals("photos") && Build.VERSION.SDK_INT >= 33) {
                startActivityForResult(new Intent(android.provider.MediaStore.ACTION_PICK_IMAGES).setType("image/*").putExtra(android.provider.MediaStore.EXTRA_PICK_IMAGES_MAX, Clips.MANY), PICK);
            } else {
                startActivityForResult(new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType(from.equals("photos") ? "image/*" : "*/*").putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true), PICK);
            }
        } catch (ActivityNotFoundException | SecurityException e) { Wire.notice(from.equals("camera") ? "There is no camera app on this phone" : "This phone has nothing to choose files with"); }
    }

    @Override protected void onSaveInstanceState(Bundle state) { super.onSaveInstanceState(state); state.putString("shot", shot); }

    @Override
    protected void onActivityResult(int which, int how, Intent data) {
        super.onActivityResult(which, how, data);
        if (which == SHOT) {
            java.io.File taken = shot.isEmpty() ? null : Shots.file(this, shot);
            shot = "";
            if (taken == null) return;
            if (how == RESULT_OK) Clips.took(taken, "Photo " + new java.text.SimpleDateFormat("yyyy-MM-dd HH.mm.ss", java.util.Locale.ROOT).format(new java.util.Date()) + ".jpg"); else taken.delete();
        } else if (which == PICK && how == RESULT_OK && data != null) {
            ArrayList<Uri> all = new ArrayList<>();
            android.content.ClipData some = data.getClipData();
            for (int i = 0; some != null && i < some.getItemCount(); i++) if (some.getItemAt(i).getUri() != null) all.add(some.getItemAt(i).getUri());
            if (all.isEmpty() && data.getData() != null) all.add(data.getData());
            Clips.bring(this, all, true);
        }
    }

    private void turnOn() {
        refused = !Calls.allowed(this);
        if (!refused) Calls.want(this, true);
        Wire.phone();
    }

    @Override
    public void onRequestPermissionsResult(int which, String[] names, int[] said) {
        super.onRequestPermissionsResult(which, names, said);
        boolean yes = said.length > 0 && said[0] == PackageManager.PERMISSION_GRANTED;
        if (which == CALLS) { if (yes) turnOn(); else { refused = true; Wire.phone(); } }
        else if (which == EAR) { if (yes) Ear.listen(this); else Wire.heard(false, "", NO_MIC); }
    }

    /** Back from a page of Android, where something may have changed. */
    @Override protected void onResume() { super.onResume(); Wire.phone(); Wire.back(); }

    private boolean isDark() {
        return (getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK) != Configuration.UI_MODE_NIGHT_NO;
    }

    @Override protected void onStart() { super.onStart(); Wire.shown(true); }
    @Override protected void onStop() { Wire.shown(false); super.onStop(); }
    @Override protected void onDestroy() { Ear.leave(); Wire.close(this); super.onDestroy(); }
}
