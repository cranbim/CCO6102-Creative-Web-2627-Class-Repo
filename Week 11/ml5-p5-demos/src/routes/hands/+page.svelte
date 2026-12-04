<script>
	import p5 from 'p5';
	import { onMount } from 'svelte';
	import { handPoseSketch } from '#lib/sketches/handPoseSketch.js';
	import { handState, resetHandState } from '#lib/handState.svelte.js';

	let container;
	let sketch;

	// Pause when the window loses focus, resume when it comes back
	// (unless the person pressed Pause themselves)
	const handleBlur = () => {
		sketch.pause();
	};

	const handleFocus = () => {
		if (!handState.userPaused) {
			sketch.resume();
		}
	};

	const togglePause = () => {
		handState.userPaused = !handState.userPaused;
		if (handState.userPaused) {
			sketch.pause();
		} else {
			sketch.resume();
		}
	};

	const clearPainting = () => {
		sketch.clearPainting();
	};

	onMount(() => {
		resetHandState();
		sketch = new p5(handPoseSketch, container);

		window.addEventListener('blur', handleBlur);
		window.addEventListener('focus', handleFocus);

		// Runs when we leave this page: stop everything and switch the camera off
		return () => {
			window.removeEventListener('blur', handleBlur);
			window.removeEventListener('focus', handleFocus);
			sketch.cleanup();
		};
	});
</script>

<h1>Pinch to paint</h1>
<p>Pinch your thumb and index finger together to paint. Each hand has its own colour.</p>

<div class="layout">
	<div bind:this={container}></div>

	<aside>
		<h2>Status</h2>
		<p>Camera: {handState.camera}</p>
		<p>Model: {handState.model}</p>
		<p>Hands found: {handState.handCount}</p>
		<p>Pinch (first hand): {handState.pinch.toFixed(2)}</p>
		<p>Painting: {handState.painting ? 'yes' : 'no'}</p>

		<h2>Controls</h2>
		<label>
			Paint when pinch is below: {handState.pinchThreshold.toFixed(2)}
			<input type="range" min="0.05" max="1" step="0.05" bind:value={handState.pinchThreshold} />
		</label>
		<label>
			<input type="checkbox" bind:checked={handState.showPoints} />
			Show hand points
		</label>
		<label>
			<input type="checkbox" bind:checked={handState.showVideo} />
			Show video
		</label>
		<button onclick={clearPainting}>Clear painting</button>
		<button onclick={togglePause}>
			{handState.userPaused ? 'Resume' : 'Pause'}
		</button>
		{#if handState.paused && !handState.userPaused}
			<p class="note">Paused because this window lost focus. Click on the page to carry on.</p>
		{/if}

		<h2>Three speeds</h2>
		<p>Drawing: {handState.drawRate} frames a second</p>
		<p>Detection: {handState.detectionRate} results a second</p>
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
