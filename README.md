# Dusk Run

A small 3D canyon flying game for the browser. The canyon is endless and made from a seed.

![Dusk Run](screenshot.jpg)

## How it works

- Steer with the mouse, the arrow keys or WASD. Drag on a touchscreen
- Space starts and restarts
- Fly through the cyan gates for points and speed
- Fly close to the walls for five times the distance points
- `?seed=123` repeats a canyon, `?demo=1` lets the autopilot fly

## Run it

No install and no build step. Serve the folder with any static server:

```sh
python -m http.server 8000
```

Then open http://localhost:8000

Everything stays in your browser. The page makes no requests to other sites.

## How it was made

One prompt to Astra 6.3, 13 minutes, code not edited after. Clip: https://x.com/kiratkhshi/status/2132425619506127001

three.js is included in `vendor` under its own MIT license.

MIT license
