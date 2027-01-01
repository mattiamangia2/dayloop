package io.github.mattiamangia2.dayloop;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Bundle;
import android.util.TypedValue;
import android.view.View;
import android.view.ViewGroup;
import android.widget.RemoteViews;
import org.json.JSONException;
import org.json.JSONObject;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.ZoneId;
import java.time.format.TextStyle;
import java.util.List;
import java.util.Locale;

/** Draws the home screen widgets. The rings and circles are pictures; see Art. */
final class Widgets {
    private Widgets() {}

    abstract static class Base extends AppWidgetProvider {
        @Override public void onUpdate(Context c, AppWidgetManager m, int[] ids) {
            for (int id : ids) update(c, m, getClass(), id);
            scheduleMidnight(c);
        }
        @Override public void onAppWidgetOptionsChanged(Context c, AppWidgetManager m, int id, Bundle o) {
            update(c, m, getClass(), id);
        }
        @Override public void onDeleted(Context c, int[] ids) {
            SharedPreferences.Editor e = pages(c).edit();
            for (int id : ids) e.remove(String.valueOf(id));
            e.apply();
        }
    }

    public static final class Today extends Base {}
    public static final class Ring extends Base {}
    public static final class Next extends Base {}
    public static final class Streak extends Base {}
    public static final class Year extends Base {}
    public static final class Week extends Base {}

    /** Name used by the web page -> widget. */
    static Class<?> byName(String name) {
        switch (name) {
            case "ring": return Ring.class;
            case "next": return Next.class;
            case "streak": return Streak.class;
            case "year": return Year.class;
            case "week": return Week.class;
            default: return Today.class;
        }
    }

    static void updateAll(Context c) {
        AppWidgetManager m = AppWidgetManager.getInstance(c);
        for (Class<?> k : new Class<?>[] {Today.class, Ring.class, Next.class, Streak.class, Year.class, Week.class})
            for (int id : m.getAppWidgetIds(new ComponentName(c, k))) update(c, m, k, id);
        scheduleMidnight(c);
    }

    private static void scheduleMidnight(Context c) {
        long at = LocalDate.now().plusDays(1).atStartOfDay(ZoneId.systemDefault()).toInstant().toEpochMilli() + 1000;
        PendingIntent p = PendingIntent.getBroadcast(c, 1, new Intent(c, DayReceiver.class),
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        c.getSystemService(AlarmManager.class).set(AlarmManager.RTC, at, p);
    }

    private static void update(Context app, AppWidgetManager m, Class<?> kind, int id) {
        Context c = Look.words(app);
        JSONObject root;
        try { root = new JSONObject(Store.readRaw(c)); } catch (JSONException e) { root = new JSONObject(); }
        Stats s = new Stats(root, LocalDate.now());
        Bundle o = m.getAppWidgetOptions(id);
        int w = o.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 0);
        int h = o.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT, 0);
        RemoteViews v;
        if (kind == Today.class) v = today(c, s, id, h > 0 ? h : 220);
        else if (kind == Ring.class) v = ring(c, s);
        else if (kind == Next.class) v = next(c, s);
        else if (kind == Streak.class) v = streak(c, s);
        else if (kind == Week.class) v = week(c, s, w > 0 ? w : 276, h > 0 ? h : 102);
        else v = year(c, s, w > 0 ? w : 276, h > 0 ? h : 456);
        m.updateAppWidget(id, v);
    }

    // ---- the widgets ----

    /** Sizes in dp: space between tiles, lowest and tallest tile. */
    private static final int GAP = 8, LOW = 54, TALL = 96;

    private static RemoteViews today(Context c, Stats s, int id, int height) {
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget_today);
        List<Stats.Habit> due = s.dueToday();
        int[] d = s.day(s.today);
        setRing(c, v, s, due, 34, 5.5f, false);
        v.setTextViewText(R.id.title, c.getString(R.string.today));
        v.setTextViewText(R.id.subtitle, c.getString(R.string.done_of, d[0], d[1]));
        v.setTextViewText(R.id.streak, String.valueOf(s.streak()));
        v.setOnClickPendingIntent(R.id.header, open(c, "today"));

        boolean empty = due.isEmpty();
        v.setViewVisibility(R.id.empty, empty ? View.VISIBLE : View.GONE);
        v.setViewVisibility(R.id.body, empty ? View.GONE : View.VISIBLE);
        v.setTextViewText(R.id.empty, c.getString(s.habits.isEmpty() ? R.string.open_app : R.string.none_today));
        v.setOnClickPendingIntent(R.id.empty, open(c, "today"));

        // Nothing scrolls here: some home screens (Honor) open their search on a swipe down over a widget.
        // Habits that don't fit go to a next page, with a button. Short widgets lose the header.
        boolean header = height >= 134;
        float room = height - 16 - (header ? 56 : 0);
        int need = (due.size() + 1) / 2, rows = Math.max(1, Math.min(need, (int) ((room + GAP) / (LOW + GAP))));
        int pages = Math.max(1, (need + rows - 1) / rows), page = page(c, id, s.today) % pages;
        float tile = Math.min(TALL, (room - (rows - 1) * GAP) / rows);
        v.setViewVisibility(R.id.header, header ? View.VISIBLE : View.GONE);
        // Rows share the real height, so no tile is cut. Big widgets stop growing the tiles.
        boolean fill = tile < TALL;
        v.setViewLayoutHeight(R.id.grid, fill ? ViewGroup.LayoutParams.MATCH_PARENT : rows * TALL + (rows - 1) * GAP,
                fill ? TypedValue.COMPLEX_UNIT_PX : TypedValue.COMPLEX_UNIT_DIP);

        v.removeAllViews(R.id.grid);
        for (int r = 0; r < rows && !empty; r++) {
            RemoteViews row = new RemoteViews(c.getPackageName(), R.layout.row_habits);
            for (int col = 0; col < 2; col++) {
                int i = (page * rows + r) * 2 + col;
                if (i >= due.size()) { // keeps the tiles of a half full page the same size
                    row.addView(R.id.row, new RemoteViews(c.getPackageName(), R.layout.item_blank));
                    continue;
                }
                RemoteViews t = new RemoteViews(c.getPackageName(), tile < 68 ? R.layout.item_tile_low : R.layout.item_tile);
                setHabit(c, t, s, due.get(i), false);
                t.setOnClickPendingIntent(R.id.habit, tap(c, s, due.get(i)));
                row.addView(R.id.row, t);
            }
            v.addView(R.id.grid, row);
        }

        String label = (page + 1) + "/" + pages;
        PendingIntent turn = PendingIntent.getBroadcast(c, 5, new Intent(c, TapReceiver.class).setAction("page." + id)
                        .putExtra(TapReceiver.WIDGET, id).putExtra(TapReceiver.PAGE, (page + 1) % pages),
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        pager(c, v, R.id.page, R.id.page_text, header && pages > 1, label, turn);
        pager(c, v, R.id.side_page, R.id.side_page_text, !header && pages > 1, label, turn);
        return v;
    }

    private static void pager(Context c, RemoteViews v, int button, int text, boolean show, String label, PendingIntent turn) {
        v.setViewVisibility(button, show ? View.VISIBLE : View.GONE);
        v.setTextViewText(text, label);
        v.setContentDescription(button, c.getString(R.string.page, label));
        v.setOnClickPendingIntent(button, turn);
    }

    // Each widget remembers its page until the day ends.
    private static SharedPreferences pages(Context c) { return c.getSharedPreferences("widget_pages", Context.MODE_PRIVATE); }

    private static int page(Context c, int id, LocalDate day) {
        String[] p = pages(c).getString(String.valueOf(id), "").split(" ");
        return p.length == 2 && p[0].equals(day.toString()) ? Integer.parseInt(p[1]) : 0;
    }

    static void turnPage(Context c, int id, int page) {
        pages(c).edit().putString(String.valueOf(id), LocalDate.now() + " " + page).apply();
        update(c, AppWidgetManager.getInstance(c), Today.class, id);
    }

    private static RemoteViews ring(Context c, Stats s) {
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget_ring);
        ringTile(c, v, s, 114, 21, true);
        nextHabit(c, v, s, true);
        return v;
    }

    private static RemoteViews next(Context c, Stats s) {
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget_next);
        ringTile(c, v, s, 74, 11, false);
        nextHabit(c, v, s, false);
        return v;
    }

    private static RemoteViews streak(Context c, Stats s) {
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget_streak);
        int n = s.streak();
        v.setTextViewText(R.id.streak, String.valueOf(n));
        v.setTextViewText(R.id.streak_label, c.getResources().getQuantityString(R.plurals.perfect, n));
        v.setOnClickPendingIntent(android.R.id.background, open(c, "today"));
        return v;
    }

    private static RemoteViews year(Context c, Stats s, int w, int h) {
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget_year);
        int year = s.today.getYear(), perfect = 0, done = 0, due = 0;
        float[][] share = new float[12][];
        for (int m = 0; m < 12; m++) {
            LocalDate first = LocalDate.of(year, m + 1, 1);
            share[m] = new float[first.lengthOfMonth()];
            for (int i = 0; i < share[m].length; i++) {
                LocalDate d = first.plusDays(i);
                share[m][i] = -1; // nothing due, or still to come
                if (d.isAfter(s.today)) continue;
                int[] r = s.day(d);
                if (r[1] == 0) continue;
                share[m][i] = (float) r[0] / r[1];
                done += r[0];
                due += r[1];
                if (r[0] == r[1]) perfect++;
            }
        }
        String pct = percent(done, due);
        v.setTextViewText(R.id.title, String.valueOf(year));
        v.setTextViewText(R.id.subtitle, perfect + " " + c.getResources().getQuantityString(R.plurals.perfect, perfect));
        v.setIcon(R.id.wall, "setImageIcon", Art.year(c, share, pct, false), Art.year(c, share, pct, true));
        v.setContentDescription(R.id.wall, c.getString(R.string.year_read, pct, year));

        v.setViewVisibility(R.id.stats, h >= 340 ? View.VISIBLE : View.GONE);
        YearMonth now = YearMonth.from(s.today), before = now.minusMonths(1);
        stat(v, R.id.stat1_bg, R.id.stat1, R.id.stat1_label, String.valueOf(s.streak()), c.getString(R.string.in_a_row), Palette.AMBER);
        stat(v, R.id.stat2_bg, R.id.stat2, R.id.stat2_label, month(s, now), name(c, now), Palette.ACCENT);
        stat(v, R.id.stat3_bg, R.id.stat3, R.id.stat3_label, month(s, before), name(c, before), Palette.GOOD);
        v.setOnClickPendingIntent(android.R.id.background, open(c, "year"));
        return v;
    }

    private static void stat(RemoteViews v, int bg, int value, int label, String text, String name, int color) {
        v.setTextViewText(value, text);
        v.setTextViewText(label, name);
        v.setColorInt(bg, "setColorFilter", Art.mix(color, Palette.BG_LIGHT, .3f), Art.mix(color, Palette.BG_DARK, .22f));
        v.setColorInt(value, "setTextColor", Palette.INK, Art.mix(color, 0xFFFFFFFF, .75f));
    }

    private static String month(Stats s, YearMonth m) {
        int done = 0, due = 0;
        for (LocalDate d = m.atDay(1); !d.isAfter(m.atEndOfMonth()) && !d.isAfter(s.today); d = d.plusDays(1)) {
            int[] r = s.day(d);
            done += r[0];
            due += r[1];
        }
        return percent(done, due);
    }

    private static String name(Context c, YearMonth m) {
        // Only the two languages the app has, also on phones in a third one.
        boolean it = c.getResources().getConfiguration().getLocales().get(0).getLanguage().equals("it");
        return m.getMonth().getDisplayName(TextStyle.FULL, it ? Locale.ITALIAN : Locale.ENGLISH);
    }

    private static String percent(int done, int due) { return due == 0 ? "–" : Math.round(100f * done / due) + "%"; }

    private static RemoteViews week(Context c, Stats s, int w, int h) {
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget_week);
        LocalDate monday = s.today.minusDays(s.today.getDayOfWeek().getValue() - 1);
        float[] share = new float[7];
        int perfect = 0;
        for (int i = 0; i < 7; i++) {
            LocalDate d = monday.plusDays(i);
            int[] r = d.isAfter(s.today) ? new int[2] : s.day(d);
            share[i] = r[1] == 0 ? 0 : (float) r[0] / r[1];
            if (share[i] == 1) perfect++;
        }
        int bw = Math.max(140, w - 28), bh = Math.max(56, Math.min(120, h - 24));
        v.setIcon(R.id.wall, "setImageIcon", Art.week(c, share, monday, s.today, bw, bh, false),
                Art.week(c, share, monday, s.today, bw, bh, true));
        v.setContentDescription(R.id.wall, c.getString(R.string.week_read, perfect));
        v.setOnClickPendingIntent(android.R.id.background, open(c, "today"));
        return v;
    }

    // ---- shared pieces ----

    private static void ringTile(Context c, RemoteViews v, Stats s, float size, float stroke, boolean icons) {
        int[] d = s.day(s.today);
        setRing(c, v, s, s.dueToday(), size, stroke, icons);
        v.setTextViewText(R.id.ring_text, d[0] + "/" + d[1]);
        v.setOnClickPendingIntent(R.id.ring_tile, open(c, "today"));
    }

    /** The first habit still to do. Solid: a full tile without the round button. */
    private static void nextHabit(Context c, RemoteViews v, Stats s, boolean solid) {
        for (Stats.Habit h : s.dueToday()) {
            if (s.done(s.today, h)) continue;
            setHabit(c, v, s, h, solid);
            v.setOnClickPendingIntent(R.id.habit, tap(c, s, h));
            return;
        }
        // Nothing left to do.
        boolean any = s.day(s.today)[1] > 0;
        tile(v, c.getString(any ? R.string.all_done : s.habits.isEmpty() ? R.string.add_habit : R.string.free_today), "", Palette.GOOD, any || solid,
                R.drawable.ic_h_sparkle, any ? R.drawable.ic_h_check : R.drawable.ic_h_plus);
        if (solid) hideButton(v);
        v.setOnClickPendingIntent(R.id.habit, open(c, any ? "today" : "habits"));
    }

    /** The action makes each habit's intent different; without it Android would reuse the last one for all tiles. */
    private static PendingIntent tap(Context c, Stats s, Stats.Habit h) {
        Intent i = new Intent(c, TapReceiver.class).setAction("tap." + h.id)
                .putExtra(TapReceiver.HABIT, h.id).putExtra(TapReceiver.DAY, s.today.toString());
        return PendingIntent.getBroadcast(c, 3, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private static void setHabit(Context c, RemoteViews v, Stats s, Stats.Habit h, boolean solid) {
        double val = s.value(s.today, h);
        boolean count = !h.kind.equals("check"), done = val >= h.target;
        tile(v, h.name, count ? num(val) + "/" + num(h.target) : "", h.color, done || solid,
                icon(c, h.icon),
                count && !done ? R.drawable.ic_h_plus : R.drawable.ic_h_check);
        if (solid) hideButton(v);
        v.setContentDescription(R.id.habit, c.getString(done ? R.string.habit_done : R.string.habit_not_done, h.name));
    }

    private static void hideButton(RemoteViews v) {
        v.setViewVisibility(R.id.habit_circle, View.GONE);
        v.setViewVisibility(R.id.habit_action, View.GONE);
    }

    private static void tile(RemoteViews v, String name, String amount, int color, boolean done, int icon, int action) {
        int bgL = done ? color : Art.mix(color, Palette.PANEL_LIGHT, .24f), bgD = done ? color : Art.mix(color, Palette.BG_DARK, .24f);
        int textD = done ? Palette.INK : Palette.CREAM, accentD = done ? Palette.INK : color;
        v.setTextViewText(R.id.habit_name, name);
        v.setTextViewText(R.id.habit_amount, amount);
        v.setImageViewResource(R.id.habit_icon, icon);
        v.setImageViewResource(R.id.habit_circle, done ? R.drawable.circle_full : R.drawable.circle_line);
        v.setImageViewResource(R.id.habit_action, action);
        v.setColorInt(R.id.habit_bg, "setColorFilter", bgL, bgD);
        v.setColorInt(R.id.habit_icon, "setColorFilter", Palette.INK, accentD);
        v.setColorInt(R.id.habit_circle, "setColorFilter", Palette.INK, accentD);
        v.setColorInt(R.id.habit_action, "setColorFilter", done ? Palette.CREAM : Palette.INK, done ? Palette.CREAM : color);
        v.setColorInt(R.id.habit_name, "setTextColor", Palette.INK, textD);
        v.setColorInt(R.id.habit_amount, "setTextColor", Palette.INK, textD);
    }

    private static void setRing(Context c, RemoteViews v, Stats s, List<Stats.Habit> due, float size, float stroke, boolean icons) {
        v.setIcon(R.id.ring, "setImageIcon", Art.loop(c, s, due, size, stroke, icons, false), Art.loop(c, s, due, size, stroke, icons, true));
    }

    static int icon(Context c, String name) {
        int id = c.getResources().getIdentifier("ic_h_" + name.toLowerCase(Locale.ROOT), "drawable", c.getPackageName());
        return id == 0 ? R.drawable.ic_h_sparkle : id;
    }

    private static PendingIntent open(Context c, String view) {
        Intent i = new Intent(c, MainActivity.class).setAction("open." + view).putExtra(MainActivity.VIEW, view)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        return PendingIntent.getActivity(c, 4, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private static String num(double d) {
        return d == Math.rint(d) ? String.valueOf((long) d) : String.valueOf(d);
    }
}
