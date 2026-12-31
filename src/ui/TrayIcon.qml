import QtQuick
import QtQuick.Window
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
      popup.openAt(tray.geometry)
      menuOpened()
    } else {
      // All other clicks: restore window
      restoreWanted()
    }
  }

  // The menu of the system is white here, whatever the page looks like
  property Window popup: Window
  {
    id: popup
    function openAt(icon) {
      const area = Qt.rect(Screen.virtualX, Screen.virtualY, Screen.width, Screen.height)
      x = Math.round(Math.max(area.x + 8, Math.min(icon.x + icon.width / 2 - width / 2, area.x + area.width - width - 8)))
      // The bar can be at any edge of the screen
      y = Math.round(icon.y - height - 10 > area.y ? icon.y - height - 10 : icon.y + icon.height + 10)
      pane.marked = -1
      show()
      raise()
      requestActivate()
    }
    flags: Qt.Popup | Qt.FramelessWindowHint | Qt.NoDropShadowWindowHint | Qt.WindowStaysOnTopHint
    color: "transparent"
    width: pane.width
    height: pane.height
    onActiveChanged: if (!active) hide()

    MenuPane
    {
      id: pane
      focus: true
      entries: [
        { text: qsTr("Show Proteus"), run: () => tray.restoreWanted() },
        null,
        { text: qsTr("Quit"), run: () => Qt.quit() }
      ]
      onChosen: function(entry) { popup.hide(); entry.run() }
      Keys.onEscapePressed: popup.hide()
      Keys.onDownPressed: move(1)
      Keys.onUpPressed: move(-1)
      Keys.onReturnPressed: choose(marked)
    }
  }
}
