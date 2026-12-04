// FaceMesh bubbles
// A p5 sketch (instance mode) that runs ml5's FaceMesh model on the webcam.
// Open your mouth and bubbles float out of it.
//
// Three things in this demo run at three different speeds:
//   1. p5's draw() loop        - about 60 times a second
//   2. ml5's face detection    - as fast as the model can manage (often 15-30 a second)
//   3. updates to the page     - 4 times a second, on purpose (see reportToPage)
// The detection callback only STORES the latest result. draw() READS whatever was
// stored most recently. Neither one waits for the other.

import { faceState } from '#lib/faceState.svelte.js';

// FaceMesh finds 468 points on a face. Each has a fixed number.
// 13 is the middle of the upper lip and 14 the middle of the lower lip (inner edges).
const UPPER_LIP = 13;
const LOWER_LIP = 14;

// A limit, so the bubbles array can never grow forever
const MAX_BUBBLES = 300;

// How often (in milliseconds) the sketch sends its numbers to the page
const REPORT_EVERY = 250;

export const faceMeshSketch = (p) => {
	let video; // the webcam, as a p5 video element
	let cameraReady = false;
	let faceMesh; // the ml5 model, once it has loaded
	let detecting = false; // is the model currently running?
	let paused = false;
	let faces = []; // the most recent detection results
	let bubbles = [];

	// Counters for the rates shown on the page
	let framesSinceReport = 0;
	let detectionsSinceReport = 0;
	let lastReportTime = 0;

	// p5 2.x lets setup() be async, so we can "await" the model while it loads.
	// (p5 1.x sketches did this in preload(), which p5 2.x no longer has.)
	// draw() does not start until setup() has finished.
	p.setup = async () => {
		p.createCanvas(640, 480);

		// Browsers only give camera access to secure pages: https://..., or
		// http://localhost while developing. On any other page the browser
		// hides the camera API completely.
		if (!window.isSecureContext) {
			faceState.camera = 'Not available: the camera needs https:// or localhost';
			return;
		}

		// Asking for the camera makes the browser show its permission prompt.
		// flipped: true mirrors the video, so it feels like looking in a mirror.
		faceState.camera = 'Waiting for permission...';
		watchCameraPermission();
		video = p.createCapture(p.VIDEO, { flipped: true }, () => {
			// This runs once the camera has actually started.
			// If permission is refused, it never runs: p5 logs the error in the console.
			cameraReady = true;
			faceState.camera = 'On';
		});
		video.size(640, 480);
		video.hide(); // hide the <video> element: we draw the video onto the canvas instead

		// ml5 is loaded by a <script> tag in src/app.html, not imported like p5.
		// That script puts it on the global "window" object.
		if (!window.ml5) {
			faceState.model = 'ml5 did not load: check the script tag and your connection';
			return;
		}

		faceState.model = 'Loading...';
		try {
			// The model downloads the first time, which can take a few seconds.
			// flipped: true here as well, so the face points line up with the mirrored video.
			faceMesh = await window.ml5.faceMesh({ maxFaces: 1, flipped: true });
		} catch (error) {
			console.error(error);
			faceState.model = 'Could not load: check your connection';
			return;
		}
		faceState.model = 'Ready';

		// Start detecting, unless the page was paused while the model was loading
		if (!paused) {
			startDetecting();
		}
	};

	p.draw = () => {
		if (paused) {
			drawPausedMessage();
			return;
		}

		if (faceState.showVideo && cameraReady) {
			p.image(video, 0, 0, p.width, p.height);
		} else {
			p.background(20, 30, 50);
		}

		// Use the latest stored result. It may be the same one as last frame:
		// detection usually runs slower than drawing.
		let mouthOpen = 0;
		if (faces.length > 0) {
			const face = faces[0];
			mouthOpen = measureMouth(face);

			if (faceState.showMesh) {
				drawMesh(face);
			}

			// Mouth open past the threshold (set by the page's slider)? Blow a bubble.
			if (mouthOpen > faceState.threshold) {
				const top = face.keypoints[UPPER_LIP];
				const bottom = face.keypoints[LOWER_LIP];
				addBubble((top.x + bottom.x) / 2, (top.y + bottom.y) / 2, mouthOpen);
			}
		}

		updateBubbles();
		drawBubbles();

		framesSinceReport = framesSinceReport + 1;
		reportToPage(mouthOpen);
	};

	// If the camera has been blocked, say so on the page.
	// The browser remembers the choice for this site, so the person has to change it
	// in the browser's site settings (the icon next to the address bar).
	// Not every browser supports this check, so a failure is simply ignored.
	const watchCameraPermission = async () => {
		try {
			const permission = await navigator.permissions.query({ name: 'camera' });
			const showIfBlocked = () => {
				if (permission.state === 'denied') {
					faceState.camera = 'Blocked: allow the camera in your browser, then reload';
				}
			};
			showIfBlocked();
			// Runs again if the person answers the prompt or changes the setting later
			permission.onchange = showIfBlocked;
		} catch (error) {
			console.log('Could not check camera permission:', error);
		}
	};

	// ml5 calls this each time it finishes looking at a frame of video.
	// Keep it short: store the result and count it. All the drawing happens in draw().
	const gotFaces = (results) => {
		faces = results;
		detectionsSinceReport = detectionsSinceReport + 1;
	};

	const startDetecting = () => {
		if (!faceMesh || detecting) {
			return;
		}
		faceMesh.detectStart(video, gotFaces);
		detecting = true;
	};

	const stopDetecting = () => {
		if (!faceMesh || !detecting) {
			return;
		}
		faceMesh.detectStop();
		detecting = false;
		faces = []; // forget the old face, so nothing is drawn from stale data
	};

	// How open is the mouth? About 0 when closed, 0.2 or more when wide open.
	// We divide by the face's height so the number stays the same whether you
	// sit close to the camera or far away.
	const measureMouth = (face) => {
		const top = face.keypoints[UPPER_LIP];
		const bottom = face.keypoints[LOWER_LIP];
		const gap = p.dist(top.x, top.y, bottom.x, bottom.y);
		return gap / face.box.height;
	};

	const drawMesh = (face) => {
		p.stroke(0, 255, 180);
		p.strokeWeight(2);
		for (const point of face.keypoints) {
			p.point(point.x, point.y);
		}
	};

	const addBubble = (x, y, mouthOpen) => {
		const bubble = {
			x: x,
			y: y,
			size: p.random(8, 16) + mouthOpen * 80, // a wider mouth blows bigger bubbles
			speed: p.random(1, 3),
			wobble: p.random(1000) // a different starting point in noise() for each bubble
		};
		bubbles.push(bubble);
	};

	const updateBubbles = () => {
		for (const bubble of bubbles) {
			bubble.y = bubble.y - bubble.speed;
			// noise() gives smooth random values, so each bubble sways gently
			const sway = p.noise(bubble.wobble + p.frameCount * 0.01);
			bubble.x = bubble.x + p.map(sway, 0, 1, -1.5, 1.5);
		}
		// Keep only bubbles still on screen
		bubbles = bubbles.filter((bubble) => bubble.y > -bubble.size);
		// If there are too many, remove the oldest ones (at the start of the array)
		if (bubbles.length > MAX_BUBBLES) {
			bubbles.splice(0, bubbles.length - MAX_BUBBLES);
		}
	};

	const drawBubbles = () => {
		for (const bubble of bubbles) {
			p.noFill();
			p.stroke(255, 220);
			p.strokeWeight(2);
			p.circle(bubble.x, bubble.y, bubble.size);
			// a small highlight, so it looks like a bubble
			p.noStroke();
			p.fill(255, 180);
			p.circle(bubble.x - bubble.size * 0.2, bubble.y - bubble.size * 0.2, bubble.size * 0.2);
		}
	};

	const drawPausedMessage = () => {
		p.background(0, 150); // a see-through dark layer over the last frame
		p.noStroke();
		p.fill(255);
		p.textAlign(p.CENTER, p.CENTER);
		p.textSize(32);
		p.text('Paused', p.width / 2, p.height / 2);
	};

	// Send numbers to the page through the shared $state object.
	// Every change to $state makes Svelte update the page. Doing that 60 times
	// a second would be wasted work, so we only report every REPORT_EVERY ms.
	const reportToPage = (mouthOpen) => {
		const now = p.millis();
		const elapsed = now - lastReportTime;
		if (elapsed < REPORT_EVERY) {
			return;
		}
		faceState.drawRate = Math.round((framesSinceReport * 1000) / elapsed);
		faceState.detectionRate = Math.round((detectionsSinceReport * 1000) / elapsed);
		faceState.faceFound = faces.length > 0;
		faceState.mouthOpen = mouthOpen;
		faceState.bubbleCount = bubbles.length;

		framesSinceReport = 0;
		detectionsSinceReport = 0;
		lastReportTime = now;
	};

	// ---- Controls the Svelte page can call ----
	// We add our own functions to the p5 instance "p", so the page can call
	// them as sketch.pause(), sketch.resume() and sketch.cleanup().

	// Stop the model and the draw loop. The camera stays on, so resuming is instant.
	p.pause = () => {
		paused = true;
		faceState.paused = true;
		faceState.drawRate = 0;
		faceState.detectionRate = 0;
		stopDetecting();
		p.noLoop(); // stop calling draw() 60 times a second...
		if (cameraReady) {
			p.redraw(); // ...but draw once more, to show the "Paused" message
		}
	};

	p.resume = () => {
		paused = false;
		faceState.paused = false;
		// Reset the counters, so the first rates after resuming are accurate
		framesSinceReport = 0;
		detectionsSinceReport = 0;
		lastReportTime = p.millis();
		startDetecting();
		p.loop();
	};

	// Called when we leave the page: stop the model, then remove the sketch.
	// p.remove() deletes the canvas and the video element, which also switches
	// the camera off (its light goes out).
	p.cleanup = () => {
		stopDetecting();
		p.remove();
	};
};
