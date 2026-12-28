import QtQuick
import Qt.labs.platform

// The icon next to the clock, for Windows. It is a file of its own, so that nobody else loads the
// library that it needs.
SystemTrayIcon
{
  id: tray
  signal restoreWanted()
  signal menuOpened()

  visible: true
  icon.source: "qrc:/images/icon.png"
  tooltip: "Proteus"

  onActivated: function(reason) {
    if (reason === SystemTrayIcon.Context) {
      // Right click: open context menu
      contextMenu.open()
      menuOpened()
    } else {
      // All other clicks: restore window
      restoreWanted()
    }
  }

  menu: Menu {
    id: contextMenu
    MenuItem {
      text: qsTr("Restore")
      onTriggered: tray.restoreWanted()
    }
    MenuSeparator {}
    MenuItem {
      text: qsTr("Quit")
      onTriggered: Qt.quit()
    }
  }
}
