// Whac-A-Mole Plugin - app.js

var ACTION_CACHES = {};

$UD.connect('com.ulanzi.whacamole');

$UD.onConnected(function () { });

$UD.onAdd(function (jsn) {
    var context = jsn.context;
    if (!ACTION_CACHES[context]) {
        ACTION_CACHES[context] = new WhacamoleGame(context);
    } else {
        var inst = ACTION_CACHES[context];
        if (inst.moleActive) inst.drawMole();
        else inst.drawHole();
    }
});

$UD.onSetActive(function (jsn) {
    var inst = ACTION_CACHES[jsn.context];
    if (inst) inst.setActive(jsn.active);
});

$UD.onRun(function (jsn) {
    var inst = ACTION_CACHES[jsn.context];
    if (!inst) { $UD.emit('add', jsn); return; }
    inst.hit();
});

$UD.onClear(function (jsn) {
    if (!jsn.param) return;
    for (var i = 0; i < jsn.param.length; i++) {
        var ctx = jsn.param[i].context;
        if (ACTION_CACHES[ctx]) ACTION_CACHES[ctx].destroyHole();
        delete ACTION_CACHES[ctx];
    }
});
