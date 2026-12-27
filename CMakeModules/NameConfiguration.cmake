set(MAIN_TARGET JellyfinDesktop)

# Output binary name
set(MAIN_NAME jellyfin-desktop)

# Data directory name - also used for QCoreApplication::applicationName
# which determines QStandardPaths (cache, config, data dirs)
set(DATA_NAME jellyfin-desktop)

if(APPLE)
  set(MAIN_NAME "Jellyfin Desktop")
  set(DATA_NAME "Jellyfin Desktop")
elseif(WIN32)
  # A folder of its own, next to that of an installed Jellyfin Desktop
  set(MAIN_NAME "Proteus")
  set(DATA_NAME "Proteus")
endif()

configure_file(src/shared/Names.cpp.in src/shared/Names.cpp @ONLY)
