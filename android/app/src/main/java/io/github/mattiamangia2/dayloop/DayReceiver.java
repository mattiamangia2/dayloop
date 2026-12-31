package io.github.mattiamangia2.dayloop;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** A new day started, or the clock changed. */
public final class DayReceiver extends BroadcastReceiver {
    @Override public void onReceive(Context c, Intent i) {
        Widgets.updateAll(c);
    }
}
