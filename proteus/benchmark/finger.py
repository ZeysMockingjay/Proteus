#!/usr/bin/env python3
"""A finger on a touchpad that moves the page under the middle of the screen, for run.mjs.

    python3 finger.py <units a second> <seconds>

It uses the pointer of the GNOME desktop that it is started on.
"""
import sys
import time

import gi
gi.require_version('Gio', '2.0')
from gi.repository import Gio, GLib

NAME = 'org.gnome.Mutter.RemoteDesktop'
bus = Gio.bus_get_sync(Gio.BusType.SESSION)


def call(path, interface, method, kind=None, *values):
    return bus.call_sync(NAME, path, interface, method, GLib.Variant(kind, values) if kind else None, None, 0, 5000, None).unpack()


speed, seconds = float(sys.argv[1]), float(sys.argv[2])
session = call('/org/gnome/Mutter/RemoteDesktop', NAME, 'CreateSession')[0]
do = lambda method, kind=None, *values: call(session, NAME + '.Session', method, kind, *values)
do('Start')
time.sleep(0.3)     # The first movement gets lost otherwise
do('NotifyPointerMotionRelative', '(dd)', -5000.0, -5000.0)
time.sleep(0.05)
do('NotifyPointerMotionRelative', '(dd)', 960.0, 640.0)
time.sleep(0.4)
print('starts', flush=True)
start, reports = time.monotonic(), round(seconds * 100)
for i in range(reports):
    do('NotifyPointerAxis', '(ddu)', 0.0, speed / 100, 4)
    time.sleep(max(0, start + (i + 1) / 100 - time.monotonic()))
do('NotifyPointerAxis', '(ddu)', 0.0, 0.0, 1 | 4)
do('Stop')
