package io.github.mattiamangia2.dayloop;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.Bundle;
import android.service.notification.StatusBarNotification;
import org.json.JSONException;
import org.json.JSONObject;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;

/**
 * Habit reminders. The phone holds one alarm, for the next reminder only. When it goes off, everything due since the
 * last time is shown, so reminders that were held back (phone off, battery saving) still arrive.
 */
final class Reminders {
    private Reminders() {}

    static final String FIRE = "remind";
    private static final String CHANNEL = "habits", TAG = "habit", DAY = "day", IDS = "ids";
    /** Saved: until when reminders were handled, and the reminders that were set at that time. */
    private static final String UNTIL = "until", SET = "set";

    private static SharedPreferences prefs(Context c) { return c.getSharedPreferences("reminders", Context.MODE_PRIVATE); }

    private static NotificationManager manager(Context c) { return c.getSystemService(NotificationManager.class); }

    private static Stats stats(Context c, LocalDate today) {
        JSONObject root;
        try { root = new JSONObject(Store.readRaw(c)); } catch (JSONException e) { root = new JSONObject(); }
        return new Stats(root, today);
    }

    /** "off": notifications are blocked. "late": allowed, but the phone may delay them. "ok": on time. */
    static String status(Context c) {
        NotificationManager m = manager(c);
        NotificationChannel ch = m.getNotificationChannel(CHANNEL);
        if (!m.areNotificationsEnabled() || (ch != null && ch.getImportance() == NotificationManager.IMPORTANCE_NONE)) return "off";
        return c.getSystemService(AlarmManager.class).canScheduleExactAlarms() ? "ok" : "late";
    }

    /** Call after any change to habits, clock, language or permissions. Sets the next alarm and tidies what is on screen. */
    static synchronized void sync(Context c) {
        LocalDateTime now = LocalDateTime.now();
        Stats s = stats(c, now.toLocalDate());
        plan(c, s, since(c, s, now));
        refresh(c, s);
    }

    /** The alarm went off. */
    static synchronized void fire(Context c) {
        LocalDateTime now = LocalDateTime.now();
        Stats s = stats(c, now.toLocalDate());
        Map<LocalDateTime, List<Stats.Habit>> due = new TreeMap<>();
        LocalDateTime from = since(c, s, now);
        for (LocalDate d = from.toLocalDate(); !d.isAfter(now.toLocalDate()); d = d.plusDays(1))
            for (Stats.Habit h : s.habits) {
                if (h.remind == null || !s.due(h, d)) continue;
                LocalDateTime at = d.atTime(h.remind);
                if (at.isAfter(from) && !at.isAfter(now)) due.computeIfAbsent(at, k -> new ArrayList<>()).add(h);
            }
        prefs(c).edit().putString(UNTIL, now.toString()).apply();
        for (Map.Entry<LocalDateTime, List<Stats.Habit>> e : due.entrySet()) {
            LocalDate day = e.getKey().toLocalDate();
            List<Stats.Habit> open = open(s, day, e.getValue());
            if (!open.isEmpty()) show(c, s, day, open, e.getKey().getHour() * 60 + e.getKey().getMinute(), false);
        }
        plan(c, s, now);
        refresh(c, s);
    }

    /** Reminders up to this moment need nothing more. */
    private static LocalDateTime since(Context c, Stats s, LocalDateTime now) {
        StringBuilder b = new StringBuilder();
        for (Stats.Habit h : s.habits)
            if (h.remind != null) b.append(h.id).append(h.remind).append(java.util.Arrays.toString(h.days));
        String set = b.toString();
        LocalDateTime until = null;
        try { until = LocalDateTime.parse(prefs(c).getString(UNTIL, "")); } catch (RuntimeException e) { /* first time */ }
        // A reminder set at 9:00 for 8:00 starts tomorrow. The same if the clock went back.
        if (until == null || until.isAfter(now) || !set.equals(prefs(c).getString(SET, ""))) {
            until = now;
            prefs(c).edit().putString(UNTIL, now.toString()).putString(SET, set).apply();
        }
        // Too old to be useful: yesterday's, except just after midnight.
        LocalDateTime oldest = now.toLocalDate().atStartOfDay();
        if (now.minusHours(2).isBefore(oldest)) oldest = now.minusHours(2);
        return until.isBefore(oldest) ? oldest : until;
    }

    private static void plan(Context c, Stats s, LocalDateTime after) {
        LocalDateTime next = null;
        for (Stats.Habit h : s.habits) {
            if (h.remind == null) continue;
            for (int i = 0; i < 9; i++) {
                LocalDate d = after.toLocalDate().plusDays(i);
                LocalDateTime at = d.atTime(h.remind);
                if (!s.due(h, d) || !at.isAfter(after)) continue;
                if (next == null || at.isBefore(next)) next = at;
                break;
            }
        }
        AlarmManager m = c.getSystemService(AlarmManager.class);
        PendingIntent p = PendingIntent.getBroadcast(c, 2, new Intent(c, DayReceiver.class).setAction(FIRE),
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        if (next == null) {
            m.cancel(p);
            return;
        }
        long at = next.atZone(ZoneId.systemDefault()).toInstant().toEpochMilli();
        try {
            if (m.canScheduleExactAlarms()) {
                m.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, p);
                return;
            }
        } catch (SecurityException e) {
            // Permission taken away in between.
        }
        m.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, p);
    }

    private static List<Stats.Habit> open(Stats s, LocalDate day, List<Stats.Habit> habits) {
        List<Stats.Habit> out = new ArrayList<>();
        for (Stats.Habit h : habits) if (!s.done(day, h)) out.add(h);
        return out;
    }

    /** Habits done or deleted since a notification appeared: take them out of it, or take it away. */
    private static void refresh(Context c, Stats s) {
        for (StatusBarNotification n : manager(c).getActiveNotifications()) {
            Bundle x = n.getNotification().extras;
            String[] ids = x.getStringArray(IDS);
            if (!TAG.equals(n.getTag()) || ids == null) continue;
            LocalDate day = LocalDate.parse(x.getString(DAY));
            List<Stats.Habit> habits = new ArrayList<>();
            for (String id : ids) {
                Stats.Habit h = s.find(id);
                if (h != null) habits.add(h);
            }
            List<Stats.Habit> open = open(s, day, habits);
            if (open.isEmpty() || day.isBefore(s.today.minusDays(1))) manager(c).cancel(TAG, n.getId());
            else show(c, s, day, open, n.getId(), true);
        }
    }

    private static void show(Context app, Stats s, LocalDate day, List<Stats.Habit> habits, int id, boolean update) {
        Context c = Look.words(app);
        NotificationChannel ch = new NotificationChannel(CHANNEL, c.getString(R.string.reminders), NotificationManager.IMPORTANCE_HIGH);
        manager(app).createNotificationChannel(ch);

        String[] ids = new String[habits.size()];
        StringBuilder names = new StringBuilder();
        for (int i = 0; i < ids.length; i++) {
            ids[i] = habits.get(i).id;
            names.append(i == 0 ? "" : ", ").append(habits.get(i).name);
        }
        Bundle x = new Bundle();
        x.putStringArray(IDS, ids);
        x.putString(DAY, day.toString());

        Stats.Habit h = habits.get(0);
        boolean one = ids.length == 1, check = h.kind.equals("check");
        String unit = h.kind.equals("minutes") ? "min" : h.unit;
        String title = one ? h.name : c.getString(R.string.to_do, ids.length);
        String text = !one ? names.toString() : check ? c.getString(R.string.planned_today)
                : c.getString(R.string.amount_of, Stats.num(s.value(day, h)), Stats.num(h.target), unit).trim();
        Notification.Builder b = new Notification.Builder(app, CHANNEL)
                .setSmallIcon(R.drawable.ic_reminder)
                .setColor(Palette.ACCENT)
                .setContentTitle(title)
                .setContentText(text)
                .setStyle(new Notification.BigTextStyle().bigText(text))
                .setCategory(Notification.CATEGORY_REMINDER)
                .setContentIntent(Widgets.open(app, "today"))
                .setAutoCancel(true)
                .setOnlyAlertOnce(update)
                .addExtras(x);
        if (one) {
            Intent i = new Intent(app, TapReceiver.class).setData(Uri.fromParts("dayloop", day + "/" + h.id, null))
                    .putExtra(TapReceiver.HABIT, h.id).putExtra(TapReceiver.DAY, day.toString()).putExtra(TapReceiver.ONLY_UP, true);
            PendingIntent p = PendingIntent.getBroadcast(app, 6, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
            String label = check ? c.getString(R.string.mark_done) : ("+" + Stats.num(h.step()) + " " + unit).trim();
            b.addAction(new Notification.Action.Builder(null, label, p).build());
        }
        manager(app).notify(TAG, id, b.build());
    }
}
