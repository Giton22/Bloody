package app.bloody;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.os.Handler;
import android.os.Looper;
import android.util.Base64;
import android.view.View;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.ByteArrayInputStream;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.TimeUnit;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Draws a picture in SVG once and keeps only its points. Such a file can hold a program and name other places, so it stands as a
 * picture on a page that nobody sees: without scripts, without the network, without any file of the phone, and in a process of its own.
 */
final class Drawing {
    private static final long PATIENCE_MS = 8000, STEP_MS = 60, BLANK_MS = 3000;

    private Drawing() {}

    /** At most this wide and high, or null if nothing came of it. Not for the thread of the screen, because it waits. */
    static Bitmap draw(Context at, byte[] svg, int w, int h) {
        float[] shape = shape(new String(svg, 0, Math.min(svg.length, 65536), StandardCharsets.UTF_8));
        float scale = Math.min(w / shape[0], h / shape[1]);
        int wide = Math.max(1, Math.round(shape[0] * scale)), high = Math.max(1, Math.round(shape[1] * scale));
        CompletableFuture<Bitmap> done = new CompletableFuture<>();
        Handler screen = new Handler(Looper.getMainLooper());
        WebView[] page = new WebView[1];
        screen.post(() -> { try { page[0] = open(at.getApplicationContext(), svg, wide, high, screen, done); } catch (RuntimeException e) { done.complete(null); } });
        try { return done.get(PATIENCE_MS, TimeUnit.MILLISECONDS); }
        catch (Exception e) { return null; }
        finally { done.complete(null); screen.post(() -> { if (page[0] != null) page[0].destroy(); }); }
    }

    private static WebView open(Context at, byte[] svg, int wide, int high, Handler screen, CompletableFuture<Bitmap> done) {
        WebView page = new WebView(at);
        WebSettings set = page.getSettings();
        set.setJavaScriptEnabled(false);
        set.setAllowFileAccess(false);
        set.setAllowContentAccess(false);
        set.setBlockNetworkLoads(true);
        set.setCacheMode(WebSettings.LOAD_NO_CACHE);
        set.setSaveFormData(false);
        page.setVerticalScrollBarEnabled(false);
        page.setHorizontalScrollBarEnabled(false);
        page.setLayerType(View.LAYER_TYPE_SOFTWARE, null);
        page.setWebViewClient(new WebViewClient() {
            private boolean ends;
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest what) { return true; }
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest what) {
                return "data".equals(what.getUrl().getScheme()) ? null : new WebResourceResponse("text/plain", "utf-8", new ByteArrayInputStream(new byte[0]));
            }
            // A drawing that is too much for its process must not take the app along.
            @Override public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail how) { done.complete(null); return true; }
            @Override public void onPageFinished(WebView view, String where) { if (!ends) { ends = true; watch(view, wide, high, null, 0, screen, done); } }
        });
        page.measure(View.MeasureSpec.makeMeasureSpec(wide, View.MeasureSpec.EXACTLY), View.MeasureSpec.makeMeasureSpec(high, View.MeasureSpec.EXACTLY));
        page.layout(0, 0, wide, high);
        // As the ground of a page a drawing that is broken leaves nothing, and no sign for a broken picture either.
        page.loadDataWithBaseURL(null, "<!DOCTYPE html><meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; img-src data:; style-src 'unsafe-inline'\">"
            + "<style>html,body{margin:0;height:100%;background:#fff}div{height:100%;background:url(data:image/svg+xml;base64," + Base64.encodeToString(svg, Base64.NO_WRAP) + ") center/contain no-repeat}</style><div></div>", "text/html", "utf-8", null);
        return page;
    }

    /** Looks until the page is the same twice and not blank. Nothing says when a page without scripts is painted. */
    private static void watch(WebView page, int wide, int high, Bitmap before, long after, Handler screen, CompletableFuture<Bitmap> done) {
        if (done.isDone()) return;
        Bitmap now = Bitmap.createBitmap(wide, high, Bitmap.Config.ARGB_8888);
        now.eraseColor(Color.WHITE);
        page.draw(new Canvas(now));
        if (!blank(now)) { if (before != null && before.sameAs(now)) { done.complete(now); return; } }
        else if (after > BLANK_MS) { done.complete(null); return; }
        screen.postDelayed(() -> watch(page, wide, high, blank(now) ? null : now, after + STEP_MS, screen, done), STEP_MS);
    }

    private static boolean blank(Bitmap page) {
        int[] row = new int[page.getWidth()];
        for (int y = 0; y < page.getHeight(); y++) {
            page.getPixels(row, 0, row.length, 0, y, row.length, 1);
            for (int dot : row) if (dot != Color.WHITE) return false;
        }
        return true;
    }

    private static final Pattern HEAD = Pattern.compile("<svg\\b[^>]*>", Pattern.CASE_INSENSITIVE), BOX = Pattern.compile("\\bviewBox\\s*=\\s*[\"']\\s*[-+.\\deE]+[\\s,]+[-+.\\deE]+[\\s,]+([.\\deE+]+)[\\s,]+([.\\deE+]+)"),
        WIDE = Pattern.compile("\\swidth\\s*=\\s*[\"']\\s*([.\\d]+)(?:px)?\\s*[\"']"), HIGH = Pattern.compile("\\sheight\\s*=\\s*[\"']\\s*([.\\d]+)(?:px)?\\s*[\"']");

    /** How wide and how high the drawing is. Only the shape counts, since it is drawn as large as there is room. */
    static float[] shape(String text) {
        Matcher head = HEAD.matcher(text);
        if (head.find()) {
            String first = head.group();
            Matcher box = BOX.matcher(first), wide = WIDE.matcher(first), high = HIGH.matcher(first);
            try {
                float w = 0, h = 0;
                if (wide.find() && high.find()) { w = Float.parseFloat(wide.group(1)); h = Float.parseFloat(high.group(1)); }
                else if (box.find()) { w = Float.parseFloat(box.group(1)); h = Float.parseFloat(box.group(2)); }
                if (w > 0 && h > 0 && w / h < 50 && h / w < 50) return new float[] {w, h};
            } catch (NumberFormatException e) { /* Then it is like most pictures. */ }
        }
        return new float[] {4, 3};
    }
}
