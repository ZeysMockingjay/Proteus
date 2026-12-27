# Would Proteus be faster in Rust?

Checked on 27 December 2026. The short answer is **no, not by changing the language**. This page
says what was measured, what a rewrite would take, and when the question is worth asking again.

## What was measured

A profiler looked every millisecond of processor time at which library was at work in the main
process of Proteus (Intel Core i7-6500U, HD 520, real server).

| | Proteus' own code (C++) | Chromium (Qt WebEngine) | Graphics driver | System: network, files, desktop | Qt | mpv, ffmpeg |
|---|---|---|---|---|---|---|
| Start | **0.19 %** | 28 % | 9 % | 44 % | 7 % | – |
| Using the pages | **0.12 %** | 38 % | 14 % | 34 % | 4 % | – |
| Playing a film | **0.00 %** | 4 % | 25 % | 41 % | 11 % | 14 % |

Rust and C++ go through the same kind of compiler and reach about the same speed. Even if Rust
code took no time at all, Proteus would be 0.2 % faster. The other processes (the page itself and
the graphics process of the browser) contain no code of Proteus apart from its page scripts, and
those stay JavaScript in any language.

Everything that costs time is already in fast languages: ffmpeg in C and assembly, mpv and the
graphics driver in C, Chromium and Qt in C++.

## What a rewrite would take

Proteus has about 18,000 lines of C++ and QML for Linux and Windows, and 7,000 lines of page
scripts.

**A. The same app, with Rust in place of the C++.** Chromium, Qt or CEF, and mpv stay.
1. Window, web view and film surface through CXX-Qt, or CEF through `cef-rs`
2. Player, settings, key maps, media keys (MPRIS), CEC, controllers, displays, power
3. The bridge to the page, window bar, touchpad scrolling, "Keep Proteus Ready"
4. Windows: taskbar, display modes, installer

It brings nothing that can be measured. It costs months, and every working part would have to be
proven again. `cef-rs` is at an early stage together with a film below the page on Wayland, and
CXX-Qt has no ready-made binding for Qt WebEngine.

**B. A new app without a browser.** Its own interface in Rust (iced, egui, GPUI) on libmpv.
This is where real gains are. Projects that do it, such as
[Jetfin](https://github.com/DanielAmigo/jetfin) and
[JellyPilot](https://github.com/hewel/jellypilot), report a first window after about 40 ms and
230 MB of memory instead of 640 MB. The reason is the missing browser, not Rust: the same app in
C++ would do the same.

The price is most of what Proteus shows today. The pages come from the server, and with them its
add-ons (extra rows on the home page, labels on posters, sleep timer, bookmarks), the settings of
the server, the dashboard, and everything Jellyfin adds in the future. All of that would have to
be written again, and add-ons for the web client could never work.

## Decision

Proteus must keep all features and be stable, so it stays in C++ and QML. The time goes where the
measurements point: less work for the browser and the graphics chip, and a faster libmpv.

It is worth another look if Proteus ever needs a small second app, for example for TV boxes. Then
way B with a short list of features makes sense, next to Proteus and not in its place.
