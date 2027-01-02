"""Installs the app on a running emulator, adds every widget through the app's own button, and taps habits.
Screenshots go to android/test/shots. Exits with an error if a step fails."""
import atexit, html, json, os, re, subprocess, sys, time

PKG = 'io.github.mattiamangia2.dayloop'
SHOTS = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'shots')
os.makedirs(SHOTS, exist_ok=True)


def adb(*a, check=True):
    r = subprocess.run(['adb', *a], capture_output=True, text=True)
    if check and r.returncode:
        raise SystemExit(f'adb {a}: {r.stdout}{r.stderr}')
    return r.stdout


def sh(cmd, check=True):
    return adb('shell', cmd, check=check)


def shot(name):
    with open(f'{SHOTS}/{name}.png', 'wb') as f:
        subprocess.run(['adb', 'exec-out', 'screencap', '-p'], stdout=f, check=True)


def nodes():
    for _ in range(8):
        # Remove the old dump first: when the screen is busy, uiautomator writes nothing.
        sh('rm -f /sdcard/ui.xml; uiautomator dump /sdcard/ui.xml', check=False)
        x = sh('cat /sdcard/ui.xml', check=False)
        if '<node' in x:
            out = []
            for n in re.findall(r'<node [^>]*>', x):
                a = dict((k, html.unescape(v)) for k, v in re.findall(r'([\w-]+)="([^"]*)"', n))
                b = [int(v) for v in re.findall(r'\d+', a['bounds'])]
                out.append((a.get('text', ''), a.get('content-desc', ''), b))
            wait = [n for n in out if n[0] == 'Wait']
            if any("isn't responding" in n[0] for n in out) and wait:
                b = wait[0][2]
                sh(f'input tap {(b[0] + b[2]) // 2} {(b[1] + b[3]) // 2}')
                time.sleep(5)
                continue
            return out
        time.sleep(1)
    return []


def find(pattern, tries=10, last=False):
    for _ in range(tries):
        hits = [n for n in nodes() if (re.search(pattern, n[0]) or re.search(pattern, n[1])) and n[2][3] > n[2][1]]
        if hits:
            return hits[-1 if last else 0]
        time.sleep(1.5)
    shot('failed')
    print('On screen:', [(t, d) for t, d, _ in nodes() if t or d])
    raise SystemExit(f'Not found: {pattern}')


def tap(pattern, **k):
    b = find(pattern, **k)[2]
    sh(f'input tap {(b[0] + b[2]) // 2} {(b[1] + b[3]) // 2}')
    time.sleep(1.5)


def web(js):
    """Run JavaScript in the app's page. The screen reader tree of a web page lags behind on slow emulators."""
    pid = sh(f'pidof {PKG}').strip()
    adb('forward', 'tcp:9333', f'localabstract:webview_devtools_remote_{pid}')
    r = subprocess.run(['node', os.path.join(os.path.dirname(SHOTS), 'web.mjs'), js], capture_output=True, text=True)
    if r.returncode:
        raise SystemExit(f'web {js}: {r.stderr}')
    return json.loads(r.stdout)


def press(selector, text=''):
    js = f"(() => {{ const e = [...document.querySelectorAll({json.dumps(selector)})].find(e => e.textContent.startsWith({json.dumps(text)})); e?.click(); return !!e }})()"
    for _ in range(10):
        if web(js):
            return time.sleep(1.5)
        time.sleep(1)
    shot('failed')
    raise SystemExit(f'Not on the page: {selector} {text}')


def state():
    return json.loads(sh(f'run-as {PKG} cat files/dayloop.json'))


def today_log():
    s = state()
    day = sh('date +%Y-%m-%d').strip()
    return s['logs'].get(day, {})


def why_it_stopped():
    """Printed at the end of every run: crashes, and why Android stopped the app."""
    print('Crashes:', sh('logcat -d -b crash | tail -40', check=False))
    print('Stops:', sh(f'dumpsys activity exit-info {PKG} | grep -E "timestamp|reason|description" | head -24', check=False))


atexit.register(why_it_stopped)

# Slow emulators show "isn't responding" pop-ups that cover everything.
sh('settings put global hide_error_dialogs 1')
# The taps below need a weekday: the sample habits have weekends off. On a weekend, go back to Friday.
weekday = int(sh('date +%u').strip())
if weekday > 5:
    sh('settings put global auto_time 0')
    sh('settings put global auto_time_zone 0')
    # Just after the start, the emulator can still set its own time once more.
    for _ in range(6):
        sh(f'cmd alarm set-time {(int(sh("date +%s").strip()) - (weekday - 5) * 86400) * 1000}')
        time.sleep(10)
        if sh('date +%u').strip() == '5':
            break
    assert sh('date +%u').strip() == '5', 'the date did not change: ' + sh('date')
if len(sys.argv) > 2:
    # Update from the published version: a habit marked there is still done afterwards.
    adb('install', '-r', sys.argv[2])
    sh(f'am start -W -n {PKG}/.MainActivity')
    time.sleep(10)
    tap('^Mark Spanish lesson done$', tries=20)
    time.sleep(2)
    shot('00-published')
    adb('install', '-r', sys.argv[1])
    before = state()
    assert today_log().get('h-span') == 1, 'the published app did not save the tap'
    sh(f'am start -W -n {PKG}/.MainActivity')
    time.sleep(8)
    shot('00-updated')
    assert state() == before, 'the update changed the habits'
    page = web("document.body.textContent.replace(/\\s/g, '')")
    assert '3/7' in page, f'the updated app does not show the habits: {page[:300]}'
    print('Updated from the published app')
    sh(f'pm clear {PKG}')
adb('install', '-r', sys.argv[1])
sh('settings put global window_animation_scale 0; settings put global transition_animation_scale 0')
sh(f'am start -W -n {PKG}/.MainActivity')
time.sleep(8)
shot('01-app')
assert len(state()['habits']) == 8, 'sample habits were not shared with the widgets'

for i, name in enumerate(["Today's habits", 'Loop', 'Next habit', 'Streak', 'Year loop', 'This week']):
    sh(f'am start -W -n {PKG}/.MainActivity')
    time.sleep(2)
    if not web("!!document.querySelector('.widget-row')"):
        press('[aria-label=Settings]')
    if i == 0:
        shot('02-add-widget')
    press('.widget-row', name)
    time.sleep(3)
    if i == 0:
        shot('03-confirm')
    tap('(?i)^add (automatically|to home screen)$')
    time.sleep(2)

# The first press shows the last page, the second goes back to the first page.
sh('input keyevent HOME')
time.sleep(3)
shot('04-home')
sh('input keyevent HOME')
time.sleep(3)

for page in range(4):
    if any('Move 30' in t for t, _, _ in nodes()):
        break
    sh('input swipe 900 1200 150 1200 150')
    time.sleep(1.5)
shot('05-widgets')
before = today_log()
tap('^Spanish lesson')
time.sleep(2)
tap('^Move 30')
time.sleep(2)
after = today_log()
assert after.get('h-span') == 1, f'yes/no tap was not saved: {before} -> {after}'
assert after.get('h-move', 0) == before.get('h-move', 0) + 5, f'minutes tap was not saved: {before} -> {after}'
# Habits that don't fit are one tap away. Nothing in the widget may scroll: Honor's home screen takes the swipe.
find('^Page 1/')
first = {d for _, d, _ in nodes() if re.search(', (not )?done$', d)}
tap('^Page 1/')
time.sleep(2)
find('^Page 2/')
second = {d for _, d, _ in nodes() if re.search(', (not )?done$', d)}
assert second - first, f'the page button shows no new habits: {first} -> {second}'
shot('05-widgets-page-2')
pages = int(re.search(r'/(\d+)', find('^Page 2/')[1])[1])
for n in range(2, pages + 1):
    tap(f'^Page {n}/')
    time.sleep(2)
find('^Page 1/')
# Settings was left open in the app. The widget must open the day, not Settings.
assert web("!!document.querySelector('.widget-row')")
tap('^Today$')
time.sleep(3)
assert not web("!!document.querySelector('.widget-row')"), 'Settings stayed open'
page = web("document.body.textContent.replace(/\\s/g, '')")
assert '3/7' in page, f'the app does not show the tap: {page[:300]}'
shot('06-app-after-tap')
sh('input keyevent HOME')
time.sleep(2)
shot('07-after-tap')

sh('cmd uimode night yes'); time.sleep(3); shot('08-dark')
sh('cmd uimode night no'); time.sleep(3); shot('09-light')
for page in range(3):
    sh('input swipe 900 1200 150 1200 150'); time.sleep(2); shot(f'10-page-{page}')

sh(f'am start -W -n {PKG}/.MainActivity')
time.sleep(3)
shot('11-app-after')
press('.app-switch')
time.sleep(4)
assert '/week/' in web('location.href')
shot('13-week')
web('window.scrollTo(0, 900)'); time.sleep(2); shot('13-week-2')
web('window.scrollTo(0, 99999)'); time.sleep(2); shot('13-week-3')
press('[aria-label=Settings]')
shot('13-week-settings')
web("location.href = '../index.html'"); time.sleep(4)

# Italian and the light theme. The widgets change language right away and keep the phone's own light or dark mode.
sh(f'am start -W -n {PKG}/.MainActivity'); time.sleep(3)
press('[aria-label=Settings]')
press('.seg button', 'Italiano')
press('.seg button', 'Chiaro')
assert web("document.documentElement.dataset.theme") == 'light'
shot('14-settings-it-light')
press('.modal-head .icon-btn')
shot('14-app-it-light')
raw = subprocess.run(['adb', 'exec-out', 'screencap'], capture_output=True, check=True).stdout
width = int.from_bytes(raw[:4], 'little')
top = raw[16 + (4 * width + width // 2) * 4:][:3]
assert min(top) > 200, f'the status bar is dark on the light theme: {list(top)}'
# The home screen opens on the page it was left on. A second press goes to the first one.
sh('input keyevent HOME'); time.sleep(3)
sh('input keyevent HOME'); time.sleep(3)
for page in range(4):
    if any(t == 'Oggi' for t, _, _ in nodes()):
        break
    sh('input swipe 900 1200 150 1200 150'); time.sleep(1.5)
find('^Oggi$')
find('^\\d+ di \\d+ fatte$')
find('^Pagina 1/')
for page in range(3):
    shot(f'14-widgets-it-{page}')
    sh('input swipe 900 1200 150 1200 150'); time.sleep(2)
# Auto follows the phone, also while the app is open.
sh(f'am start -W -n {PKG}/.MainActivity'); time.sleep(3)
press('[aria-label=Impostazioni]')
press('.seg button', 'Auto')
for night, theme in (('yes', None), ('no', 'light')):
    sh(f'cmd uimode night {night}'); time.sleep(3)
    got = web("document.documentElement.dataset.theme ?? null")
    assert got == theme, f'auto theme with night {night}: {got}'
    shot(f'14-auto-night-{night}')
press('.seg button', 'English')
press('.seg button', 'Dark')
press('.modal-head .icon-btn')

# Smaller screens give lower widgets, with less room for the tiles.
for density in (460, 520):
    sh(f'wm density {density}'); time.sleep(6)
    sh(f'am start -W -n {PKG}/.MainActivity'); time.sleep(4)
    if not web("!!document.querySelector('.widget-row')"):
        press('[aria-label=Settings]')
    press('.widget-row', "Today's habits")
    time.sleep(3)
    tap('(?i)^add (automatically|to home screen)$')
    time.sleep(2)
    sh('input keyevent HOME'); time.sleep(4)
    shot(f'12-density-{density}')
    print(density, re.findall(r'appWidgetM\w+=\d+', sh('dumpsys appwidget', check=False))[-4:])
sh('wm density reset')

# ---- reminders ----


def minute_from_now(n):
    """(HH:MM of the phone, seconds to wait until then), at least n minutes ahead."""
    h, m, sec = [int(v) for v in sh('date +%H:%M:%S').strip().split(':')]
    t = h * 60 + m + n + 1
    return f'{t // 60:02}:{t % 60:02}', (n + 1) * 60 - sec


def fill(selector, text):
    js = f"""(() => {{ const e = document.querySelector({json.dumps(selector)});
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(e, {json.dumps(text)});
      e.dispatchEvent(new Event('input', {{ bubbles: true }})); return e.value }})()"""
    got = web(js)
    assert got == text, f'{selector}: {got}'
    time.sleep(0.5)


def open_app():
    sh(f'am start -W -n {PKG}/.MainActivity')
    time.sleep(4)


def new_habit(name, at, kind='Yes/No'):
    web("location.hash = '#habits'")
    time.sleep(1.5)
    fill('.form input.input', name)
    press('.form .seg button', kind)
    press('.form .presets button', 'Every day')
    press('.reminder .btn', 'Add a reminder')
    if at:
        fill('.reminder input', at)
        press('.form .btn.primary')
        saved = [h for h in state()['habits'] if h['name'] == name]
        assert saved and saved[0]['remind'] == at, f'the reminder was not saved: {saved}'


def notifications():
    out = sh('dumpsys notification --noredact')
    return [b for b in out.split('NotificationRecord(')[1:] if b.split(' ', 1)[1].startswith(f'pkg={PKG}')]


def open_shade():
    """Pulls down the notifications. Going home closes them again, and on a slow emulator that can come late."""
    for _ in range(5):
        time.sleep(2)
        sh('cmd statusbar expand-notifications')
        time.sleep(3)
        if any(re.search('^(Clear all|Manage)$', t) for t, _, _ in nodes()):
            return
    shot('failed')
    raise SystemExit('The notifications did not open')


def wait_for(text, seconds):
    end = time.time() + seconds
    while time.time() < end:
        if any(text in n for n in notifications()):
            return
        time.sleep(2)
    shot('failed')
    print(sh('dumpsys alarm | grep -A4 ' + PKG, check=False)[:3000])
    raise SystemExit(f'No reminder for {text}')


def gone(text):
    time.sleep(2)
    assert not any(text in n for n in notifications()), f'the reminder for {text} is still there'


def logged(name):
    h = next(h for h in state()['habits'] if h['name'] == name)
    return today_log().get(h['id'], 0)


# Start in the morning, so nothing below crosses midnight.
hour = int(sh('date -u +%H').strip())
ahead = (9 - hour + 12) % 24 - 12
zone = lambda n: 'Etc/GMT' + (f'-{n}' if n > 0 else f'+{-n}' if n < 0 else '')
sh(f'cmd alarm set-timezone {zone(ahead)}')
sh(f'am force-stop {PKG}')
open_app()
# 10 when a new hour started since the line above.
assert int(sh('date +%H').strip()) in (9, 10), sh('date')

# The first reminder asks for the permissions.
new_habit('Drink tea', None)
tap('^Allow$')
open_app()
assert web("document.querySelector('.reminder p')?.textContent ?? ''").startswith('The phone can send it'), 'no hint about late reminders'
web("document.querySelector('.reminder').scrollIntoView({ block: 'center' })"); time.sleep(1)
shot('15-reminder-form')
press('.reminder p .link', 'Allow exact times')
time.sleep(3)
shot('15-exact-permission')
sh(f'cmd appops set {PKG} SCHEDULE_EXACT_ALARM allow')
sh('input keyevent BACK')
open_app()
assert web("document.querySelector('.reminder input') && !document.querySelector('.reminder p')"), 'the hint stayed after the permission'
at, wait = minute_from_now(2)
fill('.reminder input', at)
web("document.querySelector('.reminder').scrollIntoView({ block: 'center' })"); time.sleep(1)
shot('15-reminder-form-ok')
press('.form .btn.primary')


def shot_today(name):
    web("location.hash = '#today'"); time.sleep(2)
    web("window.scrollTo(0, 0)"); time.sleep(2)
    shot(name)


shot_today('16-today-before')

# On time, with the phone asleep.
sh('dumpsys battery unplug; input keyevent SLEEP'); time.sleep(2)
print(sh('dumpsys deviceidle force-idle'))
time.sleep(max(0, wait - 25))
assert not notifications(), 'the reminder came too early'
wait_for('Drink tea', 45)
sh('dumpsys deviceidle unforce; dumpsys battery reset; input keyevent WAKEUP; wm dismiss-keyguard'); time.sleep(3)
open_shade()
shot('16-reminder')
tap('^(?i:done)$')
assert logged('Drink tea') == 1, 'the Done button did not save'
gone('Drink tea')
sh('cmd statusbar collapse')

open_app()
shot_today('16-today-after')

# Two habits at the same time share one notification. What is done elsewhere leaves it.
open_app()
at, wait = minute_from_now(3)
new_habit('Water plants', at)
new_habit('Read pages', at, 'Count')
sh('input keyevent HOME')
wait_for('2 habits to do', wait + 30)
open_shade()
shot('16-reminder-two')
sh('cmd statusbar collapse')
open_app()
web("""(() => { const s = JSON.parse(DayloopNative.getState()); const id = s.habits.find(h => h.name === 'Water plants').id;
  const day = new Date().toLocaleDateString('sv'); (s.logs[day] ??= {})[id] = 1; DayloopNative.saveState(JSON.stringify(s));
  window.dispatchEvent(new Event('dayloop:native-change')) })()""")
wait_for('0 of 8', 10)
gone('Water plants')
sh('input keyevent HOME')
open_shade()
shot('16-reminder-count')
tap('^\\+1')
assert logged('Read pages') == 1, 'the +1 button did not save'
wait_for('1 of 8', 10)
sh('cmd statusbar collapse')

# A new time zone moves the reminder: 90 minutes ahead here is already past two hours to the east.
open_app()
at, _ = minute_from_now(90)
new_habit('Evening walk', at)
sh('input keyevent HOME'); time.sleep(5)
gone('Evening walk')
sh(f'cmd alarm set-timezone {zone(ahead + 2)}')
wait_for('Evening walk', 40)

# ---- calendar ----
CAL = 'content://com.android.calendar'
SYNC = 'caller_is_syncadapter=true&account_name=anna@example.com&account_type=LOCAL'


def insert(uri, **values):
    binds = ' '.join(f"--bind '{k}:{'i' if isinstance(v, int) and v < 2**31 else 'l' if isinstance(v, int) else 's'}:{v}'" for k, v in values.items())
    sh(f"content insert --uri '{uri}' {binds}")


def calendar(name, color):
    insert(f'{CAL}/calendars?{SYNC}', account_name='anna@example.com', account_type='LOCAL', name=name, calendar_displayName=name,
           calendar_color=color, calendar_access_level=700, ownerAccount='anna@example.com', visible=1, sync_events=1)
    row = sh(f"""content query --uri {CAL}/calendars --projection _id --where "name='{name}'" """)
    return int(re.search(r'_id=(\d+)', row)[1])


personal, work = calendar('Personal', -10835511), calendar('Work', -2729414)
now = int(sh('date +%s').strip())
midnight = now - (int(sh('date +%H').strip()) * 60 + int(sh('date +%M').strip())) * 60 - now % 60
utc_day = (now + (ahead + 2) * 3600) // 86400 * 86400
tz = zone(ahead + 2)
insert(f'{CAL}/events', calendar_id=personal, title='Anna birthday', dtstart=utc_day * 1000, dtend=(utc_day + 86400) * 1000, allDay=1, eventTimezone='UTC')
insert(f'{CAL}/events', calendar_id=personal, title='Trip tomorrow', dtstart=(utc_day + 86400) * 1000, dtend=(utc_day + 2 * 86400) * 1000, allDay=1, eventTimezone='UTC')
insert(f'{CAL}/events', calendar_id=work, title='Team meeting', dtstart=(midnight + 15 * 3600) * 1000, dtend=(midnight + 16 * 3600) * 1000, eventTimezone=tz)
insert(f'{CAL}/events', calendar_id=personal, title='Dinner with Anna', dtstart=(midnight + 20 * 3600) * 1000, dtend=(midnight + 22 * 3600) * 1000, eventTimezone=tz)

open_app()
press('[aria-label=Settings]')
press('.agenda-settings .btn')
tap('^Allow$')
open_app()
web("document.querySelector('.agenda-settings').scrollIntoView()"); time.sleep(1)
shot('18-calendar-settings')
press('.modal-head .icon-btn')
web("location.hash = '#today'"); time.sleep(2)
rows = "[...document.querySelectorAll('.agenda-row')].map(e => e.textContent)"
got = web(rows)
assert got == ['Anna birthdayAll day', 'Team meeting15:00–16:00', 'Dinner with Anna20:00–22:00'], f'events: {got}'
web("document.querySelector('.agenda').scrollIntoView({ block: 'center' })"); time.sleep(1)
shot('18-calendar-today')
press('[aria-label=Settings]')
press('.agenda-pick', 'Work')
press('.modal-head .icon-btn')
assert len(web(rows)) == 2, f'the Work calendar still shows: {web(rows)}'
assert 'Anna' not in json.dumps(state()), 'events were saved with the habits'

# The habit arrives in the calendar app, or the app says there is none.
web("location.hash = '#habits'"); time.sleep(1.5)
press('.hrow .hname', 'Meditate')
web("[...document.querySelectorAll('.form > .btn')].find(e => e.textContent.includes('calendar')).scrollIntoView({ block: 'center' })"); time.sleep(1)
shot('18-calendar-button')
adb('logcat', '-c')
press('.form > .btn', ' Add to calendar')
time.sleep(5)
for _ in range(5):  # first start of Google Calendar
    intro = [b for t, d, b in nodes() if re.search('(?i)^(got it|next|skip|not now|next page)$', t or d)]
    if not intro:
        break
    sh(f'input tap {(intro[0][0] + intro[0][2]) // 2} {(intro[0][1] + intro[0][3]) // 2}')
    time.sleep(3)
shot('18-calendar-app')
print('Calendar screen:', [t or d for t, d, _ in nodes() if t or d][:40])
print('Calendar app:', sh('dumpsys activity activities | grep -m2 -i resumed', check=False), sh("logcat -d | grep -m3 'vnd.android.cursor\\|action.INSERT'", check=False))

# In Italian, and after a restart of the phone.
# The emulator goes back to UTC when it restarts, so be there already: otherwise the clock moves too.
sh('cmd alarm set-timezone Etc/UTC')
sh(f'am force-stop {PKG}')
open_app()
at, _ = minute_from_now(2)
new_habit('Call home', at)
press('[aria-label=Settings]')
press('.seg button', 'Italiano')
press('.modal-head .icon-btn')
adb('reboot')
time.sleep(20)
adb('wait-for-device')
for _ in range(90):
    if sh('getprop sys.boot_completed', check=False).strip() == '1':
        break
    time.sleep(2)
wait_for('Call home', 240)
assert any('In programma oggi' in n and 'Fatto' in n for n in notifications()), 'the reminder is not in Italian'
sh('input keyevent WAKEUP; wm dismiss-keyguard', check=False); time.sleep(5)
open_shade()
shot('17-reminder-after-restart')
crash = [l for l in adb('logcat', '-d', '-b', 'crash').splitlines() if PKG in l]
assert not crash, '\n'.join(crash)
print('All good:', after)
