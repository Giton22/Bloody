package app.bloody;

import android.app.Activity;
import android.content.Intent;
import android.content.res.Configuration;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.view.WindowInsetsController;
import java.util.ArrayList;
import org.bloodlang.ui.BloodView;

/** The one page of the app. Blood draws all of it. */
public final class Main extends Activity {
    private BloodView view;

    static { System.loadLibrary("bloody"); }

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().setDecorFitsSystemWindows(false);
        getWindow().setStatusBarColor(Color.TRANSPARENT);
        getWindow().setNavigationBarColor(Color.TRANSPARENT);
        view = new BloodView(this, BloodView.Blending.SRGB);
        view.setId(R.id.blood);
        view.setDarkStatusBarIcons(!isDark());
        setContentView(view);
        Wire.open(this, view, isDark());
        // After a turn of the phone the same intent comes again.
        // So it does when somebody opens the app from the list of recent ones.
        if (state == null && (getIntent().getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) == 0) take(getIntent());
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
            Clips.bring(this, all);
        } catch (RuntimeException e) { /* Another app can put anything into an intent, and this was nothing to share. */ }
    }

    private boolean isDark() {
        return (getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK) != Configuration.UI_MODE_NIGHT_NO;
    }

    @Override protected void onStart() { super.onStart(); Wire.shown(true); }
    @Override protected void onStop() { Wire.shown(false); super.onStop(); }
    @Override protected void onDestroy() { Wire.close(this); super.onDestroy(); }
}
