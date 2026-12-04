// Person and background
// ml5's BodySegmentation model works out which pixels are "person" and which are
// "background". We use that mask to fill the person with one picture (the camera,
// or an image) and the background with another.
//
// No p5 here. We only need to combine pictures, and the browser's own 2D canvas
// can do that with "composite operations": rules for how new drawing combines
// with what is already on the canvas. We also ask for the camera directly,
// with the browser's getUserMedia() API (p5's createCapture() uses it behind the scenes).

import { segState } from '#lib/segState.svelte.js';

const WIDTH = 640;
const HEIGHT = 480;
const REPORT_EVERY = 250; // milliseconds between updates to the page

// Returns an object with the controls the page needs: start, pause, resume,
// cleanup and setImage.
export const createSegmentationDemo = (canvas) => {
	const ctx = canvas.getContext('2d');

	// A second, hidden canvas to hold the mask. The model gives us the mask as
	// ImageData (raw pixels), which can't be blurred or scaled. Once it is on a
	// canvas, we can draw it like any image.
	const maskCanvas = document.createElement('canvas');
	maskCanvas.width = WIDTH;
	maskCanvas.height = HEIGHT;
	const maskCtx = maskCanvas.getContext('2d');

	const images = { foreground: null, background: null };

	let video; // a <video> element showing the camera (never added to the page)
	let stream; // the camera stream, so we can switch it off later
	let segmenter; // the ml5 model, once it has loaded
	let detecting = false;
	let paused = false;
	let stopped = false; // set by cleanup(): we have left the page
	let hasMask = false; // has the model given us a mask yet?
	let latestMask = null; // the most recent mask (ImageData)
	let frameRequest = null; // so we can cancel the drawing loop

	let framesSinceReport = 0;
	let detectionsSinceReport = 0;
	let lastReportTime = 0;

	// ---- Camera ----

	const startCamera = async () => {
		// Browsers only give camera access to secure pages: https://, or http://localhost.
		// On other pages, navigator.mediaDevices does not exist at all.
		if (!window.isSecureContext || !navigator.mediaDevices) {
			segState.camera = 'Not available: the camera needs https:// or localhost';
			return false;
		}

		segState.camera = 'Waiting for permission...';
		try {
			// This line makes the browser show its permission prompt
			stream = await navigator.mediaDevices.getUserMedia({
				video: { width: WIDTH, height: HEIGHT },
				audio: false
			});
		} catch (error) {
			// The error's name tells us what went wrong
			if (error.name === 'NotAllowedError') {
				segState.camera = 'Blocked: allow the camera in your browser, then reload';
			} else if (error.name === 'NotFoundError') {
				segState.camera = 'No camera found on this device';
			} else {
				segState.camera = 'Could not start: ' + error.message;
			}
			return false;
		}

		video = document.createElement('video');
		video.srcObject = stream;
		video.muted = true;
		video.playsInline = true; // stops phones from going full screen
		// ml5 reads the video's width and height attributes, so they must be set
		video.width = WIDTH;
		video.height = HEIGHT;
		await video.play();

		segState.camera = 'On';
		return true;
	};

	const stopCamera = () => {
		if (stream) {
			// Stopping every track switches the camera off (its light goes out)
			for (const track of stream.getTracks()) {
				track.stop();
			}
			stream = null;
		}
	};

	// ---- Model ----

	const loadModel = async () => {
		if (!window.ml5) {
			segState.model = 'ml5 did not load: check the script tag and your connection';
			return false;
		}
		segState.model = 'Loading...';
		try {
			// maskType 'background' gives a mask where the PERSON is solid and the
			// background is see-through.
			// We don't use ml5's flipped option here (unlike the other demos): for
			// segmentation it can fail, so we mirror the mask ourselves when drawing it.
			segmenter = await window.ml5.bodySegmentation('SelfieSegmentation', {
				maskType: 'background'
			});
		} catch (error) {
			console.error(error);
			segState.model = 'Could not load: check your connection';
			return false;
		}
		segState.model = 'Ready';
		return true;
	};

	// ml5 calls this each time it has a new mask. Store it on the mask canvas;
	// drawing happens in the loop below.
	const gotSegmentation = (result) => {
		// Without p5 on the page, ml5 gives the mask as plain ImageData
		if (result.mask) {
			maskCtx.putImageData(result.mask, 0, 0);
			latestMask = result.mask;
			hasMask = true;
		}
		detectionsSinceReport = detectionsSinceReport + 1;
	};

	const startDetecting = () => {
		if (!segmenter || !video || detecting) {
			return;
		}
		segmenter.detectStart(video, gotSegmentation);
		detecting = true;
	};

	const stopDetecting = () => {
		if (!segmenter || !detecting) {
			return;
		}
		segmenter.detectStop();
		detecting = false;
	};

	// ---- Drawing ----

	// The drawing loop. requestAnimationFrame asks the browser to call us again
	// before the next screen refresh (about 60 times a second): it is what p5's
	// draw() does for us behind the scenes.
	const drawFrame = () => {
		if (segState.view === 'mask') {
			drawMaskOnly();
		} else {
			drawResult();
		}

		framesSinceReport = framesSinceReport + 1;
		reportToPage();
		frameRequest = requestAnimationFrame(drawFrame);
	};

	// Three steps, each using a different composite operation:
	//   1. draw the mask (person solid, background see-through)
	//   2. 'source-in': the foreground only appears where something is already drawn,
	//      so it fills the person shape and nothing else
	//   3. 'destination-over': the background goes BEHIND what is already there
	const drawResult = () => {
		ctx.clearRect(0, 0, WIDTH, HEIGHT);

		if (!hasMask) {
			// No mask yet: just show the background
			drawCover(images.background);
			return;
		}

		// 1. The mask. A blur filter softens its hard edge.
		// (The backticks make a template string: ${...} puts a value inside the text.)
		ctx.filter = `blur(${segState.softEdge}px)`;
		drawMirrored(maskCanvas);
		ctx.filter = 'none';

		// 2. Fill the person shape
		ctx.globalCompositeOperation = 'source-in';
		if (segState.foreground === 'camera') {
			drawMirrored(video);
		} else {
			drawCover(images.foreground);
		}

		// 3. Put the background behind
		ctx.globalCompositeOperation = 'destination-over';
		drawCover(images.background);

		// Always put the composite operation back to normal
		ctx.globalCompositeOperation = 'source-over';
	};

	// Show the mask on its own, so you can see exactly what the model gives us
	const drawMaskOnly = () => {
		ctx.fillStyle = 'white';
		ctx.fillRect(0, 0, WIDTH, HEIGHT);
		if (hasMask) {
			drawMirrored(maskCanvas);
		}
	};

	// Draw the camera (or the mask) flipped left to right, so it feels like a mirror.
	// The mask comes from the unflipped camera, so it must be flipped the same way to line up.
	const drawMirrored = (source) => {
		ctx.save(); // remember the current settings
		ctx.translate(WIDTH, 0); // move to the right-hand edge...
		ctx.scale(-1, 1); // ...and flip left to right
		ctx.drawImage(source, 0, 0, WIDTH, HEIGHT);
		ctx.restore(); // back to the remembered settings
	};

	// Draw an image so it covers the whole canvas without stretching
	// (like CSS "object-fit: cover"): scale it up, centre it, crop what's left over.
	const drawCover = (image) => {
		if (!image) {
			return;
		}
		const scale = Math.max(WIDTH / image.width, HEIGHT / image.height);
		const w = image.width * scale;
		const h = image.height * scale;
		ctx.drawImage(image, (WIDTH - w) / 2, (HEIGHT - h) / 2, w, h);
	};

	const drawPausedMessage = () => {
		ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
		ctx.fillRect(0, 0, WIDTH, HEIGHT);
		ctx.fillStyle = 'white';
		ctx.font = '32px sans-serif';
		ctx.textAlign = 'center';
		ctx.textBaseline = 'middle';
		ctx.fillText('Paused', WIDTH / 2, HEIGHT / 2);
	};

	// What share of the picture is person? Counting 307,200 pixels is real work,
	// so we only do it when we report to the page (4 times a second), not every frame.
	const measureCoverage = () => {
		if (!latestMask) {
			return 0;
		}
		const pixels = latestMask.data; // 4 numbers per pixel: red, green, blue, alpha
		let personPixels = 0;
		for (let i = 3; i < pixels.length; i = i + 4) {
			if (pixels[i] > 0) {
				personPixels = personPixels + 1; // alpha above 0 = person
			}
		}
		return Math.round((personPixels / (pixels.length / 4)) * 100);
	};

	const reportToPage = () => {
		const now = performance.now();
		const elapsed = now - lastReportTime;
		if (elapsed < REPORT_EVERY) {
			return;
		}
		segState.drawRate = Math.round((framesSinceReport * 1000) / elapsed);
		segState.detectionRate = Math.round((detectionsSinceReport * 1000) / elapsed);
		segState.personCoverage = measureCoverage();

		framesSinceReport = 0;
		detectionsSinceReport = 0;
		lastReportTime = now;
	};

	// Load an image from a web address. Returns a Promise, so we can "await" it.
	const loadImage = (url) => {
		return new Promise((resolve, reject) => {
			const image = new Image();
			image.onload = () => resolve(image);
			image.onerror = reject;
			image.src = url;
		});
	};

	// ---- Controls the Svelte page can call ----

	const start = async (foregroundUrl, backgroundUrl) => {
		images.foreground = await loadImage(foregroundUrl);
		images.background = await loadImage(backgroundUrl);

		const cameraOn = await startCamera();
		// Starting the camera takes time. If we left the page meanwhile, switch it off again.
		if (stopped) {
			stopCamera();
			return;
		}
		if (!cameraOn) {
			drawCover(images.background);
			return;
		}
		const modelReady = await loadModel();
		if (!modelReady || stopped) {
			return;
		}
		if (!paused) {
			startDetecting();
			lastReportTime = performance.now();
			frameRequest = requestAnimationFrame(drawFrame);
		}
	};

	// which is 'foreground' or 'background'
	const setImage = async (which, url) => {
		images[which] = await loadImage(url);
	};

	const pause = () => {
		if (paused) {
			return;
		}
		paused = true;
		segState.paused = true;
		segState.drawRate = 0;
		segState.detectionRate = 0;
		stopDetecting();
		if (frameRequest) {
			cancelAnimationFrame(frameRequest);
			frameRequest = null;
			drawPausedMessage();
		}
	};

	const resume = () => {
		if (!paused) {
			return;
		}
		paused = false;
		segState.paused = false;
		if (!segmenter || !video) {
			return; // still starting up: start() will begin the loop when ready
		}
		framesSinceReport = 0;
		detectionsSinceReport = 0;
		lastReportTime = performance.now();
		startDetecting();
		frameRequest = requestAnimationFrame(drawFrame);
	};

	const cleanup = () => {
		stopped = true;
		stopDetecting();
		if (frameRequest) {
			cancelAnimationFrame(frameRequest);
			frameRequest = null;
		}
		stopCamera();
	};

	return { start, setImage, pause, resume, cleanup };
};
