import QtQuick
import Konvergo 1.0
import QtWebEngine
import QtWebChannel
import QtQuick.Window
import "qrc:/web-client/extension/proteusGreeting.js" as Greeting

Window
{
  id: mainWindow
  title: "Proteus"
  objectName: "mainWindow"
  width: 1280
  height: 720
  minimumWidth: 213
  minimumHeight: 120
  visible: true
  // Around a window with its own frame, only the shadow is drawn
  color: windowFrame.shadow > 0 ? "transparent" : "#000000"
  flags: windowFrame.active ? Qt.Window | Qt.FramelessWindowHint : Qt.Window

  // Properties previously from KonvergoWindow
  property bool webDesktopMode: true
  property bool showDebugLayer: false
  property string debugInfo: ""
  property string videoInfo: ""
  property string webUrl: ""

  // The browser needs a third of a second to start, and the program stands still for that long. So the window
  // and the logo come first. The page follows once they are on the screen (see startEngine in main.cpp).
  property bool isEngineReady: false
  readonly property WebEngineView web: webPlace.item

  property bool showSystemTrayIcon: webDesktopMode && components.system.isWindows &&
                                    components.settings.windowsTrayIcon

  signal reloadWebClient()

  // With a saved server, its web client is loaded at once. The start page first asks the
  // server twice and then loads the same client, which takes more than half a second.
  // The start page still takes over whenever the server does not answer as it should: it
  // knows how to retry, tells what is wrong and lets the user pick another server.
  property string savedServer: ""
  // The theme "Proteus Lens" has a bluer ground
  property bool lens: false
  readonly property color ground: lens ? "#070a0e" : "#0b0c0f"
  property bool quickStart: false

  function useStartPage(reason) {
    if (!quickStart)
      return
    console.log("Quick start: " + reason + ", opening the start page")
    quickStart = false
    components.settings.rememberStartUrl("")
    web.stop()
    web.url = components.settings.getWebClientUrl(webDesktopMode)
  }

  Component.onCompleted: {
    arrange()
    if (components && components.settings) {
      savedServer = components.settings.getSavedServerUrl()
      lens = components.settings.value("main", "theme") === "lens"
      quickStart = savedServer !== ""
      webUrl = quickStart ? components.settings.getStartUrl() : components.settings.getWebClientUrl(webDesktopMode)
      if (quickStart && components.settings.value("main", "welcome") && components.settings.value("main", "greetsAtStart"))
        splash.greeting = Greeting.proteusGreeting(components.settings.value("main", "welcomeName"))
    }
  }

  // The server has answered. The page needs a few seconds until it can report by itself, on a slow
  // computer even more. That must not look like a server that doesn't answer.
  function pageIsHere() {
    answerTimer.stop()
    if (quickStart)
      clientTimer.start()
  }

  // No page yet. Until the browser asks for it at all, a computer that saves power needs two seconds.
  Timer {
    id: answerTimer
    interval: 6000
    running: mainWindow.quickStart
    onTriggered: mainWindow.useStartPage("no answer")
  }

  // A page, but not the web client: ask the server whether it still is a Jellyfin server
  Timer {
    id: clientTimer
    interval: 8000
    onTriggered: {
      if (!mainWindow.quickStart)
        return
      components.system.checkServerConnectivity(mainWindow.savedServer)
      identityTimer.start()
    }
  }

  // The check repeats itself for a long time before it says no
  Timer {
    id: identityTimer
    interval: 4000
    onTriggered: mainWindow.useStartPage("this is no Jellyfin server")
  }

  Connections {
    target: components.system
    function onPageReported(stage) {
      answerTimer.stop()
      // "Reset Saved Server" in the client settings
      if (stage === "reset") {
        mainWindow.quickStart = false
        web.url = components.settings.getWebClientUrl(mainWindow.webDesktopMode) + "#reset"
        return
      }
      if (stage === "shown" || !mainWindow.quickStart)
        splash.finish()
      else
        clientTimer.start()
    }
    function onWebClientReady() {
      if (mainWindow.quickStart)
        components.settings.rememberStartUrl(web.url)
      mainWindow.quickStart = false
      clientTimer.stop()
      identityTimer.stop()
    }
    function onServerConnectivityResult(url, success, result) {
      if (!mainWindow.quickStart)
        return
      identityTimer.stop()
      if (success)
        mainWindow.quickStart = false
      else
        mainWindow.useStartPage("this is no Jellyfin server")
    }
  }

  // The player is read from the disk once there is something to see. Before that, it only takes the processor
  // away from the page. A film that is started sooner asks for it itself.
  Timer {
    interval: 1200
    running: splash.done
    onTriggered: components.player.loadLibrary()
  }

  // The logo from the first picture on, until the first page is there. It takes no input. Below it
  // is the welcome message (see proteusGreeting.js). It fills the time that the page needs anyway.
  Rectangle {
    id: splash
    property bool done: false
    property string greeting: ""
    property bool isPageThere: false
    property double seenAt: 0
    // Long enough to be read
    property bool isRead: greeting === ""
    function finish() {
      isPageThere = true
      if (isRead)
        done = true
    }
    z: 101
    anchors.fill: frame
    color: mainWindow.ground
    visible: opacity > 0
    onVisibleChanged: if (!visible) web?.runJavaScript("performance.mark('proteusStart')")     // for the benchmark
    opacity: done ? 0 : 1
    Behavior on opacity { NumberAnimation { duration: 130; easing.type: Easing.OutQuad } }

    ShaderEffect {
      anchors.fill: parent
      visible: mainWindow.lens
      property vector2d area: Qt.vector2d(width, height)
      fragmentShader: "qrc:/shaders/lensground.frag.qsb"
    }

    Connections {
      target: mainWindow
      enabled: !splash.seenAt
      function onFrameSwapped() { splash.seenAt = Date.now() }
    }
    Connections {
      target: mainWindow
      // (the clock of a timer stands still while the browser starts)
      function onIsEngineReadyChanged() {
        readTimer.interval = Math.max(1, 550 - (Date.now() - splash.seenAt))
        readTimer.start()
      }
    }
    Timer {
      id: readTimer
      onTriggered: {
        splash.isRead = true
        if (splash.isPageThere)
          splash.done = true
      }
    }
    // (in the very first picture already: nothing moves while the browser starts. Qt could move it in the thread that
    // draws, but keeps 7 MB for that.)
    Text {
      id: message
      anchors.horizontalCenter: parent.horizontalCenter
      width: parent.width - 48
      horizontalAlignment: Text.AlignHCenter
      elide: Text.ElideRight
      text: splash.greeting
      color: "#f1f4f8"
      font { family: "Geist"; weight: mainWindow.lens ? Font.Light : Font.Medium; letterSpacing: -0.022 * size; pixelSize: size }
      readonly property int size: Math.max(30, Math.min(54, parent.width * 0.031))
      y: parent.height / 2 + 74
      transform: Translate {
        y: splash.done ? -34 : 0
        Behavior on y { NumberAnimation { duration: 130; easing.type: Easing.InQuad } }
      }
    }
    // If the page needs much longer than the message, a light runs along a thin line
    Timer {
      interval: 700
      running: splash.isRead && !splash.isPageThere
      onTriggered: waiting.isLate = true
    }
    Item {
      id: waiting
      property bool isLate: false
      anchors.horizontalCenter: parent.horizontalCenter
      y: message.y + message.height + 26
      width: 220
      height: 1
      clip: true
      opacity: isLate && !splash.isPageThere ? 1 : 0
      visible: splash.greeting !== "" && opacity > 0
      Behavior on opacity { NumberAnimation { duration: 320 } }
      Rectangle {
        width: 110
        height: 1
        gradient: Gradient {
          orientation: Gradient.Horizontal
          GradientStop { position: 0; color: "#00d6e2ee" }
          GradientStop { position: 0.5; color: "#d0d6e2ee" }
          GradientStop { position: 1; color: "#00d6e2ee" }
        }
        SequentialAnimation on x {
          running: waiting.visible
          loops: Animation.Infinite
          NumberAnimation { from: -110; to: 220; duration: 1300; easing.type: Easing.InOutSine }
          NumberAnimation { from: 220; to: -110; duration: 1300; easing.type: Easing.InOutSine }
        }
      }
    }

    // The logo is drawn at once. As soon as the light is loaded, it takes the place of the blade.
    // The message takes the place of the name below it.
    Item {
      id: sign
      anchors.horizontalCenter: parent.horizontalCenter
      y: (parent.height - height) / 2
      width: logo.width
      height: 206
      // Moved like this, it doesn't run after a window that changes its size
      transform: Translate {
        y: splash.done && splash.greeting ? -34 : 0
        Behavior on y { NumberAnimation { duration: 130; easing.type: Easing.InQuad } }
      }

      Item {
        width: parent.width
        height: 154
        clip: true
        opacity: 1 - light.power
        Image {
          id: logo
          height: sign.height
          fillMode: Image.PreserveAspectFit
          source: "image://proteus/logo"
          sourceSize.height: height * Screen.devicePixelRatio
        }
      }
      Item {
        y: 154
        width: parent.width
        height: sign.height - y
        clip: true
        visible: !splash.greeting
        Image {
          y: -parent.y
          height: sign.height
          fillMode: Image.PreserveAspectFit
          source: logo.source
          sourceSize: logo.sourceSize
        }
      }
      ShaderEffect {
        id: light
        property real power: 0
        property vector2d lean: Qt.vector2d(-0.9, -0.15)
        property var sheet: Image {
          asynchronous: true
          source: splash.visible ? "qrc:/images/light" + (Screen.devicePixelRatio > 1.2 ? "@2x" : "") + ".jpg" : ""
        }
        // The middle of the blade
        x: sign.width / 2 - width / 2
        y: sign.height * 135 / 346 - height / 2
        width: 288
        height: 288
        visible: power > 0
        fragmentShader: "qrc:/shaders/bladelight.frag.qsb"
      }
    }
    HoverHandler { id: splashPointer }
    // The light comes from the left, and goes to the pointer
    FrameAnimation {
      property real seconds: 0
      running: splash.visible && light.sheet.status === Image.Ready
      onTriggered: {
        const passed = Math.min(0.05, frameTime)
        seconds += passed
        light.power += (1 - light.power) * (1 - Math.exp(-passed * 4))
        const soft = d => d / (0.6 + Math.abs(d))
        const at = splashPointer.point.position
        const goal = splashPointer.hovered
          ? Qt.vector2d(soft((at.x - splash.width / 2) / 196), soft((at.y - sign.y - light.y - 144) / 196))
          : Qt.vector2d(0.5 * Math.cos(seconds * 0.9), 0.35 * Math.sin(seconds * 0.7))
        const follow = 1 - Math.exp(-passed * 3.2)
        light.lean = Qt.vector2d(light.lean.x + (goal.x - light.lean.x) * follow, light.lean.y + (goal.y - light.lean.y) * follow)
      }
    }

    // The page is drawn, now the graphics chip has its part to do
    Timer {
      id: shownTimer
      onTriggered: components.system.reportPage("shown")
    }
    // Never stand in the way, whatever the page does
    Timer {
      interval: 6000
      running: true
      onTriggered: splash.done = true
    }
  }

  onClosing: function(close) {
    if (showSystemTrayIcon) {
      // Minimize to tray on close.
      close.accepted = false
      mainWindow.hide()
    } else if (keepReady) {
      close.accepted = false
      asleepSince = Date.now()
      asleep = true
      web.runJavaScript("window.proteusEndFilm?.()")
      components.player.stop()
      mainWindow.hide()
      components.system.announceBackground()
      sleepTimer.restart()
    }
  }

  // "Keep Proteus Ready" in the client settings: closing the window puts the page to sleep
  // instead of ending the program. Starting Proteus again shows the same window (see
  // askRunningProteus in main.cpp). "Exit" in the menu and Ctrl+Q still end it. Without the
  // web client there is nothing worth keeping.
  readonly property bool keepReady: components.system.isLinux && splash.done && !errorLabel.visible
                                    && !quickStart && components.settings.keepReady
                                    // The next start then uses the new version
                                    && !components.update.ready
  property bool asleep: false
  property double asleepSince: 0

  onVisibleChanged: {
    if (!visible || !asleep)
      return
    asleep = false
    sleepTimer.stop()
    web.lifecycleState = WebEngineView.LifecycleState.Active
    web.visible = true
    web.forceActiveFocus()
    if (Date.now() - asleepSince > 15 * 60 * 1000)
      web.runJavaScript("window.proteusWokeUp?.()")
  }

  // An update came in the meantime: the next start uses it
  Connections
  {
    target: components.update
    function onChanged() { if (mainWindow.asleep && components.update.ready) Qt.quit() }
  }

  // The page first tells the server where the film stopped. Asleep, it runs no scripts at all.
  Timer {
    id: sleepTimer
    interval: 5000
    onTriggered: {
      web.visible = false
      web.lifecycleState = WebEngineView.LifecycleState.Frozen
    }
  }

  function toggleFullscreen() {
    // This one remembers whether the window was maximized
    components.window.toggleFullscreen()
  }

  function toggleDebug() {
    showDebugLayer = !showDebugLayer
  }

  function setFullScreen(enable) {
    components.window.setFullScreen(enable)
  }

  function minimizeWindow() {
    if (visibility !== Window.FullScreen)
      visibility = Window.Minimized
  }

  function restoreWindow() {
    mainWindow.show()
    mainWindow.raise()
    mainWindow.requestActivate()
  }

  function runWebAction(action)
  {
    if (mainWindow.webDesktopMode)
      web?.triggerWebAction(action)
  }

  Shortcut
  {
    enabled: mainWindow.webDesktopMode
    sequence:
    {
      if (components.system.isMacos) return "Ctrl+Meta+F"
      return "F11"
    }
    onActivated: mainWindow.toggleFullscreen()
  }

  Shortcut
  {
    sequence: "Alt+Return"
    enabled:
    {
      if (mainWindow.webDesktopMode && components.system.isWindows)
        return true;
      return false;
    }
    onActivated: mainWindow.toggleFullscreen()
  }

  Shortcut
  {
    enabled:
    {
      if (mainWindow.webDesktopMode
          && mainWindow.visibility === Window.FullScreen
          && components.player.isVideoWindowVisible())
        return true;
      return false;
    }
    sequence: "Escape"
    onActivated: components.window.setFullScreen(false)
  }

  Shortcut
  {
    enabled: mainWindow.webDesktopMode
    sequence: StandardKey.Close
    onActivated: mainWindow.close()
  }

  Shortcut
  {
    enabled: mainWindow.webDesktopMode
    sequence: {
      if (components.system.isMacos) return "Ctrl+M";
      return "Meta+Down";
    }
    onActivated: mainWindow.minimizeWindow()
  }

  Shortcut
  {
    enabled: mainWindow.webDesktopMode
    sequence: components.system.isWindows ? "Ctrl+Q" : StandardKey.Quit
    onActivated: Qt.quit()
  }

  Shortcut
  {
    sequence: "Ctrl+Shift+D"
    enabled: mainWindow.webDesktopMode
    onActivated: mainWindow.toggleDebug()
  }

  Shortcut
  {
    sequence: StandardKey.Copy
    onActivated: runWebAction(WebEngineView.Copy)
    id: action_copy
  }

  Shortcut
  {
    sequence: StandardKey.Cut
    onActivated: runWebAction(WebEngineView.Cut)
    id: action_cut
  }

  Shortcut
  {
    sequence: StandardKey.Paste
    onActivated: runWebAction(WebEngineView.Paste)
    id: action_paste
  }

  Shortcut
  {
    sequence: StandardKey.SelectAll
    onActivated: runWebAction(WebEngineView.SelectAll)
    id: action_selectall
  }

  Shortcut
  {
    sequence: StandardKey.Undo
    onActivated: runWebAction(WebEngineView.Undo)
    id: action_undo
  }

  Shortcut
  {
    sequence: StandardKey.Redo
    onActivated: runWebAction(WebEngineView.Redo)
    id: action_redo
  }

  Shortcut
  {
    sequence: StandardKey.Back
    onActivated: runWebAction(WebEngineView.Back)
    id: action_back
  }

  Shortcut
  {
    sequence: StandardKey.Forward
    onActivated: runWebAction(WebEngineView.Forward)
    id: action_forward
  }

  Shortcut
  {
    enabled: mainWindow.webDesktopMode
    sequence: "Ctrl+0"
    onActivated: if (web) web.zoomFactor = 1.0
  }

  WebChannel
  {
    id: webChannelObject
  }

  Binding
  {
    target: web
    property: "zoomFactor"
    value: 1.0
    when: !components.settings.allowBrowserZoom()
  }

  // The window without its shadow. All of this is empty with a frame of the desktop.
  Item
  {
    id: frame
    anchors.fill: parent
    anchors.margins: mainWindow.edge
  }

  // Everything below the window bar. When the window goes full screen or back, it knows its new state
  // at once, but gets its new size a moment later. The bar, the shadow and the page wait for that, so
  // they change in one step. Otherwise the page is laid out twice, and jumps.
  Item { id: page }
  property int edge: 0          // the space for the shadow
  property bool showsBar: false
  property int knownState: Window.Hidden
  property double changedAt: 0
  property bool waitsForSize: false
  property double sizedAt: 0
  property bool pageFits: true

  function arrange()
  {
    if (waitsForSize)
      return
    edge = windowFrame.shadow
    showsBar = windowFrame.active && visibility !== Window.FullScreen
    // The page needs a moment to fit its controls into the new size. The film does not, so it is shown
    // alone until then.
    const height = mainWindow.height - 2 * edge - (showsBar ? windowFrame.barHeight : 0)
    if (showsFilm && height !== page.height && Date.now() - changedAt < 700)
    {
      pageFits = false
      fitTimer.interval = 400
      fitTimer.restart()
    }
    page.x = edge
    page.y = edge + (showsBar ? windowFrame.barHeight : 0)
    page.width = Math.max(0, width - 2 * edge)
    page.height = Math.max(0, height)
  }
  function noteState()
  {
    const fills = state => state === Window.Windowed || state === Window.Maximized || state === Window.FullScreen
    if (visibility === knownState)
      return
    if (fills(visibility) && fills(knownState))
    {
      changedAt = Date.now()
      waitsForSize = windowFrame.active && changedAt - sizedAt > 40
    }
    knownState = visibility
  }
  function hasNewSize()
  {
    sizedAt = Date.now()
    waitsForSize = false
    arrange()
  }
  onWidthChanged: hasNewSize()
  onHeightChanged: hasNewSize()
  Connections
  {
    target: windowFrame
    function onShadowChanged() { mainWindow.noteState(); mainWindow.arrange() }
  }
  Timer
  {
    // If the new size is the old one
    interval: 300
    running: mainWindow.waitsForSize
    onTriggered: { mainWindow.waitsForSize = false; mainWindow.arrange() }
  }

  Timer
  {
    id: fitTimer
    onTriggered: mainWindow.pageFits = true
  }

  // The window is back, or the computer woke up: the page has to draw itself again (see "web")
  onActiveChanged: redrawTimer.restart()
  onVisibilityChanged:
  {
    noteState()
    // (not in the middle of a film that goes full screen, the page would flash)
    if (Date.now() - changedAt > 100)
      redrawTimer.restart()
    arrange()
  }
  onSceneGraphInitialized: redrawTimer.restart()
  Connections
  {
    target: components.window
    function onBackOnScreen()
    {
      web?.reapplyTransparentBackground()
      redrawTimer.restart()
    }
  }
  Timer
  {
    id: redrawTimer
    interval: 60
    onTriggered: if (mainWindow.visible) web?.reapplyTransparentBackground()
  }
  Timer
  {
    property double last: 0
    interval: 5000
    repeat: true
    running: mainWindow.visible && mainWindow.visibility !== Window.Minimized
    onTriggered:
    {
      const now = Date.now()
      if (last > 0 && now - last > 15000)
        redrawTimer.restart()
      last = now
    }
    onRunningChanged: last = 0
  }

  // From the moment a film is opened until it is closed
  property bool showsFilm: false
  Connections
  {
    target: components.player
    function onFilmOpened(open) { mainWindow.showsFilm = open }
  }

  Rectangle
  {
    visible: mainWindow.edge > 0 && mainWindow.showsFilm
    anchors.fill: frame
    color: "#000000"
  }

  WindowBar
  {
    id: windowBar
    z: 102
    visible: mainWindow.showsBar
    anchors { left: frame.left; right: frame.right; top: frame.top }
    height: windowFrame.barHeight
    window: mainWindow
    page: web
    ready: splash.done
    corner: mainWindow.edge > 0 ? windowFrame.radius : 0
  }

  // Round corners, a thin line of light around the window, and its shadow
  CornerCut
  {
    z: 103
    visible: mainWindow.edge > 0
    anchors.fill: frame
    radius: windowFrame.radius
  }

  Rectangle
  {
    z: 104
    visible: mainWindow.edge > 0
    anchors.fill: frame
    radius: windowFrame.radius
    color: "transparent"
    border { width: 1; color: windowFrame.lightPage ? "#24000000" : "#17ffffff" }
    antialiasing: true
  }

  BorderImage
  {
    z: 105
    visible: mainWindow.edge > 0
    anchors.fill: parent
    source: visible ? "qrc:/images/window-shadow.png" : ""
    border { left: 72; right: 72; top: 72; bottom: 72 }
    opacity: mainWindow.active ? 1 : 0.62
  }

  // The edges of the window change its size. They lie in the shadow, outside of the window, so
  // nothing in the window ever shows or keeps their pointer.
  MouseArea
  {
    z: -1
    enabled: windowFrame.shadow > 0
    anchors.fill: parent
    hoverEnabled: true
    readonly property int shadow: windowFrame.shadow
    readonly property int corner: shadow + 18
    readonly property int edges:
    {
      const left = mouseX, right = width - mouseX, top = mouseY, bottom = height - mouseY
      if (!enabled || Math.min(left, right, top, bottom) >= shadow)
        return 0
      return (left < corner ? Qt.LeftEdge : right < corner ? Qt.RightEdge : 0)
             | (top < corner ? Qt.TopEdge : bottom < corner ? Qt.BottomEdge : 0)
    }
    cursorShape:
    {
      switch (edges)
      {
        case Qt.LeftEdge: case Qt.RightEdge: return Qt.SizeHorCursor
        case Qt.TopEdge: case Qt.BottomEdge: return Qt.SizeVerCursor
        case Qt.LeftEdge | Qt.TopEdge: case Qt.RightEdge | Qt.BottomEdge: return Qt.SizeFDiagCursor
        case Qt.RightEdge | Qt.TopEdge: case Qt.LeftEdge | Qt.BottomEdge: return Qt.SizeBDiagCursor
      }
      return Qt.ArrowCursor
    }
    onPressed: if (edges) mainWindow.startSystemResize(edges)
  }

  // The page doesn't need the player yet, so it is loaded while the page waits for the first answer
  // of the server (see WebEngineView.onLoadingChanged). Until then the main thread has more to do.
  Loader
  {
    id: videoPlace
    active: false
    width: page.width
    height: page.height
    anchors.left: page.left
    anchors.right: page.right
    anchors.top: page.top
    onLoaded: components.player.videoIsThere()

    sourceComponent: MpvVideoItem
    {
      id: video
      property bool isReady: false
      objectName: "video"
      enabled: true
      // It has to be there once, to get ready. After a film it stays for a moment, behind the page:
      // only when it draws can the engine give back its memory on the graphics chip.
      visible: mainWindow.showsFilm || !isReady || cleaning.running
      onReady: isReady = true

      Timer { id: cleaning; interval: 2000 }
      Connections
      {
        target: mainWindow
        function onShowsFilmChanged() { if (!mainWindow.showsFilm) cleaning.restart() }
      }

      Component.onCompleted: {
        console.log("MpvVideoItem size:", width, "x", height, "visible:", visible)
      }
      onWidthChanged: console.log("MpvVideoItem width changed:", width)
      onHeightChanged: console.log("MpvVideoItem height changed:", height)
    }

    Connections
    {
      target: components.player
      function onLibraryLoaded() { videoPlace.active = true }
    }
    Timer
    {
      interval: 2500
      running: true
      onTriggered: components.player.loadLibrary()
    }
  }

  // Sees each click before the page does, and leaves it to the page. A click on the film stops it from
  // here (see PlayerComponent::pressedAt).
  Item
  {
    anchors.fill: webPlace
    z: 101
    visible: mainWindow.showsFilm
    PointHandler
    {
      acceptedButtons: Qt.LeftButton
      acceptedDevices: PointerDevice.Mouse | PointerDevice.TouchPad
      onActiveChanged:
      {
        if (active)
          components.player.pressedAt(point.pressPosition.x / web.zoomFactor, point.pressPosition.y / web.zoomFactor)
      }
    }
  }

  Loader
  {
    id: webPlace
    x: page.x
    y: page.y
    width: page.width
    height: page.height
    z: 100
    focus: true
    active: mainWindow.isEngineReady
    sourceComponent: pageView
  }
  // (not moved to the right, so that changes of Jellyfin Desktop still fit)
  Component { id: pageView
  WebEngineView
  {
    id: web
    objectName: "web"
    // (not quite 0, so that it keeps drawing)
    opacity: mainWindow.pageFits ? 1 : 0.002
    Behavior on opacity
    {
      enabled: mainWindow.pageFits
      NumberAnimation { duration: 130; easing.type: Easing.OutQuad }
    }
    onContentsSizeChanged:
    {
      if (mainWindow.pageFits)
        return
      fitTimer.interval = 34
      fitTimer.restart()
    }
    // Only a film needs a page that can be looked through. For everything else, the graphics
    // chip has half as much to do if the page simply covers what is behind it.
    backgroundColor: mainWindow.showsFilm ? "transparent" : mainWindow.ground

    // The window can stay black after it was minimized, or after the computer slept, until the
    // page draws something. A layer around the page helps, but copies the whole window for each
    // picture. Instead, the page is asked to draw as soon as the window is back (see below).
    layer.enabled: false

    webChannel: webChannelObject
    settings.errorPageEnabled: false
    settings.localContentCanAccessRemoteUrls: true
    settings.localContentCanAccessFileUrls: true
    settings.allowRunningInsecureContent: true
    settings.playbackRequiresUserGesture: false
    profile.httpUserAgent: components.system.getUserAgent()
    profile.httpCacheType: WebEngineProfile.DiskHttpCache
    url: mainWindow.webUrl
    focus: true
    property string currentHoveredUrl: ""
    onLinkHovered: function(hoveredUrl)
    {
      web.currentHoveredUrl = hoveredUrl;
    }
    profile.persistentCookiesPolicy: WebEngineProfile.AllowPersistentCookies
    profile.offTheRecord: false
    profile.storageName: "JellyfinDesktopStorage"

    Component.onCompleted:
    {
      console.log("WebEngineView size:", width, "x", height, "backgroundColor:", backgroundColor)
      forceActiveFocus()
      mainWindow.reloadWebClient.connect(reload)

      // Handle CSP workaround from C++
      components.system.pageContentReady.connect(function(html, finalUrl, hadCSP) {
        if (hadCSP) {
          console.log("CSP workaround: navigating to", finalUrl);
          web.url = finalUrl;
        }
      })

      var nativeshell =
      {
        sourceCode: components.system.getNativeShellScript(),
        injectionPoint: WebEngineScript.DocumentCreation,
        worldId: WebEngineScript.MainWorld
      }

      web.profile.userScripts.collection = [ nativeshell ];
    }

    // The cross-origin navigation from the bundled find-webclient page to the server web
    // client moves the view to a new renderer process. Like the user script above, the
    // view's transparent background is not always applied to it (e.g. after connecting
    // manually on first launch): the page is then painted opaque white over the mpv video.
    // Changing the color forces Qt WebEngine to send it to the current renderer again.
    // Chromium only accepts fully opaque or fully transparent background colors (anything
    // else hits a CHECK), so go through opaque black, which is the window color anyway.
    function reapplyTransparentBackground()
    {
      web.backgroundColor = mainWindow.showsFilm ? "#000000" : "#010101";
      web.backgroundColor = Qt.binding(() => mainWindow.showsFilm ? "transparent" : mainWindow.ground);
    }

    onRenderProcessPidChanged: function(pid)
    {
      console.log("Render process changed to", pid, "- re-applying transparent background");
      Qt.callLater(reapplyTransparentBackground);
    }

    onLoadingChanged: function(loadingInfo)
    {
      // we use a timer here to switch to the webview since
      // it take a few moments for the webview to render
      // after it has loaded.
      //
      if (loadingInfo.status == WebEngineView.LoadStartedStatus)
      {
        console.log("WebEngineLoadRequest starting: " + loadingInfo.url);
      }
      else if (loadingInfo.status == WebEngineView.LoadSucceededStatus)
      {
        console.log("WebEngineLoadRequest success: " + loadingInfo.url);
        Qt.callLater(reapplyTransparentBackground);
      }
      else if (loadingInfo.status == WebEngineView.LoadFailedStatus)
      {
        console.log("WebEngineLoadRequest failure: " + loadingInfo.url + " error code: " + loadingInfo.errorCode);
        if (mainWindow.quickStart)
        {
          mainWindow.useStartPage("the page did not load")
          return
        }
        splash.done = true
        errorLabel.visible = true
        errorLabel.text = "Error loading client, this is bad and should not happen<br>" +
                          "You can try to <a href='reload'>reload</a> or head to our <a href='http://jellyfin.org'>support page</a><br><br>Actual Error: <pre>" +
                          loadingInfo.errorString + " [" + loadingInfo.errorCode + "]</pre><br><br>" +
                          "Provide the <a target='_blank' href='file://"+ components.system.logFilePath + "'>logfile</a> as well."
      }
    }

    // In the look of Proteus, see PageExtras.qml
    onContextMenuRequested: function(request)
    {
      request.accepted = true
      extras.openMenu(request)
    }
    onTooltipRequested: function(request)
    {
      request.accepted = true
      if (request.type === TooltipRequest.Show)
        extras.showTip(request.text, request.x, request.y)
      else
        extras.hideTip()
    }
    onJavaScriptDialogRequested: function(request)
    {
      if (request.type === JavaScriptDialogRequest.DialogTypeBeforeUnload)
        return
      request.accepted = true
      extras.ask(request)
    }

    onNewWindowRequested:
    {
      if (request.userInitiated)
      {
        console.log("Opening external URL: " + web.currentHoveredUrl)
        components.system.openExternalUrl(web.currentHoveredUrl)
      }
    }

    onFullScreenRequested:
    {
      console.log("Request fullscreen: " + request.toggleOn)
      mainWindow.setFullScreen(request.toggleOn)
      request.accept()
    }

    onJavaScriptConsoleMessage: function(level, message, lineNumber, sourceID)
    {
      // From proteusHome.js. The other way takes longer: the page has to be connected first.
      if (message.startsWith("proteus:shown "))
      {
        shownTimer.interval = Math.max(1, Math.min(200, Number(message.slice(14)) * 0.8))
        shownTimer.start()
        return
      }
      // From proteusWay.js, before anything else of the page
      if (message === "proteus:page")
      {
        mainWindow.pageIsHere()
        return
      }
      components.system.jsLog(level, sourceID + ":" + lineNumber + " " + message);
    }

    onCertificateError: function(error)
    {
      console.log(error.url + " :" + error.description + error.error)
      if (components.settings.ignoreSSLErrors()) {
        error.acceptCertificate()
      }
    }
  }
  }

  PageExtras
  {
    id: extras
    anchors.fill: webPlace
    z: 101
    view: web
    showsFilm: mainWindow.showsFilm
    onFullScreenWanted: mainWindow.toggleFullscreen()
  }

  Text
  {
    id: errorLabel
    z: 5
    anchors.centerIn: parent
    color: "#999999"
    linkColor: "#eef3f8"
    text: "Generic error"
    font { family: "Geist"; pixelSize: 18 }
    lineHeight: 1.35
    horizontalAlignment: Text.AlignHCenter
    visible: false
    verticalAlignment: Text.AlignVCenter
    textFormat: Text.StyledText
    onLinkActivated:
    {
      if (url == "reload")
      {
        errorLabel.visible = false
        web.reload()
      }
      else
      {
        Qt.openUrlExternally(url)
      }
    }
  }


  Rectangle
  {
    id: debug
    color: "black"
    z: 10
    anchors.centerIn: parent
    width: parent.width
    height: parent.height
    opacity: 0.7
    visible: mainWindow.showDebugLayer

    Text
    {
      id: debugLabel
      width: (parent.width - 50) / 2
      height: parent.height - 25
      anchors.left: parent.left
      anchors.leftMargin: 64
      anchors.top: parent.top
      anchors.topMargin: 54
      anchors.bottomMargin: 54
      color: "white"
      font.pixelSize: Math.round(height / 65)
      wrapMode: Text.WrapAnywhere

      function windowDebug()
      {
        var dbg = mainWindow.debugInfo + "Window and web\n";
        dbg += "  Window size: " + parent.width + "x" + parent.height + " - " + webPlace.width + "x" + webPlace.height + "\n";
        dbg += "  DevicePixel ratio: " + Screen.devicePixelRatio + "\n";

        return dbg;
      }

      text: windowDebug()
    }

    Text
    {
      id: videoLabel
      width: (parent.width - 50) / 2
      height: parent.height - 25
      anchors.right: parent.right
      anchors.left: debugLabel.right
      anchors.rightMargin: 64
      anchors.top: parent.top
      anchors.topMargin: 54
      anchors.bottomMargin: 54
      color: "white"
      font.pixelSize: Math.round(height / 65)
      wrapMode: Text.WrapAnywhere

      text: mainWindow.videoInfo
    }
  }

  property QtObject webChannel: webChannelObject

  Loader {
    active: mainWindow.showSystemTrayIcon
    source: active ? "TrayIcon.qml" : ""
    onLoaded: {
      item.restoreWanted.connect(mainWindow.restoreWindow)
      item.menuOpened.connect(() => components.window.setCursorVisibility(true))
    }
  }
}
