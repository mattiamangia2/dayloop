"""Installs the app on a running emulator, adds every widget through the app's own button, and taps habits.
Screenshots go to android/test/shots. Exits with an error if a step fails."""
import html, json, os, re, subprocess, sys, time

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


# Slow emulators show "isn't responding" pop-ups that cover everything.
sh('settings put global hide_error_dialogs 1')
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
crash = [l for l in adb('logcat', '-d', '-b', 'crash').splitlines() if PKG in l]
assert not crash, '\n'.join(crash)
print('All good:', after)
