// Pinch to paint
// A p5 sketch (instance mode) that runs ml5's HandPose model on the webcam.
// Pinch your thumb and index finger together to paint. Each hand paints in its own colour.
//
// Same structure as the FaceMesh demo: the detection callback stores the latest
// result, draw() uses it, and numbers go to the page 4 times a second.

import { handState } from '#lib/handState.svelte.js';

const REPORT_EVERY = 250; // milliseconds between updates to the page

// One colour for each hand. HandPose labels each hand 'Left' or 'Right'.
const COLOURS = {
	Left: [255, 80, 160],
	Right: [60, 200, 255]
};

export const handPoseSketch = (p) => {
	let video;
	let cameraReady = false;
	let handPose; // the ml5 model, once it has loaded
	let detecting = false;
	let paused = false;
	let hands = []; // the most recent detection results
	let painting; // an off-screen layer that keeps the paint (see setup)
	let lastPoints = {}; // where each hand last painted, e.g. lastPoints.Left

	let framesSinceReport = 0;
	let detectionsSinceReport = 0;
	let lastReportTime = 0;

	p.setup = async () => {
		p.createCanvas(640, 480);

		// createGraphics() makes a second, invisible canvas. We paint onto it, and
		// draw it over the video every frame. We never clear it, so the paint stays.
		painting = p.createGraphics(640, 480);

		if (!window.isSecureContext) {
			handState.camera = 'Not available: the camera needs https:// or localhost';
			return;
		}

		handState.camera = 'Waiting for permission...';
		watchCameraPermission();
		video = p.createCapture(p.VIDEO, { flipped: true }, () => {
			cameraReady = true;
			handState.camera = 'On';
		});
		video.size(640, 480);
		video.hide();

		if (!window.ml5) {
			handState.model = 'ml5 did not load: check the script tag and your connection';
			return;
		}

		handState.model = 'Loading...';
		try {
			// maxHands: 2 finds up to two hands at once
			handPose = await window.ml5.handPose({ maxHands: 2, flipped: true });
		} catch (error) {
			console.error(error);
			handState.model = 'Could not load: check your connection';
			return;
		}
		handState.model = 'Ready';

		if (!paused) {
			startDetecting();
		}
	};

	p.draw = () => {
		if (paused) {
			drawPausedMessage();
			return;
		}

		if (handState.showVideo && cameraReady) {
			p.image(video, 0, 0, p.width, p.height);
		} else {
			p.background(20, 30, 50);
		}

		// The paint layer goes on top of the video
		p.image(painting, 0, 0);

		// Each frame we work out which hands are still painting.
		// A hand that stops pinching (or disappears) is left out, so its next
		// stroke starts fresh instead of joining up with the old one.
		const stillPainting = {};
		let anyPainting = false;

		for (const hand of hands) {
			const pinch = measurePinch(hand);
			const isPinching = pinch < handState.pinchThreshold;

			if (isPinching) {
				anyPainting = true;
				// Paint halfway between the thumb tip and the index fingertip
				const x = (hand.thumb_tip.x + hand.index_finger_tip.x) / 2;
				const y = (hand.thumb_tip.y + hand.index_finger_tip.y) / 2;
				paintStroke(hand.handedness, x, y);
				// Square brackets let us use a variable as the property name:
				// stillPainting['Left'] is the same as stillPainting.Left
				stillPainting[hand.handedness] = { x: x, y: y };
			}

			if (handState.showPoints) {
				drawHand(hand, isPinching);
			}
		}

		lastPoints = stillPainting;

		// The page shows the pinch value of the first hand found
		let firstPinch = 0;
		if (hands.length > 0) {
			firstPinch = measurePinch(hands[0]);
		}

		framesSinceReport = framesSinceReport + 1;
		reportToPage(firstPinch, anyPainting);
	};

	const gotHands = (results) => {
		hands = results;
		detectionsSinceReport = detectionsSinceReport + 1;
	};

	const startDetecting = () => {
		if (!handPose || detecting) {
			return;
		}
		handPose.detectStart(video, gotHands);
		detecting = true;
	};

	const stopDetecting = () => {
		if (!handPose || !detecting) {
			return;
		}
		handPose.detectStop();
		detecting = false;
		hands = [];
		lastPoints = {};
	};

	// How far apart are the thumb tip and the index fingertip?
	// Divided by the size of the hand (wrist to the base of the middle finger),
	// so the number stays the same whether the hand is near the camera or far away.
	// About 0.1-0.2 when pinching, 1 or more with the fingers spread.
	const measurePinch = (hand) => {
		const gap = p.dist(hand.thumb_tip.x, hand.thumb_tip.y, hand.index_finger_tip.x, hand.index_finger_tip.y);
		const handSize = p.dist(hand.wrist.x, hand.wrist.y, hand.middle_finger_mcp.x, hand.middle_finger_mcp.y);
		return gap / handSize;
	};

	// Draw a line from where this hand last painted to where it is now.
	// Detection is slower than drawing, so the fingertip "jumps" between results:
	// lines join the jumps up into a smooth stroke.
	const paintStroke = (side, x, y) => {
		const colour = COLOURS[side];
		painting.stroke(colour[0], colour[1], colour[2]);
		painting.strokeWeight(10);
		const last = lastPoints[side];
		if (last) {
			painting.line(last.x, last.y, x, y);
		} else {
			painting.point(x, y);
		}
	};

	const drawHand = (hand, isPinching) => {
		const colour = COLOURS[hand.handedness];
		p.noStroke();
		p.fill(255, 200);
		for (const point of hand.keypoints) {
			p.circle(point.x, point.y, 6);
		}
		// Thumb tip and index fingertip: filled when pinching, outlined when not
		p.stroke(colour[0], colour[1], colour[2]);
		p.strokeWeight(3);
		if (isPinching) {
			p.fill(colour[0], colour[1], colour[2]);
		} else {
			p.noFill();
		}
		p.circle(hand.thumb_tip.x, hand.thumb_tip.y, 18);
		p.circle(hand.index_finger_tip.x, hand.index_finger_tip.y, 18);
	};

	const drawPausedMessage = () => {
		p.background(0, 150);
		p.noStroke();
		p.fill(255);
		p.textAlign(p.CENTER, p.CENTER);
		p.textSize(32);
		p.text('Paused', p.width / 2, p.height / 2);
	};

	const reportToPage = (firstPinch, anyPainting) => {
		const now = p.millis();
		const elapsed = now - lastReportTime;
		if (elapsed < REPORT_EVERY) {
			return;
		}
		handState.drawRate = Math.round((framesSinceReport * 1000) / elapsed);
		handState.detectionRate = Math.round((detectionsSinceReport * 1000) / elapsed);
		handState.handCount = hands.length;
		handState.pinch = firstPinch;
		handState.painting = anyPainting;

		framesSinceReport = 0;
		detectionsSinceReport = 0;
		lastReportTime = now;
	};

	const watchCameraPermission = async () => {
		try {
			const permission = await navigator.permissions.query({ name: 'camera' });
			const showIfBlocked = () => {
				if (permission.state === 'denied') {
					handState.camera = 'Blocked: allow the camera in your browser, then reload';
				}
			};
			showIfBlocked();
			permission.onchange = showIfBlocked;
		} catch (error) {
			console.log('Could not check camera permission:', error);
		}
	};

	// ---- Controls the Svelte page can call ----

	p.clearPainting = () => {
		painting.clear(); // makes the paint layer fully transparent again
	};

	p.pause = () => {
		paused = true;
		handState.paused = true;
		handState.drawRate = 0;
		handState.detectionRate = 0;
		stopDetecting();
		p.noLoop();
		if (cameraReady) {
			p.redraw();
		}
	};

	p.resume = () => {
		paused = false;
		handState.paused = false;
		framesSinceReport = 0;
		detectionsSinceReport = 0;
		lastReportTime = p.millis();
		startDetecting();
		p.loop();
	};

	p.cleanup = () => {
		stopDetecting();
		// p.remove() does not remove layers made with createGraphics() (tested
		// with p5 2.4), so remove the paint layer ourselves. Otherwise every visit
		// to this page would leave a hidden canvas behind.
		painting.remove();
		p.remove();
	};
};
