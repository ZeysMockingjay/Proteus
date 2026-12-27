#!/usr/bin/env python3
"""Compares how the home page scrolls in Jellyfin Desktop and Proteus, with the input of a real
touchpad and mouse, and measured on the finished pictures of the window.

    python3 proteus/benchmark/scroll.py <folder with the profiles> [rounds] >> proteus/benchmark/results.jsonl

It starts a GNOME desktop that nobody sees, and sends the movements through it. Your own pointer
stays where it is. The apps don't know that they are measured. scroll.c explains the rest.
"""
import ctypes
import json
import os
import pathlib
import signal
import statistics
import subprocess
import sys
import tempfile
import time

import gi
gi.require_version('Gio', '2.0')
from gi.repository import Gio, GLib

HERE = pathlib.Path(__file__).parent
APPS = {'jellyfin': 'org.jellyfin.JellyfinDesktop', 'proteus': os.environ.get('PROTEUS', 'io.github.zeysmockingjay.Proteus')}
DISPLAY = 'scroll-benchmark'
TOP = 130                                   # Pixels that belong to the bar of the page
PIXELS = 6                                  # That a page moves for each unit of a touchpad
SPEEDS = (150, 180, -150, 180, -180, 150)   # Units a second
STROKE = 1.0                                # Seconds
now = time.monotonic


class Desktop:
    """A GNOME Shell without a screen, and its pointer"""

    def __init__(self, folder):
        # Its own place for sockets. Otherwise, an app that is already open would answer instead, and
        # the services of the hidden desktop would take the place of the real ones.
        self.runtime = folder / 'run'
        self.runtime.mkdir(mode=0o700)
        self.environment = dict(os.environ, XDG_RUNTIME_DIR=str(self.runtime), WAYLAND_DISPLAY=DISPLAY)
        for variable in ('DISPLAY', 'XAUTHORITY', 'DBUS_SESSION_BUS_ADDRESS'):
            self.environment.pop(variable, None)
        self.log = open(folder / 'desktop.log', 'w')
        self.process = subprocess.Popen(
            ['dbus-run-session', '--', 'sh', '-c', f'echo $DBUS_SESSION_BUS_ADDRESS > "{folder}/bus"; exec gnome-shell --headless '
             f'--unsafe-mode --no-x11 --wayland-display={DISPLAY} --virtual-monitor 1920x1080'],
            env={k: v for k, v in self.environment.items() if k != 'WAYLAND_DISPLAY'}, stdout=self.log, stderr=self.log, start_new_session=True)
        for _ in range(100):
            time.sleep(0.2)
            if (self.runtime / DISPLAY).exists():
                break
        else:
            sys.exit(f'The desktop did not start, see {folder}/desktop.log')
        time.sleep(2)
        self.environment['DBUS_SESSION_BUS_ADDRESS'] = self.address = (folder / 'bus').read_text().strip()
        kind = Gio.DBusConnectionFlags
        self.bus = Gio.DBusConnection.new_for_address_sync(self.address, kind.AUTHENTICATION_CLIENT | kind.MESSAGE_BUS_CONNECTION, None, None)
        name = 'org.gnome.Mutter.RemoteDesktop'
        self.session = self.call(name, '/org/gnome/Mutter/RemoteDesktop', name, 'CreateSession')[0]
        self.do('Start')

    def call(self, to, path, interface, method, kind=None, *values):
        return self.bus.call_sync(to, path, interface, method, GLib.Variant(kind, values) if kind else None, None, 0, 5000, None).unpack()

    def do(self, method, kind=None, *values):
        name = 'org.gnome.Mutter.RemoteDesktop'
        self.call(name, self.session, name + '.Session', method, kind, *values)

    def maximize(self):
        window = 'global.get_window_actors().map(a => a.meta_window).find(w => w.get_window_type() === 0)'
        self.call('org.gnome.Shell', '/org/gnome/Shell', 'org.gnome.Shell', 'Eval', '(s)', f'(() => {{ const w = {window}; w.maximize(3); w.activate(0); }})()')

    def point(self, x, y):
        self.do('NotifyPointerMotionRelative', '(dd)', -5000.0, -5000.0)
        time.sleep(0.05)
        self.do('NotifyPointerMotionRelative', '(dd)', float(x), float(y))

    def stroke(self, speed):
        """A finger on a touchpad, which reports a hundred times a second"""
        start, reports = now(), round(STROKE * 100)
        for i in range(reports):
            self.do('NotifyPointerAxis', '(ddu)', 0.0, speed / 100, 4)
            time.sleep(max(0, start + (i + 1) / 100 - now()))
        self.do('NotifyPointerAxis', '(ddu)', 0.0, 0.0, 1 | 4)

    def wheel(self, steps):
        self.do('NotifyPointerAxisDiscrete', '(ui)', 0, steps)

    def close(self):
        os.killpg(self.process.pid, signal.SIGTERM)
        self.process.wait()
        time.sleep(1)
        for mount in ('doc', 'gvfs'):
            subprocess.run(['fusermount3', '-u', '-z', str(self.runtime / mount)], stderr=subprocess.DEVNULL)


def strokes(desktop):
    starts = []
    for speed in SPEEDS:
        starts.append(now())
        desktop.stroke(speed)
        time.sleep(0.75)
    return starts


def notches(desktop):
    starts = []
    for step in (1, 1, 1, 1, -1, -1):
        starts.append(now())
        desktop.wheel(step)
        time.sleep(0.6)
    return starts


def spin(desktop):
    start = now()
    for step in (1, -1):
        for _ in range(18):
            desktop.wheel(step)
            time.sleep(0.05)
    return [start]


def look(pictures, starts):
    """What is left of the movement on the screen"""
    gaps, uneven, behind = [], [], []
    for start, speed in zip(starts['strokes'], SPEEDS):
        moved = [t for t, way in pictures if way and start + 0.05 < t < start + STROKE]
        gaps += [b - a for a, b in zip(moved, moved[1:])]
        steps = [abs(way) for t, way in pictures if start + 0.1 < t < start + STROKE - 0.05]
        uneven.append(statistics.mean(abs(a - b) for a, b in zip(steps, steps[1:])) / statistics.mean(steps))
        place = 0
        for t, way in pictures:
            if t >= start:
                place += abs(way)
            if way and start + 0.25 < t < start + STROKE - 0.05:
                behind.append(t - start - place / abs(speed) / PIXELS)
    first = [next(t for t, way in pictures if t > start and abs(way) > 3) - start for start in starts['notches']]
    start = starts['spin'][0]
    turned = [t for t, way in pictures if way and start < t < start + 1.8]
    return {
        'finger_behind_ms': round(statistics.median(behind) * 1000, 1),
        'finger_uneven_percent': round(statistics.mean(uneven) * 100, 1),
        'finger_pictures_per_second': round(1 / statistics.mean(gaps), 1),
        'finger_longest_pause_ms': round(max(gaps) * 1000, 1),
        'wheel_first_ms': round(statistics.median(first) * 1000, 1),
        'wheel_pictures_per_second': round((len(turned) - 1) / (turned[-1] - turned[0]), 1),
    }


def measure(desktop, library, profiles, name, folder):
    app, _, branch = APPS[name].partition('//')
    out = profiles / 'scroll.bin'
    process = subprocess.Popen(
        ['flatpak', 'run', *([f'--branch={branch}'] if branch else []), '--nosocket=x11', '--nosocket=fallback-x11', f'--filesystem={profiles}',
         f'--env=LD_PRELOAD={library}', f'--env=SCROLL_OUT={out}', app, '--config-dir', str(profiles / name), '--windowed'],
        env=desktop.environment, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, start_new_session=True)
    try:
        time.sleep(6)
        desktop.maximize()
        desktop.point(1010, 620)
        time.sleep(12)
        starts = {}
        for part in (strokes, notches, spin):
            starts[part.__name__] = part(desktop)
            time.sleep(1)
    finally:
        os.killpg(process.pid, signal.SIGTERM)
        process.wait()
        time.sleep(2)
    ctypes.CDLL(str(library)).moves(str(out).encode(), str(folder / 'moves').encode(), TOP)
    out.unlink()
    pictures = [(float(t), int(way)) for t, way in (line.split() for line in open(folder / 'moves'))]
    return look(pictures, starts)


def main():
    profiles, rounds = pathlib.Path(sys.argv[1]).resolve(), int(sys.argv[2]) if len(sys.argv) > 2 else 3
    library = profiles / 'scroll.so'
    subprocess.run(['flatpak', 'run', f'--filesystem={HERE}:ro', f'--filesystem={profiles}', '--command=gcc', 'org.kde.Sdk//6.11',
                    '-O2', '-shared', '-fPIC', str(HERE / 'scroll.c'), '-o', str(library)], check=True)
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as folder:
        desktop = Desktop(pathlib.Path(folder))
        try:
            for name in APPS:       # The first start is slower
                measure(desktop, library, profiles, name, pathlib.Path(folder))
            for i in range(1, rounds + 1):
                for name in list(APPS)[::1 if i % 2 else -1]:
                    result = measure(desktop, library, profiles, name, pathlib.Path(folder))
                    print(json.dumps({'app': name, 'round': i, **result}), flush=True)
        finally:
            desktop.close()
            library.unlink()


if __name__ == '__main__':
    main()
