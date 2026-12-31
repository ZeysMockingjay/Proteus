# How Proteus gets its speed, and where it lost some

An audit of version 1.11.0 (commit `7d656f2`): what is there, how it works, what is missing. The numbers are from one laptop (Intel Core i7-6500U, Ubuntu, Flatpak) and one real server with 176 films, 32 series and 20 collections, about 73 ms away. What was changed because of it, with before and after, is in [PERFORMANCE.md](../../PERFORMANCE.md).

## Architecture

```
jellyfin-desktop (C++, Qt 6)                          the page (jellyfin-web, from the server)
  main.cpp ── settings, profile, engine options
     └─ webview.qml ── WebEngineView ───────────────►  native shell + proteus*.js, put in before
         │  quick start of the saved server              any script of the page (SystemComponent.cpp,
         │  splash until the first picture                getNativeShellScript)
         │  "Keep Ready": hide, then freeze               │
     ├─ Scrolling.cpp ── wheel and finger, ~60/s ─────►   ├─ proteusHome    copy of the home page
     ├─ PlayerComponent ── libmpv, own threads ◄──────    ├─ proteusAhead   shared and early requests
     ├─ UpdateComponent / ReleaseUpdater                  ├─ proteusCards   posters bit by bit
     └─ WebChannel (window.api) ◄─────────────────────►   ├─ proteusSpeed   styles and watchers of add-ons
                                                          ├─ proteusMemory  clean-up at rest
                                                          └─ theme, lens, glass, fog, lists, player …
```

| Path | What happens | Where the time goes |
|---|---|---|
| **Cold start** | process → settings → QML window with splash → page of the saved server, without asking first → scripts → copy of the home page → real page behind it → swap | engine and page of the server; the copy hides most of it |
| **Kept ready** | close = hide, after 5 s the page is frozen; open = show and thaw | one picture |
| **Click on a library** | `history.pushState` → React Router → list from the memory of the query cache, else 5–6 requests → React builds the grid → `proteusCards` builds the first rows, the rest later → pictures | requests when the list is unknown, else about 320 ms of styles and 220 ms of React on this laptop |
| **Click on a film** | the film was asked for while the pointer rested on it → page → its film is prepared in mpv | building the page |
| **Back** | home: the copy. Library: built again from the query cache, browser restores the place | building the page |
| **Search** | 240 ms after the last key → requests, older ones are cancelled by the web app | the server (about 0.9 s here) |

Threads: the window, QML and the bridge are on the GUI thread; mpv, the update download (Qt Network) and the browser engine have their own threads or processes. Nothing on the GUI thread waits for the network. Settings are written with small synchronous file writes when they change.

## The 13 capabilities

| # | Capability | There? | Where | How it works | What is missing | Worth it? |
|---|---|---|---|---|---|---|
| 1 | Navigation prefetching | Built, **but broken for libraries** | `proteusAhead.js` `look`, `lookForLibrary`, `fetchLists`, `prepare` | Film after 70 ms under the pointer or with the focus; how to play it and its first seconds while its page is open; library lists | It learned the addresses of a library on `hashchange`. A click on a link never causes one, so it never learned any | **Yes** |
| 2 | Poster prefetching | Yes | `proteusAhead.js` `fetchPosters`; `proteusCards.js` `bring`, `loadNext` | All posters once, two at a time at rest (1,500 a library); in a library 6 at a time, in the direction of the finger | Posters with another shape were left out | A little |
| 3 | Image caching | Yes | HTTP cache of the engine; `proteusCards.js` `kept` (260) | The server lets the browser keep posters for a year. Decoded ones of the next rows are held | Nothing measurable | No |
| 4 | Request deduplication | Partly | `proteusAhead.js` `share`, `settingsFor`, `askQuestion` | Film, intros, settings of add-ons and playback questions share one answer | A list that was still on its way was asked for a second time | **Yes** |
| 5 | Request cancellation | Partly | the web app (search, queries); `proteusCards.js` | Search and queries are cancelled; waiting posters are dropped when the page changes | The posters listened to `hashchange` too, so a click dropped nothing. Early lists were never cancelled | Yes |
| 6 | Page state preservation | Yes | jellyfin-web keeps 3 pages; its query cache, written later by `proteusSpeed.js` | Lists are there at once for a day | Libraries are built again each time | Hard |
| 7 | Scroll position | Yes, but **56 px off** | browser, and `proteusCards.js` placeholders with their final size | The page has its height at once | The space below the top bar grew late, so everything moved | **Yes** |
| 8 | Progressive libraries | Yes | `proteusCards.js` `build`, `buildRest`, `sketch` | Two rows now, the rest in slices of a few ms; frames with a picture until then | Posters of an odd shape came late | A little |
| 9 | DOM virtualization | No, but posters outside stay empty frames | `proteusCards.js` | 100 films a page; empty frames cost 1 element instead of about 25 | Only matters if somebody turns the pages off | Only then |
| 10 | Home page snapshots | Yes | `proteusHome.js` | Flat copy, also on the way back, tied to user, size, version and theme | Works on every way tested | No |
| 11 | Background preparation | Yes | `webview.qml` `keepReady`; `UpdateComponent` | Hidden and frozen, back in 29 ms | Linux only | Small |
| 12 | Memory clean-up | Yes | `proteusMemory.js`; `MOST*` limits in each script | After 5 s at rest, at most once a minute; all caches have a limit | | No |
| 13 | Adaptive scheduling | Yes | `whenQuiet`, `isMoving`, `quiet`, `SLICE` | Work waits for input, scrolling and films; slices adapt to how long a poster takes | No single coordinator, and none is needed: each queue already yields to the page | No |

## Bottlenecks, with evidence

1. **Nobody heard of a click.** On a click on a library link, `hashchange` came 0 times, `popstate` 0 times, `pushState` once. The key `proteusLists` was missing in a profile that had been used for weeks. Three features relied on that event: early lists, dropping old posters, and the page change of the Lens theme.
2. **The first visit to a library waits for the server.** 5–6 requests start after the click. This is about libraries that were not opened for a day: until then, the web app shows the list it kept, and only asks whether there is a newer one.
3. **The page jumps by 56 px.** The second bar of a library appears after about 220 ms, the space below it follows at 440–630 ms. On the way back, the page ended 56 px off in 3 of 3 tries.
4. **Three of 27 posters come 0.4 s later than the others.** One without a poster (it shows a wide picture) made the script forget what it had learned about all others.
5. **Opening a library takes about 0.8 s of the main thread** on this laptop: scripts 773 ms, styles 321 ms, layout 88 ms, paint 51 ms. Most of it is React and the style sheets of the server's add-ons.
6. **The Windows installer unpacks 489 MB with one thread.** LZMA2 took 7.6–9.5 s for that on this laptop, Zstandard 1.5–2.6 s, in the same three runs. 25 MB of it is another installer.

7. **Found only while the first changes were measured:** a single sign in the bar of a library sends the browser through five large font families (0.5 s, once per start), and the Lens theme paints its background picture just when the posters should come (up to 0.27 s). They held up the first visit more than the server did, so they went to the top of the work.

## The 15 most promising opportunities, ranked

Complexity and risk: ● low, ●● medium, ●●● high.

| # | Opportunity | What you would notice | Why | Files | Complexity | What could break | How to measure |
|---|---|---|---|---|---|---|---|
| 1 | One event for every page change | Everything below works at all | `pushState` is silent | new `proteusWay.js` | ● | Double events, order | `click`, `rapid` |
| 2 | Early library lists that work | The first visit in a day doesn't wait for the server, and a new film is there sooner | The two requests that matter move before the click | `proteusAhead.js` | ●● | Old lists after a change | `fresh`, with latency |
| 3 | The page waits for a list that is on its way | The same for quick clicks | No second request | `proteusAhead.js` | ●● | Cancelled requests | `fresh`, repeated requests |
| 4 | Space for the second bar at once | No jump, right place on the way back | The web app measures the bar late, and the browser then moves on to keep the posters where they are | `proteusCards.js` | ● | Other bars | `return`, moved px |
| 5 | Addresses for odd posters | Full rows at once | One film spoiled the pattern | `proteusCards.js` | ● | Wrong address → loaded twice | `click`, all pictures |
| 6 | Zstandard in the installer | Installing and updating takes less time | LZMA2 is read by one thread | `JellyfinDesktop.iss.in` | ● | 6 % larger download; preview version of Inno Setup | `install-time.ps1` |
| 7 | Leave out what Windows never loads | Smaller download, fewer files | 128 of 478 files | `CompleteBundleWin.cmake.in`, `.iss.in` | ●● | A missing file | `smoke.mjs` |
| 8 | Drop waiting posters on a click | New page gets the connection | Queue was never emptied | `proteusCards.js` | ● | None seen | `rapid` |
| 9 | Pointer has to rest, old lists are cancelled | Fewer needless requests | Sweeping over the bar | `proteusAhead.js` | ● | 50 ms later | requests |
| 10 | A limit for early posters of huge lists | Less work in libraries without pages | Up to 260 pictures queued at once | `proteusCards.js` | ● | Later posters far below | `large` |
| 11 | A smaller libmpv for Windows | About 119 MB is one file | Encoders and libraries nobody uses | proteus-libmpv `windows.sh` | ●● | A film format | film tests |
| 12 | Keep the last library as it is | Back in one picture | Page is built again | `proteusHome.js` or a new script | ●●● | Old marks, handlers of add-ons | `return` |
| 13 | Keep Proteus Ready on Windows | Opens in an instant | `keepReady` is Linux only | `webview.qml` | ●● | Updates, shutdown | `reopen` |
| 14 | Recycle posters in lists without pages | Smooth with 10,000 films | One frame each stays | `proteusCards.js` | ●●● | Selection, add-ons, keys | `large` |
| 15 | Updates that only load what changed | Small downloads | Whole installer each time | `ReleaseUpdater`, Velopack or similar | ●●● | A new installer, a new place | update time |

Not on the list, because it works already: the copy of the home page, search, image caching, memory clean-up, scrolling. A central coordinator would add a layer and no speed.
