package app.bloody;

import android.text.Editable;
import android.text.TextWatcher;

/**
 * A list goes on after a line break that somebody typed. This happens in the field itself: if Blood changed the text, the
 * keyboard would begin anew, and Android drops what was typed right then.
 */
final class Lists {
    private Lists() {}

    /** Take away what is between the two places, and put these words there. */
    record Next(int from, int to, String put) {}

    /**
     * What follows a line break that ends at this place: the next line gets the mark that follows, such as "- " or "10. ". A
     * break after a mark without words ends the list and takes that mark away. Null if the line is none of a list.
     */
    static Next after(CharSequence text, int caret) {
        int end = caret - 1, begins = end;
        while (begins > 0 && text.charAt(begins - 1) != '\n') begins--;
        int from = begins;
        while (from < end && text.charAt(from) == ' ') from++;
        int at = from;
        while (at < end && at - from < 4 && text.charAt(at) >= '0' && text.charAt(at) <= '9') at++;
        boolean counts = at > from;
        if (at >= end || (counts ? text.charAt(at) != '.' && text.charAt(at) != ')' : text.charAt(at) != '-' && text.charAt(at) != '*')) return null;
        int mark = at + 1;
        if (mark >= end || text.charAt(mark) != ' ') return null;
        if (mark + 1 == end) return new Next(begins, caret, "");
        String number = counts ? String.valueOf(Integer.parseInt(text.subSequence(from, at).toString()) + 1) : "";
        return new Next(caret, caret, text.subSequence(begins, from) + number + text.charAt(at) + " ");
    }

    static final class Watch implements TextWatcher {
        private int breaks = -1;
        private boolean busy;

        @Override public void beforeTextChanged(CharSequence text, int start, int count, int after) {}

        /** Only a break that was typed counts. A keyboard may give the word before it once more together with it. */
        @Override public void onTextChanged(CharSequence text, int start, int before, int count) {
            if (busy) return;
            int end = start + count;
            breaks = count == before + 1 && text.charAt(end - 1) == '\n' ? end : -1;
        }

        @Override public void afterTextChanged(Editable text) {
            int at = breaks;
            breaks = -1;
            if (busy || at < 1 || at > text.length()) return;
            Next next = after(text, at);
            if (next == null) return;
            busy = true;
            try { text.replace(next.from, next.to, next.put); } finally { busy = false; }
        }
    }
}
