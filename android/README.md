# Dayloop for Android

A small native app (Java, no libraries) that shows the Dayloop web build and adds six home screen widgets. It needs Android 12 or newer.

- `MainActivity`: shows the web app from files inside the APK. `src/native.ts` is the other side of the bridge.
- `Store`: one JSON file with your habits, shared by the app and the widgets. Same format as a Dayloop backup.
- `Stats`: the rules from `src/stats.ts` in Java. Change both together.
- `Look`: language and light or dark theme from the app's Settings. The widgets use the language, but follow the phone's own light or dark mode.
- `Reminders`: habit reminders. One alarm for the next reminder; missed ones are shown when the phone is back. `DayReceiver` sets the alarm again after a restart, an update or a clock change.
- `Agenda`: reads today's events from the phone's calendars, and opens the calendar app to add a habit.
- `Widgets`: fills in the widgets. `Art` draws the loop, the year and the week. Colours are in `Palette.java`, `res/values/colors.xml` and `res/values-night/colors.xml`. Corners come from the phone.

## Build

Needs the Android SDK and Java 17 or newer.

```bash
npm ci && npm run build        # in the repo root
cd android && gradle assembleDebug
```

Pull requests build it on GitHub and test the widgets on an emulator (`test/emulator.py`). The APK and screenshots are under the run's artifacts.
