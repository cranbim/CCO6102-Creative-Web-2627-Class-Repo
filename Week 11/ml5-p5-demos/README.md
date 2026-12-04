# ml5 + p5 demos (Week 11)

Small, self-contained examples of machine-learning models running in the browser
with [ml5.js](https://ml5js.org), drawn with p5.js, inside SvelteKit.
Each demo is one route, with its own sketch file and its own shared-state file,
so you can copy one demo into your own project on its own.

| Route | Demo | Model | Your logic on the model's output |
|---|---|---|---|
| `/facemesh` | **FaceMesh bubbles**: open your mouth to blow bubbles | `ml5.faceMesh` | Mouth gap ÷ face height, compared with a threshold |
| `/hands` | **Pinch to paint**: pinch thumb and finger to paint, one colour per hand | `ml5.handPose` | Pinch gap ÷ hand size, compared with a threshold |
| `/pose` | **Hands up!**: wrists leave sparkles, both hands above your head fires confetti | `ml5.bodyPose` | Only trust confident points; fire once each time the hands go up |
| `/segment` | **Person and background**: you filled with one picture, the background with another. **No p5**: plain canvas | `ml5.bodySegmentation` | Use the mask to combine pictures; measure how much of the frame is person |

## Run it

```bash
npm install
npm run dev
```

Open http://localhost:5173 and pick a demo. Allow the camera when asked.
Each model downloads the first time it runs, so the first load can take a few seconds.

## Where things are

| File | What it does |
|---|---|
| `src/app.html` | Loads ml5 from a CDN with a `<script>` tag (version pinned) |
| `src/routes/<demo>/+page.js` | `export const ssr = false;` so the page only runs in the browser |
| `src/routes/<demo>/+page.svelte` | Starts the sketch, pauses it when the window loses focus, cleans up when you leave |
| `src/lib/sketches/faceMeshSketch.js` | FaceMesh bubbles sketch |
| `src/lib/sketches/handPoseSketch.js` | Pinch to paint sketch |
| `src/lib/sketches/bodyPoseSketch.js` | Hands up! sketch |
| `src/lib/segmentationDemo.js` | Person and background: plain JavaScript, no p5 |
| `src/lib/faceState.svelte.js`, `handState.svelte.js`, `poseState.svelte.js`, `segState.svelte.js` | Shared `$state` between each demo and its page |
| `static/images/` | The two default pictures for Person and background (made for this demo) |

The three p5 sketches have the same shape: start the camera, `await` the model in `setup()`,
store each result in the detection callback, use the latest result in `draw()`,
and give the page `pause()`, `resume()` and `cleanup()` functions.

## Things to notice

**The model gives you numbers; what they mean is up to you.** None of these models knows
about bubbles, pinching or cheering. Each demo turns the model's points into one number
(how open, how close, how confident) and compares it with a value you set with a slider.

**Make measurements work at any distance.** A mouth gap of 20 pixels means "wide open" far
from the camera and "slightly open" close up. Dividing by the size of the face or hand gives a
number that means the same thing either way.

**Three speeds.** p5's `draw()` runs about 60 times a second. The model returns results
as fast as it can, often 15-30 a second. The status panel only updates 4 times a second.
The detection callback just stores the latest result; `draw()` uses whatever was stored last.
Each page shows the first two rates live.

**Join up the jumps.** Because detection is slower than drawing, a fingertip seems to jump
between results. Pinch to paint draws a line from the last point to the new one, so strokes
come out smooth.

**Not every number needs to reach Svelte.** Changing `$state` makes Svelte update the page,
so the sketches send their numbers every 250 ms instead of every frame. Rare events (a cheer)
can be written straight away.

**Confidence.** BodyPose gives every point a confidence from 0 to 1. Hands up! only uses
points above the slider's value, and draws the ignored points as faint outlines so you can see
what the model guessed. Move the slider to 0 and watch the skeleton trust bad guesses.

**A condition versus an event.** "Hands are up" is true for every frame they stay up.
To fire confetti only once per raise, the sketch remembers the previous frame (`wereHandsUp`)
and acts only when the value changes from false to true.

**A layer that keeps its drawing.** Pinch to paint paints onto a second canvas made with
`createGraphics()`, drawn over the video each frame and never cleared (until you press Clear).

**Person and background: combining pictures without p5.** The model gives a mask: the person
solid, the background see-through. The browser's 2D canvas combines pictures with
*composite operations*, three steps a frame:
1. Draw the mask (with `ctx.filter = 'blur(...)'` for a soft edge).
2. `globalCompositeOperation = 'source-in'`: the next drawing only appears where something is already drawn, so the camera or image fills the person shape.
3. `globalCompositeOperation = 'destination-over'`: the background is drawn *behind* what is there.

No per-pixel loops are needed for the drawing. "Mask only" shows exactly what the model gives.
The demo also asks for the camera with `navigator.mediaDevices.getUserMedia()` and runs its own
loop with `requestAnimationFrame()`: the browser features that p5's `createCapture()` and
`draw()` use behind the scenes. Images you choose are opened with `URL.createObjectURL()`, so
they are never uploaded.

**Async setup instead of preload.** p5 2.x has no `preload()`. `setup()` can be `async`,
and `await window.ml5.faceMesh(...)` waits for the model. `draw()` starts once `setup()` finishes.

**Pause and clean up.** The models are hard work for the computer.
- When the window loses focus, the page calls `sketch.pause()`: detection and drawing stop, the camera stays on so resuming is instant. Clicking into the browser's developer tools also counts as losing focus.
- When you leave the page, the function returned from `onMount` calls `sketch.cleanup()`: detection stops and `p.remove()` deletes the canvas and video, which switches the camera off.
- `p.remove()` does not remove `createGraphics()` layers (p5 2.4), so Pinch to paint removes its paint layer itself.

**The camera and browser security.**
- Browsers only allow the camera on secure pages: `https://`, or `http://localhost` while developing. On other addresses, the camera API does not exist. Each demo checks `window.isSecureContext` and says so.
- The first visit shows a permission prompt. If it is refused, the browser remembers that for the site and the person has to change it in the site settings. The demos use `navigator.permissions` to show "Blocked" on the page.
- The video never leaves the browser: the models run locally.

**Mirroring.** `flipped: true` is set on both the camera and the model, so the video
feels like a mirror and the points still line up.

## Why ml5 comes from a CDN, not npm

`npm install ml5` fails at the time of writing (Dec 2026): its install script runs a tool
(`patch-package`) that the package does not include. Even when forced with
`--ignore-scripts`, importing it in SvelteKit crashes the server, because ml5 expects a browser.
ml5's own documentation uses the script tag, which is what this project does.

## Why `ssr = false`

SvelteKit normally runs each page on the server first. p5 2.4.0 crashes when imported on the
server (2.3.2 did not), and ml5 does too. Turning SSR off for each demo route avoids both.
Use the same `+page.js` line on any route that uses p5 2.4 or ml5.

## Ideas to try

- FaceMesh: raise your eyebrows to change colour; lean in to zoom (distance between the eyes).
- Hands: brush size from the distance between your two hands; an "eraser" gesture (open palm).
- Pose: a different event, such as touching your head, or a T-pose; play a sound with Tone.js on each cheer.
- Segmentation: swap the composite operations (try `'source-out'`, `'xor'`, `'multiply'`); fill the person with a p5 sketch's canvas instead of an image; blur only the background.
- Swap bubbles, paint or confetti for something else entirely: notes, letters, particles.

## Verification notes (1 Dec 2026)

Tested:
- `npm run build` and `svelte-check`: 0 errors, 0 warnings. (Vite warns that the page's JS is over 500 kB: that is p5 itself.)
- Headless Chrome with a fake camera, against `vite preview`, for all three demos: camera starts, model loads and runs, losing focus pauses it (rates drop to 0), regaining focus resumes, the Pause button stops focus from resuming it, leaving the page ends the camera track and removes every canvas.
- Moving between all three demos and back: only one camera is live at a time; no canvases left behind; no errors.
- FaceMesh only: losing focus while the model is still loading, a blocked camera, and an insecure address.
- Person and background: the real segmentation model runs (MediaPipe runtime, fed a canvas copy of the video; see below); with a synthetic mask, the person shape is filled with the mirrored camera or the image, the background shows behind, the mask lines up with the mirrored video, "Mask only", soft edge, choosing your own background, and the coverage figure (10% for a test circle that is 10.2% of the frame).
- The logic of each demo, using synthetic results fed to the sketch: bubbles above the mouth threshold; two hands painting in their own colours, Clear, and the pinch slider; one cheer per raise (not per frame), low-confidence wrists ignored until the confidence slider is lowered.

Not tested here (no internet access from the test machine, and no real person in front of the camera):
- Real detection with a real webcam. In testing, the models ran on ml5's MediaPipe runtime from local copies; in class they use ml5's defaults (including MoveNet for BodyPose), downloaded from their CDNs.
- The default thresholds (mouth 0.12, pinch 0.3, confidence 0.3) are starting guesses: adjust the sliders and change the defaults if needed.
- Whether HandPose labels each hand 'Left'/'Right' from your point of view or the camera's when `flipped` is on. It only affects which colour each hand gets.
- Firefox, Safari and phones.
- Segmentation with ml5's default (tfjs) runtime. Two ml5 quirks found in the MediaPipe runtime used for testing: it cannot take a `<video>` directly, and the `flipped` option crashes. The demo avoids `flipped` (it mirrors the mask itself when drawing), so it does not depend on either.

Known console noise: p5 2.4 tries to fetch its own translation files at startup, which can show a 404 in the console. ml5 may log that the WebGPU backend is unavailable before falling back to WebGL. Neither affects the demos.
