// Global shared game state
var GameCore = {
    contexts: {},
    score: 0,
    activeMoleContext: null,
    gameTimer: null,
    difficulties: [
        { name: "Easy", interval: 1200, color: '#4CAF50' },
        { name: "Medium", interval: 700, color: '#FF9800' },
        { name: "Hard", interval: 350, color: '#F44336' }
    ],
    diffIndex: 0
};

function restartGameTimer() {
    if (GameCore.gameTimer) {
        clearInterval(GameCore.gameTimer);
        GameCore.gameTimer = null;
    }
    if (Object.keys(GameCore.contexts).length === 0) return;

    var interval = GameCore.difficulties[GameCore.diffIndex].interval;
    GameCore.gameTimer = setInterval(function () {
        var keys = Object.keys(GameCore.contexts);
        if (keys.length === 0) return;

        // Hide previous mole — also clear its flag
        if (GameCore.activeMoleContext && ACTION_CACHES[GameCore.activeMoleContext]) {
            ACTION_CACHES[GameCore.activeMoleContext].moleActive = false;
            ACTION_CACHES[GameCore.activeMoleContext].drawHole();
        }

        // Pick a new random mole
        var idx = Math.floor(Math.random() * keys.length);
        var newCtx = keys[idx];

        GameCore.activeMoleContext = newCtx;
        if (ACTION_CACHES[newCtx]) {
            // Set the flag directly on the instance — no string comparison in hit()
            ACTION_CACHES[newCtx].moleActive = true;
            ACTION_CACHES[newCtx].drawMole();
        }
    }, interval);
}

function redrawAll() {
    var keys = Object.keys(ACTION_CACHES);
    for (var i = 0; i < keys.length; i++) {
        var k = keys[i];
        var inst = ACTION_CACHES[k];
        if (!inst || !inst.allowSend) continue;
        if (k === GameCore.activeMoleContext) inst.drawMole();
        else inst.drawHole();
    }
}

// ==========================================
// WhacamoleGame
// ==========================================
function WhacamoleGame(ctx) {
    this.context = ctx;
    this.allowSend = true;
    this.canvas = document.createElement('canvas');
    this.canvas.width = 144;
    this.canvas.height = 144;
    this.ctx = this.canvas.getContext('2d');

    // Double-tap detection state
    this.lastTapTime = 0;
    this.missStreak = 0;
    this.moleActive = false;  // set true by timer when this hole has the active mole

    GameCore.contexts[ctx] = true;
    this.drawHole();
    restartGameTimer();
}

WhacamoleGame.prototype.destroyHole = function () {
    delete GameCore.contexts[this.context];
    if (GameCore.activeMoleContext === this.context) GameCore.activeMoleContext = null;
    if (Object.keys(GameCore.contexts).length === 0) restartGameTimer();
};

WhacamoleGame.prototype.hit = function () {
    var now = Date.now();
    var isMole = this.moleActive;  // direct flag, no string comparison

    if (isMole) {
        // Successful hit
        this.moleActive = false;
        GameCore.activeMoleContext = null;
        GameCore.score = Math.min(GameCore.score + 1, 999);
        this.missStreak = 0;
        this.drawHit();

        var self = this;
        setTimeout(function () {
            if (GameCore.contexts[self.context] && GameCore.activeMoleContext !== self.context) {
                self.drawHole();
            }
        }, 300);

        // Redraw other holes to sync score text
        var keys = Object.keys(ACTION_CACHES);
        for (var i = 0; i < keys.length; i++) {
            var k = keys[i];
            if (k !== this.context && ACTION_CACHES[k] && ACTION_CACHES[k].allowSend) {
                ACTION_CACHES[k].drawHole();
            }
        }
    } else {
        // Miss — check for double-tap to cycle difficulty
        var timeSinceLast = now - this.lastTapTime;
        this.lastTapTime = now;
        this.missStreak++;

        if (timeSinceLast < 500) {
            // Double-tap: cycle difficulty
            GameCore.diffIndex = (GameCore.diffIndex + 1) % GameCore.difficulties.length;
            restartGameTimer();
            // Flash difficulty change on all buttons
            this.drawDifficultyFlash();
            var self = this;
            setTimeout(function () {
                redrawAll();
            }, 800);
            return;
        }

        this.drawHole();
    }
};

WhacamoleGame.prototype.drawHole = function () {
    var c = this.ctx;
    c.fillStyle = '#111111';
    c.fillRect(0, 0, 144, 144);
    c.fillStyle = '#4CAF50';
    c.beginPath();
    c.arc(72, 72, 52, 0, Math.PI * 2);
    c.fill();
    this.sendIcon();
};

WhacamoleGame.prototype.drawMole = function () {
    var diff = GameCore.difficulties[GameCore.diffIndex];
    var c = this.ctx;
    c.fillStyle = '#111111';
    c.fillRect(0, 0, 144, 144);
    c.fillStyle = diff.color;
    c.beginPath();
    c.arc(72, 72, 52, 0, Math.PI * 2);
    c.fill();
    // Eyes
    c.fillStyle = '#ffffff';
    c.beginPath(); c.arc(55, 64, 9, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.arc(89, 64, 9, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#222222';
    c.beginPath(); c.arc(57, 66, 4, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.arc(91, 66, 4, 0, Math.PI * 2); c.fill();
    this.sendIcon();
};

WhacamoleGame.prototype.drawHit = function () {
    var c = this.ctx;
    c.fillStyle = '#111111';
    c.fillRect(0, 0, 144, 144);
    c.fillStyle = '#FFEB3B';
    c.beginPath();
    c.arc(72, 72, 52, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#222222';
    c.font = 'bold 40px Arial';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('+1', 72, 72);
    this.sendIcon();
};

WhacamoleGame.prototype.drawDifficultyFlash = function () {
    var diff = GameCore.difficulties[GameCore.diffIndex];
    var c = this.ctx;
    c.fillStyle = '#111111';
    c.fillRect(0, 0, 144, 144);
    // Colored background ring
    c.fillStyle = diff.color;
    c.beginPath();
    c.arc(72, 72, 52, 0, Math.PI * 2);
    c.fill();
    // Difficulty name
    c.fillStyle = '#ffffff';
    c.font = 'bold 26px Arial';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(diff.name, 72, 72);

    if (!this.allowSend) return;
    var iconData = this.canvas.toDataURL('image/png');
    $UD.setBaseDataIcon(this.context, iconData, diff.name);
};

WhacamoleGame.prototype.setActive = function (active) {
    this.allowSend = (active && active.toString() === 'true');
    if (this.allowSend) {
        if (GameCore.activeMoleContext === this.context) this.drawMole();
        else this.drawHole();
    }
};

WhacamoleGame.prototype.sendIcon = function () {
    if (!this.allowSend) return;
    var score = GameCore.score;
    var label;
    if (score > 99) {
        label = 'TOP';
    } else {
        label = '' + score;
    }
    var iconData = this.canvas.toDataURL('image/png');
    $UD.setBaseDataIcon(this.context, iconData, label);
};
