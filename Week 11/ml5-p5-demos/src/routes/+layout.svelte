<script>
	import favicon from '#lib/assets/favicon.svg';

	let { children } = $props();
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
</svelte:head>

<nav>
	<a href="/">ml5 + p5 demos</a>
	<a href="/facemesh">FaceMesh bubbles</a>
	<a href="/hands">Pinch to paint</a>
	<a href="/pose">Hands up!</a>
	<a href="/segment">Person and background</a>
</nav>

{@render children()}

<style>
	:global(body) {
		font-family: system-ui, sans-serif;
		margin: 0;
		padding: 1rem 1.5rem;
		background: #f4f4f4;
		color: #222;
	}

	nav {
		display: flex;
		gap: 1.5rem;
		margin-bottom: 1rem;
	}
</style>
