// Shared state between the hands sketch and its Svelte page.
//
// The sketch WRITES: camera, model, paused, handCount, pinch, painting and the rates.
// The page WRITES:   pinchThreshold, showPoints, showVideo and userPaused (from its controls).

export const handState = $state({
	camera: '',
	model: '',
	paused: false,
	userPaused: false,
	handCount: 0,
	pinch: 0,
	painting: false,
	drawRate: 0,
	detectionRate: 0,
	pinchThreshold: 0.3,
	showPoints: true,
	showVideo: true
});

// Put everything back to its starting values when the page opens again
export const resetHandState = () => {
	handState.camera = '';
	handState.model = '';
	handState.paused = false;
	handState.userPaused = false;
	handState.handCount = 0;
	handState.pinch = 0;
	handState.painting = false;
	handState.drawRate = 0;
	handState.detectionRate = 0;
};
