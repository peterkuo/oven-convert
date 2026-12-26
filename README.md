# Oven & AirFryer Conv

[Live site](https://peterkuo.github.io/oven-convert/) · [Web Apps directory](https://peterkuo.github.io/webApps/) · `v001 · Beta`

A fast, ad-free recipe temperature and time converter for iPhone, iPad, Android phones and tablets, and desktop browsers. Convert instantly between **°C and °F**, and translate any recipe bidirectionally between a **conventional oven**, a **convection (fan) oven**, and an **air fryer**.

## Features

- **Instant °C ↔ °F twin readout** right beside the temperature input, with one-tap unit switching.
- **Bidirectional 3-way conversion** between Conventional Oven, Convection Oven, and Air Fryer (rounded to practical `5°` dial increments).
- **Standard & Gentle Bake rules**: tuned offsets for everyday roasting vs cakes and cookies, plus halfway shake/flip and early check cues for air fryers.
- **High-temp cap reminder**: alerts you when a converted air fryer temperature exceeds `200°C / 400°F`.
- **Quick presets & local saved recipes**: load everyday examples (fries, chicken, salmon, cake, cookies) in one tap, save custom conversions locally, and export/import JSON backups.
- **Copy & Share**: copy clean conversion text or share a link encoding only cooking parameters (`m`, `u`, `t`, `min`, `r`).
- **18 languages** with automatic browser primary-language detection (falling back to English) and RTL support for Arabic.
- **Zero ads, zero login, offline-ready** — works completely locally, including as a single downloadable HTML file.

## Conversion rules

- **Standard**: Convection `−15°C (−25°F), −15% time` · Air Fryer `−20°C (−25°F), −20% time`
- **Gentle Bake**: Convection `−20°C (−30°F), −15% time` · Air Fryer `−25°C (−35°F), −22% time`

Always verify doneness a few minutes early and check safe internal meat temperatures, as appliance wattage varies by brand.

## Page views & privacy

On the official site (`https://peterkuo.github.io/oven-convert/`), [GoatCounter](https://www.goatcounter.com/help/privacy) counts online page visits under the fixed path `/oven-convert/` with a fixed title and random cache buster. URL parameters, fragments, saved recipes, and user inputs are never sent. Local previews, offline launches, and downloaded HTML files skip counting.

All saved recipes and language preferences stay strictly in your browser’s `localStorage`.

## Updates and offline use

Browser tabs check for a new release each time you open or reload the page. An installed app keeps a separate copy — use **? → Check for updates and install** to upgrade it. Both modes work offline with their last complete cached copy.

Press **Ctrl+S** / **⌘S** or open **? → Download offline HTML** to save a fixed standalone HTML snapshot that never auto-updates.

For **iPhone / iPad**, use Safari’s Share menu → **Add to Home Screen**. For **Android**, open Chrome’s menu → **Install** or **Add to Home screen**.

## Version history

Open **?** and expand **Version history** while online to inspect or download older archived builds once released. `v001` is the initial release (`history/index.json` is `[]`).

## Development

Requires Node.js 22.15+ (or 24+) and Git. Run from the project root:

```sh
node tools/icons.mjs
node tools/prepare-preview.mjs
node --test tools/verify.mjs
node tools/preview.mjs
```

Preview runs at [http://127.0.0.1:4173/](http://127.0.0.1:4173/).

## Author and license

I write under the pen name TaiOne, which sounds like Taiwan. If these little tools make your day a bit easier, I hope they’ll bring Taiwan a little closer to your heart.

[MIT License](LICENSE) · [Handoff](docs/HANDOFF.md)
