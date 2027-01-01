package io.github.mattiamangia2.dayloop;

import android.content.Context;
import android.util.AtomicFile;
import org.json.JSONException;
import org.json.JSONObject;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;

/** The habits file, shared by the app (web page) and the widgets. Same JSON as a Dayloop backup. */
final class Store {
    private Store() {}

    private static AtomicFile file(Context c) {
        return new AtomicFile(new File(c.getFilesDir(), "dayloop.json"));
    }

    static synchronized String readRaw(Context c) {
        try {
            return new String(file(c).readFully(), StandardCharsets.UTF_8);
        } catch (IOException e) {
            return "";
        }
    }

    static synchronized boolean writeRaw(Context c, String json) {
        AtomicFile f = file(c);
        FileOutputStream out = null;
        try {
            new JSONObject(json); // never replace good data with something unreadable
            out = f.startWrite();
            out.write(json.getBytes(StandardCharsets.UTF_8));
            f.finishWrite(out);
            return true;
        } catch (JSONException | IOException e) {
            if (out != null) f.failWrite(out);
            return false;
        }
    }

    /** One tap on a habit: yes/no habits switch, count habits go up one step and a tap when full takes it back.
     *  onlyUp: never take anything back, for a reminder's button. */
    static synchronized void tap(Context c, String habitId, String day, boolean onlyUp) {
        try {
            JSONObject root = new JSONObject(readRaw(c));
            Stats s = new Stats(root, LocalDate.parse(day));
            Stats.Habit h = s.find(habitId);
            if (h == null) return;
            double v = s.value(s.today, h);
            if (onlyUp && v >= h.target) return;
            double next;
            if (h.kind.equals("check")) next = v >= h.target ? 0 : h.target;
            else next = v >= h.target ? Math.max(0, v - h.step()) : v + h.step();

            JSONObject logs = root.getJSONObject("logs");
            JSONObject entry = logs.optJSONObject(day);
            if (entry == null) entry = new JSONObject();
            if (next > 0) entry.put(habitId, next == Math.rint(next) ? (Object) (long) next : (Object) next);
            else entry.remove(habitId);
            if (entry.length() > 0) logs.put(day, entry);
            else logs.remove(day);
            writeRaw(c, root.toString());
        } catch (JSONException e) {
            // Unreadable file: leave it alone.
        }
    }
}
