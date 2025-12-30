<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/stores';
	import { onMount } from 'svelte';
	import { auth } from '$lib/stores/auth.js';
	import type { Snippet } from 'svelte';

	interface Props {
		/**
		 * Content to render when authenticated
		 */
		children: Snippet;

		/**
		 * Redirect URL when not authenticated
		 */
		redirectTo?: string;

		/**
		 * Show loading indicator while checking auth
		 */
		showLoading?: boolean;

		/**
		 * Custom loading component (as a snippet)
		 */
		loading?: Snippet;
	}

	let {
		children,
		redirectTo = '/login',
		showLoading = true,
		loading
	}: Props = $props();

	let isChecking = $state(true);

	onMount(() => {
		// Initialize auth from stored token
		auth.initialize().then(() => {
			isChecking = false;

			// Redirect if not authenticated
			if (!auth.isAuthenticated) {
				const returnUrl = encodeURIComponent($page.url.pathname);
				goto(`${redirectTo}?returnUrl=${returnUrl}`);
			}
		});
	});

	// Watch for auth changes
	$effect(() => {
		if (!isChecking && !auth.isAuthenticated) {
			const returnUrl = encodeURIComponent($page.url.pathname);
			goto(`${redirectTo}?returnUrl=${returnUrl}`);
		}
	});
</script>

{#if isChecking || auth.isLoading}
	{#if loading}
		{@render loading()}
	{:else if showLoading}
		<div class="flex items-center justify-center min-h-[60vh]">
			<div class="text-center">
				<div
					class="w-12 h-12 border-4 border-risk-blue-500 border-t-transparent rounded-full animate-spin mx-auto mb-4"
				></div>
				<p class="text-gray-400">Checking authentication...</p>
			</div>
		</div>
	{/if}
{:else if auth.isAuthenticated}
	{@render children()}
{/if}
