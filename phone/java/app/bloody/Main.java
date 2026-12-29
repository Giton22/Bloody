package app.bloody;

import android.app.Activity;
import android.content.res.Configuration;
import android.graphics.Color;
import android.os.Bundle;
import android.view.WindowInsetsController;
import org.bloodlang.ui.BloodView;

/** The one page of the app. Blood draws all of it. */
public final class Main extends Activity {
    static { System.loadLibrary("bloody"); }

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().setDecorFitsSystemWindows(false);
        getWindow().setStatusBarColor(Color.TRANSPARENT);
        getWindow().setNavigationBarColor(Color.TRANSPARENT);
        BloodView view = new BloodView(this, BloodView.Blending.SRGB);
        view.setId(R.id.blood);
        view.setDarkStatusBarIcons(!isDark());
        setContentView(view);
        Wire.open(this, view, isDark());
    }

    private boolean isDark() {
        return (getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK) != Configuration.UI_MODE_NIGHT_NO;
    }

    @Override protected void onStart() { super.onStart(); Wire.shown(true); }
    @Override protected void onStop() { Wire.shown(false); super.onStop(); }
    @Override protected void onDestroy() { Wire.close(this); super.onDestroy(); }
}
