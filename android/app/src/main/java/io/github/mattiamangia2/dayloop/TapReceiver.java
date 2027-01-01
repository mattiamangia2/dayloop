package io.github.mattiamangia2.dayloop;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** A tap in a widget or on a reminder's button. On a habit: save it, redraw, and tell the open app. On the page button: show that page. */
public final class TapReceiver extends BroadcastReceiver {
    static final String HABIT = "habit", DAY = "day", WIDGET = "widget", PAGE = "page", ONLY_UP = "only_up";

    @Override public void onReceive(Context c, Intent i) {
        if (i.hasExtra(PAGE)) {
            Widgets.turnPage(c, i.getIntExtra(WIDGET, 0), i.getIntExtra(PAGE, 0));
            return;
        }
        String id = i.getStringExtra(HABIT), day = i.getStringExtra(DAY);
        if (id == null || day == null) return;
        Store.tap(c, id, day, i.getBooleanExtra(ONLY_UP, false));
        Widgets.updateAll(c);
        Reminders.sync(c);
        MainActivity.reloadState();
    }
}
