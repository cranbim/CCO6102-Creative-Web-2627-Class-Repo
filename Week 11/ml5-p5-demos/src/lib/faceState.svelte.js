// Shared state between the p5 sketch and the Svelte page.
//
// The sketch WRITES: camera, model, paused, faceFound, mouthOpen and the rates.
// The page WRITES:   threshold, showMesh, showVideo and userPaused (from its controls).
// Each side READS what the other writes.

export const faceState = $state({
	camera: '',
	model: '',
	paused: false,
	userPaused: false,
	faceFound: false,
	mouthOpen: 0,
	bubbleCount: 0,
	drawRate: 0,
	detectionRate: 0,
	threshold: 0.12,
	showMesh: true,
	showVideo: true
});

// Put everything back to its starting values.
// The page calls this each time it opens, because this object stays in memory
// when you navigate away and come back.
export const resetFaceState = () => {
	faceState.camera = '';
	faceState.model = '';
	faceState.paused = false;
	faceState.userPaused = false;
	faceState.faceFound = false;
	faceState.mouthOpen = 0;
	faceState.bubbleCount = 0;
	faceState.drawRate = 0;
	faceState.detectionRate = 0;
};
