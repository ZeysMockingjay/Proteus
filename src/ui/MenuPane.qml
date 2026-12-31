import QtQuick

// A menu in the look of the page: dark ground, one fine edge, and a soft surface under the pointer.
// "entries" is a list of { text, enabled, run }, where null is a line between two groups.
Rectangle
{
  id: pane
  property var entries: []
  property int marked: -1
  signal chosen(var entry)

  function move(way)
  {
    for (let i = 1; i <= entries.length; ++i)
    {
      const at = (marked + way * i + entries.length * 2) % entries.length
      if (entries[at] && entries[at].enabled !== false)
      {
        marked = at
        return
      }
    }
  }
  function choose(at)
  {
    const entry = entries[at]
    if (entry && entry.enabled !== false)
      chosen(entry)
  }

  width: Math.max(188, rows.implicitWidth + 12)
  height: rows.implicitHeight + 12
  radius: 14
  color: "#f50a0e13"
  border { width: 1; color: "#1ee0e8f0" }

  Column
  {
    id: rows
    x: 6
    y: 6
    width: pane.width - 12

    Repeater
    {
      model: pane.entries.length
      Item
      {
        id: row
        required property int index
        readonly property var entry: pane.entries[index] ?? null
        readonly property bool usable: !!entry && entry.enabled !== false
        implicitWidth: label.implicitWidth + 28 + (keys.text ? keys.implicitWidth + 30 : 0)
        width: rows.width
        height: entry ? 36 : 13

        Rectangle
        {
          visible: !row.entry
          anchors.verticalCenter: parent.verticalCenter
          x: 10
          width: parent.width - 20
          height: 1
          color: "#17e0e8f0"
        }
        Rectangle
        {
          anchors.fill: parent
          radius: 9
          color: "#e0e8f0"
          opacity: row.usable && pane.marked === row.index ? 0.1 : 0
          Behavior on opacity { NumberAnimation { duration: 110 } }
        }
        Text
        {
          id: label
          x: 14
          anchors.verticalCenter: parent.verticalCenter
          text: row.entry ? row.entry.text : ""
          color: pane.marked === row.index && row.usable ? "#ffffff" : "#dee8f1"
          opacity: row.usable ? 1 : 0.36
          font { family: "Geist"; pixelSize: 14 }
        }
        Text
        {
          id: keys
          anchors { right: parent.right; rightMargin: 14; verticalCenter: parent.verticalCenter }
          text: row.entry && row.entry.keys ? row.entry.keys : ""
          color: "#cedcea"
          opacity: row.usable ? 0.5 : 0.24
          font { family: "Geist"; pixelSize: 12.5 }
        }
        MouseArea
        {
          anchors.fill: parent
          enabled: row.usable
          hoverEnabled: true
          acceptedButtons: Qt.LeftButton | Qt.RightButton
          onEntered: pane.marked = row.index
          onExited: if (pane.marked === row.index) pane.marked = -1
          onClicked: pane.choose(row.index)
        }
      }
    }
  }
}
