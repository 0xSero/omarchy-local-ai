// What the panel looks like. It draws one screen, as Model.build() describes it, in Local AI's own design: the
// picture behind the top, Hanken Grotesk, the same sizes, colours and rows as the app's window. It knows nothing of
// the bar or of the app: a view goes in, and `act` says what was pressed. So it can be drawn anywhere, including
// by test/render.qml, which draws every screen to a picture without a desktop.
//
// Every length is in the app's own units (its panel is 312 wide), times `u`.
import QtQuick
import QtQuick.Shapes
import QtQuick.Effects

FocusScope {
  id: body

  property var view: ({})
  property real u: 1.1            // one of the app's units, in pixels
  property real maxHeight: 0      // the room the screen has, 0 for any
  property string assets: ""      // where clouds.webp, fresco.webp, adam.webp and god.webp are: the app serves them
  property string pictures: ""    // the folder the app keeps your own pictures in
  property bool busy: false       // a button's work is under way
  signal act(string action)
  signal dismissed()

  readonly property var items: view && view.items ? view.items : []
  readonly property var foot: view && view.foot ? view.foot : []
  readonly property var bar: view && view.top ? view.top : ({ kind: "bare" })
  readonly property var bg: view && view.bg ? view.bg : ({ choice: "clouds", tone: "color", own: null, at: 0 })
  readonly property var art: view && view.art ? view.art : null
  readonly property string shown: view && view.id ? view.id : ""
  readonly property string notice: view && view.note ? view.note : ""
  // Blur and black-and-white need a GPU. Without one the panel is drawn the same, in colour.
  readonly property bool gpu: GraphicsInfo.api !== GraphicsInfo.Software

  readonly property color cBg: "#161616"
  readonly property color cSurface: "#1c1c1c"
  readonly property color cText: "#eceae6"
  readonly property color cAccent: "#f2efe9"
  readonly property color cRed: "#dc143c"
  readonly property color cMuted: "#aaa7a1"
  readonly property color cLine: "#353432"
  readonly property color cInk: "#12120f"
  readonly property color cMono: "#d6d3cd"
  readonly property var levels: ["#232220", "#45433f", "#6f6c66", "#9c9891", "#c8c4bc", "#f2efe9"]
  readonly property real pad: 14 * u
  readonly property real hair: Math.max(1, Math.round(u))

  implicitWidth: Math.round(312 * u)
  implicitHeight: maxHeight > 0 ? Math.min(maxHeight, Math.round(fitted * u)) : Math.round(fitted * u)
  // The panel is as tall as Home needs, so the buttons never cut a block of Home off: it grows when Home shows more
  // and shrinks back when it shows less, and is never under 540. Other screens keep the height Home had, so the
  // panel does not jump as you move about. Where the screen has less room than that, Home scrolls, as before.
  property real fitted: 540
  readonly property real natural: 52 + column.height / u + (foot.length ? 28 + footer.height / u : 14)
  function fit() { if (bar.kind === "home" && column.height > 0) fitted = Math.max(540, Math.ceil(natural)) }
  Connections { target: column; function onHeightChanged() { Qt.callLater(body.fit) } }
  Connections { target: footer; function onHeightChanged() { Qt.callLater(body.fit) } }
  focus: true

  FontLoader { id: hanken; source: Qt.resolvedUrl("fonts/hanken.woff2") }

  // A screen is drawn afresh when it changes, so nothing typed or scrolled on one carries over to the next.
  property string drawn: ""
  onShownChanged: {
    if (shown === drawn) return
    drawn = shown
    list.model = 0
    list.model = Qt.binding(function() { return body.items.length })
    flick.contentY = 0
    appear.restart()
    Qt.callLater(fit)
  }

  // Where the picture's block is on Home. Under another block the picture starts there, and fades in.
  readonly property real artTop: {
    var at = -1, tall = column.height
    for (var i = 0; i < items.length; i++) if (items[i].t === "art") { at = i; break }
    var slot = at > 0 ? list.itemAt(at) : null
    return slot ? slot.y + (items[at].gap || 0) * u : 0
  }
  function ownPicture(id) { return !id || !pictures ? "" : "file://" + pictures + (id === "legacy" ? "/background" : "/backgrounds/" + id) }
  // Where the picture sits: the point of it kept in view is in the middle, 116 down, as in the app.
  function placed() {
    var c = bg.choice, w = 312
    if (c === "own") {
      var ratio = painting.implicitHeight > 0 ? painting.implicitWidth / painting.implicitHeight : 1.6, h = Math.max(368, w / ratio)
      return { x: w / 2 - h * ratio / 2, y: 116 - h / 2, w: h * ratio, h: h }
    }
    var p = c === "fresco" ? { x: 982, y: 566, w: 2000, h: 1015, k: 0.56 } : { x: 1100, y: 760, w: 2000, h: 1611, k: 0 }
    var k = Math.max(p.k || Math.max(w / p.w, 368 / p.h), w / 2 / p.x, w / 2 / (p.w - p.x))
    return { x: w / 2 - p.x * k, y: 116 - p.y * k, w: p.w * k, h: p.h * k }
  }
  function movePick(by) {
    var picks = items.filter(function(x) { return x.t === "pick" }), at = -1
    if (!picks.length) { flick.contentY = Math.max(0, Math.min(flick.contentHeight - flick.height, flick.contentY + by * 60 * u)); return }
    picks.forEach(function(x, i) { if (x.on) at = i })
    act("pick|" + picks[Math.max(0, Math.min(picks.length - 1, at + by))].id)
  }
  function scrollTo(part) { flick.contentY = Math.max(0, (flick.contentHeight - flick.height) * part) }
  function options(list) { return (list || []).map(function(o) { return typeof o === "string" ? { id: o, name: o } : { id: String(o.id), name: o.name } }) }

  Keys.onPressed: function(e) {
    if (e.key === Qt.Key_Escape) {
      if (notice) act("dismiss"); else if (bar.kind === "close") act(bar.to || "back"); else dismissed()
    } else if (e.key === Qt.Key_Return || e.key === Qt.Key_Enter) {
      if (view.enter) act(view.enter)
    } else if (e.key === Qt.Key_Down || e.key === Qt.Key_Up) movePick(e.key === Qt.Key_Down ? 1 : -1)
    else if (e.key === Qt.Key_PageDown || e.key === Qt.Key_PageUp) flick.contentY = Math.max(0, Math.min(flick.contentHeight - flick.height, flick.contentY + (e.key === Qt.Key_PageDown ? 1 : -1) * flick.height * 0.8))
    else return
    e.accepted = true
  }

  // ---------------------------------------------------------------- what everything is made of

  component T: Text {
    property real px: 14
    property int w: 400
    property bool num: false
    property real lh: 0          // the line height, as a multiple of the size; 0 for the font's own
    color: body.cText
    textFormat: Text.PlainText
    font.family: hanken.name
    font.pixelSize: px * body.u
    font.variableAxes: ({ wght: w })
    font.features: num ? ({ tnum: 1 }) : ({})
    lineHeight: lh > 0 ? lh / 1.303 : 1
    elide: Text.ElideRight
  }
  component Icon: Item {
    id: icon
    property string name: ""
    property real size: 16
    property color color: body.cMuted
    readonly property var paths: ({
      menu: "M4 7h16M4 12h16M4 17h16", close: "M6 6l12 12M18 6L6 18", down: "M6 9l6 6 6-6", up: "M6 15l6-6 6 6", right: "M9 6l6 6-6 6", left: "M15 6l-6 6 6 6",
      plus: "M12 5v14M5 12h14", minus: "M5 12h14", grow: "M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5", check: "M5 12.5l4.5 4.5L19 7.5",
      vision: "M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7zM9 12a3 3 0 1 0 6 0a3 3 0 1 0-6 0",
      think: "M9 18h6M10 22h4M15.09 14c.18-.98.65-1.74 1.41-2.5A4.65 4.65 0 0 0 18 8 6 6 0 0 0 6 8c0 1 .23 2.23 1.5 3.5A4.61 4.61 0 0 1 8.91 14",
      tools: "M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z",
      kv: "M12 2l10 5-10 5L2 7zM2 17l10 5 10-5M2 12l10 5 10-5",
      gpu: "M6 4h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM9 9h6v6H9zM15 2v2M9 2v2M15 20v2M9 20v2M2 9h2M2 15h2M20 9h2M20 15h2"
    })
    implicitWidth: size * body.u
    implicitHeight: size * body.u
    Shape {
      width: 24; height: 24
      scale: icon.width / 24
      transformOrigin: Item.TopLeft
      preferredRendererType: Shape.CurveRenderer
      ShapePath {
        strokeColor: icon.color; strokeWidth: 1.6; fillColor: "transparent"
        capStyle: ShapePath.RoundCap; joinStyle: ShapePath.RoundJoin
        PathSvg { path: icon.paths[icon.name] || "" }
      }
    }
  }
  // The app's mark.
  component Dove: Item {
    id: dove
    property color color: body.cText
    property real tall: 16
    implicitHeight: tall * body.u
    implicitWidth: tall * body.u * 0.757
    Shape {
      width: 75.7; height: 100
      scale: dove.height / 100
      transformOrigin: Item.TopLeft
      preferredRendererType: Shape.CurveRenderer
      ShapePath {
        strokeColor: "transparent"; strokeWidth: 0; fillColor: dove.color
        PathSvg { path: "M48.7 71.9L48.2 71.5L45.5 71.7L41.0 73.4L35.8 76.1L32.9 78.0L30.5 80.2L26.6 85.8L23.9 88.2L19.9 89.6L13.8 90.5L11.1 91.5L9.9 92.9L9.9 94.2L10.4 95.1L11.9 96.9L13.2 97.8L17.1 99.5L19.3 99.9L21.9 99.9L24.0 99.5L25.6 98.8L27.4 97.5L30.0 94.5L35.0 85.6L38.2 81.0L41.4 78.1L48.3 73.2L48.8 72.5ZM14.8 28.7L14.0 29.3L13.4 31.2L13.4 33.5L14.0 36.8L16.5 43.7L18.5 47.7L20.1 50.2L23.6 53.7L29.4 58.0L35.1 60.9L36.8 61.2L37.9 61.0L38.6 59.4L37.6 57.8L29.4 53.2L28.5 52.1L28.5 50.9L29.3 50.1L30.1 49.8L36.4 49.8L37.6 49.3L37.6 48.3L30.3 43.4L26.4 39.7L24.2 37.1L20.4 30.8L19.4 29.6L17.7 28.5L16.0 28.3ZM23.2 0.0L21.7 0.3L19.5 2.4L17.7 5.3L16.0 9.8L15.3 13.2L15.3 18.0L16.0 21.1L17.2 24.2L20.3 28.7L22.9 31.2L26.1 33.5L32.9 36.9L42.1 39.8L45.1 41.5L47.1 43.1L50.5 46.8L53.1 51.1L54.2 54.9L54.0 57.8L52.9 60.4L51.0 62.5L49.1 63.8L46.7 65.0L43.1 66.0L16.7 71.7L10.7 73.7L6.6 75.6L3.0 78.1L1.5 79.8L0.0 82.2L0.0 84.0L0.4 84.7L2.2 86.0L4.2 86.8L8.5 87.4L13.3 87.4L17.0 87.0L20.1 86.1L21.9 85.2L22.6 84.3L22.6 83.6L22.2 82.9L20.3 81.1L20.1 79.5L21.4 78.0L23.6 76.6L28.2 74.7L33.1 73.2L50.8 69.3L55.7 67.5L60.3 65.3L64.0 62.8L67.8 59.1L70.5 54.7L71.4 52.8L72.5 48.7L72.7 39.8L73.5 36.1L75.6 32.7L73.2 33.3L71.7 32.4L69.8 32.2L67.1 33.2L65.3 34.6L61.3 40.7L60.4 41.6L59.1 42.3L58.5 43.1L58.9 44.3L60.8 47.5L61.2 49.6L60.9 51.9L59.8 55.5L58.8 57.5L58.0 58.0L57.8 56.6L58.3 54.6L58.0 49.1L57.0 44.9L55.0 40.5L52.9 37.4L49.9 34.5L47.1 32.7L42.9 30.5L38.7 26.2L34.4 19.8L25.8 3.0L24.5 1.1Z" }
      }
    }
  }
  // Something you can press.
  component Tap: MouseArea {
    property string action: ""
    hoverEnabled: true
    cursorShape: Qt.PointingHandCursor
    onClicked: if (action) body.act(action)
  }
  component Hairline: Rectangle { height: body.hair; color: body.cLine }
  component Btn: Rectangle {
    id: btn
    property string label: ""
    property string action: ""
    property string kind: ""
    property string icon: ""
    property bool off: false
    implicitHeight: 40 * body.u
    radius: 8 * body.u
    color: kind === "go" ? (off ? body.cLine : press.containsMouse ? "#fdfbf6" : body.cAccent) : press.containsMouse && !off ? body.cSurface : "transparent"
    border.width: kind === "go" ? 0 : body.hair
    border.color: kind === "neg" ? body.cRed : body.cLine
    opacity: press.pressed ? 0.82 : 1
    Behavior on color { ColorAnimation { duration: 90 } }
    T { anchors.centerIn: parent; width: Math.min(implicitWidth, parent.width - 16 * body.u); visible: !btn.icon; text: btn.label; px: 14; w: btn.kind === "go" ? 600 : 500; color: btn.off ? body.cMuted : btn.kind === "go" ? body.cInk : body.cText }
    Icon { anchors.centerIn: parent; visible: !!btn.icon; name: btn.icon; size: 16; color: body.cMuted }
    Tap { id: press; anchors.fill: parent; enabled: !btn.off; action: btn.action }
  }
  component Switch: Rectangle {
    property bool on: false
    implicitWidth: 36 * body.u; implicitHeight: 22 * body.u
    width: implicitWidth; height: implicitHeight
    radius: height / 2
    color: on ? body.cAccent : body.cLine
    Behavior on color { ColorAnimation { duration: 150 } }
    Rectangle {
      width: 16 * body.u; height: width; radius: width / 2; y: 3 * body.u
      x: (parent.on ? 17 : 3) * body.u
      color: parent.on ? body.cInk : body.cMuted
      Behavior on x { NumberAnimation { duration: 150; easing.type: Easing.OutCubic } }
    }
  }
  // What a model can do, as icons. With `named` each says what it is.
  component Caps: Flow {
    id: capsRow
    property var list: []
    property bool named: false
    spacing: (named ? 10 : 7) * body.u
    Repeater {
      model: capsRow.list.length
      Row {
        required property int index
        readonly property var cap: capsRow.list[index] || ({})
        spacing: 4 * body.u
        Icon { name: cap.icon || ""; size: 14; anchors.verticalCenter: parent.verticalCenter }
        T { visible: text !== ""; text: capsRow.named ? cap.name || "" : cap.n || ""; px: 12; color: body.cMuted; num: true; anchors.verticalCenter: parent.verticalCenter }
      }
    }
  }
  component KeyValues: Column {
    id: table
    property var rows: []
    property bool small: false
    Repeater {
      model: table.rows.length
      Item {
        required property int index
        readonly property var pair: table.rows[index] || ["", ""]
        width: table.width
        implicitHeight: Math.max(name.implicitHeight, value.implicitHeight) + (table.small ? 12 : 22) * body.u
        T { id: name; anchors.left: parent.left; anchors.verticalCenter: parent.verticalCenter; text: pair[0]; px: 12; color: body.cMuted }
        T { id: value; anchors.right: parent.right; anchors.left: name.right; anchors.leftMargin: 10 * body.u; anchors.verticalCenter: parent.verticalCenter; horizontalAlignment: Text.AlignRight; text: pair[1]; px: table.small ? 12 : 14; w: 500; num: true }
        Hairline { anchors.bottom: parent.bottom; width: parent.width }
      }
    }
  }
  // A small picture of a background, beside its name.
  component Thumb: Rectangle {
    id: thumb
    property string kind: ""
    property string pic: ""
    implicitWidth: 46 * body.u; implicitHeight: 28 * body.u
    width: implicitWidth; height: implicitHeight
    radius: 3 * body.u
    color: kind === "none" ? body.cBg : body.cSurface
    clip: true
    Image {
      visible: thumb.kind === "clouds" || thumb.kind === "own"
      anchors.fill: parent
      asynchronous: true
      fillMode: Image.PreserveAspectCrop
      sourceSize.width: 184
      source: thumb.kind === "clouds" ? body.assets + "/clouds.webp" : thumb.kind === "own" ? body.ownPicture(thumb.pic) : ""
    }
    Image {
      visible: thumb.kind === "fresco"
      width: parent.width * 2.4; height: width * 1015 / 2000
      x: -(width - parent.width) * 0.49; y: -(height - parent.height) * 0.56
      asynchronous: true
      sourceSize.width: 320
      source: thumb.kind === "fresco" ? body.assets + "/fresco.webp" : ""
    }
    Icon { visible: thumb.kind === "add"; anchors.centerIn: parent; name: "plus"; size: 14 }
    Rectangle { anchors.fill: parent; radius: parent.radius; color: "transparent"; border.width: body.hair; border.color: body.cLine }
  }

  // ---------------------------------------------------------------- the screen

  Rectangle { anchors.fill: parent; color: body.cBg }

  // The picture behind the top: dark when nothing runs, lit while a model does, part way while one starts.
  Item {
    id: backdrop
    property real lit: body.art ? body.art.lit : 0
    readonly property bool gray: body.bg.tone === "gray"
    readonly property real dim: gray ? 0.4 : 0.42
    readonly property real gain: (gray ? 0.84 : 0.9) - dim
    readonly property var at: body.placed()
    function shade(part) { return Qt.rgba(0, 0, 0, 1 - (dim + gain * lit * part)) }
    y: body.artTop
    width: parent.width; height: 281 * body.u
    clip: true
    opacity: body.art && body.bg.choice !== "none" ? 1 : 0
    visible: opacity > 0
    Behavior on lit { NumberAnimation { duration: 250 } }
    Behavior on opacity { NumberAnimation { duration: 200 } }
    Image {
      id: painting
      x: backdrop.at.x * body.u; y: backdrop.at.y * body.u
      width: backdrop.at.w * body.u; height: backdrop.at.h * body.u
      asynchronous: true
      cache: body.bg.choice !== "own"
      sourceSize.height: Math.round((body.bg.choice === "fresco" ? 568 : 420) * body.u * 2)
      source: body.bg.choice === "none" ? "" : body.bg.choice === "own" ? body.ownPicture(body.bg.own) + (body.bg.at ? "#" + body.bg.at : "") : body.assets ? body.assets + "/" + body.bg.choice + ".webp" : ""
      opacity: status === Image.Ready ? 1 : 0
      Behavior on opacity { NumberAnimation { duration: 200 } }
      layer.enabled: body.gpu && backdrop.gray
      layer.effect: MultiEffect { saturation: -1 }
    }
    Rectangle {
      anchors.fill: parent
      gradient: Gradient {
        GradientStop { position: 0; color: backdrop.shade(0.5) }
        GradientStop { position: 78 / 281; color: backdrop.shade(1) }
        GradientStop { position: 125 / 281; color: backdrop.shade(1) }
        GradientStop { position: 198 / 281; color: backdrop.shade(0.18) }
        GradientStop { position: 250 / 281; color: backdrop.shade(0) }
        GradientStop { position: 1; color: backdrop.shade(0) }
      }
    }
    Rectangle {
      visible: body.artTop > 0
      width: parent.width; height: 100 * body.u
      gradient: Gradient {
        GradientStop { position: 0; color: "#ff161616" }
        GradientStop { position: 0.52; color: "#ff161616" }
        GradientStop { position: 1; color: "#00161616" }
      }
    }
    // It fades into the page under it.
    Rectangle {
      anchors.fill: parent
      gradient: Gradient {
        GradientStop { position: 0; color: "#00161616" }
        GradientStop { position: 156 / 281; color: "#00161616" }
        GradientStop { position: 1; color: "#ff161616" }
      }
    }
  }

  // The bar across the top: the machine and the way to Settings on Home, the app's name and Close elsewhere.
  Item {
    id: topBar
    x: body.pad; y: 10 * body.u
    width: parent.width - 2 * body.pad; height: 32 * body.u
    readonly property bool home: body.bar.kind === "home"

    Rectangle {
      id: mark
      anchors.verticalCenter: parent.verticalCenter
      height: 30 * body.u; radius: height / 2
      width: markRow.width + (topBar.home ? 23 : 1) * body.u
      color: !topBar.home ? "transparent" : markTap.containsMouse ? Qt.rgba(0.14, 0.14, 0.14, 0.8) : Qt.rgba(0.055, 0.055, 0.055, 0.7)
      border.width: topBar.home ? body.hair : 0
      border.color: Qt.rgba(1, 1, 1, 0.1)
      Row {
        id: markRow
        x: (topBar.home ? 11 : 1) * body.u
        anchors.verticalCenter: parent.verticalCenter
        spacing: 7 * body.u
        Dove { anchors.verticalCenter: parent.verticalCenter }
        T { visible: !topBar.home; text: "Local AI"; px: 13; w: 500; font.letterSpacing: -0.39 * body.u; anchors.verticalCenter: parent.verticalCenter }
        T { visible: topBar.home && !!body.bar.remote; text: "Remote ·"; px: 13; color: body.cMuted; anchors.verticalCenter: parent.verticalCenter }
        // The machine's name is blurred until you point at it, so it stays out of screenshots.
        Item {
          visible: topBar.home
          width: Math.min(who.implicitWidth, topBar.width - topRight.width - (body.bar.remote ? 110 : 52) * body.u)
          height: who.implicitHeight
          anchors.verticalCenter: parent.verticalCenter
          T {
            id: who
            width: parent.width
            text: body.bar.machine || ""; px: 13; w: 500
            visible: body.gpu
            layer.enabled: body.gpu && !markTap.containsMouse
            layer.effect: MultiEffect { blurEnabled: true; blur: 1; blurMax: Math.round(14 * body.u) }
          }
          Rectangle { visible: !body.gpu; anchors.verticalCenter: parent.verticalCenter; width: parent.width; height: 7 * body.u; radius: height / 2; color: Qt.rgba(1, 1, 1, 0.16) }
        }
      }
      Tap { id: markTap; anchors.fill: parent; enabled: topBar.home; action: "go|machines" }
    }

    Row {
      id: topRight
      anchors.right: parent.right
      anchors.verticalCenter: parent.verticalCenter
      spacing: 6 * body.u
      // An update of the app, when there is one.
      Rectangle {
        visible: topBar.home && !!body.bar.pill
        height: 30 * body.u; radius: height / 2; width: pillText.implicitWidth + 22 * body.u
        color: pillTap.containsMouse ? Qt.rgba(0.14, 0.14, 0.14, 0.8) : Qt.rgba(0.055, 0.055, 0.055, 0.7)
        border.width: body.hair; border.color: Qt.rgba(1, 1, 1, 0.1)
        T { id: pillText; anchors.centerIn: parent; text: body.bar.pill || ""; px: 12; w: 500; color: body.bar.pillBad ? body.cRed : body.cAccent; num: true }
        Tap { id: pillTap; anchors.fill: parent; action: "go|app-update" }
      }
      Rectangle {
        visible: topBar.home
        height: 30 * body.u; radius: height / 2; width: 64 * body.u
        color: Qt.rgba(0.055, 0.055, 0.055, 0.7)
        border.width: body.hair; border.color: Qt.rgba(1, 1, 1, 0.1)
        Row {
          anchors.centerIn: parent
          Repeater {
            model: [["grow", "full"], ["menu", "go|settings"]]
            Rectangle {
              required property var modelData
              width: 30 * body.u; height: width; radius: width / 2
              color: chipTap.containsMouse ? Qt.rgba(1, 1, 1, 0.08) : "transparent"
              Icon { anchors.centerIn: parent; name: modelData[0]; size: 16; color: body.cAccent }
              Tap { id: chipTap; anchors.fill: parent; action: modelData[1] }
            }
          }
        }
      }
      Rectangle {
        visible: body.bar.kind === "close"
        width: 30 * body.u; height: width; radius: width / 2
        color: closeTap.containsMouse ? body.cSurface : "transparent"
        Icon { anchors.centerIn: parent; name: "close"; size: 16; color: body.cText }
        Tap { id: closeTap; anchors.fill: parent; action: body.bar.to || "back" }
      }
    }
  }

  // What scrolls.
  Flickable {
    id: flick
    y: 52 * body.u
    width: parent.width
    height: (body.foot.length ? footer.y - 10 * body.u : parent.height) - y
    contentWidth: width
    contentHeight: column.height + (body.foot.length ? 4 : 14) * body.u
    clip: true
    boundsBehavior: Flickable.StopAtBounds
    NumberAnimation { id: appear; target: flick; property: "opacity"; from: 0; to: 1; duration: 140 }
    Column {
      id: column
      x: body.pad
      width: flick.width - 2 * body.pad
      Repeater {
        id: list
        model: body.items.length
        Item {
          id: slot
          required property int index
          readonly property var r: body.items[index] || ({ t: "sp", gap: 0 })
          width: column.width
          height: part.height + (r.gap || 0) * body.u
          Loader { id: part; readonly property var r: slot.r; y: (slot.r.gap || 0) * body.u; width: parent.width; sourceComponent: body.parts[slot.r.t] || spC }
        }
      }
    }
  }
  // More is under the edge.
  Rectangle {
    visible: flick.contentHeight > flick.height + 1 && !flick.atYEnd
    x: 0; width: parent.width; height: 18 * body.u
    y: flick.y + flick.height - height
    gradient: Gradient {
      GradientStop { position: 0; color: "#00161616" }
      GradientStop { position: 1; color: "#ff161616" }
    }
  }
  Rectangle {
    visible: flick.contentHeight > flick.height + 1
    x: parent.width - 4 * body.u; width: 2 * body.u; radius: width / 2
    y: flick.y + flick.contentY / flick.contentHeight * flick.height
    height: Math.max(18 * body.u, flick.height / flick.contentHeight * flick.height)
    color: body.cLine
    opacity: flick.moving ? 1 : 0.55
  }

  // What stays at the bottom: the buttons.
  Column {
    id: footer
    x: body.pad
    width: parent.width - 2 * body.pad
    y: parent.height - body.pad - height
    opacity: body.busy ? 0.7 : 1
    Repeater {
      model: body.foot.length
      Item {
        id: footSlot
        required property int index
        readonly property var r: body.foot[index] || ({ t: "sp", gap: 0 })
        width: footer.width
        height: footPart.height + (r.gap || 0) * body.u
        Loader { id: footPart; readonly property var r: footSlot.r; y: (footSlot.r.gap || 0) * body.u; width: parent.width; sourceComponent: body.parts[footSlot.r.t] || spC }
      }
    }
  }

  // Work under way: a line that moves along the top edge.
  Item {
    visible: body.busy
    width: parent.width; height: body.hair
    clip: true
    Rectangle {
      width: parent.width * 0.34; height: parent.height; color: body.cAccent
      SequentialAnimation on x {
        running: body.busy; loops: Animation.Infinite
        NumberAnimation { from: 0; to: body.width * 0.66; duration: 1100; easing.type: Easing.InOutQuad }
        NumberAnimation { from: body.width * 0.66; to: 0; duration: 1100; easing.type: Easing.InOutQuad }
      }
    }
  }

  // What went wrong, or what to do next, over the screen until dismissed.
  Rectangle {
    visible: body.notice !== ""
    x: body.pad; y: 50 * body.u
    width: parent.width - 2 * body.pad
    height: noticeText.implicitHeight + 20 * body.u
    radius: 8 * body.u
    color: body.cSurface
    border.width: body.hair; border.color: body.cLine
    Rectangle { z: -1; anchors.fill: parent; anchors.margins: -1; anchors.topMargin: 3 * body.u; anchors.bottomMargin: -6 * body.u; radius: parent.radius; color: Qt.rgba(0, 0, 0, 0.35) }
    T { id: noticeText; x: 12 * body.u; y: 10 * body.u; width: parent.width - 24 * body.u; text: body.notice; px: 13; lh: 1.4; wrapMode: Text.Wrap; elide: Text.ElideNone }
    Tap { anchors.fill: parent; action: "dismiss" }
    Timer { interval: 8000; running: body.notice !== ""; onTriggered: body.act("dismiss") }
  }

  // ---------------------------------------------------------------- the rows a screen is made of, by `t`

  readonly property var parts: ({
    art: artC, word: wordC, line: lineC, head: headC, label: labelC, note: noteC, text: textC, bar: barC, pick: pickC, quiet: quietC, stats: statsC, usage: usageC,
    gpus: gpusC, row: rowC, hrow: hrowC, kv: kvC, caps: capsC, box: boxC, field: fieldC, select: selectC, seg: segC, tabs: tabsC, copy: copyC, hero: heroC,
    umeta: umetaC, growth: growthC, umodel: umodelC, cal: calC, legend: legendC, src: srcC, link: linkC, cardsrc: cardsrcC, md: mdC, bullets: bulletsC, vfoot: vfootC,
    btn: btnC, two: twoC, pair: pairC, sp: spC
  })

  Component { id: spC; Item { implicitHeight: 0 } }

  // Room for the picture. With no picture chosen, the two hands are drawn here: apart, reaching, or touching.
  Component {
    id: artC
    Item {
      id: hands
      readonly property var r: parent ? parent.r : ({})
      readonly property bool drawn: body.bg.choice === "none"
      readonly property real apart: r.pose === "apart" ? 1 : r.pose === "reach" ? 1 - (r.p || 0) : r.pose === "broken" ? 1.3 : 0
      readonly property real tall: 190 * body.u
      readonly property real wide: tall * 776 / 500
      implicitHeight: 128 * body.u
      Item {
        visible: hands.drawn
        x: -body.pad; width: body.width; height: parent.height
        clip: true
        opacity: hands.r.pose === "broken" ? 0.3 : 0.5 + 0.5 * Math.max(0, Math.min(1, 1 - hands.apart))
        Behavior on opacity { NumberAnimation { duration: 250 } }
        Image {
          source: hands.drawn && body.assets ? body.assets + "/adam.webp" : ""
          asynchronous: true
          width: hands.wide; height: hands.tall
          x: parent.width / 2 - width - hands.apart * 46 * body.u
          y: (parent.height - height) / 2 + (hands.r.pose === "broken" ? 12 * body.u : 0)
          Behavior on x { NumberAnimation { duration: 400; easing.type: Easing.OutCubic } }
        }
        Image {
          source: hands.drawn && body.assets ? body.assets + "/god.webp" : ""
          asynchronous: true
          width: hands.wide; height: hands.tall
          x: parent.width / 2 + hands.apart * 46 * body.u
          y: (parent.height - height) / 2 + (hands.r.pose === "broken" ? 12 * body.u : 0)
          Behavior on x { NumberAnimation { duration: 400; easing.type: Easing.OutCubic } }
        }
      }
    }
  }
  Component { id: wordC; T { readonly property var r: parent ? parent.r : ({}); text: r.text || ""; px: 24; w: 600; lh: 1.05; font.letterSpacing: -0.48 * body.u; wrapMode: Text.Wrap; maximumLineCount: 3 } }
  Component { id: lineC; T { readonly property var r: parent ? parent.r : ({}); text: r.text || ""; px: 13; lh: 1.4; color: body.cMuted; num: true; wrapMode: Text.Wrap; elide: Text.ElideNone; height: Math.max(implicitHeight, 20 * body.u) } }
  Component { id: headC; T { readonly property var r: parent ? parent.r : ({}); text: r.text || ""; px: 20; w: 600; lh: 1.2; font.letterSpacing: -0.4 * body.u; wrapMode: Text.Wrap; maximumLineCount: 3 } }
  Component { id: labelC; T { readonly property var r: parent ? parent.r : ({}); text: r.text || ""; px: 12; lh: 1.3; color: body.cMuted; wrapMode: Text.Wrap; elide: Text.ElideNone } }
  Component { id: noteC; T { readonly property var r: parent ? parent.r : ({}); text: r.text || ""; px: 13; lh: 1.4; color: body.cMuted; num: true; wrapMode: Text.Wrap; elide: Text.ElideNone } }
  Component { id: textC; T { readonly property var r: parent ? parent.r : ({}); text: r.text || ""; px: 12; lh: 1.6; color: body.cMono; wrapMode: Text.Wrap; elide: Text.ElideNone } }
  Component {
    id: barC
    Rectangle {
      readonly property var r: parent ? parent.r : ({})
      implicitHeight: body.hair; color: body.cLine
      Rectangle { height: parent.height; color: body.cAccent; width: parent.width * Math.max(0, Math.min(1, parent.r.p || 0)); Behavior on width { NumberAnimation { duration: 300 } } }
    }
  }

  // One of the three picks on Home. Pressing it chooses it; the plus opens what it can do.
  Component {
    id: pickC
    Rectangle {
      id: pick
      readonly property var r: parent ? parent.r : ({})
      implicitHeight: 42 * body.u + (r.open ? detail.height + 10 * body.u : 0)
      radius: 8 * body.u
      color: r.on ? body.cSurface : pickTap.containsMouse ? Qt.rgba(1, 1, 1, 0.03) : "transparent"
      Behavior on color { ColorAnimation { duration: 120 } }
      Tap { id: pickTap; width: parent.width - 40 * body.u; height: 42 * body.u; action: "pick|" + (pick.r.id || "") }
      T { id: pickName; x: 10 * body.u; height: 42 * body.u; verticalAlignment: Text.AlignVCenter; width: Math.min(implicitWidth, pick.width - 56 * body.u - tier.implicitWidth); text: pick.r.name || ""; px: 14; w: 500; color: pick.r.on ? body.cText : body.cMuted }
      T { id: tier; anchors.left: pickName.right; anchors.leftMargin: 6 * body.u; anchors.baseline: pickName.baseline; text: pick.r.tier || ""; px: 12; color: body.cMuted }
      Item {
        anchors.right: parent.right; width: 40 * body.u; height: 42 * body.u
        Icon { anchors.centerIn: parent; name: pick.r.open ? "minus" : "plus"; size: 14; color: plusTap.containsMouse ? body.cText : body.cMuted }
        Tap { id: plusTap; anchors.fill: parent; action: "expand|" + (pick.r.id || "") }
      }
      Column {
        id: detail
        visible: !!pick.r.open
        x: 10 * body.u; y: 42 * body.u
        width: parent.width - 20 * body.u
        spacing: 8 * body.u
        Caps { width: parent.width; list: pick.r.caps || []; named: true }
        KeyValues { width: parent.width; rows: pick.r.rows || []; small: true }
        Item {
          width: parent.width; implicitHeight: 28 * body.u; height: implicitHeight
          T { anchors.verticalCenter: parent.verticalCenter; text: "Model page"; px: 12; w: 500; color: pageTap.containsMouse ? body.cText : body.cAccent }
          Icon { anchors.right: parent.right; anchors.verticalCenter: parent.verticalCenter; name: "right"; size: 14 }
          Tap { id: pageTap; anchors.fill: parent; action: "model|" + (pick.r.id || "") }
        }
      }
    }
  }
  Component {
    id: quietC
    Item {
      readonly property var r: parent ? parent.r : ({})
      implicitHeight: 34 * body.u
      T { anchors.centerIn: parent; text: parent.r.label || ""; px: 14; color: quietTap.containsMouse ? body.cText : body.cMuted }
      Tap { id: quietTap; anchors.fill: parent; action: parent.r.action || "" }
    }
  }
  Component {
    id: statsC
    Grid {
      id: stats
      readonly property var r: parent ? parent.r : ({})
      readonly property var cells: r.cells || []
      columns: 2
      columnSpacing: 12 * body.u; rowSpacing: 10 * body.u
      Repeater {
        model: stats.cells.length
        Item {
          required property int index
          readonly property var cell: stats.cells[index] || ({})
          width: (stats.width - stats.columnSpacing) / 2
          implicitHeight: 8 * body.u + value.implicitHeight + 5 * body.u + name.implicitHeight
          height: implicitHeight
          Hairline { width: parent.width }
          T { id: value; y: 8 * body.u; text: cell.value || "0"; px: 18; w: 600; num: true; font.letterSpacing: -0.18 * body.u; color: cell.live ? body.cAccent : body.cText }
          T { id: name; anchors.top: value.bottom; anchors.topMargin: 5 * body.u; width: parent.width; text: cell.label || ""; px: 12; color: body.cMuted }
          Tap { anchors.fill: parent; enabled: !!cell.action; action: cell.action || "" }
        }
      }
    }
  }
  // The last twelve weeks, a square a day. Pressing it opens Usage.
  Component {
    id: usageC
    Column {
      id: mini
      readonly property var r: parent ? parent.r : ({})
      readonly property var cells: r.cells || []
      readonly property real gap: 2 * body.u
      readonly property real side: (width - 11 * gap) / 12
      spacing: 6 * body.u
      Item {
        width: parent.width; implicitHeight: title.implicitHeight; height: implicitHeight
        T { id: title; text: "Usage"; px: 13; w: 500 }
        T { anchors.right: parent.right; anchors.baseline: title.baseline; text: mini.r.total || ""; px: 12; color: body.cMuted; num: true }
      }
      Item {
        width: parent.width; implicitHeight: 7 * mini.side + 6 * mini.gap; height: implicitHeight
        Repeater {
          model: mini.cells.length
          Rectangle {
            required property int index
            x: Math.floor(index / 7) * (mini.side + mini.gap); y: (index % 7) * (mini.side + mini.gap)
            width: mini.side; height: mini.side; radius: 2 * body.u
            color: body.levels[mini.cells[index] || 0]
          }
        }
        Tap { anchors.fill: parent; action: mini.r.action || "" }
      }
    }
  }
  Component {
    id: gpusC
    Column {
      id: gpus
      readonly property var r: parent ? parent.r : ({})
      readonly property var rows: r.rows || []
      spacing: 7 * body.u
      Repeater {
        model: gpus.rows.length
        Item {
          required property int index
          readonly property var g: gpus.rows[index] || ({})
          width: gpus.width; implicitHeight: name.implicitHeight; height: implicitHeight
          T { id: name; text: g.label || ""; px: 12; color: body.cMuted; num: true }
          T { id: value; anchors.right: parent.right; text: g.value || ""; px: 12; color: body.cMuted; num: true }
          Rectangle {
            anchors.left: name.right; anchors.right: value.left; anchors.margins: 8 * body.u; anchors.verticalCenter: parent.verticalCenter
            height: 3 * body.u; radius: height / 2; color: body.cLine
            Rectangle { height: parent.height; radius: parent.radius; color: body.cText; width: parent.width * (g.frac || 0); Behavior on width { NumberAnimation { duration: 300 } } }
          }
        }
      }
    }
  }

  // A row of a list: a name, a line under it, and something on the right. Pressing the row does `action`; the
  // words on the right do `act2` when they have something of their own to do.
  Component {
    id: rowC
    Item {
      id: row
      readonly property var r: parent ? parent.r : ({})
      readonly property bool dull: !!(r.disabled || r.quiet || r.busy)
      implicitHeight: Math.max((r.tall ? 52 : 44) * body.u, names.implicitHeight + 16 * body.u)
      Rectangle { x: -6 * body.u; width: parent.width + 12 * body.u; height: parent.height - body.hair; radius: 6 * body.u; color: rowTap.containsMouse && rowTap.enabled ? Qt.rgba(1, 1, 1, 0.035) : "transparent" }
      Tap { id: rowTap; anchors.fill: parent; enabled: !row.r.disabled && !!row.r.action; action: row.r.action || "" }
      Thumb { id: thumb; visible: !!row.r.thumb; anchors.verticalCenter: parent.verticalCenter; kind: row.r.thumb || ""; pic: row.r.pic || "" }
      Column {
        id: names
        anchors.left: parent.left; anchors.leftMargin: row.r.thumb ? 56 * body.u : 0
        anchors.right: side.left; anchors.rightMargin: 8 * body.u
        anchors.verticalCenter: parent.verticalCenter
        spacing: 1 * body.u
        T { width: parent.width; text: row.r.name || ""; px: 14; w: row.r.plain ? 400 : 500; color: row.dull ? body.cMuted : body.cText }
        T { width: parent.width; visible: !!row.r.sub; text: row.r.sub || ""; px: 12; color: body.cMuted; num: true }
      }
      Row {
        id: side
        anchors.right: parent.right; anchors.verticalCenter: parent.verticalCenter
        spacing: 8 * body.u
        Caps { visible: !!row.r.caps; list: row.r.caps || []; anchors.verticalCenter: parent.verticalCenter }
        Item {
          visible: !!row.r.right
          width: rightText.implicitWidth; height: 36 * body.u
          anchors.verticalCenter: parent.verticalCenter
          T { id: rightText; anchors.verticalCenter: parent.verticalCenter; text: row.r.right || ""; px: 12; w: row.r.accent ? 500 : 400; num: true; color: row.r.accent ? (sideTap.containsMouse ? "#ffffff" : body.cAccent) : sideTap.containsMouse && sideTap.enabled ? body.cText : body.cMuted }
          Tap { id: sideTap; anchors.fill: parent; anchors.margins: -6 * body.u; enabled: !!row.r.act2; action: row.r.act2 || "" }
        }
        Icon { visible: !!row.r.chevron; name: "right"; size: 14; anchors.verticalCenter: parent.verticalCenter }
      }
      Hairline { anchors.bottom: parent.bottom; width: parent.width }
      // Being installed or updated.
      Item {
        visible: !!row.r.busy
        anchors.bottom: parent.bottom; width: parent.width; height: body.hair; clip: true
        Rectangle {
          width: parent.width * 0.34; height: parent.height; color: body.cAccent
          SequentialAnimation on x {
            running: !!row.r.busy; loops: Animation.Infinite
            NumberAnimation { from: 0; to: row.width * 0.66; duration: 1100; easing.type: Easing.InOutQuad }
            NumberAnimation { from: row.width * 0.66; to: 0; duration: 1100; easing.type: Easing.InOutQuad }
          }
        }
      }
    }
  }
  // A row with a switch. On the Home screen list it also has the arrows that move it up and down.
  Component {
    id: hrowC
    Item {
      id: hrow
      readonly property var r: parent ? parent.r : ({})
      readonly property bool sorted: !r.plain
      implicitHeight: Math.max(52 * body.u, hnames.implicitHeight + 18 * body.u)
      Tap { anchors.fill: parent; action: hrow.r.action || "" }
      Column {
        visible: hrow.sorted
        anchors.verticalCenter: parent.verticalCenter
        width: 26 * body.u
        Repeater {
          model: [["up", "up"], ["down", "down"]]
          Item {
            required property var modelData
            readonly property string action: hrow.r[modelData[1]] || ""
            width: 26 * body.u; height: 20 * body.u
            Icon { anchors.centerIn: parent; name: modelData[0]; size: 14; color: moveTap.containsMouse ? body.cText : body.cMuted; opacity: parent.action ? 1 : 0.25 }
            Tap { id: moveTap; anchors.fill: parent; enabled: !!parent.action; action: parent.action }
          }
        }
      }
      Column {
        id: hnames
        anchors.left: parent.left; anchors.leftMargin: hrow.sorted ? 32 * body.u : 0
        anchors.right: toggle.left; anchors.rightMargin: 10 * body.u
        anchors.verticalCenter: parent.verticalCenter
        spacing: 1 * body.u
        opacity: hrow.sorted && !hrow.r.on ? 0.5 : 1
        T { width: parent.width; text: hrow.r.name || ""; px: 14; w: 500 }
        T { width: parent.width; text: hrow.r.sub || ""; px: 12; lh: 1.35; color: body.cMuted; wrapMode: Text.Wrap; elide: Text.ElideNone }
      }
      Switch { id: toggle; anchors.right: parent.right; anchors.verticalCenter: parent.verticalCenter; on: !!hrow.r.on }
      Hairline { visible: hrow.sorted; anchors.bottom: parent.bottom; width: parent.width }
    }
  }
  Component { id: kvC; KeyValues { readonly property var r: parent ? parent.r : ({}); rows: r.rows || []; small: !!r.small } }
  Component { id: capsC; Caps { readonly property var r: parent ? parent.r : ({}); list: r.list || []; named: true } }
  // Text in a frame: a command, output, or what a report holds.
  Component {
    id: boxC
    Rectangle {
      id: box
      readonly property var r: parent ? parent.r : ({})
      implicitHeight: Math.min(r.clip ? 200 * body.u : 100000, boxText.implicitHeight + 20 * body.u)
      radius: 4 * body.u
      color: "transparent"
      border.width: body.hair; border.color: body.cLine
      Flickable {
        anchors.fill: parent; anchors.margins: 10 * body.u
        contentHeight: boxText.implicitHeight
        interactive: !!box.r.clip
        clip: true
        boundsBehavior: Flickable.StopAtBounds
        Text {
          id: boxText
          width: parent.width
          text: box.r.text || ""
          textFormat: Text.PlainText
          wrapMode: Text.WrapAnywhere
          color: box.r.mono ? body.cMono : body.cMuted
          font.family: box.r.mono ? "monospace" : hanken.name
          font.pixelSize: (box.r.mono ? 11 : 12) * body.u
          lineHeight: 1.18
        }
      }
    }
  }
  // Something to type. What is typed is kept by the panel as it changes, so a new snapshot never wipes it.
  Component {
    id: fieldC
    Column {
      id: field
      readonly property var r: parent ? parent.r : ({})
      spacing: 6 * body.u
      T { text: field.r.label || ""; px: 12; color: body.cMuted }
      Rectangle {
        width: parent.width; implicitHeight: 44 * body.u; height: implicitHeight
        radius: 4 * body.u
        color: "transparent"
        border.width: body.hair; border.color: input.activeFocus ? body.cAccent : fieldHover.containsMouse ? body.cMuted : body.cLine
        MouseArea { id: fieldHover; anchors.fill: parent; hoverEnabled: true; cursorShape: Qt.IBeamCursor; onPressed: function(e) { input.forceActiveFocus(); e.accepted = false } }
        TextInput {
          id: input
          anchors.fill: parent; anchors.leftMargin: 12 * body.u; anchors.rightMargin: 12 * body.u
          verticalAlignment: TextInput.AlignVCenter
          clip: true
          color: body.cText
          selectionColor: body.cLine; selectedTextColor: body.cText
          selectByMouse: true
          activeFocusOnTab: true
          echoMode: field.r.password ? TextInput.Password : TextInput.Normal
          font.family: hanken.name
          font.pixelSize: 13 * body.u
          onTextEdited: body.act("type|" + (field.r.name || "") + "|" + text)
          Keys.onReturnPressed: body.act(field.r.save || body.view.enter || "")
          Keys.onEnterPressed: body.act(field.r.save || body.view.enter || "")
          onActiveFocusChanged: if (!activeFocus && field.r.save) body.act(field.r.save)
        }
        Binding { target: input; property: "text"; value: field.r.value || ""; when: !input.activeFocus; restoreMode: Binding.RestoreNone }
        T { visible: input.text === "" && input.preeditText === ""; anchors.fill: input; verticalAlignment: Text.AlignVCenter; text: field.r.placeholder || ""; px: 13; color: body.cMuted; opacity: 0.7 }
      }
    }
  }
  // One of a few: the choice, and the others under it while it is open.
  Component {
    id: selectC
    Column {
      id: select
      readonly property var r: parent ? parent.r : ({})
      readonly property var choices: body.options(r.options)
      property bool open: false
      function nameOf(id) { var hit = choices.filter(function(o) { return o.id === String(id) }); return hit.length ? hit[0].name : String(id || "") }
      spacing: 6 * body.u
      T { text: select.r.label || ""; px: 12; color: body.cMuted }
      Rectangle {
        width: parent.width; implicitHeight: 44 * body.u; height: implicitHeight
        radius: 4 * body.u
        color: "transparent"
        border.width: body.hair; border.color: select.open ? body.cAccent : selectTap.containsMouse ? body.cMuted : body.cLine
        T { anchors.left: parent.left; anchors.right: arrow.left; anchors.margins: 12 * body.u; anchors.verticalCenter: parent.verticalCenter; text: select.nameOf(select.r.value); px: 13 }
        Icon { id: arrow; anchors.right: parent.right; anchors.rightMargin: 12 * body.u; anchors.verticalCenter: parent.verticalCenter; name: select.open ? "up" : "down"; size: 14 }
        Tap { id: selectTap; anchors.fill: parent; onClicked: select.open = !select.open }
      }
      Rectangle {
        visible: select.open
        width: parent.width; implicitHeight: choiceList.height + 8 * body.u; height: implicitHeight
        radius: 8 * body.u
        color: body.cSurface
        border.width: body.hair; border.color: body.cLine
        Column {
          id: choiceList
          x: 4 * body.u; y: 4 * body.u; width: parent.width - 8 * body.u
          Repeater {
            model: select.choices.length
            Rectangle {
              required property int index
              readonly property var choice: select.choices[index] || ({})
              readonly property bool on: choice.id === String(select.r.value)
              width: choiceList.width; height: 34 * body.u; radius: 6 * body.u
              color: choiceTap.containsMouse ? Qt.rgba(1, 1, 1, 0.08) : "transparent"
              T { anchors.left: parent.left; anchors.right: tick.left; anchors.margins: 10 * body.u; anchors.verticalCenter: parent.verticalCenter; text: choice.name || ""; px: 13; w: on ? 500 : 400; color: on ? body.cAccent : body.cText }
              Icon { id: tick; visible: on; anchors.right: parent.right; anchors.rightMargin: 10 * body.u; anchors.verticalCenter: parent.verticalCenter; name: "check"; size: 13; color: body.cAccent }
              Tap { id: choiceTap; anchors.fill: parent; onClicked: { select.open = false; if (!on) body.act((select.r.action || "") + "|" + choice.id) } }
            }
          }
        }
      }
    }
  }
  // A few choices side by side: Usage's periods, or the tabs over its calendar.
  Component {
    id: segC
    Rectangle {
      id: seg
      readonly property var r: parent ? parent.r : ({})
      readonly property var choices: r.choices || []
      readonly property bool pills: r.kind === "useg"
      implicitHeight: (pills ? 36 : 40) * body.u
      radius: 8 * body.u
      color: pills ? body.cSurface : "transparent"
      Row {
        x: seg.pills ? 3 * body.u : 0; y: x
        Repeater {
          model: seg.choices.length
          Rectangle {
            required property int index
            readonly property var choice: seg.choices[index] || ["", ""]
            readonly property bool on: choice[0] === seg.r.on
            width: (seg.width - (seg.pills ? 6 * body.u : 0)) / Math.max(1, seg.choices.length)
            height: seg.pills ? 30 * body.u : seg.height
            radius: 6 * body.u
            color: seg.pills && on ? body.cLine : "transparent"
            T { anchors.centerIn: parent; text: choice[1]; px: seg.pills ? 12 : 14; w: 500; color: on || segTap.containsMouse ? body.cText : body.cMuted }
            Rectangle { visible: !seg.pills && on; anchors.bottom: parent.bottom; width: parent.width; height: 2 * body.u; color: body.cText }
            Tap { id: segTap; anchors.fill: parent; action: (seg.r.action || "") + "|" + choice[0] }
          }
        }
      }
      Hairline { visible: !seg.pills; anchors.bottom: parent.bottom; width: parent.width; z: -1 }
    }
  }
  // Settings' two halves.
  Component {
    id: tabsC
    Item {
      id: tabs
      readonly property var r: parent ? parent.r : ({})
      readonly property var list: r.tabs || []
      implicitHeight: 44 * body.u
      Hairline { anchors.bottom: parent.bottom; width: parent.width }
      Row {
        Repeater {
          model: tabs.list.length
          Item {
            required property int index
            readonly property var tab: tabs.list[index] || ["", ""]
            readonly property bool on: tab[0] === tabs.r.on
            width: tabs.width / Math.max(1, tabs.list.length); height: tabs.height
            T { anchors.centerIn: parent; text: tab[1]; px: 14; w: 500; color: on || tabTap.containsMouse ? body.cText : body.cMuted }
            Rectangle { visible: on; anchors.bottom: parent.bottom; width: parent.width; height: 2 * body.u; color: body.cText }
            Tap { id: tabTap; anchors.fill: parent; enabled: !on; action: "go|" + tab[0] }
          }
        }
      }
    }
  }
  // An address or a key, and the button that copies it.
  Component {
    id: copyC
    Rectangle {
      id: copy
      readonly property var r: parent ? parent.r : ({})
      property bool done: false
      implicitHeight: 44 * body.u
      radius: 4 * body.u
      color: copyTap.containsMouse ? Qt.rgba(1, 1, 1, 0.03) : "transparent"
      border.width: body.hair; border.color: body.cLine
      Text {
        anchors.left: parent.left; anchors.right: copyWord.left; anchors.margins: 12 * body.u; anchors.verticalCenter: parent.verticalCenter
        text: copy.r.show || copy.r.text || ""
        textFormat: Text.PlainText
        elide: Text.ElideMiddle
        color: body.cMono
        font.family: "monospace"
        font.pixelSize: 11 * body.u
      }
      T { id: copyWord; anchors.right: parent.right; anchors.rightMargin: 12 * body.u; anchors.verticalCenter: parent.verticalCenter; text: copy.done ? "Copied" : "Copy"; px: 12; w: 500; color: body.cAccent }
      Tap { id: copyTap; anchors.fill: parent; onClicked: { body.act(copy.r.action || "copy|" + (copy.r.text || "")); copy.done = true; copied.restart() } }
      Timer { id: copied; interval: 1400; onTriggered: copy.done = false }
    }
  }
  Component {
    id: heroC
    Column {
      readonly property var r: parent ? parent.r : ({})
      spacing: 3 * body.u
      T { text: parent.r.value || "0"; px: 28; w: 600; num: true; font.letterSpacing: -0.56 * body.u }
      T { width: parent.width; text: parent.r.sub || ""; px: 12; lh: 1.4; color: body.cMuted; wrapMode: Text.Wrap; elide: Text.ElideNone }
    }
  }
  Component {
    id: umetaC
    Text {
      readonly property var r: parent ? parent.r : ({})
      function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;") }
      textFormat: Text.StyledText
      text: (r.parts || []).map(function(p) { return "<font color=\"#eceae6\">" + esc(p[0]) + "</font>" + esc(p[1]) }).join("&nbsp;&nbsp;&nbsp;&nbsp;")
      color: body.cMuted
      wrapMode: Text.Wrap
      font.family: hanken.name
      font.pixelSize: 12 * body.u
      font.features: ({ tnum: 1 })
      lineHeight: 1.08
    }
  }
  // Tokens served, added up over the period.
  Component {
    id: growthC
    Column {
      id: growth
      readonly property var r: parent ? parent.r : ({})
      readonly property var points: r.points || []
      readonly property real tall: 84 * body.u
      readonly property var curve: {
        var n = points.length, top = 1, out = []
        for (var i = 0; i < n; i++) top = Math.max(top, points[i][1])
        for (var j = 0; j < n; j++) out.push(Qt.point(n > 1 ? j / (n - 1) * width : 0, tall - points[j][1] / top * (tall - 3 * body.u)))
        return out
      }
      spacing: 4 * body.u
      Item {
        width: parent.width; implicitHeight: growth.tall; height: implicitHeight
        Shape {
          anchors.fill: parent
          visible: growth.curve.length > 1
          preferredRendererType: Shape.CurveRenderer
          ShapePath {
            strokeColor: "transparent"; strokeWidth: 0; fillColor: Qt.rgba(0.95, 0.94, 0.91, 0.08)
            startX: 0; startY: growth.tall
            PathPolyline { path: growth.curve.concat([Qt.point(growth.width, growth.tall), Qt.point(0, growth.tall)]) }
          }
          ShapePath {
            strokeColor: body.cAccent; strokeWidth: 1.5 * body.u; fillColor: "transparent"; joinStyle: ShapePath.RoundJoin; capStyle: ShapePath.RoundCap
            startX: line.start.x; startY: line.start.y
            PathPolyline { id: line; path: growth.curve }
          }
        }
        Hairline { anchors.bottom: parent.bottom; width: parent.width }
      }
      Item {
        width: parent.width; implicitHeight: first.implicitHeight; height: implicitHeight
        T { id: first; text: growth.points.length ? growth.points[0][0] : ""; px: 11; color: body.cMuted; num: true }
        T { anchors.right: parent.right; text: growth.points.length ? growth.points[growth.points.length - 1][0] : ""; px: 11; color: body.cMuted; num: true }
      }
    }
  }
  Component {
    id: umodelC
    Item {
      id: share
      readonly property var r: parent ? parent.r : ({})
      implicitHeight: name.implicitHeight + 7 * body.u
      T { id: name; anchors.left: parent.left; anchors.right: value.left; anchors.rightMargin: 10 * body.u; text: share.r.name || ""; px: 13 }
      T { id: value; anchors.right: pct.left; anchors.rightMargin: 10 * body.u; text: share.r.value || ""; px: 13; w: 500; num: true }
      T { id: pct; anchors.right: parent.right; width: 34 * body.u; horizontalAlignment: Text.AlignRight; anchors.baseline: value.baseline; text: share.r.pct || ""; px: 12; color: body.cMuted; num: true }
      Rectangle {
        anchors.bottom: parent.bottom; width: parent.width; height: 2 * body.u; radius: height / 2; color: body.cLine
        Rectangle { height: parent.height; radius: parent.radius; color: body.cText; width: parent.width * Math.max(0, Math.min(1, share.r.frac || 0)) }
      }
    }
  }
  // The calendar: a square a day, a square a week, or a tile a month. Pointing at one says what it holds.
  Component {
    id: calC
    Column {
      id: cal
      readonly property var r: parent ? parent.r : ({})
      readonly property var cells: r.cells || []
      readonly property string mode: r.mode || "days"
      readonly property int lead: r.lead || 0
      property int at: -1
      readonly property var told: cells[at >= 0 && at < cells.length ? at : cells.length - 1] || ({})
      readonly property int across: mode === "days" ? Math.max(12, Math.ceil((lead + cells.length) / 7)) : mode === "weeks" ? 7 : 3
      readonly property real gap: (mode === "days" ? 2 : 4) * body.u
      readonly property real side: (width - (across - 1) * gap) / across
      readonly property real tall: mode === "months" ? 58 * body.u : side
      readonly property int down: mode === "days" ? 7 : Math.ceil(cells.length / across)
      spacing: 6 * body.u
      onModeChanged: at = -1
      Item {
        width: parent.width; implicitHeight: cal.down * cal.tall + Math.max(0, cal.down - 1) * cal.gap; height: implicitHeight
        Repeater {
          model: cal.cells.length
          Rectangle {
            id: day
            required property int index
            readonly property var cell: cal.cells[index] || ({})
            readonly property int n: cal.mode === "days" ? index + cal.lead : index
            x: (cal.mode === "days" ? Math.floor(n / 7) : n % cal.across) * (cal.side + cal.gap)
            y: (cal.mode === "days" ? n % 7 : Math.floor(n / cal.across)) * (cal.tall + cal.gap)
            width: cal.side; height: cal.tall
            radius: (cal.mode === "days" ? 2 : cal.mode === "weeks" ? 4 : 6) * body.u
            color: body.levels[cell.level || 0]
            border.width: cal.at === index ? body.hair : 0
            border.color: body.cText
            T { visible: cal.mode === "months"; x: 8 * body.u; y: 8 * body.u; text: cell.short || ""; px: 12; color: (cell.level || 0) >= 3 ? body.cInk : body.cMuted }
            T { visible: cal.mode === "months"; x: 8 * body.u; y: 27 * body.u; text: cell.value || ""; px: 14; w: 600; num: true; color: (cell.level || 0) >= 3 ? body.cInk : body.cText }
            MouseArea { anchors.fill: parent; anchors.margins: -cal.gap / 2; hoverEnabled: true; onEntered: cal.at = day.index; onClicked: cal.at = day.index }
          }
        }
      }
      Item {
        visible: cal.mode === "days" && (cal.r.months || []).length > 0
        width: parent.width; implicitHeight: 14 * body.u; height: implicitHeight
        Repeater {
          model: (cal.r.months || []).length
          T {
            required property int index
            readonly property int n: (cal.r.months || []).length
            x: n > 1 ? index / (n - 1) * (parent.width - implicitWidth) : 0
            text: cal.r.months[index] || ""; px: 11; color: body.cMuted
          }
        }
      }
      Column {
        width: parent.width
        spacing: 1 * body.u
        T { text: cal.told.label || ""; px: 12; w: 500 }
        T { text: cal.told.sub || ""; px: 12; color: body.cMuted; num: true }
      }
    }
  }
  Component {
    id: legendC
    Item {
      implicitHeight: 12 * body.u
      Row {
        anchors.right: parent.right; anchors.verticalCenter: parent.verticalCenter
        spacing: 3 * body.u
        T { text: "Less"; px: 11; color: body.cMuted; rightPadding: 3 * body.u; anchors.verticalCenter: parent.verticalCenter }
        Repeater { model: body.levels.length; Rectangle { required property int index; width: 9 * body.u; height: width; radius: 2 * body.u; color: body.levels[index]; anchors.verticalCenter: parent.verticalCenter } }
        T { text: "More"; px: 11; color: body.cMuted; leftPadding: 3 * body.u; anchors.verticalCenter: parent.verticalCenter }
      }
    }
  }
  // A device that sent requests today.
  Component {
    id: srcC
    Item {
      id: src
      readonly property var r: parent ? parent.r : ({})
      implicitHeight: 48 * body.u
      Column {
        anchors.left: parent.left; anchors.right: counts.left; anchors.rightMargin: 8 * body.u; anchors.verticalCenter: parent.verticalCenter
        spacing: 1 * body.u
        T { width: parent.width; text: src.r.name || ""; px: 14; w: 500 }
        T { width: parent.width; text: src.r.sub || ""; px: 12; color: body.cMuted; num: true }
      }
      Column {
        id: counts
        anchors.right: parent.right; anchors.verticalCenter: parent.verticalCenter
        spacing: 1 * body.u
        T { anchors.right: parent.right; text: src.r.value || ""; px: 14; w: 500; num: true }
        T { anchors.right: parent.right; text: src.r.sub2 || ""; px: 12; color: body.cMuted; num: true }
      }
      Hairline { anchors.bottom: parent.bottom; width: parent.width }
    }
  }
  Component {
    id: linkC
    Item {
      readonly property var r: parent ? parent.r : ({})
      implicitHeight: 30 * body.u
      T { anchors.centerIn: parent; text: parent.r.label || ""; px: 13; font.underline: true; color: linkTap.containsMouse ? body.cText : body.cMuted }
      Tap { id: linkTap; anchors.fill: parent; action: parent.r.action || "" }
    }
  }
  // Where a model's card comes from.
  Component {
    id: cardsrcC
    Item {
      id: from
      readonly property var r: parent ? parent.r : ({})
      implicitHeight: repo.implicitHeight
      T { id: repo; width: Math.min(implicitWidth, parent.width - rest.implicitWidth); text: from.r.repo || ""; px: 12; font.underline: true; color: fromTap.containsMouse ? "#ffffff" : body.cText }
      T { id: rest; anchors.left: repo.right; text: from.r.rest || ""; px: 12; color: body.cMuted; num: true }
      Tap { id: fromTap; anchors.fill: repo; action: from.r.action || "" }
    }
  }
  // A model's card. It is Markdown someone else wrote: Model.cardText() has taken the markup and pictures out.
  Component {
    id: mdC
    Text {
      readonly property var r: parent ? parent.r : ({})
      text: r.text || ""
      textFormat: Text.MarkdownText
      wrapMode: Text.Wrap
      color: body.cMono
      linkColor: body.cText
      font.family: hanken.name
      font.pixelSize: 12 * body.u
      lineHeight: 1.2
      onLinkActivated: function(link) { body.act("url|" + link) }
      MouseArea { anchors.fill: parent; acceptedButtons: Qt.NoButton; cursorShape: parent.hoveredLink ? Qt.PointingHandCursor : Qt.ArrowCursor }
    }
  }
  Component {
    id: bulletsC
    Column {
      id: bullets
      readonly property var r: parent ? parent.r : ({})
      spacing: 5 * body.u
      Repeater {
        model: (bullets.r.list || []).length
        Item {
          required property int index
          width: bullets.width; implicitHeight: point.implicitHeight; height: implicitHeight
          T { text: "•"; px: 12; lh: 1.5; color: body.cMuted }
          T { id: point; x: 12 * body.u; width: parent.width - x; text: String(bullets.r.list[index] || ""); px: 12; lh: 1.5; color: body.cMono; wrapMode: Text.Wrap; elide: Text.ElideNone }
        }
      }
    }
  }
  // Under Settings: the version you have, and whether a newer one is out.
  Component {
    id: vfootC
    Item {
      id: version
      readonly property var r: parent ? parent.r : ({})
      implicitHeight: 32 * body.u
      Hairline { width: parent.width }
      T { anchors.verticalCenter: parent.verticalCenter; text: version.r.name || ""; px: 12; color: body.cMuted; num: true }
      T { anchors.right: parent.right; anchors.verticalCenter: parent.verticalCenter; text: version.r.right || ""; px: 12; w: version.r.accent ? 500 : 400; color: version.r.accent || versionTap.containsMouse ? body.cAccent : body.cMuted }
      Tap { id: versionTap; anchors.fill: parent; action: version.r.action || "" }
    }
  }
  Component { id: btnC; Btn { readonly property var r: parent ? parent.r : ({}); label: r.label || ""; action: r.action || ""; kind: r.kind || ""; off: !!r.disabled } }
  // The main button, and a narrow one beside it for the other choices.
  Component {
    id: twoC
    Item {
      id: two
      readonly property var r: parent ? parent.r : ({})
      implicitHeight: 40 * body.u
      Btn { width: parent.width - 52 * body.u; label: two.r.label || ""; action: two.r.action || ""; kind: "go" }
      Btn { anchors.right: parent.right; width: 44 * body.u; icon: "down"; action: two.r.side || "" }
    }
  }
  Component {
    id: pairC
    Item {
      id: pair
      readonly property var r: parent ? parent.r : ({})
      readonly property var main: r.main || ({})
      readonly property var other: r.side || ({})
      implicitHeight: 40 * body.u
      Btn { width: parent.width - 92 * body.u; label: pair.main.label || ""; action: pair.main.action || ""; kind: pair.main.kind || ""; off: !!pair.main.disabled }
      Btn { anchors.right: parent.right; width: 84 * body.u; label: pair.other.label || ""; action: pair.other.action || ""; kind: pair.other.kind || "" }
    }
  }
}
