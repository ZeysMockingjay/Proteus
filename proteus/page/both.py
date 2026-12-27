#!/usr/bin/env python3
"""Makes one picture from a light and a dark one that differ only in their colours. It switches by itself.

    both.py light.svg dark.svg out.svg

A plain picture works everywhere, also where <picture> with two files does not.
"""
import pathlib
import re
import sys

COLOR = re.compile(r' ?(fill|stroke)="(#[0-9a-f]{6})"')


def both(light, dark):
    assert COLOR.sub('', light) == COLOR.sub('', dark), 'more than the colours is different'
    names = {}
    pairs = iter([(a[0], a[1], b[1]) for a, b in zip(COLOR.findall(light), COLOR.findall(dark))])

    def tag(match):
        found = [names.setdefault(next(pairs), f'c{len(names)}') for _ in COLOR.findall(match[0])]
        return re.sub(r'\s*(/?>)$', rf' class="{" ".join(found)}"\1', COLOR.sub('', match[0])) if found else match[0]

    body = re.sub(r'<[a-z][^>]*>', tag, light)
    rules = lambda i: ''.join(f'.{name}{{{pair[0]}:{pair[i]}}}' for pair, name in names.items())
    style = f'<style>{rules(1)}@media(prefers-color-scheme:dark){{{rules(2)}}}</style>'
    return re.sub(r'(<svg[^>]*>)', lambda m: m[1] + '\n' + style, body, count=1)


if __name__ == '__main__':
    light, dark, out = map(pathlib.Path, sys.argv[1:4])
    out.write_text(both(light.read_text(), dark.read_text()))
