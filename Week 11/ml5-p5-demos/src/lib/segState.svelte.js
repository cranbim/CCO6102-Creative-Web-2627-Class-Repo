// Shared state between the segmentation demo and its Svelte page.
//
// The demo WRITES: camera, model, paused, personCoverage and the rates.
// The page WRITES:  foreground, view, softEdge and userPaused (from its controls).

export const segState = $state({
	camera: '',
	model: '',
	paused: false,
	userPaused: false,
	personCoverage: 0, // how much of the picture is "person", 0-100 %
	drawRate: 0,
	detectionRate: 0,
	foreground: 'camera', // what fills the person: 'camera' or 'image'
	view: 'result', // 'result' or 'mask' (to see what the model gives us)
	softEdge: 4 // blur on the mask's edge, in pixels
});

// Put everything back to its starting values when the page opens again
export const resetSegState = () => {
	segState.camera = '';
	segState.model = '';
	segState.paused = false;
	segState.userPaused = false;
	segState.personCoverage = 0;
	segState.drawRate = 0;
	segState.detectionRate = 0;
};
