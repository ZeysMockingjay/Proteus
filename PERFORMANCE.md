# Performance ledger

What was made faster after version 1.11.0, why it was slow, and what the change did. How everything works and what was looked at first is in the [audit](proteus/performance/audit.md).

**How it was measured:** version 1.11.0 and the new one took turns on the same day, with a fresh start for each turn, a copy of the same profile, a window of the same size, and a quiet computer on mains power: an Intel Core i7-6500U (2 cores) with Linux. The server is a real one, 73 ms away, with 176 films and add-ons. The numbers are medians, with the lowest and highest value in brackets. All single values are in [`results.jsonl`](proteus/performance/results.jsonl). Repeat it with [`navigation.mjs`](proteus/benchmark/README.md#going-from-page-to-page).

## Results, 1.12.0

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

## Results in power saver, 1.13.0

The same laptop in its power saver mode, on 1 January 2027, with the same profile, window and server. 1.12.1 took turns with the last test version. The finished app was measured right after that and gave the same picture; its numbers are here. Middle values, with the fastest and the slowest in brackets. "Visible" is when the new page, its copy or its drawing is on the screen.

| | 1.12.1 | 1.13.0 | |
|---|---|---|---|
| Start until the home page is visible | 11.0 s (10.5 to 11.2) | 4.2 s (4.1 to 4.3) | −62 % |
| Click on a film until its page is visible | 994 ms (887 to 1112) | 133 ms (109 to 151) | −87 % |
| … a series | 979 ms (921 to 1175) | 113 ms (95 to 430) | −88 % |
| … a season | 1255 ms (1081 to 1401) | 110 ms (79 to 123) | −91 % |
| … an episode | 1436 ms (1247 to 3149) | 82 ms (67 to 93) | −94 % |
| Closing a film until its page is visible | 1006 ms (963 to 1258) | 213 ms (141 to 315) | −79 % |
| … until the real page with its buttons is there | 1007 ms (965 to 1260) | 1088 ms (1023 to 1286) | +8 % |
| Click on a library until it is visible: films | 601 ms (189 to 658) | 178 ms (155 to 193) | −70 % |
| … series | 660 ms (510 to 757) | 176 ms (139 to 368) | −73 % |
| … until the real library is there: films | 602 ms (416 to 658) | 736 ms (619 to 814) | +22 %, behind the copy |
| Back to a library | 521 ms (476 to 572) | 116 ms (104 to 147) | −78 % |
| Back to a season, to a series | 428 and 458 ms | 410 and 435 ms | within the spread |
| *Play* until the film runs | 1149 ms (1008 to 1303) | 1152 ms (865 to 1611) | the same |
| Processor time after the click: film | 1684 ms | 1326 ms | −21 % |
| … series, season, episode | 2120, 1637, 2195 ms | 1841, 1157, 1923 ms | −13, −29, −12 % |
| … closing a film | 1989 ms | 1450 ms | −27 % |
| … home page, libraries | | | about the same |
| Memory of the page's scripts after the tour | 57 MB | 60 MB | +3 MB |

Pages: 9 tours with 1.12.1 and 6 with 1.13.0. Starts: 4 each, after one that doesn't count. Libraries had been opened before; the very first time, they have no copy yet. The films were a local clip, so the server never heard of them.

**What stays slow:** the browser inside Qt compiles all scripts of the web app anew at each start, about 2.6 seconds in power saver. Chrome keeps the result between two starts, Qt WebEngine can't be told to. That would need a browser engine built for Proteus.

## Results for smoothness, 1.14.0

The same laptop on mains power in its performance mode, on 1 January 2027. 1.13.1 and the finished 1.14.0 took turns, four rounds each, and more where it says so. The pointer, the mouse wheel and the touchpad were real ones for the desktop (virtual devices, through its own remote control), not events made up inside of the browser. Middle values, with the lowest and the highest in brackets. All single values are in [`results.jsonl`](proteus/performance/results.jsonl).

| | 1.13.1 | 1.14.0 | |
|---|---|---|---|
| Crossing the posters of *Continue Watching*, 4 s: pictures on which the page is out of date | 110 of 232 (103 to 114) | 2 of 234 (0 to 4) | −98 % |
| … the longest wait for an answer of the page | 111 ms (95 to 123) | 46 ms (39 to 51) | −59 % |
| … times the browser went through all of its memory | 12 (9 to 13) | 1 (0 to 2) | |
| Crossing the posters of a library, 4 s: pictures on which the page is out of date | 105 of 246 (75 to 121) | 8 of 246 (5 to 16, eight rounds) | −93 % |
| Scrolling in the settings window: pictures missing on the screen | 17 of 143 (1 to 29) | 1 of 143 (always), twelve rounds each | −94 % |
| Searching once more: slowest answer to a key | 736 ms | 436 ms, six searches each | −41 % |
| … how long the page stood still at most | 732 ms (700 to 1208) | 445 ms (416 to 644) | −39 % |
| Scrolling the home page, a library and a film page | 0 to 5 % missing | 0 to 3 % missing | about the same, it was good before |
| Opening a menu, the first search after a start, opening a library, back to the home page | | | the same |
| Start, playing a film, closing it | | | the same |
| Memory of all processes after the walk through the pages | 293 MB | 309 MB | +5 %, probably for the finished pictures of P26 |

**How smooth is measured:** by the pictures that really reach the screen (`Display::FrameDisplayed` in a trace of the browser), and by how often the page could not answer in time for one of them. Two traps, both walked into: events made up inside of the browser turn each step of the wheel into a movement of its own, and look far worse than a real wheel. And where nothing moves, no new picture is drawn, which looks like a missing one. So for the posters of a library, a small dot was moving all the time.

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

### P13: No detour at the start
- **Files:** `webview.qml`, `proteusWay.js`
- **Problem:** in power saver, a start took 4 to 6 seconds longer than it had to.
- **Cause:** Proteus goes straight to the server it knows. If there was no answer after 3 seconds, it took the long way over its own start page. In power saver, the browser alone needs 2 seconds until it even asks. So a server that answers in 0.1 seconds counted as silent, at every start.
- **Change:** the page reports as soon as it exists, which stops the clock. A server that really doesn't answer has 6 seconds.
- **Before and after:** the page begins to load after 7.8 s, now 2.5 s (middle of 4 starts each).
- **Risk:** if the server is off, the page that says so comes 3 seconds later than before.

### P14: The first thing drawn is complete
- **Files:** `proteusHome.js`
- **Problem:** the copy of the home page was ready early, but waited behind the scripts of the web app for its pictures.
- **Cause:** each picture came out of the cache of the browser, and the page has to be free for that. It wasn't for more than a second.
- **Change:** the copy brings its pictures with it, as small as they are shown (about 140 KB in all). It is drawn as soon as there is a document.
- **Before and after:** the home page was visible 6.6 to 7.3 s after the start without its own pictures, and after 4.5 to 4.7 s with them (single starts during the work).
- **Risk:** low. Without the small pictures, it works as before.

### P15: Less to do for the scripts of Proteus at the start
- **Files:** `proteusLens.js`, `proteusSpeed.js`, `proteusTheme.js`, `webview.qml`
- **Problem:** 0.5 to 0.9 seconds of a start were Proteus' own work.
- **Cause and change:** the fine grain on the buttons was drawn, packed and unpacked again (157 to 231 ms). It is now written straight into a file in the memory (16 ms). Which style rules of large add-ons are slow was worked out at every start and is now written down. The player is read from the disk once the home page can be seen, not at the same time. The bars of *Proteus Lens* no longer calculate a glass edge that nobody can see there.
- **Risk:** low. The notes about style rules belong to the exact version of an add-on.

### P16: The page of a film right after the click
- **Files:** `native/proteusQuick.js` (new), `SystemComponent.cpp`
- **Problem:** after a click on a film, a series, a season or an episode, the old page stood still for 1 to 1.8 seconds.
- **Cause:** the web app builds the new page in one go, and add-ons join in. That can't be shortened enough from the outside.
- **Change:** what the page will say is known by then, because it was asked for while the pointer rested on the poster. Title, facts, text and buttons are drawn at once, each in its final place. The real page takes over when it is there. *Play* already works on the drawing. The same happens after a film.
- **Before and after:** see the table.
- **The price:** after a film, the real page with its buttons comes 0.1 to 0.4 s later than before, because the drawing goes first.
- **Risk:** medium. The places come from the last real page, so another theme or an add-on could move them. Then something moves by a few pixels when the real page comes. Only for *Proteus Lens*.

### P17: Libraries right after the click
- **Files:** `proteusHome.js`, `proteusWay.js`
- **Problem:** a library needed more than half a second in power saver, the first one after a start more than a second.
- **Change:** the last seven libraries keep a copy like the home page does, four of them also for the next start. A click shows it at once, and the real library takes over when its posters are loaded and unpacked. A library that hasn't changed isn't copied again.
- **Before and after:** see the table.
- **A mistake on the way:** the first version told the styles with `html:has(…)` that a copy is on the screen. That made every small change of the page cost 115 ms instead of 11, and a library 0.9 s more work. The copy of the home page had had such a rule for several versions. Now a mark at the root of the page says it, for free.
- **Another one:** copies were also made of pages that were still being built. Now a copy is only made once all visible posters are there and nothing moves.
- **Also fixed:** the copy of the home page stayed longer than it had to (4.6 s, now 2.3 s), because its check stopped at the first poster below the window and then waited 3 seconds for nothing.
- **Risk:** medium. For one to two seconds, the copy can only be clicked and scrolled away. A film that was just added shows up that much later. The real library is there about 0.1 s later than before, behind the copy.

### P18: Not in the middle of a change
- **Files:** `proteusSpeed.js`, `proteusWay.js`, `proteusLens.js`, `proteusSearch.js`, `proteusPlayer.js`
- **Problem:** a single page change worked out the layout of the page up to twenty times.
- **Cause:** whoever asks how large something is while the page is being built makes the browser answer on the spot, and again after the next change. Up to 13 rows with their buttons did that, the web app when it looks for the button that gets the focus (0.28 s after a film), an add-on for the buttons at the top (0.14 s), and Proteus itself.
- **Change:** such questions wait until right after the next picture of the window, when the answer is free.
- **Before and after:** the processor time after a click on a season went from 1.64 to 1.16 s, and after closing a film from 1.99 to 1.45 s. All pages are in the table.
- **Risk:** low to medium. The focus comes a moment later than before.

### P19: Ready before the first film
- **Files:** `proteusAhead.js`, `proteusLens.js`
- **Problem:** the first film after a start took 2.3 seconds or more.
- **Cause:** the web app asks for eleven small program parts only then, one after the other, and Proteus calculated the fade of the large picture (0.33 s).
- **Change:** Proteus writes down which parts a page needed. From the next start on, they are loaded while nobody does anything, and the fade is calculated then too.
- **Before and after:** the real page of the first film after 1.4 s.
- **Risk:** low. Parts that no longer exist in a new version are skipped.

### P20: Cleaning up at a better time
- **Files:** `main.cpp`
- **Problem:** now and then, a page change took a quarter of a second longer.
- **Cause:** the browser cleaned up the memory of the scripts in the middle of it.
- **Change:** it may use a bit more before it has to. Proteus cleans up anyway once the page is quiet.
- **Before and after:** a tour through eleven pages: 7 large clean-ups with 519 ms, now 4 with 212 ms. The longest one 242 ms, now 79. One tour each. The memory at the end was the same, 54 MB.
- **Risk:** low. Between two quiet moments, it can be more.

### P21: The Windows setup draws only what is seen
- **Files:** `setup-look.iss`, `setup-look.py` (both new), `JellyfinDesktop.iss.in`
- **Problem:** with its window, an installation took twice as long as without one.
- **Cause:** the setup unpacks and draws in the same thread. At every step, its own progress bar was drawn again.
- **Change:** the setup has one page in the look of Proteus, in front of the normal wizard. The bar and the texts of the wizard behind it are hidden and only count. The pictures of the logo are read and shrunk once, while the first page is shown.
- **Before and after:** 3.7 s with the normal wizard, now 2.0 to 2.2 s, and 1.8 s without any window. Measured with Wine on the laptop, with a package of 120 MB that can't be compressed, two to three times each.
- **Risk:** if anything in the new page fails, the normal wizard is shown.
- **On Windows,** on a computer of GitHub: 8.5 s with the window, while pictures were taken of it all the time. There is no number for the old window there. Without a window, as for updates from within Proteus, nothing changed: 7.4 s, and 7.7 s for 1.13.0. The setup has grown from 135.3 to 137.5 MB.

### P22: Measuring only when it costs nothing
- **Files:** `proteusLens.js`, `proteusTheme.js`, `proteusSpeed.js`, `proteusWay.js`
- **Problem:** while the pointer moved, the page could not keep up. Every second picture on the screen showed an old state: the light was behind the pointer, and buttons came late.
- **Cause:** for each movement, the light asked where up to 80 buttons are, right after it had changed some. Each time, the browser had to work out the whole page for that. And the watcher that spares add-ons needless work looked at every one of these changes.
- **Change:** places are measured right after a picture was drawn, when the answer is known anyway, and kept until the page moves. The light only writes, and only to what is within its reach. What is far away changes in larger steps. The watcher ignores what only the light writes.
- **Before and after:** the light took 515 ms of the processor in 4 s, now 54. The watcher 165, now 24.
- **Risk:** up to 0.4 s after something has moved by itself, the light can stand where it was before.

### P23: Not for a pointer that only passes
- **Files:** `proteusWay.js`, `proteusSpeed.js`, `proteusTheme.js`, `proteusCards.js`, `proteusLens.js`, `proteusQuick.js`, `proteusAhead.js`
- **Problem:** each poster on the way of the pointer got its buttons, grew, and had its film fetched, for a fifth of a second.
- **Change:** all of that waits until the pointer rests on a poster for 0.06 s and has slowed down. A click or the keyboard never waits. The five buttons of a poster fade together, not each in a layer of its own.
- **Before and after:** see the table. With P22, the page is busy for 70 % of the time while the pointer crosses a library, before for 98 %.
- **A trap on the way:** in the first version of this, a click right after reaching a poster was lost. In a library, the picture does nothing by itself: the layer with the buttons above it opens the film, and that came too late. Now nothing changes on a poster while the mouse button is down, and the click is given to that layer. No measurement had shown it, only a walk through the pages with real clicks.
- **Risk:** the buttons of a poster come 0.06 s later.

### P24: The large picture of the home page
- **Files:** `proteusLens.js`
- **Problem:** while the pointer crossed *Continue Watching*, the browser went through all of its memory 9 to 18 times in 4 seconds.
- **Cause:** each poster on the way changed the large picture, and each change drew three more as large as the window, 8 MB each. They stayed until the next clean-up: up to 510 MB.
- **Change:** the soft versions are drawn as small as they are fine, and everything is given back at once. With P23, a picture only changes when the pointer stays.
- **Before and after:** 12 clean-ups, now 1. The picture is the same: compared in blocks of 8 by 8 pixels, the largest difference is 2 of 255.
- **Risk:** low.

### P25: The second search
- **Files:** `proteusCards.js`, `proteusSpeed.js`
- **Problem:** the second search and every one after it stood still for 0.7 to 1.4 s.
- **Cause:** two things, each with the 600 posters of the search before. Proteus went through a list that the browser counts from its start again after every change. And an add-on of the server looked for its button in the whole page after every change. Proteus slows down such add-ons, but did not recognise those that come with the *JavaScript Injector*.
- **Change:** a list that stays as it is, and these add-ons are recognised.
- **Before and after:** the page is blocked for 1.3 s in all, before 2.8 s. The rest is the web app and another add-on that build their posters.
- **Risk:** an add-on from the *JavaScript Injector* hears of a change up to 0.2 seconds later, as all others do since 1.0.

### P26: Lists and windows that scroll inside of a page
- **Files:** `main.cpp`
- **Problem:** in the settings window, every eighth picture was missing while scrolling.
- **Cause:** the browser drew all of it again for each step. It only makes a finished picture of it, which is then moved, on fine screens. On others it prefers letters with coloured edges, and those can't be on such a picture.
- **Change:** `--enable-prefer-compositing-to-lcd-text`, a switch of the browser.
- **Before and after:** 17 of 143 pictures missing, now 1, twelve rounds each.
- **Risk:** on Windows with a normal screen, letters in such lists may have grey edges now, not coloured ones. On the laptop with Linux, they look the same.

## Tried and left out

**For smoothness, 1.14.0:** the web app locks the page while a menu is open. Leaving that out saves 1.5 ms, so it stays. That a menu needs about 0.1 s to open is the work of the web app itself.


What other browsers do to be fast, tried in Proteus 1.13.0 on 1 January 2027. The laptop was in its performance mode, the versions took turns.

| Trick | Result |
|---|---|
| 19 switches of Chromium that Chrome turns on from afar, or tries out, and that Qt leaves off (network and drawing tasks, decoding pictures ahead, messages between processes, and others) | 3 starts and 3 tours through the pages each: the first picture of a page came later, 677 instead of 533 ms in eleven pages together. Nothing else was clearly better |
| More threads for drawing, and drawing without copies (`--num-raster-threads=4 --enable-zero-copy`) | no gain, 3 each |
| More room for young data of the scripts (`--min-semi-space-size`, 8 and 16 MB) | looked like 18 % less blocking at the start after 3 starts. After 12 starts each, nothing was left of it: −52 ms of 1278, somewhere between −160 and +125 |
| Never forgetting translated scripts (`--no-flush-bytecode`) | no reliable gain, 3 each |
| Translating all scripts ahead, in the background (`--no-lazy`) | no gain, 12 starts each |
| The quick first stage of translation for everything (`--always-sparkplug`) | the home page is there 60 ms later, 12 starts each |
| Keeping translated scripts between two starts, as every browser does | not possible from outside. Qt WebEngine never turns it on, see 6 below |
| Building the engine for newer processors, as Thorium does | needs an engine of our own. In public tests, Thorium is not faster than Chrome |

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

**Checked again for 1.13.0:** all 8 tests, the three themes, 32 wild tours through the pages (always the right page, no errors; once, the copy of the home page was still there after 4 s, and then left by itself), playing and closing a film, a start without a server, and one with a server that never answers (the address page comes after 6 s).

**The new setup, with Wine:** installing, updating, cancelling halfway, for everyone, quietly, starting Proteus again afterwards, removing with and without the settings, only with the keyboard, and at 100, 125 and 150 %. On Windows, on a computer of GitHub: installing, updating while Proteus is open, and removing. Not tested anywhere: the question of Windows for administrator rights, which *For everyone* leads to.

**Checked again for 1.14.0:** all 8 tests, the three themes, two walks through all kinds of pages, 16 wild tours (always the right page, no errors), 540 quick clicks on posters at ten different moments (none is lost), and 34 that open a film or series, also 0.15 to 1.2 s after opening a library (always the right one).

**Not tested:** Windows on a real computer, a real touchpad, resuming after the laptop slept, and other servers.

**Worth knowing:** on the day of the test, Jellyfin Desktop and both versions of Proteus needed more processor time than two days before, for films and for scrolling. The old version was hit just as much as the new one, so it is not a change in Proteus. The laptop was in its balanced power mode, and the kernel was updated in between. Either may be the reason, but that was not tested.

## What is next

| | Opportunity | Effect | Effort | Risk |
|---|---|---|---|---|
| 1 | Build libmpv for Windows without what nobody uses. It is 119 MB, the largest file after the browser engine | high | medium | medium |
| 2 | Keep the last library as it is, so that the copy is not needed on the way back | small since P17 | high | high |
| 3 | *Keep Proteus Ready* on Windows | high | medium | medium |
| 4 | Recycle posters in lists without pages. 10,000 films still take 10 s | only for a few | high | high |
| 5 | Updates that only load what has changed | medium | high | medium |
| 6 | A browser engine that keeps the compiled scripts between two starts | 2 to 3 seconds per start in power saver | very high | high |
| 7 | The fonts for *Legacy Jellyfin* and for the first Asian title | small | low | low |
