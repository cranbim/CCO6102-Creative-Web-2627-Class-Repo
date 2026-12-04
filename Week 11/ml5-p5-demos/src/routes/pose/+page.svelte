<script>
	import p5 from 'p5';
	import { onMount } from 'svelte';
	import { bodyPoseSketch } from '#lib/sketches/bodyPoseSketch.js';
	import { poseState, resetPoseState } from '#lib/poseState.svelte.js';

	let container;
	let sketch;

	// Pause when the window loses focus, resume when it comes back
	// (unless the person pressed Pause themselves)
	const handleBlur = () => {
		sketch.pause();
	};

	const handleFocus = () => {
		if (!poseState.userPaused) {
			sketch.resume();
		}
	};

	const togglePause = () => {
		poseState.userPaused = !poseState.userPaused;
		if (poseState.userPaused) {
			sketch.pause();
		} else {
			sketch.resume();
		}
	};

	onMount(() => {
		resetPoseState();
		sketch = new p5(bodyPoseSketch, container);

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

<h1>Hands up!</h1>
<p>
	Your wrists leave sparkle trails. Raise both hands above your head for a confetti burst. Stand
	back so the camera can see your upper body.
</p>

<div class="layout">
	<div bind:this={container}></div>

	<aside>
		<h2>Status</h2>
		<p>Camera: {poseState.camera}</p>
		<p>Model: {poseState.model}</p>
		<p>People found: {poseState.poseCount}</p>
		<p>Hands up: {poseState.handsUp ? 'yes' : 'no'}</p>
		<p>Cheers: {poseState.cheers}</p>

		<h2>Controls</h2>
		<label>
			Trust points with confidence above: {poseState.minConfidence.toFixed(2)}
			<input type="range" min="0" max="1" step="0.05" bind:value={poseState.minConfidence} />
		</label>
		<label>
			<input type="checkbox" bind:checked={poseState.showSkeleton} />
			Show skeleton
		</label>
		<label>
			<input type="checkbox" bind:checked={poseState.showVideo} />
			Show video
		</label>
		<button onclick={togglePause}>
			{poseState.userPaused ? 'Resume' : 'Pause'}
		</button>
		{#if poseState.paused && !poseState.userPaused}
			<p class="note">Paused because this window lost focus. Click on the page to carry on.</p>
		{/if}

		<h2>Three speeds</h2>
		<p>Drawing: {poseState.drawRate} frames a second</p>
		<p>Detection: {poseState.detectionRate} results a second</p>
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
