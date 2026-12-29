package app.bloody;

import android.content.Context;
import android.content.Intent;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import java.util.ArrayList;
import java.util.Locale;

/**
 * Writes down what the person says, with the part of Android that does it on the phone itself. There is no other way here: a
 * phone that cannot do it says so, and no sound goes to a service. Everything runs on the thread of the app.
 *
 * Android ends a round at the first pause, or after a few seconds, and each phone reads the wishes for that in another way. So
 * a round with words is followed by another one. A quiet round ends it, or the button, or LONGEST.
 */
final class Ear implements RecognitionListener {
    private static final long LONGEST = 3 * 60_000;
    private static Ear now;

    private final Handler clock = new Handler(Looper.getMainLooper());
    private final SpeechRecognizer from;
    private final Intent how;
    /** What the rounds before this one gave, and what this one has so far. */
    private String said = "";
    private String last = "";
    private boolean enough;
    private int told;
    private long toldAt;

    private Ear(Context at) {
        from = SpeechRecognizer.createOnDeviceSpeechRecognizer(at);
        how = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
            .putExtra(RecognizerIntent.EXTRA_LANGUAGE, Locale.getDefault().toLanguageTag()).putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true)
            .putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE, true);
        if (Build.VERSION.SDK_INT >= 33) how.putExtra(RecognizerIntent.EXTRA_ENABLE_FORMATTING, RecognizerIntent.FORMATTING_OPTIMIZE_QUALITY);
    }

    static boolean there(Context at) { return Build.VERSION.SDK_INT >= 31 && SpeechRecognizer.isOnDeviceRecognitionAvailable(at); }

    /** The person allowed the microphone and pressed the button. */
    static void listen(Context at) {
        if (now != null) return;
        // Android asked the person first, and they may be somewhere else by now.
        if (!Wire.chatShown()) { Wire.heard(false, "", ""); return; }
        if (!there(at)) { Wire.heard(false, "", "This phone cannot write down speech by itself"); return; }
        try {
            Ear one = new Ear(at);
            now = one;
            one.from.setRecognitionListener(one);
            one.from.startListening(one.how);
            one.clock.postDelayed(Ear::stop, LONGEST);
            Wire.heard(true, "", "");
        } catch (RuntimeException e) { end("", "That did not work. Try it again"); }
    }

    /** That was all. What was said comes in a moment, and if Android says nothing more, the words so far have to do. */
    static void stop() {
        Ear one = now;
        if (one == null || one.enough) return;
        one.enough = true;
        one.from.stopListening();
        one.clock.postDelayed(() -> { if (now == one) one.done(); }, 4000);
    }

    /** The app is not on the screen any more, so nothing listens. The words so far stay. */
    static void leave() { if (now != null) end(now.all(), ""); }

    private String all() { return said.isEmpty() ? last : last.isEmpty() ? said : said + " " + last; }

    private void done() { String words = all(); end(words, words.isEmpty() ? "Nothing was heard" : ""); }

    private static void end(String said, String why) {
        Ear one = now;
        now = null;
        if (one != null) { one.clock.removeCallbacksAndMessages(null); one.from.destroy(); }
        Wire.heard(false, said, why);
    }

    private static String first(Bundle all) {
        ArrayList<String> some = all == null ? null : all.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
        return some == null || some.isEmpty() || some.get(0) == null ? "" : some.get(0).trim();
    }

    @Override public void onPartialResults(Bundle some) {
        String words = first(some);
        if (now != this || words.isEmpty()) return;
        last = words;
        Wire.heard(true, all(), "");
    }

    @Override public void onResults(Bundle all) {
        if (now != this) return;
        String words = first(all);
        if (!words.isEmpty()) last = words;
        if (enough || last.isEmpty()) { done(); return; }
        said = all();
        last = "";
        Wire.heard(true, said, "");
        // Not from in here, because this round is not over for Android before this returns.
        clock.post(() -> {
            if (now != this || enough) { if (now == this) done(); return; }
            try { from.startListening(how); } catch (RuntimeException e) { done(); }
        });
    }

    @Override public void onError(int what) {
        if (now != this) return;
        if (!all().isEmpty()) { done(); return; }
        String why;
        switch (what) {
            case SpeechRecognizer.ERROR_NO_MATCH: case SpeechRecognizer.ERROR_SPEECH_TIMEOUT: why = "Nothing was heard"; break;
            case SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS: why = Main.NO_MIC; break;
            case SpeechRecognizer.ERROR_LANGUAGE_NOT_SUPPORTED: why = "This phone cannot write down your language by itself"; break;
            case SpeechRecognizer.ERROR_LANGUAGE_UNAVAILABLE:
                why = "This phone does not have your language for speech yet. Android can fetch it in its settings for languages";
                if (Build.VERSION.SDK_INT >= 33) { from.triggerModelDownload(how); why = "Bloody asked Android to fetch your language for speech. Try it again later"; }
                break;
            case SpeechRecognizer.ERROR_RECOGNIZER_BUSY: case SpeechRecognizer.ERROR_TOO_MANY_REQUESTS: why = "Something else listens right now"; break;
            default: why = "That did not work. Try it again";
        }
        end("", why);
    }

    @Override public void onReadyForSpeech(Bundle params) {}
    @Override public void onBeginningOfSpeech() {}
    /** Android says it many times a second. The ring around the button needs less, and only what changed. */
    @Override public void onRmsChanged(float loud) {
        int level = Math.max(0, Math.min(10, Math.round(loud)));
        long at = android.os.SystemClock.uptimeMillis();
        if (now != this || level == told || at - toldAt < 60) return;
        told = level;
        toldAt = at;
        Wire.loud(level);
    }
    @Override public void onBufferReceived(byte[] sound) {}
    @Override public void onEndOfSpeech() {}
    @Override public void onEvent(int kind, Bundle params) {}
}
