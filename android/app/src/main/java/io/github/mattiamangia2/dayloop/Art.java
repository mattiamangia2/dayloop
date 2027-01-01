package io.github.mattiamangia2.dayloop;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.RectF;
import android.graphics.Typeface;
import android.graphics.drawable.Drawable;
import android.graphics.drawable.Icon;
import java.time.LocalDate;
import java.util.List;

/** The pictures inside the widgets: the loop, the year circle and the week. */
final class Art {
    private Art() {}

    private static final Typeface MEDIUM = Typeface.create("sans-serif-medium", Typeface.NORMAL);

    /** One rounded segment per habit due today. It fills up as the habit gets done. Sizes in dp. */
    static Icon loop(Context c, Stats s, List<Stats.Habit> due, float size, float stroke, boolean icons, boolean night) {
        int px = 360;
        float k = px / size;
        Bitmap b = Bitmap.createBitmap(px, px, Bitmap.Config.ARGB_8888);
        Canvas cv = new Canvas(b);
        cv.scale(k, k);
        Paint p = paint();
        p.setStyle(Paint.Style.STROKE);
        p.setStrokeCap(Paint.Cap.ROUND);
        int ground = night ? Palette.BG_DARK : Palette.PANEL_LIGHT, n = due.size();
        float mid = size / 2, step = 360f / Math.max(n, 1), gap = Math.min(2.5f, step * .06f);
        // Round ends stick out by half the stroke. With many habits the ring gets thinner so they still fit.
        float r = mid - stroke / 2;
        float maxCap = step * .4f - gap;
        if (n > 1 && Math.toDegrees(stroke / 2 / r) > maxCap) stroke = (float) Math.toRadians(maxCap) * 2 * r;
        float cap = (float) Math.toDegrees(stroke / 2 / r);
        p.setStrokeWidth(stroke);
        RectF box = new RectF(mid - r, mid - r, mid + r, mid + r);
        if (n == 0) {
            p.setColor(night ? Palette.TRACK_DARK : Palette.TRACK_LIGHT);
            cv.drawOval(box, p);
        }
        for (int i = 0; i < n; i++) {
            Stats.Habit h = due.get(i);
            float share = (float) Math.min(1, s.value(s.today, h) / h.target);
            float from = n == 1 ? 0 : i * step + cap + gap, sweep = n == 1 ? 360 : step - 2 * (cap + gap);
            p.setColor(mix(h.color, ground, .28f));
            cv.drawArc(box, from - 90, sweep, false, p);
            if (share > 0) {
                p.setColor(h.color);
                cv.drawArc(box, from - 90, sweep * share, false, p);
            }
            float is = stroke * .55f;
            if (icons && is >= 8) {
                double a = Math.toRadians(n == 1 ? -90 : from + sweep / 2 - 90);
                float x = mid + r * (float) Math.cos(a), y = mid + r * (float) Math.sin(a);
                Drawable d = c.getDrawable(Widgets.icon(c, h.icon)).mutate();
                d.setTint(share >= .5f || !night ? Palette.INK : h.color);
                // Drawables only take whole numbers, so draw big and shrink.
                cv.save();
                cv.translate(x - is / 2, y - is / 2);
                cv.scale(is / 96, is / 96);
                d.setBounds(0, 0, 96, 96);
                d.draw(cv);
                cv.restore();
            }
        }
        return Icon.createWithBitmap(b);
    }

    /** One line per day, January at the top, clockwise. Longer and brighter means more habits done. */
    static Icon year(Context c, float[][] share, String pct, boolean night) {
        int px = 720;
        float size = 340, mid = size / 2;
        Bitmap b = Bitmap.createBitmap(px, px, Bitmap.Config.ARGB_8888);
        Canvas cv = new Canvas(b);
        cv.scale(px / size, px / size);
        Paint p = paint();
        p.setStrokeCap(Paint.Cap.ROUND);
        p.setStrokeWidth(1.6f);
        p.setTextAlign(Paint.Align.CENTER);
        p.setTypeface(MEDIUM);
        int ground = night ? Palette.BG_DARK : Palette.BG_LIGHT, dim = night ? Palette.DIM_DARK : Palette.DIM_LIGHT;
        String months = c.getString(R.string.month_letters);
        int days = 0, i = 0;
        for (float[] m : share) days += m.length;
        for (int m = 0; m < 12; m++) {
            double ma = Math.toRadians((i + share[m].length / 2f) * 360 / days - 90);
            p.setColor(dim);
            p.setTextSize(14);
            cv.drawText(months.substring(m, m + 1), mid + 160 * (float) Math.cos(ma), mid + 160 * (float) Math.sin(ma) + 5, p);
            for (float v : share[m]) {
                double a = Math.toRadians(i++ * 360f / days - 90);
                float len = 74 * (.08f + .92f * (float) Math.pow(Math.max(0, (v - .25f) / .75f), 1.25));
                p.setColor(v < 0 ? (night ? Palette.TRACK_DARK : Palette.TRACK_LIGHT)
                        : mix(Palette.ACCENT, ground, v == 1 ? 1 : v > .8f ? .82f : v > .65f ? .64f : v > .5f ? .48f : .34f));
                float x = (float) Math.cos(a), y = (float) Math.sin(a);
                cv.drawLine(mid + 74 * x, mid + 74 * y, mid + (74 + len) * x, mid + (74 + len) * y, p);
            }
        }
        p.setColor(night ? Palette.CREAM : Palette.INK);
        p.setTextSize(38);
        cv.drawText(pct, mid, mid + 13, p);
        return Icon.createWithBitmap(b);
    }

    /** Monday to Sunday: letter, ring, date. Sizes in dp. */
    static Icon week(Context c, float[] share, LocalDate monday, LocalDate today, int w, int h, boolean night) {
        float k = 3;
        Bitmap b = Bitmap.createBitmap((int) (w * k), (int) (h * k), Bitmap.Config.ARGB_8888);
        Canvas cv = new Canvas(b);
        cv.scale(k, k);
        Paint p = paint();
        p.setTextAlign(Paint.Align.CENTER);
        p.setTypeface(MEDIUM);
        p.setTextSize(12);
        float cw = w / 7f, out = Math.min(cw - 8, h - 40) / 2, stroke = out * .42f, r = out - stroke / 2, y = h / 2f;
        String letters = c.getString(R.string.day_letters);
        RectF box = new RectF();
        for (int i = 0; i < 7; i++) {
            float x = cw * (i + .5f);
            boolean now = monday.plusDays(i).equals(today);
            p.setStyle(Paint.Style.FILL);
            p.setColor(now ? (night ? Palette.CREAM : Palette.INK) : (night ? Palette.DIM_DARK : Palette.DIM_LIGHT));
            cv.drawText(letters.substring(i, i + 1), x, y - out - 7, p);
            cv.drawText(String.valueOf(monday.plusDays(i).getDayOfMonth()), x, y + out + 16, p);
            p.setStyle(Paint.Style.STROKE);
            p.setStrokeWidth(stroke);
            p.setStrokeCap(Paint.Cap.ROUND);
            box.set(x - r, y - r, x + r, y + r);
            p.setColor(night ? 0xFF2C2522 : Palette.TRACK_LIGHT);
            cv.drawOval(box, p);
            p.setColor(Palette.ACCENT);
            if (share[i] >= 1) cv.drawOval(box, p);
            else if (share[i] > 0) cv.drawArc(box, -90, 360 * share[i], false, p);
        }
        return Icon.createWithBitmap(b);
    }

    private static Paint paint() { return new Paint(Paint.ANTI_ALIAS_FLAG); }

    /** f of a, the rest of b. */
    static int mix(int a, int b, float f) {
        return Color.rgb(Math.round(Color.red(a) * f + Color.red(b) * (1 - f)),
                Math.round(Color.green(a) * f + Color.green(b) * (1 - f)),
                Math.round(Color.blue(a) * f + Color.blue(b) * (1 - f)));
    }
}
