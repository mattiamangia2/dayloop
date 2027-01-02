package io.github.mattiamangia2.dayloop;

import android.content.Context;
import android.content.SharedPreferences;
import android.content.res.Configuration;
import java.util.Locale;

/** Language and theme picked in the app's Settings. The web page keeps them too; this copy is for the native parts. */
final class Look {
    private Look() {}

    private static final String LANG = "lang", LIGHT = "light";

    private static SharedPreferences prefs(Context c) { return c.getSharedPreferences("look", Context.MODE_PRIVATE); }

    /** True when the app itself shows the light theme. The widgets follow the phone instead. */
    static boolean light(Context c) { return prefs(c).getBoolean(LIGHT, false); }

    static void save(Context c, String lang, boolean light) {
        prefs(c).edit().putString(LANG, lang).putBoolean(LIGHT, light).apply();
    }

    static String lang(Context c) { return prefs(c).getString(LANG, ""); }

    /** The same context, with texts in the language picked in the app. Before the first start: the phone's language. */
    static Context words(Context c) {
        String lang = lang(c);
        if (lang.isEmpty()) return c;
        Configuration k = new Configuration();
        k.setLocale(Locale.forLanguageTag(lang));
        return c.createConfigurationContext(k);
    }
}
