<script lang="ts">
	import type { Snippet } from 'svelte';

	let { children }: { children: Snippet } = $props();
</script>

{@render children()}

<style>
	:global(html),
	:global(body) {
		height: 100%;
		margin: 0;
		padding: 0;
		overflow: hidden;
		font-family:
			Inter,
			-apple-system,
			BlinkMacSystemFont,
			'Segoe UI',
			Roboto,
			Helvetica,
			Arial,
			sans-serif;
		background: #f8fafc;
		color: #0f172a;
		-webkit-font-smoothing: antialiased;
	}

	@media (max-width: 959px) {
		:global(html),
		:global(body) {
			height: auto;
			overflow-y: auto;
		}
	}
</style>
