import QtQuick
import QtQuick.Window

// The window bar of Proteus: one piece of glass with the page's colours, see windowbar.frag.
Item
{
  id: bar

  required property Window window
  required property Item page       // The web view, which is mirrored in the glass
  property bool ready: true         // There is something to mirror
  property real corner: 0           // Radius of the window's corners

  readonly property bool lightPage: windowFrame.lightPage
  readonly property color ink: lightPage ? "#1b2128" : "#e6edf5"
  readonly property bool maximized: window.visibility === Window.Maximized

  // The page may stand still while the bar comes back
  onVisibleChanged: if (visible) mirror.scheduleUpdate()

  function toggleMaximized()
  {
    if (maximized)
      window.showNormal()
    else
      window.showMaximized()
  }

  // The top of the page as a small picture. It is only drawn again when the page changes.
  ShaderEffectSource
  {
    id: mirror
    visible: false
    sourceItem: bar.page
    live: bar.visible
    sourceRect: Qt.rect(0, 0, bar.width, 30)
    textureSize: Qt.size(Math.max(1, Math.ceil(bar.width / 4)), 8)
  }

  // The same, blurred
  ShaderEffect
  {
    id: soft
    visible: false
    width: bar.width
    height: 30
    property var page: mirror
    property size texel: Qt.size(1 / mirror.textureSize.width, 1 / mirror.textureSize.height)
    fragmentShader: "qrc:/shaders/windowblur.frag.qsb"
    layer.enabled: true
    layer.smooth: true
    layer.textureSize: Qt.size(Math.max(1, Math.ceil(bar.width / 8)), 8)
  }

  ShaderEffect
  {
    anchors.fill: parent
    property var page: mirror
    property var blurred: soft
    property size size: Qt.size(width, height)
    property point pointer: Qt.point(hover.point.position.x, hover.point.position.y)
    property point inset: Qt.point(bar.corner, 0)
    property real glow: hover.hovered ? 1 : 0
    property real lightPage: bar.lightPage ? 1 : 0
    property real strength: bar.ready ? 1 : 0
    Behavior on glow { NumberAnimation { duration: 260; easing.type: Easing.OutCubic } }
    Behavior on strength { NumberAnimation { duration: 220 } }
    fragmentShader: "qrc:/shaders/windowbar.frag.qsb"
  }

  Text
  {
    anchors.centerIn: parent
    visible: bar.width > 360
    text: "Proteus"
    color: bar.ink
    opacity: bar.window.active ? 0.66 : 0.34
    font { family: "Geist"; pixelSize: 13; weight: Font.Medium; letterSpacing: 1.6 }
    renderType: Text.NativeRendering
    Behavior on opacity { NumberAnimation { duration: 160 } }
  }

  HoverHandler { id: hover }

  // Dragging moves the window. The desktop takes over from there.
  DragHandler
  {
    target: null
    grabPermissions: PointerHandler.CanTakeOverFromAnything
    onActiveChanged: if (active) bar.window.startSystemMove()
  }

  TapHandler
  {
    acceptedButtons: Qt.LeftButton
    onDoubleTapped:
    {
      switch (windowFrame.doubleClick)
      {
        case "none": break
        case "minimize": bar.window.showMinimized(); break
        case "menu": windowFrame.showMenu(bar.mapToItem(null, point.position)); break
        default: bar.toggleMaximized()
      }
    }
  }

  TapHandler
  {
    acceptedButtons: Qt.RightButton
    gesturePolicy: TapHandler.ReleaseWithinBounds
    onPressedChanged: if (pressed) windowFrame.showMenu(bar.mapToItem(null, point.position))
  }

  component Buttons: Row
  {
    id: row
    property var names: []
    spacing: 8
    height: parent.height

    Repeater
    {
      model: row.names

      Item
      {
        id: button
        required property string modelData
        width: 26
        height: row.height
        opacity: bar.window.active || area.containsMouse ? 1 : 0.5
        Behavior on opacity { NumberAnimation { duration: 160 } }

        Accessible.role: Accessible.Button
        Accessible.name: modelData === "close" ? qsTr("Close") : modelData === "minimize" ? qsTr("Minimize")
                         : bar.maximized ? qsTr("Restore") : qsTr("Maximize")
        Accessible.onPressAction: button.press()

        function press()
        {
          if (modelData === "close")
            bar.window.close()
          else if (modelData === "minimize")
            bar.window.showMinimized()
          else
            bar.toggleMaximized()
        }

        ShaderEffect
        {
          id: glass
          anchors.centerIn: parent
          width: 26
          height: 26
          property real size: width
          property real over: area.containsMouse ? 1 : 0
          property real down: area.pressed ? 1 : 0
          property real lightPage: bar.lightPage ? 1 : 0
          property real pixels: Screen.devicePixelRatio
          property point pointer: Qt.point(area.mouseX - button.width / 2, area.mouseY - button.height / 2)
          Behavior on over { NumberAnimation { duration: 140; easing.type: Easing.OutCubic } }
          fragmentShader: "qrc:/shaders/windowbutton.frag.qsb"
        }

        // The signs: thin lines with round ends
        Item
        {
          anchors.centerIn: parent
          width: 10
          height: 10
          opacity: area.containsMouse ? 1 : 0.82

          Rectangle
          {
            visible: button.modelData === "minimize"
            anchors.centerIn: parent
            width: 9; height: 1.4; radius: 0.7
            color: bar.ink
            antialiasing: true
          }

          Rectangle
          {
            visible: button.modelData === "maximize"
            anchors.centerIn: parent
            width: bar.maximized ? 6.6 : 8.6
            height: width
            radius: bar.maximized ? 1.8 : 2.4
            color: "transparent"
            border { width: 1.4; color: bar.ink }
            antialiasing: true
          }

          Repeater
          {
            model: button.modelData === "close" ? [45, -45] : []
            Rectangle
            {
              required property int modelData
              anchors.centerIn: parent
              width: 11; height: 1.4; radius: 0.7
              rotation: modelData
              color: bar.ink
              antialiasing: true
            }
          }
        }

        MouseArea
        {
          id: area
          anchors.fill: parent
          anchors.leftMargin: -4
          anchors.rightMargin: -4
          hoverEnabled: true
          onClicked: button.press()
        }
      }
    }
  }

  Buttons
  {
    anchors { left: parent.left; leftMargin: 14 }
    names: windowFrame.leftButtons
  }

  Buttons
  {
    anchors { right: parent.right; rightMargin: 14 }
    names: windowFrame.rightButtons
  }
}
