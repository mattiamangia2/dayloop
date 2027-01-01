# Dayloop + Week at a Glance

Two personal apps that run entirely in the browser: no account, no server.

| App | What it's for | Open it |
| --- | --- | --- |
| **Dayloop** | Habits, streaks and your year in one circle | https://mattiamangia2.github.io/dayloop/ |
| **Week at a Glance** | One board for the whole week: to-dos, plans, dinners, sorted screenshots | https://mattiamangia2.github.io/dayloop/week/ |

Switch between them with the **My week** button in Dayloop's top bar and the **✓ Habits** button next to the gear in Week at a Glance.

![Dayloop, Today view](docs/screenshots/dayloop-today.png)

---

## Dayloop

A habit tracker where every day is a loop to close.

- **Today**: your day as a loop, with one segment per habit that fills as you do it. Below it, the next habit is highlighted and the others follow. Tap the check to mark one done, or use +/− for count and minutes habits. Tapping a segment works too. The week strip lets you go back and fill in past days. Finished habits fold away under **Show done**.
- **Habits**: every habit with its schedule, the last 30 days, completion rate and current streak. Click a row to edit it, drag the handle to reorder. The form on the right adds new habits (yes/no, count or minutes; time of day; icon; colour; days). In the Android app a habit can also have a reminder, with a button to mark it done from the notification, and Today can show the events of the phone's calendar.
- **Year**: the year as a circle, one line per day, longer on full days. Tap or drag around the circle to pick a day, then open it to correct it. Filter by habit, or replay the year. It also shows streaks, month-by-month bars and milestones. **Make a poster** turns the year into a picture to share, in story or post size.
- **Insights**: done-vs-due for the last 4 weeks, 12 weeks or year, compared with the period before. Shows week-by-week and weekday charts, a per-habit breakdown (click one to focus on it) and plain-language findings. **What helps what** shows which habits tend to get done on the same days, using up to a year of history.

| Habits | Year |
| --- | --- |
| ![Habits view](docs/screenshots/dayloop-habits.png) | ![Year view](docs/screenshots/dayloop-year.png) |

![Insights view](docs/screenshots/dayloop-insights.png)

<p align="center">
  <img src="docs/screenshots/dayloop-helps.png" alt="What helps what, on a phone" width="300">
  &nbsp;&nbsp;
  <img src="docs/screenshots/dayloop-poster.png" alt="A year poster in story size" width="300">
</p>

Keyboard: `1`–`4` switch views. On Today, the arrow keys move between habits, `Enter` checks one off, and `[` / `]` change the day.

Points: 10 per check-in, plus 25 for each perfect day (every due habit done). Every 1,000 points is a level.

---

## Week at a Glance

*Your week at a glance. It's handled.* One board, in the same style as Dayloop, for everything that isn't a habit.

![Week at a Glance board](docs/screenshots/week-board.png)

- **Day strip**: Mon–Sun with a short label per day (CEO day, Co-op, Reset…). Today is orange, past days fade.
- **Tonight's one thing**: one big task to tick off.
- **On this board**: how many open to-dos and unsorted screenshots the board is holding, so your head doesn't have to.
- **Checklists**: The business, Needs a reply, School on Monday, or anything else. Each line can have a detail ("Lesson 14") and a tag ("Big kid", "Tue").
- **Movement**: seven circles (tap to cycle nothing → planned → done) plus a few sessions.
- **Day plans**: dinners, content, anything by day, with an emoji or a saved screenshot as the picture. An empty slot shows a "+".
- **Screenshots**: add images, then **Sort** them one at a time into Recipe, Keep or Let go (keys `R`, `K`, `L`). Recipes can be used as pictures in the dinner plan.

<p align="center"><img src="docs/screenshots/week-sort.png" alt="Sorting screenshots into Recipe, Keep or Let go" width="520"></p>

Click any text to edit it. The `⋯` on a card changes its colour or moves it; **+ Add a card** adds more.

**How the week turns over.** The strip always shows the calendar week, Monday to Sunday, with today in orange. On Monday it moves to the new dates by itself, and a banner asks whether to start fresh:

- **Start new week** clears the day labels and day plans, removes finished to-dos, resets the movement circles and unticks tonight's one thing. Open to-dos carry over.
- **Keep as is** leaves everything as it was.

You can do the same any time from the gear → **Start a new week**, with an option to keep the day plans and labels.

---

## Language and theme

Open **Settings** (gear icon) in either app:

- **Language**: English or Italiano. The first time, it follows your phone or browser.
- **Theme**: Auto, Light or Dark. Auto follows your phone. It starts on Dark.

Both apps share the choice. What you wrote yourself, like habit names, is never translated. In the Android app the widgets use the same language, and follow the phone's own light or dark mode.

## On your phone

<p align="center">
  <img src="docs/screenshots/dayloop-phone.png" alt="Dayloop on a phone" width="300">
  &nbsp;&nbsp;
  <img src="docs/screenshots/week-phone.png" alt="Week at a Glance on a phone" width="300">
</p>

Both apps can be installed and work offline:

- **Android:** open the link in Chrome, tap ⋮ → **Add to Home screen** → **Install**. Do it once for each app. They then open full-screen like normal apps.
- **Desktop:** open the link in Chrome or Edge and click the install icon at the right of the address bar.

The site updates automatically every time `main` changes. An installed app picks up the new version the next time you open it.

## Your data

On first launch each app shows sample data so you can explore. Open **Settings** (gear icon) and choose **Clear sample, start fresh** to begin with your own.

Data is saved in your browser's `localStorage`. Each app keeps its own data, and your computer and your phone each keep their **own separate copy**: they do not sync. Pick one device as your main one, or move your data across with **Export backup** on one device and **Import backup** on the other (Settings → gear icon). Export a backup now and then either way.

Week at a Glance shrinks screenshots before saving them, but browser storage is limited (about 5 MB), so let go of old ones now and then.

## Run it locally

```bash
npm install
npm run dev      # http://localhost:5173 (Dayloop) and http://localhost:5173/week/ (Week at a Glance)
npm run build    # static site for both apps in dist/
```

Project layout:

- `src/`: Dayloop. Texts are written next to each other in both languages: `tr('Today', 'Oggi')`, see `src/prefs.ts`
- `week/`: Week at a Glance (`week/index.html` and `week/src/`)
- `public/`: icons, manifests and offline workers (`public/week/` for the second app)
- `docs/screenshots/`: the images in this README

### Publishing (one-time setup, already done)

The **Deploy to GitHub Pages** workflow builds both apps and publishes them on every push to `main`. It needed one setting, already in place: repo **Settings** → **Pages** → **Source**: **GitHub Actions**.
