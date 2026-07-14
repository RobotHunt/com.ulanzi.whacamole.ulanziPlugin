# 🎯 Whac-A-Mole – Ulanzi Deck Plugin

[![Available on Ulanzi Community Store](https://raw.githubusercontent.com/narlei/ulanzicommunitystore/main/docs/badges/ulanzi-community-store.svg)](https://ulanzicommunitystore.narlei.com)

Play the classic Whac-A-Mole game right on your Ulanzi Deck!  
Moles pop up randomly across your buttons — tap them before they disappear to score points.

---

## 🎮 Button Types

| Button | Action | Description |
|---|---|---|
| **Whac-A-Mole** | Tap to whack | A mole hole. Green = empty, Colored = mole! Tap to score. |
| **Difficulty** | Tap to cycle | Cycles Easy / Medium / Hard. Changes spawn speed. |
| **Score Display** | Tap to reset | Shows your current score. 99+ → **🏆 Champion**! |

---

## 📦 Installation

### PowerShell (Windows)
```powershell
Copy-Item -Path ".\demo\com.ulanzi.whacamole.ulanziPlugin" `
          -Destination "$env:APPDATA\Ulanzi\UlanziDeck\Plugins\" `
          -Recurse -Force
```

### Manual
Copy the folder `com.ulanzi.whacamole.ulanziPlugin` to:
- **Windows:** `%APPDATA%\Ulanzi\UlanziDeck\Plugins\`
- **macOS:** `~/Library/Application Support/Ulanzi/UlanziDeck/Plugins/`

Then **fully restart** the Ulanzi Deck desktop client.

---

## 🕹️ How to Play

1. Drag at least one **Whac-A-Mole** hole onto your deck.
2. Moles (colored circles with eyes) appear randomly — tap to score +1!
3. Use the **Difficulty** button to change speed:
   - 🟢 **Easy** – 1.2s per mole
   - 🟠 **Medium** – 0.7s per mole
   - 🔴 **Hard** – 0.35s per mole
4. The **Score Display** shows your live score. Tap to reset.
5. Score > 99 = **🏆 Champion mode!**

---

## 🛠️ Development

Source files:
```
plugin/
  app.html             ← entry point loaded by Ulanzi Deck
  app.js               ← SDK event wiring
  actions/
    WhacamoleGame.js   ← all game logic (WhacamoleGame, DifficultyButton, ScoreDisplay)
```

After editing, redeploy using the PowerShell command above. Then restart the Ulanzi Deck client.

---

## 📝 Developer Notes & Lessons Learned

These notes document the key gotchas discovered while building this plugin, intended to help future Ulanzi Deck plugin developers.

### 1. Plugin UUID Hierarchy is Mandatory

The Action UUID **must start with the Plugin UUID** as a prefix, otherwise `onAdd` is never fired.

```json
{
  "UUID": "com.ulanzi.whacamole",          // Plugin UUID
  "Actions": [
    { "UUID": "com.ulanzi.whacamole.game" } // Action UUID — must start with plugin UUID
  ]
}
```

If the action UUID does NOT match the plugin UUID prefix, UlanziDeck silently drops all `onAdd` events and the button shows only the static `icon.png` forever.

### 2. The SDK Connection Uses the Plugin UUID, Not the Action UUID

In `app.js`, always connect with the **Plugin UUID** (not an action UUID):

```js
$UD.connect('com.ulanzi.whacamole');  // correct
```

The SDK then delivers events for all actions belonging to that plugin via `onAdd`, `onRun`, etc.

### 3. Action Routing: Use `jsn.actionid`, Not `jsn.action`

When multiple action types exist (e.g., game hole, difficulty, score), the event payload carries `jsn.actionid` (not `jsn.action`) to identify which action was activated.

```js
$UD.onAdd(jsn => {
    const actionId = jsn.actionid; // e.g. "com.ulanzi.whacamole.difficulty"
});
```

Always add a **fallback** in case `actionid` is undefined or mismatched:
```js
if (actionId === 'com.ulanzi.whacamole.difficulty') {
    ACTION_CACHES[context] = new DifficultyButton(context);
} else {
    ACTION_CACHES[context] = new WhacamoleGame(context); // default fallback
}
```

Use `instanceof` checks in `onRun` for robustness (avoids hard-coding strings twice):
```js
$UD.onRun(jsn => {
    const inst = ACTION_CACHES[jsn.context];
    if (inst instanceof DifficultyButton) inst.cycleDifficulty();
    else if (inst instanceof ScoreDisplay) inst.resetScore();
    else inst.hit(); // WhacamoleGame
});
```

### 4. File Encoding: Avoid Unicode/Special Characters in Source Files

Unicode box-drawing characters (such as `═══`, `─────`) in JavaScript comments cause **silent file corruption** when files are copied between Windows paths. The browser's JS engine fails to parse the script, and no error toasts appear — the button just shows the static logo.

**Always use plain ASCII** in JS files, especially comments:
```js
// Good: plain dashes
// ======= Section Title =======

// Bad: box-drawing chars that get mangled on Windows copy
// ════════════════════════════
```

### 5. `app.html` Script Load Order Matters

Libraries must be loaded before your game scripts:
```html
<script src="../libs/js/constants.js"></script>
<script src="../libs/js/eventEmitter.js"></script>
<script src="../libs/js/timers.js"></script>
<script src="../libs/js/utils.js"></script>
<script src="../libs/js/ulanzideckApi.js"></script>  <!-- defines $UD -->

<script src="./actions/WhacamoleGame.js"></script>   <!-- can use $UD -->
<script src="./app.js"></script>                     <!-- event wiring -->
```

Note: `$UD` is a global created at the bottom of `ulanzideckApi.js`, so it is available to any script loaded after it.

### 6. The `context` String Encodes Three Values

The `context` field is not a simple ID — it is a composite string:
```
uuid___key___actionid
```
Returned by `$UD.encodeContext(jsn)` and decoded by `$UD.decodeContext(context)`. Always pass the raw `context` string into `$UD.setBaseDataIcon()` — never modify or reconstruct it manually.

### 7. `setBaseDataIcon` Sends the Icon Immediately

There is no buffering — calling `$UD.setBaseDataIcon(context, base64png, text)` sends the icon over WebSocket instantly. For fast animations (e.g., hit effects), use `setTimeout` to schedule follow-up draws:

```js
this.drawHit();
setTimeout(function () {
    self.drawHole(); // revert 300ms later
}, 300);
```

### 8. HTML Canvas vs Node.js Backend

UlanziDeck supports two execution modes for plugins:
- **`CodePath: "plugin/app.html"`** — runs a hidden browser window; has DOM, Canvas, WebSocket APIs. Simpler for drawing.
- **`CodePath: "dist/app.js"`** — runs via Node.js; no DOM/Canvas. Must use SVG.js or Jimp for image generation.

For simple games, **HTML Canvas** is easier and requires no build step. Node.js is better for plugins that fetch remote data or use native modules.

---

## 🗑️ Uninstallation

1. Remove all plugin buttons from the Ulanzi Deck layout.
2. Delete the plugin folder:
   ```
   %APPDATA%\Ulanzi\UlanziDeck\Plugins\com.ulanzi.whacamole.ulanziPlugin
   ```
3. Restart the Ulanzi Deck client.
