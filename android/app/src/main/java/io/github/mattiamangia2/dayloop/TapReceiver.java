package io.github.mattiamangia2.dayloop;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** A tap on a habit in a widget: save it, redraw, and tell the open app. */
public final class TapReceiver extends BroadcastReceiver {
    static final String HABIT = "habit", DAY = "day";

    @Override public void onReceive(Context c, Intent i) {
        String id = i.getStringExtra(HABIT), day = i.getStringExtra(DAY);
        if (id == null || day == null) return;
        Store.tap(c, id, day);
        Widgets.updateAll(c);
        MainActivity.reloadState();
    }
}
