include_directories(
  ${CMAKE_SOURCE_DIR}/external/HIDRemote
  ${CMAKE_SOURCE_DIR}/external/letsmove
  ${CMAKE_SOURCE_DIR}/src/player
  core
  shared
)

set(CMAKE_AUTOMOC ON)
get_target_property(Qt6Core_RCC_EXECUTABLE Qt6::rcc IMPORTED_LOCATION)
add_definitions(-DPREFIX="${CMAKE_INSTALL_PREFIX}")

add_subdirectory(shared)
add_subdirectory(core)
add_subdirectory(display)
add_subdirectory(player)
add_subdirectory(utils)
add_subdirectory(ui)
add_subdirectory(input)
add_subdirectory(system)
add_subdirectory(settings)
add_subdirectory(power)
add_subdirectory(taskbar)

if(LINUX_DBUS)
  add_subdirectory(mpris)
endif()

get_property(ALL_SRCS GLOBAL PROPERTY SRCS_LIST)
set(MAIN_SRCS main.cpp GetAddrInfo.cpp)

source_group("Source Files" FILES ${MAIN_SRCS})

# Set some Objective-C flags.
# We need to force the Language to C instead of C++
# and also make sure that we use ARC
#
foreach(S ${ALL_SRCS})
  string(REGEX MATCH ".*\\.m$" MATCH_OBJC ${S})
  if(MATCH_OBJC)
    set_property(SOURCE ${S} PROPERTY COMPILE_FLAGS "-fobjc-arc")
    set_property(SOURCE ${S} PROPERTY LANGUAGE C)
  endif()
endforeach(S SOURCE)

foreach(sfile in ${ALL_SRCS})
  get_filename_component(REALNAME ${sfile} REALPATH)
  get_filename_component(DIRNAME ${REALNAME} DIRECTORY)
  string(REPLACE "${CMAKE_SOURCE_DIR}/src/" "" SUBDIR ${DIRNAME})
  string(TOLOWER ${SUBDIR} SUBDIR)
  string(REPLACE "/" "\\\\" GNAME ${SUBDIR})
  source_group("Source Files\\\\${GNAME}" FILES ${sfile})
endforeach(sfile in ${ALL_SRCS})

# Build core sources as static library for reuse by tests
add_library(jmp_core STATIC ${ALL_SRCS})

file(GLOB_RECURSE RESOURCE_FILES CONFIGURE_DEPENDS ${CMAKE_SOURCE_DIR}/resources/*)
file(GLOB_RECURSE NATIVE_FILES CONFIGURE_DEPENDS ${CMAKE_SOURCE_DIR}/native/*)

# Generate resources - runs rcc, only writes output if changed
# Note: webview.qml is handled separately via qt_add_qml_module for AOT compilation
add_custom_target(generate_resources ALL
  COMMAND ${CMAKE_COMMAND}
          -DOUTPUT=${CMAKE_CURRENT_BINARY_DIR}/qrc_resources.cpp
          -DRCC=${Qt6Core_RCC_EXECUTABLE}
          -DRESOURCES_DIR=${CMAKE_SOURCE_DIR}/resources
          -DNATIVE_DIR=${CMAKE_SOURCE_DIR}/native
          -P ${CMAKE_SOURCE_DIR}/CMakeModules/GenerateQtResources.cmake
  BYPRODUCTS ${CMAKE_CURRENT_BINARY_DIR}/qrc_resources.cpp
  VERBATIM
  COMMENT "Generating resources"
)
set_source_files_properties(${CMAKE_CURRENT_BINARY_DIR}/qrc_resources.cpp PROPERTIES GENERATED TRUE)

list(APPEND RESOURCE_FILES ${CMAKE_CURRENT_BINARY_DIR}/qrc_resources.cpp)

set(MACOSX_BUNDLE_ICON_FILE jellyfin.icns)
set(MACOSX_BUNDLE_SHORT_VERSION_STRING ${VERSION_STRING})
set(MACOSX_BUNDLE_BUNDLE_NAME "Jellyfin")
set(MACOSX_BUNDLE_BUNDLE_VERSION ${VERSION_STRING})
set(MACOSX_BUNDLE_GUI_IDENTIFIER org.jellyfin.JellyfinDesktop)

if(APPLE)
  if(HAVE_UPDATER)
    add_resources(TARGET ${MAIN_TARGET} SOURCES ${UPDATER_PATH} DEST ${INSTALL_RESOURCE_DIR})
  endif(HAVE_UPDATER)

  set_source_files_properties(
    input/apple/HIDRemote/HIDRemote.m
    PROPERTIES COMPILE_FLAGS -fno-objc-arc
  )

  set(ICON_FILE ${CMAKE_SOURCE_DIR}/bundle/osx/${MACOSX_BUNDLE_ICON_FILE})
  list(APPEND RESOURCE_FILES ${ICON_FILE})
  set_source_files_properties(${ICON_FILE} PROPERTIES MACOSX_PACKAGE_LOCATION "Resources")
endif()

if(WIN32)
  list(APPEND RESOURCE_FILES ${CMAKE_SOURCE_DIR}/bundle/win/iconres.rc)
endif()

# Generate qt.conf so that dev builds find Qt plugins and QML files
# without needing DYLD_FRAMEWORK_PATH / QT_PLUGIN_PATH / PATH env vars.
if(NOT "${QTROOT}" STREQUAL "")
  file(WRITE ${CMAKE_CURRENT_BINARY_DIR}/qt.conf "[Paths]\nPrefix=${QTROOT}\n")
  add_resources(TARGET ${MAIN_TARGET} SOURCES ${CMAKE_CURRENT_BINARY_DIR}/qt.conf DEST ${INSTALL_RESOURCE_DIR})
endif()

set(RESOURCE_ROOT .)
if(NOT APPLE)
  set(rsrc_locations
    ${QTROOT}/resources
    /usr/share/qt/resources
  )
  foreach(loc ${rsrc_locations})
    if(EXISTS ${loc}/qtwebengine_devtools_resources.pak)
      install(FILES ${loc}/qtwebengine_devtools_resources.pak DESTINATION resources)
    endif()
  endforeach()
endif()

if(XCODE)
  get_resources_source_list(${MAIN_TARGET} XCODE_RESOURCES)
endif()

get_property(BUNDLED_FILES GLOBAL PROPERTY CONFIG_BUNDLED_FILES)
add_executable(${MAIN_TARGET} WIN32 MACOSX_BUNDLE ${MAIN_SRCS} ${BUNDLED_FILES} ${RESOURCE_FILES} ${XCODE_RESOURCES})
add_dependencies(${MAIN_TARGET} generate_resources)
std_target_properties(${MAIN_TARGET})
if(APPLE)
  set(_install_rpath "@executable_path/../Frameworks;${QTROOT}/lib")
else()
  set(_install_rpath "${QTROOT}/lib")
endif()
set_target_properties(${MAIN_TARGET} PROPERTIES
  MACOSX_BUNDLE_INFO_PLIST ${CMAKE_SOURCE_DIR}/bundle/osx/Info.plist.in
  INSTALL_RPATH "${_install_rpath}"
  OUTPUT_NAME ${MAIN_NAME}
)
copy_resources(${MAIN_TARGET})
clang_tidy(${MAIN_TARGET})

# Workaround for Qt Creator locating incorrect Qt version via DYLD_FRAMEWORK_PATH.
# This forces the build to load qt.conf's paths instead, which should be correct.
if(APPLE AND MACOS_LAUNCH_WRAPPER)
  add_custom_command(TARGET ${MAIN_TARGET} POST_BUILD
    COMMAND ${CMAKE_COMMAND}
      -DBINARY=$<TARGET_FILE:${MAIN_TARGET}>
      -P ${CMAKE_SOURCE_DIR}/CMakeModules/MacOSLaunchWrapper.cmake
    COMMENT "Creating macOS launch wrapper"
  )
endif()

# QML module for AOT compilation (eliminates runtime qmlcache)
set_source_files_properties(${CMAKE_CURRENT_SOURCE_DIR}/ui/webview.qml
  PROPERTIES QT_RESOURCE_ALIAS webview.qml
)
set_source_files_properties(${CMAKE_CURRENT_SOURCE_DIR}/ui/WindowBar.qml
  PROPERTIES QT_RESOURCE_ALIAS WindowBar.qml
)
set_source_files_properties(${CMAKE_CURRENT_SOURCE_DIR}/ui/TrayIcon.qml
  PROPERTIES QT_RESOURCE_ALIAS TrayIcon.qml
)
set_source_files_properties(${CMAKE_CURRENT_SOURCE_DIR}/ui/MenuPane.qml
  PROPERTIES QT_RESOURCE_ALIAS MenuPane.qml
)
set_source_files_properties(${CMAKE_CURRENT_SOURCE_DIR}/ui/PageExtras.qml
  PROPERTIES QT_RESOURCE_ALIAS PageExtras.qml
)
qt_add_qml_module(${MAIN_TARGET}
  URI Konvergo
  VERSION 1.0
  QML_FILES ${CMAKE_CURRENT_SOURCE_DIR}/ui/webview.qml ${CMAKE_CURRENT_SOURCE_DIR}/ui/WindowBar.qml
            ${CMAKE_CURRENT_SOURCE_DIR}/ui/TrayIcon.qml
            ${CMAKE_CURRENT_SOURCE_DIR}/ui/MenuPane.qml
            ${CMAKE_CURRENT_SOURCE_DIR}/ui/PageExtras.qml
  NO_RESOURCE_TARGET_PATH
)

# The light of the start screen, the glass of the window bar and its buttons, and the round corners
# of the window
set(BAR_SHADERS bladelight.frag lensground.frag cornercut.vert cornercut.frag windowbar.frag windowblur.frag windowbutton.frag)
foreach(S ${BAR_SHADERS})
  list(APPEND BAR_SHADER_FILES ui/shaders/${S})
  list(APPEND BAR_SHADER_OUTPUTS ${S}.qsb)
endforeach()
qt_add_shaders(${MAIN_TARGET} "window_shaders"
  BATCHABLE
  PREFIX "/shaders"
  FILES ${BAR_SHADER_FILES}
  OUTPUTS ${BAR_SHADER_OUTPUTS}
)

find_library(MINIZIP_LIBRARY minizip)
if(WIN32)
  # FindZLIB doesn't find this. (It might be possible to fix the minizip build
  # to not require this.)
  find_library(ZLIB_LIBRARIES zlibwapi)
  if(ZLIB_LIBRARIES)
    set(ZLIB_FOUND on)
  endif()
else()
  include(FindZLIB)
endif()

if(ZLIB_FOUND AND MINIZIP_LIBRARY)
  message(STATUS "Using minizip")
  set(MINIZIP_LIBS ${MINIZIP_LIBRARY} ${ZLIB_LIBRARIES})
  add_definitions(-DHAVE_MINIZIP)
else()
  if(ENABLE_CODECS)
    if (ZLIB_FOUND)
      message(FATAL_ERROR "minizip required in this configuration")
    else()
      message(FATAL_ERROR "zlib required in this configuration")
    endif()
  endif()
endif()

if(USE_STATIC_MPVQT)
  set(MPVQT_TARGET MpvQt)
else()
  set(MPVQT_TARGET MpvQt::MpvQt)
endif()

# See player/MpvLibrary.h
option(MPV_IN_BACKGROUND "Load libmpv after the window has opened. Needs an MpvQt that isn't linked to it" OFF)
if(MPV_IN_BACKGROUND)
  target_compile_definitions(jmp_core PUBLIC MPV_IN_BACKGROUND)
  target_link_libraries(jmp_core ${CMAKE_DL_LIBS})
  set(MPV_LIBRARY)
endif()

# Link core library with all dependencies
target_link_libraries(jmp_core
  shared
  ${MPV_LIBRARY}
  ${OPENGL_LIBS}
  ${QT6_LIBRARIES}
  ${OS_LIBS}
  ${EXTRA_LIBS}
  ${X11_LIBRARIES}
  ${X11_Xrandr_LIB}
  ${CMAKE_THREAD_LIBS_INIT}
  ${RPI_LIBS}
  ${MINIZIP_LIBS}
  Qt6::Core
  Qt6::Quick
  Qt6::Widgets
  Qt6::WebEngineQuick
  Qt6::WebEngineCore
  Qt6::OpenGL
  Qt6::Xml
  Qt6::Gui
  ${MPVQT_TARGET}
)

if(WIN32)
  target_link_libraries(jmp_core Qt6::GuiPrivate)
endif()

if(LINUX_DBUS)
  target_link_libraries(jmp_core Qt6::DBus Qt6::GuiPrivate)

  # Keeps the sound output awake (SoundWaker.cpp)
  pkg_check_modules(PULSE IMPORTED_TARGET libpulse)
  if(PULSE_FOUND)
    target_compile_definitions(jmp_core PRIVATE HAVE_PULSE)
    target_link_libraries(jmp_core PkgConfig::PULSE)
  endif()

  # The own window frame on GNOME (WindowFrame.cpp), and noticing fingers that are laid on the
  # touchpad (Scrolling.cpp)
  pkg_check_modules(WAYLAND_CLIENT IMPORTED_TARGET wayland-client)
  pkg_get_variable(WAYLAND_PROTOCOLS wayland-protocols pkgdatadir)
  find_program(WAYLAND_SCANNER wayland-scanner)
  set(GESTURES ${WAYLAND_PROTOCOLS}/unstable/pointer-gestures/pointer-gestures-unstable-v1.xml)
  if(WAYLAND_CLIENT_FOUND AND WAYLAND_SCANNER AND EXISTS ${GESTURES})
    set(GESTURES_OUT ${CMAKE_CURRENT_BINARY_DIR}/wayland)
    file(MAKE_DIRECTORY ${GESTURES_OUT})
    execute_process(COMMAND ${WAYLAND_SCANNER} client-header ${GESTURES} ${GESTURES_OUT}/pointer-gestures-client.h COMMAND_ERROR_IS_FATAL ANY)
    execute_process(COMMAND ${WAYLAND_SCANNER} private-code ${GESTURES} ${GESTURES_OUT}/pointer-gestures.c COMMAND_ERROR_IS_FATAL ANY)
    target_sources(jmp_core PRIVATE ${GESTURES_OUT}/pointer-gestures.c)
    target_include_directories(jmp_core PRIVATE ${GESTURES_OUT})
    target_compile_definitions(jmp_core PRIVATE PROTEUS_FRAME)
    target_link_libraries(jmp_core PkgConfig::WAYLAND_CLIENT)
  else()
    message(STATUS "No Wayland files, the window keeps the frame of the desktop")
  endif()
endif()

# Delay-load libmpv on Windows for runtime AVX2 fallback
if(WIN32)
  target_link_libraries(${MAIN_TARGET} PRIVATE delayimp.lib)
  target_link_options(${MAIN_TARGET} PRIVATE /DELAYLOAD:libmpv-2.dll)
endif()

target_link_libraries(${MAIN_TARGET} PRIVATE jmp_core)

if(CMAKE_SYSTEM_NAME STREQUAL "Linux")
  # See GetAddrInfo.cpp: the libraries have to find this one before the one of glibc
  target_link_options(${MAIN_TARGET} PRIVATE -Wl,--export-dynamic-symbol=getaddrinfo)
  target_link_libraries(${MAIN_TARGET} PRIVATE ${CMAKE_DL_LIBS})
endif()
install(TARGETS ${MAIN_TARGET} DESTINATION ${INSTALL_BIN_DIR})

if(CMAKE_SYSTEM_NAME STREQUAL "Linux")
  # The font of the glass look. Inside of the Flatpak this folder is one of the system's.
  install(FILES ${CMAKE_SOURCE_DIR}/proteus/fonts/Geist.ttf ${CMAKE_SOURCE_DIR}/proteus/fonts/OFL.txt
          DESTINATION ${CMAKE_INSTALL_DATADIR}/fonts/proteus)
elseif(WIN32)
  install(FILES ${CMAKE_SOURCE_DIR}/proteus/fonts/Geist.ttf ${CMAKE_SOURCE_DIR}/proteus/fonts/OFL.txt DESTINATION fonts)
endif()

set(EXE "${MAIN_NAME}.app")
set(LIBPATH ${CMAKE_FIND_ROOT_PATH})
set(SOURCE_ROOT ${CMAKE_SOURCE_DIR})

include(CompleteBundle)
