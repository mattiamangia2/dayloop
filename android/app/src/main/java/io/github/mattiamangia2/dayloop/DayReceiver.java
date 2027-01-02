package io.github.mattiamangia2.dayloop;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** A reminder is due, a new day started, the clock changed, the phone restarted, or the app was updated. */
public final class DayReceiver extends BroadcastReceiver {
    @Override public void onReceive(Context c, Intent i) {
        if (Reminders.FIRE.equals(i.getAction())) {
            Reminders.fire(c);
            return;
        }
        Widgets.updateAll(c);
        Reminders.sync(c);
    }
}
