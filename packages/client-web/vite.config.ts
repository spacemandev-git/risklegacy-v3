import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';

export default defineConfig({
	plugins: [sveltekit()],
	// PixiJS compatibility - ensure proper ESM handling
	optimizeDeps: {
		include: ['pixi.js']
	},
	// Environment variables
	envPrefix: 'PUBLIC_',
	server: {
		port: 5173,
		host: true
	},
	// Handle PixiJS worker imports
	worker: {
		format: 'es'
	}
});
