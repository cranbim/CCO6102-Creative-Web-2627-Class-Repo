<script>
	import { onMount } from 'svelte';
	import { createSegmentationDemo } from '#lib/segmentationDemo.js';
	import { segState, resetSegState } from '#lib/segState.svelte.js';

	let canvas; // the <canvas> on this page
	let demo; // the object returned by createSegmentationDemo()
	let imageUrls = []; // addresses made for chosen files, to tidy up when we leave

	const handleBlur = () => {
		demo.pause();
	};

	const handleFocus = () => {
		if (!segState.userPaused) {
			demo.resume();
		}
	};

	const togglePause = () => {
		segState.userPaused = !segState.userPaused;
		if (segState.userPaused) {
			demo.pause();
		} else {
			demo.resume();
		}
	};

	// Use a picture from the computer. The file is never uploaded:
	// URL.createObjectURL() gives it a temporary address that only works in this tab.
	const chooseImage = (event, which) => {
		const file = event.target.files[0];
		if (!file) {
			return;
		}
		const url = URL.createObjectURL(file);
		imageUrls.push(url);
		demo.setImage(which, url);
		if (which === 'foreground') {
			segState.foreground = 'image';
		}
	};

	onMount(() => {
		resetSegState();
		demo = createSegmentationDemo(canvas);
		demo.start('/images/rainbow-rings.jpg', '/images/night-sky.jpg');

		window.addEventListener('blur', handleBlur);
		window.addEventListener('focus', handleFocus);

		// Runs when we leave this page
		return () => {
			window.removeEventListener('blur', handleBlur);
			window.removeEventListener('focus', handleFocus);
			demo.cleanup();
			for (const url of imageUrls) {
				URL.revokeObjectURL(url); // free the memory used by chosen files
			}
		};
	});
</script>

<h1>Person and background</h1>
<p>
	The model marks which pixels are you. You are filled with one picture and the background with
	another.
</p>

<div class="layout">
	<canvas bind:this={canvas} width="640" height="480"></canvas>

	<aside>
		<h2>Status</h2>
		<p>Camera: {segState.camera}</p>
		<p>Model: {segState.model}</p>
		<p>Person fills: {segState.personCoverage}% of the picture</p>

		<h2>Controls</h2>
		<fieldset>
			<legend>Fill the person with</legend>
			<label><input type="radio" value="camera" bind:group={segState.foreground} /> Camera</label>
			<label><input type="radio" value="image" bind:group={segState.foreground} /> Image</label>
		</fieldset>
		<fieldset>
			<legend>Show</legend>
			<label><input type="radio" value="result" bind:group={segState.view} /> Result</label>
			<label><input type="radio" value="mask" bind:group={segState.view} /> Mask only</label>
		</fieldset>
		<label>
			Soft edge: {segState.softEdge}px
			<input type="range" min="0" max="12" step="1" bind:value={segState.softEdge} />
		</label>
		<label>
			Your own person image:
			<input type="file" accept="image/*" onchange={(event) => chooseImage(event, 'foreground')} />
		</label>
		<label>
			Your own background:
			<input type="file" accept="image/*" onchange={(event) => chooseImage(event, 'background')} />
		</label>
		<button onclick={togglePause}>
			{segState.userPaused ? 'Resume' : 'Pause'}
		</button>
		{#if segState.paused && !segState.userPaused}
			<p class="note">Paused because this window lost focus. Click on the page to carry on.</p>
		{/if}

		<h2>Three speeds</h2>
		<p>Drawing: {segState.drawRate} frames a second</p>
		<p>Detection: {segState.detectionRate} results a second</p>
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

	canvas {
		background: #222;
		max-width: 100%;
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

	fieldset {
		margin: 0.5rem 0;
	}

	fieldset label {
		display: inline;
		margin-right: 1rem;
	}

	button {
		margin-top: 0.5rem;
		padding: 0.4rem 1rem;
	}

	.note {
		color: #a04000;
	}
</style>
