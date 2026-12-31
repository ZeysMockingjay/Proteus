#!/bin/bash
# Leaves out what Proteus doesn't need. The recipe runs this at the end of a build. The base package
# with the browser engine also has everything to develop with it, and tools of its own.
set -e
cd "${1:-/app}"
ARCH=$(uname -m)-linux-gnu

# For developers: headers, a test driver and the build tool of the browser engine
rm -rf include mkspecs lib/{cmake,metatypes,modules,pkgconfig,sbom,debug,modprobe.d} lib/$ARCH/{cmake,metatypes,pkgconfig} lib/$ARCH/*.prl share/pkgconfig
rm -f lib/libexec/{gn,webenginedriver,qwebengine_convert_dict} bin/{event_rpcgen.py,qwebengine_convert_dict} cleanup-BaseApp.sh
rm -rf lib/plugins/designer

# The window for inspecting a page. Whoever starts Proteus with --remote-debugging-port uses the one
# of another browser (chrome://inspect), as before.
rm -f resources/qtwebengine_devtools_resources.pak

# Spell checking is off in Proteus, so the word lists are never opened
rm -rf qtwebengine_dictionaries share/locale/*/qtwebengine_dictionaries share/runtime/locale/*/share/*/qtwebengine_dictionaries

# Tables that only a build needs, and the mpv program. Proteus uses libmpv.
rm -rf share/hwdata bin/mpv

# Qt's viewer for documents and its second browser window type. Pages don't need them: the browser
# engine has its own viewer inside.
rm -f lib/$ARCH/libQt6{Pdf,WebView,WebEngineWidgets}*.so*
rm -rf lib/qml/QtQuick/Pdf lib/qml/QtWebView lib/plugins/webview lib/plugins/imageformats/libqpdf.so

# Nothing here opens these, not even on demand
rm -f lib/lib{re2,event,event_core,event_extra,event_openssl,event_pthreads,gssrpc,kadm5srv,kadm5srv_mit,kadm5clnt,kadm5clnt_mit,kdb5,krad,verto}{,-2.1}.so*
rm -rf lib/krb5/plugins/kdb lib/krb5/plugins/preauth/test.so

# For editors, and for looking into compiled Lua
find lib/qml -name '*.qmltypes' -delete
rm -rf share/luajit-2.1

# The browser engine speaks 54 languages, 43 MB of them. Flatpak only loads the languages of each
# computer, if they are in this folder. English stays, for everybody else.
pushd translations/qtwebengine_locales > /dev/null
for file in *.pak; do
    name=${file%.pak}
    [ "$name" = en-US ] && continue
    folder=../../share/locale/${name//-/_}/qtwebengine
    # For some, the folder of the language is a link already, to a place that doesn't exist yet
    mkdir -p "$(readlink -m "$folder")"
    mv "$file" "$folder/"
    ln -s "$folder/$file" "$file"
done
popd > /dev/null
