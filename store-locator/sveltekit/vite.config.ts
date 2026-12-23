import adapter from '@sveltejs/adapter-auto';
import { sveltekit } from '@sveltejs/kit/vite';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';
import { defineConfig } from 'vite';

export default defineConfig({
	plugins: [
		sveltekit({
			adapter: adapter(),
			preprocess: vitePreprocess()
		})
	],
	resolve: {
		alias: {
			$lib: decodeURIComponent(new URL('./src/lib', import.meta.url).pathname)
		}
	},
	server: {
		host: '127.0.0.1'
	},
	preview: {
		host: '127.0.0.1'
	}
});
