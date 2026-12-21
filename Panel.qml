import QtQuick
import QtQuick.Effects
import Quickshell
import Quickshell.Io
import qs.Commons
import qs.Commons as Commons
import qs.Ui
import "Model.js" as Model

// Local AI in the Omarchy bar: nine dots, and under them the Local AI app itself, at panel size. The panel is a
// window onto the app (local.sybilsolutions.ai), which does the work: this file asks the app on 127.0.0.1 what the
// machine is doing, and a button is a request to the app.
//
// Three files, one job each. Model.js decides what is on a screen and what a button does. Body.qml draws a screen,
// in the app's own design. This file is the part that lives in the bar: the mark, the popup, the app's key, and
// the few things a button may reach for (the app, the clipboard, a browser, the app's window).
Panel {
  id: root
  moduleName: "sero.local-ai"
  ipcTarget: "sero.local-ai"
  // On a left or right bar the slot is as wide as the bar and as long as the mark; on a top or bottom one, the reverse.
  // BarWidget has these two properties, Panel does not.
  readonly property bool vertical: bar ? bar.vertical : false
  readonly property int barSize: bar ? bar.barSize : Style.bar.sizeHorizontal
  implicitWidth: vertical ? barSize : button.implicitWidth
  implicitHeight: vertical ? button.implicitHeight : barSize

  readonly property int port: setting("port", 18700)
  readonly property string base: "http://127.0.0.1:" + port
  // The app's panel is 312 of its own units wide. `size` is how large one of them is drawn, in percent.
  readonly property real unit: Style.effectiveSpacingScale * Math.max(80, Math.min(160, Number(setting("size", 110)) || 110)) / 100
  readonly property color urgent: bar && bar.urgent !== undefined ? bar.urgent : Commons.Color.bar.active
  readonly property color dotTone: bar && bar.barForeground !== undefined ? bar.barForeground
    : bar && bar.foreground !== undefined ? bar.foreground : Commons.Color.bar.text

  // The app's key, from the file only this user can read. The app writes it the first time it runs.
  property string key: ""
  FileView {
    path: Quickshell.env("HOME") + "/.local-ai/config.json"
    watchChanges: true
    onFileChanged: reload()
    onLoaded: { var c = Model.parse(text()); root.key = c && c.key ? c.key : ""; root.remember({ saved: Model.savedBg(c) }); root.refresh(true) }
    onLoadFailed: root.key = ""
  }
  // Whether the app is installed here, so the panel can tell "stopped" from "never installed". Only read, never run.
  FileView {
    path: Quickshell.env("HOME") + "/.config/systemd/user/local-ai.service"
    onLoaded: root.remember({ service: true })
    onLoadFailed: root.remember({ service: false })
  }

  // What the app last said (null while it does not answer), what only this panel knows (the screen it is on, the
  // model picked here, what is typed), and the time, which a few lines are written from.
  property var snap: null
  property var ui: Model.fresh()
  property real now: Date.now()
  readonly property var view: Model.build(snap, ui, now)
  function remember(patch) { ui = Object.assign({}, ui, patch) }

  // One request to the app: a promise of its answer, or of { status, message } when it refuses or does not answer.
  function send(method, path, body) {
    return new Promise(function(resolve, reject) {
      var x = new XMLHttpRequest()
      x.onreadystatechange = function() {
        if (x.readyState !== XMLHttpRequest.DONE) return
        var answer = Model.parse(x.responseText)
        if (x.status >= 200 && x.status < 300) resolve(answer || {})
        else reject({ status: x.status, message: answer && answer.error ? String(answer.error) : x.status ? "Local AI answered " + x.status : "Local AI did not answer" })
      }
      x.open(method, root.base + "/api/" + path)
      x.setRequestHeader("authorization", "Bearer " + root.key)
      if (body) x.setRequestHeader("content-type", "application/json")
      x.send(body ? JSON.stringify(body) : null)
    })
  }

  // The app is asked again as soon as it has answered while the panel is open (it answers when something changed, or
  // after twenty seconds), every two seconds while a model is on its way, and twice a minute otherwise. `now` asks
  // at once, dropping a question that is still waiting for something to change.
  property int version: -1
  property int asked: 0
  property var waiting: null
  function refresh(now) {
    if (waiting && !now) return waiting
    var mine = ++asked
    if (now) version = -1
    waiting = send("GET", "state?v=" + (opened ? version : -1), null).then(function(s) { return { status: 200, s: s } }, function(e) { return { status: e.status, s: null } }).then(function(got) {
      if (mine !== root.asked) return
      root.waiting = null
      var s = got.s && got.s.runs ? got.s : null
      root.snap = s
      root.version = s && s.v ? s.v : -1
      root.now = Date.now()
      var reach = got.status === 401 ? "key" : s ? "" : "down"
      if (reach !== root.ui.reach) root.remember({ reach: reach })
      if (root.opened && s) Qt.callLater(root.refresh)
    })
    return waiting
  }
  Timer {
    interval: root.view.mark === "busy" ? 2000 : root.opened ? 5000 : 30000
    running: true; repeat: true; triggeredOnStart: true
    onTriggered: { root.now = Date.now(); root.refresh() }
  }
  // Opened: ask at once. Closed: the next time it opens it is on Home again, unless something is still under way.
  onOpenedChanged: {
    if (opened) {
      bodyLoader.active = true
      refresh(true)
    }
    else if (!ui.busy) remember({ nav: null, trail: [], note: "", expanded: null })
  }

  // The few things a button may do. Model.perform() decides which, and in what order.
  Component { id: pause; Timer { repeat: false } }
  Process {
    id: clipboard
    property string text: ""
    command: ["wl-copy"]
    stdinEnabled: true
    onStarted: { write(text); text = ""; stdinEnabled = false } // what is copied goes over stdin, never on a command line
    onExited: stdinEnabled = true
  }
  function copy(text) {
    if (clipboard.running || !text) return
    clipboard.text = String(text)
    clipboard.running = true
  }
  readonly property var env: ({
    snap: function() { return root.snap },
    ui: function() { return root.ui },
    set: function(patch) { root.remember(patch) },
    send: function(method, path, body) { return root.send(method, path, body) },
    sleep: function(ms) { return new Promise(function(resolve) { var t = pause.createObject(root, { interval: ms }); t.triggered.connect(function() { t.destroy(); resolve() }); t.start() }) },
    refresh: function() { return root.refresh(true) },
    exec: function(argv) { Quickshell.execDetached(argv) },
    copy: function(text) { root.copy(text) },
    copyKey: function() { root.copy(root.key) },
    close: function() { root.close() },
    port: function() { return root.port }
  })
  function act(action) { Model.perform(env, action) }

  // The same buttons from a script, and what the panel shows now:
  //   omarchy-shell sero.local-ai.ui shown        omarchy-shell sero.local-ai.ui act "go|usage"
  IpcHandler {
    enabled: root.manageIpc !== false // one instance for each bar; only the one that answers for the panel answers here
    target: root.ipcTarget + ".ui"
    function act(action: string): void { root.act(action) }
    function shown(): string {
      var v = root.view
      return JSON.stringify({ mark: v.mark, screen: v.id, word: v.word, line: v.line, problem: v.note, open: root.opened,
        picked: v.items.filter(function(x) { return x.t === "pick" && x.on }).map(function(x) { return x.name })[0] || "",
        buttons: Model.buttons(v).map(function(b) { return b.label + (b.action ? "" : " (off)") }) })
    }
  }

  // Nine dots: faint when idle, lit when a model is ready, urgent when one failed, a diagonal ripple while working
  property int ripple: 0
  Timer { interval: 160; repeat: true; running: root.view.mark === "busy"; onTriggered: root.ripple = (root.ripple + 1) % 5 }
  BarIconButton {
    id: button
    objectName: "local-ai-mark"
    anchors.fill: parent
    bar: root.bar
    tooltipText: "Local AI"
    onPressed: root.toggle()
    iconComponent: Component {
      Item {
        Grid {
          anchors.centerIn: parent
          columns: 3
          spacing: Style.space(2)
          Repeater {
            model: 9
            Rectangle {
              required property int index
              readonly property bool on: root.view.mark === "busy" ? (index % 3 + Math.floor(index / 3)) === root.ripple % 5 : !!root.view.mark
              width: Style.space(3)
              height: width
              radius: width / 2
              color: root.view.mark === "failed" ? root.urgent : on ? root.dotTone : Util.alpha(root.dotTone, 0.3)
            }
          }
        }
      }
    }
  }

  // The popup is the app's panel edge to edge, inside the border every Omarchy popup has. It is built the first
  // time it opens, and is as tall as the panel says Home needs (Body.qml), up to the room the screen has.
  KeyboardPanel {
    id: panel
    anchorItem: button
    owner: root
    bar: root.bar
    open: root.opened
    padding: 0
    focusTarget: bodyLoader.item
    readonly property real sides: Border.left(borderSpec) + Border.right(borderSpec)
    readonly property real inner: Math.max(0, Style.cornerRadius - Math.max(Border.left(borderSpec), Border.top(borderSpec)))
    contentWidth: panel.fittedContentWidth(Math.round(312 * root.unit) + sides)
    contentHeight: panel.fittedContentHeight(bodyLoader.item ? bodyLoader.item.implicitHeight : Math.round(540 * root.unit))

    // Both versions of KeyboardPanel accept children. Keep the body after the
    // first open, including on shells without the newer content component.
    Loader {
      id: bodyLoader
      anchors.fill: parent
      active: false
      sourceComponent: Body {
        id: body
        objectName: "local-ai-content"
        view: root.view
        u: width / 312
        assets: root.base
        pictures: Quickshell.env("HOME") + "/.local-ai"
        busy: !!root.ui.busy
        onAct: function(action) { root.act(action) }
        onDismissed: root.close()
        // A theme with round corners rounds the panel's too.
        layer.enabled: panel.inner > 0
        layer.effect: MultiEffect { maskEnabled: true; maskSource: corners }
        Rectangle { id: corners; anchors.fill: parent; radius: panel.inner; visible: false; layer.enabled: panel.inner > 0 }
      }
    }
  }
}
