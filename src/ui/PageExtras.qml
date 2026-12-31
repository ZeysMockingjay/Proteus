import QtQuick
import QtWebEngine

// What the browser engine would show in windows of its own, in the look of Proteus: the menu of the right
// mouse button, the names of buttons under the pointer, and the short questions of scripts.
Item
{
  id: extras

  required property WebEngineView view
  property bool showsFilm: false
  signal fullScreenWanted()

  // ---- The menu ----

  function openMenu(request)
  {
    const web = extras.view
    const act = action => () => { web.forceActiveFocus(); web.triggerWebAction(action) }
    const can = flag => (request.editFlags & flag) !== 0
    let entries = []
    if (request.isContentEditable)
      entries = [
        { text: qsTr("Undo"), keys: "Ctrl+Z", enabled: can(ContextMenuRequest.CanUndo), run: act(WebEngineView.Undo) },
        null,
        { text: qsTr("Cut"), keys: "Ctrl+X", enabled: can(ContextMenuRequest.CanCut), run: act(WebEngineView.Cut) },
        { text: qsTr("Copy"), keys: "Ctrl+C", enabled: can(ContextMenuRequest.CanCopy), run: act(WebEngineView.Copy) },
        { text: qsTr("Paste"), keys: "Ctrl+V", enabled: can(ContextMenuRequest.CanPaste), run: act(WebEngineView.Paste) },
        null,
        { text: qsTr("Select All"), keys: "Ctrl+A", enabled: can(ContextMenuRequest.CanSelectAll), run: act(WebEngineView.SelectAll) }
      ]
    else if (request.selectedText)
      entries = [{ text: qsTr("Copy"), keys: "Ctrl+C", run: act(WebEngineView.Copy) }]
    else if (extras.showsFilm)
      return
    else
    {
      if (/^https?:/.test(request.linkUrl))
        entries.push({ text: qsTr("Copy Link"), run: act(WebEngineView.CopyLinkToClipboard) }, null)
      entries.push(
        { text: qsTr("Back"), enabled: web.canGoBack, run: act(WebEngineView.Back) },
        { text: qsTr("Forward"), enabled: web.canGoForward, run: act(WebEngineView.Forward) },
        { text: qsTr("Reload"), run: act(WebEngineView.Reload) },
        null,
        { text: qsTr("Full Screen"), keys: "F11", run: () => extras.fullScreenWanted() })
    }
    hideTip()
    pane.marked = -1
    pane.entries = entries
    const at = request.position
    pane.x = Math.max(8, Math.min(at.x, width - pane.width - 8))
    pane.y = at.y + pane.height + 8 > height ? Math.max(8, at.y - pane.height) : at.y
    shade.visible = true
  }
  function closeMenu() { shade.visible = false }

  MouseArea
  {
    id: shade
    visible: false
    anchors.fill: parent
    acceptedButtons: Qt.AllButtons
    onPressed: extras.closeMenu()
    onWheel: extras.closeMenu()

    MenuPane
    {
      id: pane
      onChosen: function(entry) { extras.closeMenu(); entry.run() }
      scale: shade.visible ? 1 : 0.97
      opacity: shade.visible ? 1 : 0
      transformOrigin: Item.TopLeft
      Behavior on scale { NumberAnimation { duration: 130; easing.type: Easing.OutCubic } }
      Behavior on opacity { NumberAnimation { duration: 110 } }
    }
  }
  Shortcut { enabled: shade.visible; sequence: "Escape"; onActivated: extras.closeMenu() }
  Shortcut { enabled: shade.visible; sequence: "Down"; onActivated: pane.move(1) }
  Shortcut { enabled: shade.visible; sequence: "Up"; onActivated: pane.move(-1) }
  Shortcut { enabled: shade.visible; sequences: ["Return", "Enter", "Space"]; onActivated: pane.choose(pane.marked) }
  Connections
  {
    target: extras.view
    function onUrlChanged() { extras.closeMenu(); extras.hideTip() }
  }

  // ---- What a button does ----

  function showTip(text, x, y)
  {
    if (!text || shade.visible)
      return
    tipText.text = text
    tip.x = Math.max(8, Math.min(x - tip.width / 2, width - tip.width - 8))
    tip.y = y + 24 + tip.height > height - 8 ? y - tip.height - 12 : y + 24
    tip.shown = true
  }
  function hideTip() { tip.shown = false }

  Rectangle
  {
    id: tip
    property bool shown: false
    width: Math.min(360, tipText.implicitWidth) + 24
    height: tipText.height + 15
    radius: 9
    color: "#f60c1117"
    border { width: 1; color: "#1ce0e8f0" }
    opacity: shown ? 1 : 0
    visible: opacity > 0
    Behavior on opacity { NumberAnimation { duration: 120 } }
    Text
    {
      id: tipText
      anchors.centerIn: parent
      width: Math.min(360, implicitWidth)
      wrapMode: Text.Wrap
      textFormat: Text.PlainText
      color: "#e6edf4"
      font { family: "Geist"; pixelSize: 13 }
    }
  }

  // ---- Questions of scripts ----

  property var question: null
  function ask(request)
  {
    question = request
    answer.text = request.defaultText
    words.text = request.message
    box.forceActiveFocus()
    if (request.type === JavaScriptDialogRequest.DialogTypePrompt)
      answer.forceActiveFocus()
  }
  function reply(yes)
  {
    const request = question
    question = null
    if (!request)
      return
    if (yes)
      request.dialogAccept(answer.text)
    else
      request.dialogReject()
    view.forceActiveFocus()
  }

  Rectangle
  {
    anchors.fill: parent
    color: "#9e030508"
    opacity: extras.question ? 1 : 0
    visible: opacity > 0
    Behavior on opacity { NumberAnimation { duration: 140 } }
    MouseArea { anchors.fill: parent; hoverEnabled: true; acceptedButtons: Qt.AllButtons; onWheel: function(wheel) { wheel.accepted = true } }

    Rectangle
    {
      id: box
      anchors.centerIn: parent
      width: Math.min(440, parent.width - 48)
      height: inside.implicitHeight + 52
      radius: 18
      color: "#0b1016"
      border { width: 1; color: "#1ce0e8f0" }
      Keys.onEscapePressed: extras.reply(false)
      Keys.onReturnPressed: extras.reply(true)
      Keys.onEnterPressed: extras.reply(true)

      Column
      {
        id: inside
        x: 26
        y: 26
        width: parent.width - 52
        spacing: 22
        Text
        {
          id: words
          width: parent.width
          wrapMode: Text.Wrap
          textFormat: Text.PlainText
          color: "#eef3f8"
          lineHeight: 1.3
          font { family: "Geist"; pixelSize: 15 }
        }
        Rectangle
        {
          visible: !!extras.question && extras.question.type === JavaScriptDialogRequest.DialogTypePrompt
          width: parent.width
          height: 40
          radius: 20
          color: "#80090d12"
          border { width: 1; color: answer.activeFocus ? "#bcffffff" : "#2ee0e8f0" }
          TextInput
          {
            id: answer
            anchors { fill: parent; leftMargin: 18; rightMargin: 18 }
            verticalAlignment: TextInput.AlignVCenter
            clip: true
            selectByMouse: true
            color: "#eef3f8"
            selectionColor: "#5cc8d8e8"
            font { family: "Geist"; pixelSize: 15 }
          }
        }
        Row
        {
          anchors.right: parent.right
          spacing: 10
          Repeater
          {
            model: extras.question && extras.question.type === JavaScriptDialogRequest.DialogTypeAlert ? [true] : [false, true]
            Rectangle
            {
              id: choice
              required property bool modelData
              width: Math.max(96, name.implicitWidth + 40)
              height: 38
              radius: 19
              // Only light on two edges, like the buttons of the page (see proteusLens.js)
              color: "transparent"
              readonly property real more: (modelData ? 0.25 : 0) + (over.containsMouse ? 0.2 : 0)
              Repeater
              {
                model: 2
                Rectangle
                {
                  required property int index
                  x: choice.width * (index ? 0.18 : 0.1)
                  y: index ? choice.height - height : 0
                  width: choice.width * 0.72
                  height: 1.5
                  opacity: (index ? 0.45 : 0.7) + choice.more
                  gradient: Gradient
                  {
                    orientation: Gradient.Horizontal
                    GradientStop { position: 0; color: "#00f4f9fd" }
                    GradientStop { position: 0.5; color: "#f4f9fd" }
                    GradientStop { position: 1; color: "#00f4f9fd" }
                  }
                }
              }
              Text
              {
                id: name
                anchors.centerIn: parent
                text: choice.modelData ? qsTr("OK") : qsTr("Cancel")
                color: "#ffffff"
                font { family: "Geist"; pixelSize: 14 }
              }
              MouseArea { id: over; anchors.fill: parent; hoverEnabled: true; onClicked: extras.reply(choice.modelData) }
            }
          }
        }
      }
    }
  }
}
