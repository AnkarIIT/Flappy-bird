# Flappy Bird — Mobile (Android 7.0+)

## Plan / decisions

- **Sirf mobile, portrait.** Desktop ke extra controls/UI nahi hain.
- **Min Android: 7.0 (API 24)** — isse purane versions support nahi karenge (decided).
- **Stack: HTML5 Canvas, zero dependencies.** Koi image/sound file nahi — bird/pipes canvas se draw hote hain.
  Isi liye ye turant kisi bhi phone browser me chalta hai, aur baad me bina game dobara likhe APK me wrap ho jayega.
- **Sound:** WebAudio se synthesized (flap / point / hit) — koi audio file nahi, top-right button se mute/unmute (setting yaad rehti hai).
- **App flow:** Splash (~1s real loading) → Menu (level chips, Play, usi level ka Best, Settings) → Get Ready → Play ⇄ Pause (auto-pause background jaane par) → Game Over (level label, medal, NEW BEST badge, Retry/Home).
- **Difficulty (hybrid):** Easy/Normal/Hard — har level ka apna speed/gap/spacing/gravity set + score badhne par ramp (cap tak), gap bhi halka shrink hota hai (Easy par nahi). Level Menu chips aur Settings dono se badalta hai (sync), best score har level ka alag save hota hai (purana best Normal me migrate hota hai), aur setting agli run se lagu hoti hai.
- **Settings:** Sound on/off + SFX volume, vibration, difficulty (Easy/Normal/Hard, agle run se lagu), Day/Night theme, screen-on (Wake Lock), stats, reset data, about/share. Sab `flappy-settings-v1` me save (purani `flappy-muted` setting auto-migrate hoti hai).
- **Portrait-lock:** Phone par landscape karte hi rotate overlay + auto-pause (desktop ki badi window par overlay nahi aayega, testing ke liye).
- **Purane/low-end friendly rendering:** `devicePixelRatio` max 2 tak (zyada DPR = zyada slow phone par lag), delta-time capped
  (notification/tab switch ke baad game jump karke nahi marega), high score `localStorage` me (fail ho to in-memory fallback).

## Khelne ke liye

- `index.html` ko phone/computer browser me kholo (ya neeche wale server se).
- Tap / click / Space dabao = pankh phadphadao. Pipe ke beech se niklo, score bado.

## APK banane ka rasta (jab chahiye)

1. **Capacitor (aasan):** `npm i @capacitor/core @capacitor/cli` → `npx cap init` (webDir me `index.html`+`game.js`)
   → `npx cap add android` → Android Studio me kholo → `minSdk 24` set karke build.
2. **Direct Android Studio:** Empty Activity project (`minSdk 24`) → `index.html`+`game.js` ko `assets/` me daalo
   → `WebView` me `loadUrl("file:///android_asset/index.html")`, JavaScript enable, fullscreen flags.

Note: Play Store par publish karte time Google `targetSdk` latest maangta hai — wo time par update kar lena,
`minSdk 24` rakho to Android 7+ wale phones hi chalenge, jaise decide kiya hai.

## Files

| File | Kaam |
|---|---|
| `index.html` | Page, mobile viewport, saari screens (splash/menu/pause/game-over/settings/about/rotate) |
| `game.js` | Poora game: physics, pipes, collision, drawing, input, screens, settings, sound, vibration |
