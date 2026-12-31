# Performance ledger

What was made faster after version 1.11.0, why it was slow, and what the change did. How everything works and what was looked at first is in the [audit](proteus/performance/audit.md).

**How it was measured:** version 1.11.0 and the new one took turns on the same day, with a fresh start for each turn, a copy of the same profile, a window of the same size, and a quiet computer on mains power: an Intel Core i7-6500U (2 cores) with Linux. The server is a real one, 73 ms away, with 176 films and add-ons. The numbers are medians, with the lowest and highest value in brackets. All single values are in [`results.jsonl`](proteus/performance/results.jsonl). Repeat it with [`navigation.mjs`](proteus/benchmark/README.md#going-from-page-to-page).

## Results

| | 1.11.0 | 1.12.0 | |
|---|---|---|---|
| Click on a library until all visible posters are there | 618 ms (526 to 726) | 185 ms (172 to 196) | −70 % |
| … with a quick click, 60 ms after pointing at it | 728 ms (623 to 794) | 199 ms (187 to 218) | −73 % |
| First visit in a day, first posters | 1395 ms (1352 to 1471) | 666 ms (617 to 728) | −52 % |
| First visit in a day, all visible posters | 1747 ms (1633 to 1948) | 1017 ms (889 to 1090) | −42 % |
| … with a server 250 ms further away | 1898 ms (1711 to 2143) | 1173 ms (1044 to 1289) | −38 % |
| Back from a film to the same place in the library | 405 ms (276 to 441) | 269 ms (244 to 378) | −34 % |
| … how far the page is off then | 56 px, 9 of 9 times | 0 px, 9 of 9 times | fixed |
| Click on a poster until the page of the film is there | 489 ms (460 to 524) | 339 ms (316 to 356) | −31 % |
| Play until the player can be used | 630 ms (617 to 742) | 448 ms (435 to 485) | −29 % |
| Play until the film runs | 723 ms (643 to 867) | 609 ms (478 to 763) | −16 %, within the spread |
| Installing on Windows, two computers of GitHub | 12.3 and 14.6 s (1.10.0) | 6.7 and 7.5 s | −45 and −49 % |
| Size of the Windows setup | 150.9 MB (1.10.0) | 135.2 MB | −10 % |
| Home page, search, five libraries in a second | | | about the same |
| Memory of the page's scripts after 5 rounds through all libraries | 32 to 33 MB | 32 to 33 MB | the same |
| Space on the disk, Linux | 264.4 MB | 264.1 MB | the same |

Libraries: 9 clicks in 3 starts each. Films: 20 films in 2 starts each, the middle one of every five counts. Installing: 5 times each. The laptop was in its balanced power mode. Libraries were measured before the last change (P12), which only concerns the page of a film. Memory, search and rapid clicks were measured with the first changes, not again.

## Changes

### P1: One event for every change of the page
- **Files:** `native/proteusWay.js` (new), `proteusAhead.js`, `proteusCards.js`, `proteusLens.js`, `proteusLists.js`, `SystemComponent.cpp`
- **Problem:** getting library lists early, dropping posters nobody waits for, and the page change of the Lens theme did nothing after a click.
- **Cause:** they waited for `hashchange`. The web app changes the address with `history.pushState`, which causes no event. Counted on a real click: `hashchange` 0, `popstate` 0, `pushState` 1.
- **Change:** a small script wraps `pushState` and `replaceState` and reports each change once, before the new page is built.
- **Benchmark:** the lists of a library are remembered after a visit: 0 before, 2 now. Before, that storage was empty in a profile used for weeks. The effect on time is part of P2 and P6.
- **Risk:** low. If a future web app replaces these functions, the features rest again, as before.

### P2: Library lists before the click, asked for once
- **Files:** `proteusAhead.js`
- **Problem:** the first visit asked for its list after the click, and an answer still on its way was ignored and asked for again.
- **Change:** the list is asked for once the pointer has rested on the link for 50 ms. A click before the answer waits for that answer. Going to another library cancels it. Nothing is asked for that the web app would not ask for itself: it keeps a list for 60 seconds.
- **Benchmark:** the page has its list 3 ms after asking, instead of about 280 ms with 250 ms of extra latency.
- **Alone, this did not make the first visit faster** (1517 to 1487 ms, within the spread), because P3 and P4 held it up. It counts with a distant server and once those are gone.
- **Risk:** an old list after a change elsewhere. It is used for 20 seconds at most, and thrown away when the server reports a change.

### P3: A single sign that took half a second
- **Files:** `proteusTheme.js`
- **Problem:** after the first click on a library, the page stood still for about 0.5 s.
- **Cause:** the bar of a library contains "∙", which neither Geist nor Noto Sans has. The browser then went through Jellyfin's five font families for Chinese, Japanese and Korean, about 200 parts each, 75 ms per family. Once per start, for whichever rare sign comes first.
- **Change:** the font of the system comes before those five.
- **Before and after:** laying out that page 503 ms, now 25 ms (−95 %).
- **Risk:** a rare sign may look slightly different. Chinese, Japanese and Korean still use Jellyfin's fonts, unless the system font has them. The first such title still costs about 0.4 s. *Legacy Jellyfin* keeps its own order, and so the wait.

### P4: The background picture after the posters
- **Files:** `proteusLens.js`
- **Problem:** Proteus Lens painted its background picture, up to 0.27 s of work, just when the posters should have been built.
- **Change:** it waits for 0.35 s and then for a quiet moment, 0.9 s at most. Pictures of films and of the home page still come at once.
- **Benchmark:** with P3 and P5, the first visit went from 1398 to 755 ms in the first comparison. The three were not measured one by one.
- **Risk:** the picture behind a list appears a little later.

### P5: The program parts of libraries in advance
- **Files:** `proteusAhead.js`
- **Change:** they are loaded in a quiet moment, like those for films already were.
- **Risk:** low. A few small files more after a start, which the browser keeps.

### P6: Posters of an unusual shape
- **Files:** `proteusCards.js`
- **Problem:** 3 of 27 visible posters came about 0.44 s after the others.
- **Cause:** a film without a poster shows its wide picture. That made the script forget the addresses it had learned for all others, and it had none for such films. After a start, it knew none at all.
- **Before and after:** all visible posters 741 ms, now 190 ms (−74 %).
- **Risk:** a wrong guess loads a picture twice. None was seen.

### P7: Fewer posters at once in very long lists
- **Files:** `proteusCards.js`
- **Change:** of a list with more than 200 films, 120 posters are loaded ahead instead of 260.
- **Before and after:** with 1,000 films in one page, 423 posters loaded in the first 6 seconds, now 132 (one run each).
- **Risk:** jumping far down shows frames a little longer.

### P8: The right place on the way back
- **Files:** `proteusCards.js`
- **Problem:** the page moved by 56 px after opening a library, and ended 56 px off on the way back.
- **Cause:** the web app keeps space free for the second bar, but only measures it once the posters are built. On the way back, the browser then moved on by that height.
- **Change:** the space grows with the bar, in the same picture, and the place is kept.
- **Before and after:** 56 px off, now 0, in 9 of 9 tries each.
- **Risk:** low. It only acts on that bar, and the place only within 2 seconds of a page change without any input.

### P9: The Windows installer
- **Files:** `JellyfinDesktop.iss.in`, `CompleteBundleWin.cmake.in`, `WindowsInstaller.cmake`, `proteus-windows.yml`, `install-time.ps1` (new)
- **Problem:** installing takes long.
- **Cause:** 489 MB are unpacked with LZMA2, which Inno Setup reads with one thread. Another 25 MB are Microsoft's own installer for its runtime.
- **Change:** Zstandard instead of LZMA2, if Inno Setup is version 7.2 or newer; otherwise as before. The runtime lies next to the program. Only the languages of the user are installed. Fewer pages to click through, and Windows is asked about two files in use instead of all of them.
- **Benchmark:** medians of 5 installations in turns, on two computers of GitHub: 12.3 s before and 6.7 now, and 14.6 and 7.5 s. An update takes just as long as the first installation.
- **Risk:** Inno Setup 7.2 is still a preview. The workflow loads exactly one version of it and checks it, and falls back to the stable one.

### P10: Files nobody opens
- **Files:** `CompleteBundleWin.cmake.in`, `JellyfinDesktop.iss.in`, `GenerateQtResources.cmake`, `slim.sh`
- **Windows:** the shader compiler for Direct3D 12 (15.8 MB, the window uses OpenGL), 52 of 54 languages of the browser engine, texts of Qt's own dialogs, descriptions for editors, and libraries that nothing links to. Every remaining library was checked for what it needs.
- **Linux:** sounds, test films, an old start picture, descriptions for editors: 0.5 MB. 80 % of the 264 MB is the browser engine, and nothing in it can be left out without building it anew.
- **Risk:** a Windows language added later is missing in the browser engine's own texts until the next update; they are English then. The portable version has all of them.

### P11: A rule for each button
- **Files:** `proteusLens.js`, `proteusTheme.js`
- **Problem:** the new look of 1.12.0 made the page of a film 35 ms slower than in 1.11.0. The benchmark before the release found it.
- **Cause:** rules for all buttons at once, as one `:is(…)` with a long list. The browser can't look those up by class and tries each of them on every element: 14,000 tries in the test, most without a hit.
- **Change:** one rule for each kind of button, equally strong as before.
- **Before and after:** working out the styles of a film's page 239 ms, now 192 (1.11.0: 189 to 218).
- **Risk:** low. The pages look the same.

### P12: The title of a film before its picture
- **Files:** `proteusLens.js`
- **Problem:** the large picture behind a film was drawn before its page. Since P1 reports the change at once, even before the web app could begin.
- **Change:** the picture waits for the page, and then until the title is there, 0.5 s at most.
- **Before and after:** from the click to the title and the play button 466 ms, 438 once the page came first, and now 305 (medians of 6 films).
- **Risk:** the picture comes a moment after the text.

## Regression report

| Checked | Result |
|---|---|
| Tests of the project (8) | all pass |
| Proteus Lens, Proteus Glass, Legacy Jellyfin: films, series, collections, page of a film | look right, no errors |
| Playing a film from its page, and back | works |
| Five libraries in a second, 6 times | always the right page, nothing left over, nothing asked for twice |
| Search | same speed, older questions are cancelled |
| 1,000, 5,000 and 10,000 films in one page | about the same: first posters after 1.4, 4.3 and 10.5 s (before: 1.9, 4.7 and 10.8 s) |
| Start, memory, scrolling, films with H.264 and HEVC | the same as 1.11.0 |
| Windows, on GitHub: tests, installing, starting, playing a film, updating itself | works |
| *Keep Proteus Ready* | back after 55 ms (25 to 59) |

**Not tested:** Windows on a real computer, a real touchpad, resuming after the laptop slept, and other servers.

**Worth knowing:** on the day of the test, Jellyfin Desktop and both versions of Proteus needed more processor time than two days before, for films and for scrolling. The old version was hit just as much as the new one, so it is not a change in Proteus. The laptop was in its balanced power mode, and the kernel was updated in between. Either may be the reason, but that was not tested.

## What is next

| | Opportunity | Effect | Effort | Risk |
|---|---|---|---|---|
| 1 | Build libmpv for Windows without what nobody uses. It is 119 MB, the largest file after the browser engine | high | medium | medium |
| 2 | Keep the last library as it is, for a way back in one picture | high | high | high |
| 3 | *Keep Proteus Ready* on Windows | high | medium | medium |
| 4 | Recycle posters in lists without pages. 10,000 films still take 10 s | only for a few | high | high |
| 5 | Updates that only load what has changed | medium | high | medium |
| 6 | The fonts for *Legacy Jellyfin* and for the first Asian title | small | low | low |
