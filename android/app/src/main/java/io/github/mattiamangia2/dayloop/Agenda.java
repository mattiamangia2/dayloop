package io.github.mattiamangia2.dayloop;

import android.Manifest;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.net.Uri;
import android.provider.CalendarContract;
import android.provider.CalendarContract.Calendars;
import android.provider.CalendarContract.Events;
import android.provider.CalendarContract.Instances;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.ZoneId;

/** The calendars on the phone. Events are only read and shown: never saved, never in a backup. */
final class Agenda {
    private Agenda() {}

    private static final String[] DAYS = {"MO", "TU", "WE", "TH", "FR", "SA", "SU"};

    static boolean allowed(Context c) {
        return c.checkSelfPermission(Manifest.permission.READ_CALENDAR) == PackageManager.PERMISSION_GRANTED;
    }

    /** [{id, name, account, color}], the calendars that are switched on in the phone's calendar app. */
    static String calendars(Context c) {
        JSONArray out = new JSONArray();
        if (!allowed(c)) return out.toString();
        String[] cols = {Calendars._ID, Calendars.CALENDAR_DISPLAY_NAME, Calendars.ACCOUNT_NAME, Calendars.CALENDAR_COLOR};
        try (Cursor q = c.getContentResolver().query(Calendars.CONTENT_URI, cols, Calendars.VISIBLE + "=1", null,
                Calendars.ACCOUNT_NAME + "," + Calendars.CALENDAR_DISPLAY_NAME)) {
            while (q != null && q.moveToNext())
                out.put(new JSONObject().put("id", q.getString(0)).put("name", text(q, 1)).put("account", text(q, 2)).put("color", color(q.getInt(3))));
        } catch (JSONException | RuntimeException e) {
            // A calendar app can fail or refuse: show no calendars.
        }
        return out.toString();
    }

    /** [{calendar, title, start, end, allDay, color}] of one day, times in milliseconds. */
    static String events(Context c, String day) {
        JSONArray out = new JSONArray();
        if (!allowed(c)) return out.toString();
        String[] cols = {Instances.CALENDAR_ID, Instances.TITLE, Instances.BEGIN, Instances.END, Instances.ALL_DAY, Instances.DISPLAY_COLOR};
        try {
            // Days, not times: all-day events are kept in UTC and would show up on the wrong day.
            long julian = LocalDate.parse(day).toEpochDay() + 2440588;
            Uri uri = Instances.CONTENT_BY_DAY_URI.buildUpon().appendPath(String.valueOf(julian)).appendPath(String.valueOf(julian)).build();
            String where = Calendars.VISIBLE + "=1 AND (" + Instances.STATUS + " IS NULL OR " + Instances.STATUS + "!=" + Events.STATUS_CANCELED + ") AND ("
                    + Instances.SELF_ATTENDEE_STATUS + " IS NULL OR " + Instances.SELF_ATTENDEE_STATUS + "!=" + CalendarContract.Attendees.ATTENDEE_STATUS_DECLINED + ")";
            try (Cursor q = c.getContentResolver().query(uri, cols, where, null, Instances.ALL_DAY + " DESC," + Instances.BEGIN)) {
                while (q != null && q.moveToNext())
                    out.put(new JSONObject().put("calendar", q.getString(0)).put("title", text(q, 1)).put("start", q.getLong(2)).put("end", q.getLong(3))
                            .put("allDay", q.getInt(4) == 1).put("color", color(q.getInt(5))));
            }
        } catch (JSONException | RuntimeException e) {
            // Same as above.
        }
        return out.toString();
    }

    private static String text(Cursor q, int i) { return q.isNull(i) ? "" : q.getString(i); }

    private static String color(int argb) { return String.format("#%06x", argb & 0xFFFFFF); }

    /** The phone's "new event" screen, filled in with a habit: {name, time, minutes, days}. Null if it never comes. */
    static Intent insert(String json) {
        try {
            JSONObject h = new JSONObject(json);
            JSONArray days = h.getJSONArray("days");
            StringBuilder by = new StringBuilder();
            int n = 0;
            for (int i = 0; i < 7; i++) {
                if (!days.optBoolean(i)) continue;
                by.append(n++ == 0 ? "" : ",").append(DAYS[i]);
            }
            if (n == 0) return null;
            LocalDateTime at = LocalDate.now().atTime(LocalTime.parse(h.getString("time")));
            while (!days.optBoolean(at.getDayOfWeek().getValue() - 1) || at.isBefore(LocalDateTime.now())) at = at.plusDays(1);
            long begin = at.atZone(ZoneId.systemDefault()).toInstant().toEpochMilli();
            return new Intent(Intent.ACTION_INSERT, Events.CONTENT_URI)
                    .putExtra(Events.TITLE, h.getString("name"))
                    .putExtra(CalendarContract.EXTRA_EVENT_BEGIN_TIME, begin)
                    .putExtra(CalendarContract.EXTRA_EVENT_END_TIME, begin + h.getInt("minutes") * 60_000L)
                    .putExtra(Events.RRULE, n == 7 ? "FREQ=DAILY" : "FREQ=WEEKLY;BYDAY=" + by);
        } catch (JSONException | RuntimeException e) {
            return null;
        }
    }
}
