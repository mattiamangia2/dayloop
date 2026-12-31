package io.github.mattiamangia2.dayloop;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.RectF;
import android.graphics.drawable.Icon;
import android.os.Bundle;
import android.util.TypedValue;
import android.view.View;
import android.widget.RemoteViews;
import org.json.JSONException;
import org.json.JSONObject;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.Locale;

/** Draws the five home screen widgets. */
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
    }

    public static final class Today extends Base {}
    public static final class Ring extends Base {}
    public static final class Next extends Base {}
    public static final class Streak extends Base {}
    public static final class Year extends Base {}

    /** Name used by the web page -> widget. */
    static Class<?> byName(String name) {
        switch (name) {
            case "ring": return Ring.class;
            case "next": return Next.class;
            case "streak": return Streak.class;
            case "year": return Year.class;
            default: return Today.class;
        }
    }

    static void updateAll(Context c) {
        AppWidgetManager m = AppWidgetManager.getInstance(c);
        for (Class<?> k : new Class<?>[] {Today.class, Ring.class, Next.class, Streak.class, Year.class})
            for (int id : m.getAppWidgetIds(new ComponentName(c, k))) update(c, m, k, id);
        scheduleMidnight(c);
    }

    private static void scheduleMidnight(Context c) {
        long at = LocalDate.now().plusDays(1).atStartOfDay(ZoneId.systemDefault()).toInstant().toEpochMilli() + 1000;
        PendingIntent p = PendingIntent.getBroadcast(c, 1, new Intent(c, DayReceiver.class),
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        c.getSystemService(AlarmManager.class).set(AlarmManager.RTC, at, p);
    }

    private static void update(Context c, AppWidgetManager m, Class<?> kind, int id) {
        JSONObject root;
        try { root = new JSONObject(Store.readRaw(c)); } catch (JSONException e) { root = new JSONObject(); }
        Stats s = new Stats(root, LocalDate.now());
        Bundle o = m.getAppWidgetOptions(id);
        int w = o.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 0);
        int h = o.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT, 0);
        RemoteViews v;
        if (kind == Today.class) v = today(c, s, h > 0 ? h : 220);
        else if (kind == Ring.class) v = ring(c, s);
        else if (kind == Next.class) v = next(c, s);
        else if (kind == Streak.class) v = streak(c, s);
        else v = year(c, s, w > 0 ? w : 276, h > 0 ? h : 456);
        m.updateAppWidget(id, v);
    }

    // ---- the widgets ----

    private static RemoteViews today(Context c, Stats s, int height) {
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget_today);
        List<Stats.Habit> due = s.dueToday();
        int[] d = s.day(s.today);
        setRing(v, s, due, 32, 5);
        v.setTextViewText(R.id.subtitle, d[0] + " of " + d[1] + " done");
        v.setTextViewText(R.id.streak, String.valueOf(s.streak()));
        v.setOnClickPendingIntent(R.id.header, open(c, "today"));

        boolean empty = due.isEmpty();
        v.setViewVisibility(R.id.empty, empty ? View.VISIBLE : View.GONE);
        v.setViewVisibility(R.id.grid, empty ? View.GONE : View.VISIBLE);
        v.setTextViewText(R.id.empty, c.getString(s.habits.isEmpty() ? R.string.open_app : R.string.none_today));
        v.setOnClickPendingIntent(R.id.empty, open(c, "today"));

        // Short widgets lose the header; tall enough ones fit two rows of tiles exactly.
        boolean header = height >= 134;
        v.setViewVisibility(R.id.header, header ? View.VISIBLE : View.GONE);
        float room = height - 16 - (header ? 56 : 0);
        float tile = room >= 128 ? Math.min(96, (room - 8) / 2) : Math.max(60, Math.min(96, room));

        RemoteViews.RemoteCollectionItems.Builder items = new RemoteViews.RemoteCollectionItems.Builder()
                .setHasStableIds(true).setViewTypeCount(1);
        for (Stats.Habit h : due) {
            RemoteViews t = new RemoteViews(c.getPackageName(), R.layout.item_habit);
            t.setViewLayoutHeight(R.id.habit_bg, tile, TypedValue.COMPLEX_UNIT_DIP);
            setHabit(c, t, s, h);
            t.setOnClickFillInIntent(R.id.habit, new Intent()
                    .putExtra(TapReceiver.HABIT, h.id).putExtra(TapReceiver.DAY, s.today.toString()));
            items.addItem(h.id.hashCode(), t);
        }
        v.setRemoteAdapter(R.id.grid, items.build());
        // Mutable, because each tile fills in its own habit. The intent names our own receiver.
        v.setPendingIntentTemplate(R.id.grid, PendingIntent.getBroadcast(c, 2, new Intent(c, TapReceiver.class),
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_MUTABLE));
        return v;
    }

    private static RemoteViews ring(Context c, Stats s) {
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget_ring);
        ringTile(c, v, s, 84, 10);
        nextHabit(c, v, s);
        return v;
    }

    private static RemoteViews next(Context c, Stats s) {
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget_next);
        ringTile(c, v, s, 62, 8);
        nextHabit(c, v, s);
        return v;
    }

    private static RemoteViews streak(Context c, Stats s) {
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget_streak);
        int n = s.streak();
        v.setTextViewText(R.id.streak, String.valueOf(n));
        v.setTextViewText(R.id.streak_label, n == 1 ? "perfect day" : "perfect days");
        v.setOnClickPendingIntent(android.R.id.background, open(c, "today"));
        return v;
    }

    private static RemoteViews year(Context c, Stats s, int w, int h) {
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget_year);
        int perfect = 0;
        float[][] share = new float[12][];
        for (int m = 0; m < 12; m++) {
            LocalDate first = LocalDate.of(s.today.getYear(), m + 1, 1);
            share[m] = new float[first.lengthOfMonth()];
            for (int i = 0; i < share[m].length; i++) {
                LocalDate d = first.plusDays(i);
                if (d.isAfter(s.today)) continue;
                int[] r = s.day(d);
                if (r[1] == 0) continue;
                share[m][i] = (float) r[0] / r[1];
                if (r[0] == r[1]) perfect++;
            }
        }
        v.setTextViewText(R.id.title, String.valueOf(s.today.getYear()));
        v.setTextViewText(R.id.subtitle, perfect + (perfect == 1 ? " perfect day" : " perfect days"));
        int bw = Math.max(120, w - 40), bh = Math.max(120, h - 68);
        v.setIcon(R.id.wall, "setImageIcon", wall(share, bw, bh, false), wall(share, bw, bh, true));
        v.setOnClickPendingIntent(android.R.id.background, open(c, "year"));
        return v;
    }

    // ---- shared pieces ----

    private static void ringTile(Context c, RemoteViews v, Stats s, int size, int stroke) {
        int[] d = s.day(s.today);
        setRing(v, s, s.dueToday(), size, stroke);
        v.setTextViewText(R.id.ring_text, d[0] + "/" + d[1]);
        v.setOnClickPendingIntent(R.id.ring_tile, open(c, "today"));
    }

    private static void nextHabit(Context c, RemoteViews v, Stats s) {
        for (Stats.Habit h : s.dueToday()) {
            if (s.done(s.today, h)) continue;
            setHabit(c, v, s, h);
            Intent i = new Intent(c, TapReceiver.class)
                    .putExtra(TapReceiver.HABIT, h.id).putExtra(TapReceiver.DAY, s.today.toString());
            v.setOnClickPendingIntent(R.id.habit, PendingIntent.getBroadcast(c, 3, i,
                    PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
            return;
        }
        // Nothing left to do.
        boolean any = s.day(s.today)[1] > 0;
        tile(v, any ? "All done" : s.habits.isEmpty() ? "Add a habit" : "Free today", "", Palette.GOOD, any,
                R.drawable.ic_h_sparkle, any ? R.drawable.ic_h_check : R.drawable.ic_h_plus);
        v.setOnClickPendingIntent(R.id.habit, open(c, any ? "today" : "habits"));
    }

    private static void setHabit(Context c, RemoteViews v, Stats s, Stats.Habit h) {
        double val = s.value(s.today, h);
        boolean count = !h.kind.equals("check"), done = val >= h.target;
        int icon = c.getResources().getIdentifier("ic_h_" + h.icon.toLowerCase(Locale.ROOT), "drawable", c.getPackageName());
        tile(v, h.name, count ? num(val) + "/" + num(h.target) : "", h.color, done,
                icon == 0 ? R.drawable.ic_h_sparkle : icon,
                count && !done ? R.drawable.ic_h_plus : R.drawable.ic_h_check);
        v.setContentDescription(R.id.habit, h.name + (done ? ", done" : ", not done"));
    }

    private static void tile(RemoteViews v, String name, String amount, int color, boolean done, int icon, int action) {
        int bgL = done ? color : mix(color, Palette.PANEL_LIGHT, .24f), bgD = done ? color : mix(color, Palette.PANEL_DARK, .16f);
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

    private static void setRing(RemoteViews v, Stats s, List<Stats.Habit> due, int size, int stroke) {
        v.setIcon(R.id.ring, "setImageIcon", ringIcon(s, due, size, stroke, Palette.TRACK_LIGHT), ringIcon(s, due, size, stroke, Palette.TRACK_DARK));
    }

    /** One segment per habit due today, in the habit's colour once it is done. */
    private static Icon ringIcon(Stats s, List<Stats.Habit> due, float size, float stroke, int track) {
        int px = 288;
        float k = px / size, sw = stroke * k;
        Bitmap b = Bitmap.createBitmap(px, px, Bitmap.Config.ARGB_8888);
        Canvas cv = new Canvas(b);
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        p.setStyle(Paint.Style.STROKE);
        p.setStrokeWidth(sw);
        p.setStrokeCap(Paint.Cap.ROUND);
        RectF r = new RectF(sw / 2, sw / 2, px - sw / 2, px - sw / 2);
        int n = due.size();
        if (n <= 1) {
            p.setColor(n == 1 && s.done(s.today, due.get(0)) ? due.get(0).color : track);
            cv.drawOval(r, p);
            return Icon.createWithBitmap(b);
        }
        float step = 360f / n;
        // Round caps stick out by half a stroke on each side, so leave room for them.
        float gap = Math.min(step * .7f, (float) Math.toDegrees(1.35f * sw / (r.width() / 2)));
        for (int i = 0; i < n; i++) {
            Stats.Habit h = due.get(i);
            p.setColor(s.done(s.today, h) ? h.color : track);
            cv.drawArc(r, -90 + i * step + gap / 2, step - gap, false, p);
        }
        return Icon.createWithBitmap(b);
    }

    /** 12 columns of days, darker orange the more habits were done. */
    private static Icon wall(float[][] share, int w, int h, boolean night) {
        float k = 2;
        Bitmap b = Bitmap.createBitmap((int) (w * k), (int) (h * k), Bitmap.Config.ARGB_8888);
        Canvas cv = new Canvas(b);
        cv.scale(k, k);
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        p.setTextAlign(Paint.Align.CENTER);
        p.setTextSize(12);
        int empty = night ? Palette.TRACK_DARK : Palette.TRACK_LIGHT, panel = night ? Palette.PANEL_DARK : Palette.PANEL_LIGHT;
        float cw = w / 12f, top = 18, ch = (h - top) / 31f;
        for (int m = 0; m < 12; m++) {
            p.setColor(night ? Palette.DIM_DARK : Palette.DIM_LIGHT);
            cv.drawText("JFMAMJJASOND".substring(m, m + 1), m * cw + cw / 2, 10, p);
            for (int d = 0; d < share[m].length; d++) {
                float f = share[m][d];
                p.setColor(f == 0 ? empty : mix(Palette.ACCENT, panel, f == 1 ? 1 : .25f + .5f * f));
                cv.drawRoundRect(m * cw + 2, top + d * ch + 1.5f, (m + 1) * cw - 2, top + (d + 1) * ch - 1.5f, 3, 3, p);
            }
        }
        return Icon.createWithBitmap(b);
    }

    private static PendingIntent open(Context c, String view) {
        Intent i = new Intent(c, MainActivity.class).setAction("open." + view).putExtra(MainActivity.VIEW, view)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        return PendingIntent.getActivity(c, 4, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private static String num(double d) {
        return d == Math.rint(d) ? String.valueOf((long) d) : String.valueOf(d);
    }

    private static int mix(int a, int b, float f) {
        return Color.rgb(Math.round(Color.red(a) * f + Color.red(b) * (1 - f)),
                Math.round(Color.green(a) * f + Color.green(b) * (1 - f)),
                Math.round(Color.blue(a) * f + Color.blue(b) * (1 - f)));
    }
}
