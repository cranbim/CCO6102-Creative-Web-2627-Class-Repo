<script>
	import p5 from 'p5';
	import { onMount } from 'svelte';
	import { faceMeshSketch } from '#lib/sketches/faceMeshSketch.js';
	import { faceState, resetFaceState } from '#lib/faceState.svelte.js';

	let container; // the <div> the canvas goes into
	let sketch; // the running p5 instance

	// Pause when the window loses focus (you switch tab or app) and resume
	// when it comes back. The model is hard work for the computer: no point
	// running it when nobody is looking.
	// Note: clicking into the browser's developer tools also counts as losing focus.
	const handleBlur = () => {
		sketch.pause();
	};

	const handleFocus = () => {
		// Don't resume if the person pressed Pause themselves
		if (!faceState.userPaused) {
			sketch.resume();
		}
	};

	const togglePause = () => {
		faceState.userPaused = !faceState.userPaused;
		if (faceState.userPaused) {
			sketch.pause();
		} else {
			sketch.resume();
		}
	};

	onMount(() => {
		resetFaceState();
		sketch = new p5(faceMeshSketch, container);

		window.addEventListener('blur', handleBlur);
		window.addEventListener('focus', handleFocus);

		// The function returned from onMount runs when we leave this page.
		// Without it, the camera, the model and the listeners would keep running.
		return () => {
			window.removeEventListener('blur', handleBlur);
			window.removeEventListener('focus', handleFocus);
			sketch.cleanup();
		};
	});
</script>

<h1>FaceMesh bubbles</h1>
<p>Open your mouth to blow bubbles.</p>

<div class="layout">
	<div bind:this={container}></div>

	<aside>
		<h2>Status</h2>
		<p>Camera: {faceState.camera}</p>
		<p>Model: {faceState.model}</p>
		<p>Face found: {faceState.faceFound ? 'yes' : 'no'}</p>
		<p>Mouth open: {faceState.mouthOpen.toFixed(2)}</p>
		<p>Bubbles: {faceState.bubbleCount}</p>

		<h2>Controls</h2>
		<label>
			Blow bubbles above: {faceState.threshold.toFixed(2)}
			<input type="range" min="0.02" max="0.4" step="0.01" bind:value={faceState.threshold} />
		</label>
		<label>
			<input type="checkbox" bind:checked={faceState.showMesh} />
			Show face points
		</label>
		<label>
			<input type="checkbox" bind:checked={faceState.showVideo} />
			Show video
		</label>
		<button onclick={togglePause}>
			{faceState.userPaused ? 'Resume' : 'Pause'}
		</button>
		{#if faceState.paused && !faceState.userPaused}
			<p class="note">Paused because this window lost focus. Click on the page to carry on.</p>
		{/if}

		<h2>Three speeds</h2>
		<p>Drawing: {faceState.drawRate} frames a second</p>
		<p>Detection: {faceState.detectionRate} results a second</p>
		<p>This panel: 4 updates a second</p>
	</aside>
</div>

<style>
	.layout {
		display: flex;
		flex-wrap: wrap;
		gap: 1.5rem;
		align-items: flex-start;
	}

	aside {
		width: 18rem;
	}

	aside p {
		margin: 0.25rem 0;
	}

	label {
		display: block;
		margin: 0.5rem 0;
	}

	button {
		margin-top: 0.5rem;
		padding: 0.4rem 1rem;
	}

	.note {
		color: #a04000;
	}
</style>
