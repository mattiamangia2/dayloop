package io.github.mattiamangia2.dayloop;

import android.graphics.Color;
import org.json.JSONArray;
import org.json.JSONObject;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

/** Java copy of the rules in src/stats.ts. Keep the two in step. */
final class Stats {
    static final class Habit {
        String id, name, icon, kind, time, unit;
        /** When to send a reminder, or null. */
        LocalTime remind;
        int color;
        double target;
        boolean[] days = new boolean[7];
        LocalDate created;

        double step() { return kind.equals("minutes") ? 5 : 1; }

        int timeOrder() {
            switch (time) {
                case "morning": return 0;
                case "afternoon": return 1;
                case "evening": return 3;
                default: return 2;
            }
        }
    }

    final LocalDate today;
    final List<Habit> habits = new ArrayList<>();
    private final JSONObject logs;

    Stats(JSONObject root, LocalDate today) {
        this.today = today;
        JSONObject l = root.optJSONObject("logs");
        logs = l == null ? new JSONObject() : l;
        JSONArray a = root.optJSONArray("habits");
        for (int i = 0; a != null && i < a.length(); i++) {
            JSONObject o = a.optJSONObject(i);
            if (o == null) continue;
            Habit h = new Habit();
            h.id = o.optString("id");
            h.name = o.optString("name");
            h.icon = o.optString("icon");
            h.kind = o.optString("kind", "check");
            h.time = o.optString("time", "any");
            h.target = o.optDouble("target", 1);
            try { h.color = Color.parseColor(o.optString("color")); } catch (RuntimeException e) { h.color = Palette.ACCENT; }
            try { h.created = LocalDate.parse(o.optString("createdAt")); } catch (RuntimeException e) { h.created = today; }
            h.unit = o.optString("unit");
            try { h.remind = LocalTime.parse(o.optString("remind")); } catch (RuntimeException e) { h.remind = null; }
            JSONArray d = o.optJSONArray("days");
            for (int k = 0; k < 7; k++) h.days[k] = d == null || d.optBoolean(k);
            habits.add(h);
        }
    }

    Habit find(String id) {
        for (Habit h : habits) if (h.id.equals(id)) return h;
        return null;
    }

    boolean due(Habit h, LocalDate d) {
        return !d.isBefore(h.created) && h.days[d.getDayOfWeek().getValue() - 1];
    }

    double value(LocalDate d, Habit h) {
        JSONObject day = logs.optJSONObject(d.toString());
        return day == null ? 0 : day.optDouble(h.id, 0);
    }

    /** 5, not 5.0. */
    static String num(double v) { return v == Math.rint(v) ? String.valueOf((long) v) : String.valueOf(v); }

    boolean done(LocalDate d, Habit h) { return value(d, h) >= h.target; }

    /** Habits due today, in the same order as the Today view. */
    List<Habit> dueToday() {
        List<Habit> out = new ArrayList<>();
        for (Habit h : habits) if (due(h, today)) out.add(h);
        out.sort(Comparator.comparingInt(Habit::timeOrder));
        return out;
    }

    /** {done, due} */
    int[] day(LocalDate d) {
        int due = 0, done = 0;
        for (Habit h : habits) {
            if (!due(h, d)) continue;
            due++;
            if (done(d, h)) done++;
        }
        return new int[] {done, due};
    }

    /** Perfect days in a row. Days with nothing due are skipped; an unfinished today doesn't break it. */
    int streak() {
        LocalDate start = null;
        for (Habit h : habits) if (start == null || h.created.isBefore(start)) start = h.created;
        int n = 0;
        if (start == null) return 0;
        for (LocalDate d = today; !d.isBefore(start); d = d.minusDays(1)) {
            int[] r = day(d);
            if (r[1] == 0) continue;
            if (r[0] == r[1]) n++;
            else if (!d.equals(today)) break;
        }
        return n;
    }
}
