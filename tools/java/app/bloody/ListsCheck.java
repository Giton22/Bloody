package app.bloody;

/** Tries the lists of the app for Android on this computer. `tools/phone.mjs` runs it before each build. */
public final class ListsCheck {
    /** "|" is the caret, right behind the break. */
    private static void is(String typed, String wanted) {
        int at = typed.indexOf('|');
        StringBuilder text = new StringBuilder(typed).deleteCharAt(at);
        Lists.Next next = Lists.after(text, at);
        if (next != null) text.replace(next.from(), next.to(), next.put());
        if (!text.toString().equals(wanted)) throw new AssertionError(typed + " gave " + text + " and not " + wanted);
    }

    public static void main(String[] args) {
        is("- milk\n|", "- milk\n- ");
        is("* grün\n|", "* grün\n* ");
        is("Buy\n  9. milk\n|", "Buy\n  9. milk\n  10. ");
        is("2) a\n|\nend", "2) a\n3) \nend");
        is("- milk\n|bread", "- milk\n- bread");
        is("- milk\n- \n|", "- milk\n");
        is("9999. a\n|", "9999. a\n10000. ");
        for (String none : new String[] { "milk\n|", "-milk\n|", "1.5 l\n|", "\n|", "-\n|", "12\n|", "- a\n\n|", "10000. a\n|" }) is(none, none.replace("|", ""));
        System.out.println("Lists go on as they should");
    }
}
