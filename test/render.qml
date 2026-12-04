// Draws every screen in test/fixtures.js to a picture, with no desktop and no app: test/render.sh runs it.
// Model.js runs here in Qt's own JavaScript engine, as it does in the bar.
import QtQuick
import QtQuick.Window
import ".." as Panel
import "../Model.js" as Model

Window {
  id: win
  property var scenes: []
  property real now: 0
  property int at: -1
  readonly property var given: Qt.application.arguments.slice(Qt.application.arguments.indexOf("--") + 1)
  readonly property string input: given[0] || ""
  readonly property string output: given[1] || ""
  readonly property string only: given[2] || ""
  width: body.implicitWidth; height: body.implicitHeight
  visible: true
  color: "#161616"

  Panel.Body {
    id: body
    u: 1.25
    assets: Qt.resolvedUrl("assets").toString()
    pictures: Qt.resolvedUrl("assets").toString().replace("file://", "")
  }
  function next() {
    at++
    while (at < scenes.length && only && scenes[at].name.indexOf(only) < 0) at++
    if (at >= scenes.length) { Qt.quit(); return }
    var scene = scenes[at]
    body.view = Model.build(scene.snap, Object.assign(Model.fresh(), scene.ui), now)
    settle.restart()
    if (scene.scroll) scrolled.restart()
  }
  Timer { id: scrolled; interval: 200; onTriggered: body.scrollTo(win.scenes[win.at].scroll) }
  Timer { id: settle; interval: 450; onTriggered: body.grabToImage(function(shot) { shot.saveToFile(win.output + "/" + win.scenes[win.at].name + ".png"); win.next() }, Qt.size(body.width * 2, body.height * 2)) }
  Component.onCompleted: {
    var xhr = new XMLHttpRequest()
    xhr.open("GET", "file://" + input, false)
    xhr.send()
    var all = JSON.parse(xhr.responseText)
    scenes = all.scenes; now = all.now
    next()
  }
}
