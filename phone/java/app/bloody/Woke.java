package app.bloody;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Android says that the phone started, that the app is a new version, or that it is time to look at the line. */
public final class Woke extends BroadcastReceiver {
    static final String CHECK = "app.bloody.CHECK";

    @Override
    public void onReceive(Context at, Intent intent) {
        String what = intent.getAction();
        if (CHECK.equals(what)) Calls.check(at.getApplicationContext());
        else if (Intent.ACTION_BOOT_COMPLETED.equals(what) || Intent.ACTION_MY_PACKAGE_REPLACED.equals(what)) Calls.start(at.getApplicationContext());
    }
}
