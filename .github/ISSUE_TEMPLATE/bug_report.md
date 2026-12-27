---
name: Bug report
about: Create a report to help us improve
title: ''
labels: bug
assignees: ''

---

Before you send this:
 - Does it also happen in Jellyfin Desktop or in the browser? Then it probably belongs to [Jellyfin](https://github.com/jellyfin/jellyfin-web/issues).
 - Does it still happen with the theme "Legacy Jellyfin", or without your own CSS? Both help to find it.
 - Please attach the log. For all details, start Proteus with `--log-level=debug` and make the problem happen once more. Have a look at the file first: it can contain the address of your server.
     - Linux: `~/.var/app/io.github.zeysmockingjay.Proteus/data/jellyfin-desktop/profiles/<number>/logs/`. To start it with all details: `flatpak run io.github.zeysmockingjay.Proteus --log-level=debug`
     - Windows: the folder `logs` in the folder of your profile, in `%LOCALAPPDATA%`

**Describe the bug**
A clear and concise description of what the bug is.

**To Reproduce**
Steps to reproduce the behavior:
1. Go to '...'
2. Click on '....'
3. Scroll down to '....'
4. See error

**Expected behavior**
A clear and concise description of what you expected to happen.

**Screenshots**
If applicable, add screenshots to help explain your problem.

**Desktop (please complete the following information):**
 - System: [e.g. Ubuntu 26.10, Windows 11]
 - Version of Proteus: [see Client Settings]
 - Graphics chip: [if it is about films or the look]

**Additional context**
Add any other context about the problem here.
