// Shared state between the body pose sketch and its Svelte page.
//
// The sketch WRITES: camera, model, paused, poseCount, handsUp, cheers and the rates.
// The page WRITES:   minConfidence, showSkeleton, showVideo and userPaused (from its controls).

export const poseState = $state({
	camera: '',
	model: '',
	paused: false,
	userPaused: false,
	poseCount: 0,
	handsUp: false,
	cheers: 0,
	drawRate: 0,
	detectionRate: 0,
	minConfidence: 0.3,
	showSkeleton: true,
	showVideo: true
});

// Put everything back to its starting values when the page opens again
export const resetPoseState = () => {
	poseState.camera = '';
	poseState.model = '';
	poseState.paused = false;
	poseState.userPaused = false;
	poseState.poseCount = 0;
	poseState.handsUp = false;
	poseState.cheers = 0;
	poseState.drawRate = 0;
	poseState.detectionRate = 0;
};
