// Hands up!
// A p5 sketch (instance mode) that runs ml5's BodyPose model on the webcam.
// Your wrists leave sparkle trails. Raise both hands above your head for a confetti burst.
//
// Two new ideas compared with the FaceMesh demo:
//  - Confidence: the model gives each body point a confidence from 0 to 1.
//    Our code decides which points to trust (the page's slider sets the minimum).
//  - Events: "hands are up" is true for many frames in a row. We only want ONE
//    burst each time the hands go up, so we watch for the moment it CHANGES.

import { poseState } from '#lib/poseState.svelte.js';

const REPORT_EVERY = 250; // milliseconds between updates to the page
const MAX_PARTICLES = 800; // a limit, so the particles array can't grow forever

export const bodyPoseSketch = (p) => {
	let video;
	let cameraReady = false;
	let bodyPose; // the ml5 model, once it has loaded
	let connections = []; // which body points join up to make the skeleton
	let detecting = false;
	let paused = false;
	let poses = []; // the most recent detection results
	let particles = []; // sparkles and confetti
	let wereHandsUp = false; // were the hands up in the previous frame?

	let framesSinceReport = 0;
	let detectionsSinceReport = 0;
	let lastReportTime = 0;

	p.setup = async () => {
		p.createCanvas(640, 480);

		if (!window.isSecureContext) {
			poseState.camera = 'Not available: the camera needs https:// or localhost';
			return;
		}

		poseState.camera = 'Waiting for permission...';
		watchCameraPermission();
		video = p.createCapture(p.VIDEO, { flipped: true }, () => {
			cameraReady = true;
			poseState.camera = 'On';
		});
		video.size(640, 480);
		video.hide();

		if (!window.ml5) {
			poseState.model = 'ml5 did not load: check the script tag and your connection';
			return;
		}

		poseState.model = 'Loading...';
		try {
			// The default model (MoveNet) can find several people at once
			bodyPose = await window.ml5.bodyPose({ flipped: true });
		} catch (error) {
			console.error(error);
			poseState.model = 'Could not load: check your connection';
			return;
		}
		// A list of pairs, e.g. [5, 7] means "join point 5 to point 7"
		connections = bodyPose.getSkeleton();
		poseState.model = 'Ready';

		if (!paused) {
			startDetecting();
		}
	};

	p.draw = () => {
		if (paused) {
			drawPausedMessage();
			return;
		}

		if (poseState.showVideo && cameraReady) {
			p.image(video, 0, 0, p.width, p.height);
		} else {
			p.background(20, 30, 50);
		}

		let someoneHasHandsUp = false;
		let cheerPoint = null; // where to put the confetti burst

		for (const pose of poses) {
			if (poseState.showSkeleton) {
				drawSkeleton(pose);
			}

			// Sparkles from each wrist we're confident about
			if (isConfident(pose.left_wrist)) {
				addSparkle(pose.left_wrist.x, pose.left_wrist.y);
			}
			if (isConfident(pose.right_wrist)) {
				addSparkle(pose.right_wrist.x, pose.right_wrist.y);
			}

			if (handsAreUp(pose)) {
				someoneHasHandsUp = true;
				cheerPoint = pose.nose;
			}
		}

		// The EVENT: hands up now, but not in the previous frame
		if (someoneHasHandsUp && !wereHandsUp) {
			confettiBurst(cheerPoint.x, cheerPoint.y);
			// Rare events can go straight to the page: this happens once per cheer, not 60 times a second
			poseState.cheers = poseState.cheers + 1;
		}
		wereHandsUp = someoneHasHandsUp;

		updateParticles();
		drawParticles();

		framesSinceReport = framesSinceReport + 1;
		reportToPage(someoneHasHandsUp);
	};

	const gotPoses = (results) => {
		poses = results;
		detectionsSinceReport = detectionsSinceReport + 1;
	};

	const startDetecting = () => {
		if (!bodyPose || detecting) {
			return;
		}
		bodyPose.detectStart(video, gotPoses);
		detecting = true;
	};

	const stopDetecting = () => {
		if (!bodyPose || !detecting) {
			return;
		}
		bodyPose.detectStop();
		detecting = false;
		poses = [];
		wereHandsUp = false;
	};

	// Do we trust this point? Its confidence must reach the slider's minimum.
	const isConfident = (point) => {
		return point.confidence >= poseState.minConfidence;
	};

	// Both wrists above the nose? (Smaller y means higher up the screen.)
	// We only decide if we trust all three points.
	const handsAreUp = (pose) => {
		const nose = pose.nose;
		const left = pose.left_wrist;
		const right = pose.right_wrist;
		if (!isConfident(nose) || !isConfident(left) || !isConfident(right)) {
			return false;
		}
		return left.y < nose.y && right.y < nose.y;
	};

	const drawSkeleton = (pose) => {
		// Lines between joined points, only if we trust both ends
		p.stroke(0, 255, 180);
		p.strokeWeight(4);
		for (const connection of connections) {
			const a = pose.keypoints[connection[0]];
			const b = pose.keypoints[connection[1]];
			if (isConfident(a) && isConfident(b)) {
				p.line(a.x, a.y, b.x, b.y);
			}
		}
		// Points we trust are solid. Points we ignore are faint outlines,
		// so you can see what the model guessed but our code left out.
		for (const point of pose.keypoints) {
			if (isConfident(point)) {
				p.noStroke();
				p.fill(255);
				p.circle(point.x, point.y, 10);
			} else {
				p.noFill();
				p.stroke(255, 80);
				p.strokeWeight(1);
				p.circle(point.x, point.y, 10);
			}
		}
	};

	const addSparkle = (x, y) => {
		const sparkle = {
			x: x,
			y: y,
			xSpeed: p.random(-1, 1),
			ySpeed: p.random(-1, 1),
			gravity: 0.02,
			size: p.random(3, 7),
			life: 40, // frames left to live
			colour: [255, 240, 150]
		};
		particles.push(sparkle);
	};

	const confettiBurst = (x, y) => {
		for (let i = 0; i < 120; i++) {
			const confetti = {
				x: x,
				y: y,
				xSpeed: p.random(-8, 8),
				ySpeed: p.random(-12, -2),
				gravity: 0.3,
				size: p.random(6, 12),
				life: 120,
				colour: [p.random(100, 255), p.random(100, 255), p.random(100, 255)]
			};
			particles.push(confetti);
		}
	};

	const updateParticles = () => {
		for (const particle of particles) {
			particle.x = particle.x + particle.xSpeed;
			particle.y = particle.y + particle.ySpeed;
			particle.ySpeed = particle.ySpeed + particle.gravity;
			particle.life = particle.life - 1;
		}
		// Keep only particles that are still alive and on screen
		particles = particles.filter((particle) => particle.life > 0 && particle.y < p.height + 20);
		if (particles.length > MAX_PARTICLES) {
			particles.splice(0, particles.length - MAX_PARTICLES);
		}
	};

	const drawParticles = () => {
		p.noStroke();
		for (const particle of particles) {
			const colour = particle.colour;
			// Fade out as life runs down
			const alpha = p.map(particle.life, 0, 40, 0, 255, true);
			p.fill(colour[0], colour[1], colour[2], alpha);
			p.circle(particle.x, particle.y, particle.size);
		}
	};

	const drawPausedMessage = () => {
		p.background(0, 150);
		p.noStroke();
		p.fill(255);
		p.textAlign(p.CENTER, p.CENTER);
		p.textSize(32);
		p.text('Paused', p.width / 2, p.height / 2);
	};

	const reportToPage = (someoneHasHandsUp) => {
		const now = p.millis();
		const elapsed = now - lastReportTime;
		if (elapsed < REPORT_EVERY) {
			return;
		}
		poseState.drawRate = Math.round((framesSinceReport * 1000) / elapsed);
		poseState.detectionRate = Math.round((detectionsSinceReport * 1000) / elapsed);
		poseState.poseCount = poses.length;
		poseState.handsUp = someoneHasHandsUp;

		framesSinceReport = 0;
		detectionsSinceReport = 0;
		lastReportTime = now;
	};

	const watchCameraPermission = async () => {
		try {
			const permission = await navigator.permissions.query({ name: 'camera' });
			const showIfBlocked = () => {
				if (permission.state === 'denied') {
					poseState.camera = 'Blocked: allow the camera in your browser, then reload';
				}
			};
			showIfBlocked();
			permission.onchange = showIfBlocked;
		} catch (error) {
			console.log('Could not check camera permission:', error);
		}
	};

	// ---- Controls the Svelte page can call ----

	p.pause = () => {
		paused = true;
		poseState.paused = true;
		poseState.drawRate = 0;
		poseState.detectionRate = 0;
		stopDetecting();
		p.noLoop();
		if (cameraReady) {
			p.redraw();
		}
	};

	p.resume = () => {
		paused = false;
		poseState.paused = false;
		framesSinceReport = 0;
		detectionsSinceReport = 0;
		lastReportTime = p.millis();
		startDetecting();
		p.loop();
	};

	p.cleanup = () => {
		stopDetecting();
		p.remove();
	};
};
