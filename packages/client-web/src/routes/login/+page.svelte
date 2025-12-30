<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/stores';
	import { auth } from '$lib/stores/auth.js';
	import { onMount } from 'svelte';

	let email = $state('');
	let password = $state('');

	// Get return URL from query params
	let returnUrl = $derived($page.url.searchParams.get('returnUrl') || '/lobbies');

	// Redirect if already authenticated
	onMount(() => {
		if (auth.isAuthenticated) {
			goto(returnUrl);
		}
	});

	// Form validation
	let isEmailValid = $derived(email.includes('@') && email.length >= 5);
	let isPasswordValid = $derived(password.length >= 8);
	let isFormValid = $derived(isEmailValid && isPasswordValid);

	async function handleLogin(e: Event) {
		e.preventDefault();

		if (!isFormValid) return;

		const success = await auth.login({ email, password });

		if (success) {
			goto(returnUrl);
		}
	}
</script>

<svelte:head>
	<title>Login - Risk Legacy</title>
</svelte:head>

<div class="flex items-center justify-center min-h-[calc(100vh-8rem)] px-4">
	<div class="card p-8 w-full max-w-md">
		<h1 class="heading-display text-3xl text-center text-risk-gold-400 mb-8">Login</h1>

		<form onsubmit={handleLogin} class="space-y-6">
			{#if auth.error}
				<div class="bg-risk-red-900/50 border border-risk-red-600 text-risk-red-200 px-4 py-3 rounded-lg">
					{auth.error}
					<button
						type="button"
						class="float-right text-risk-red-300 hover:text-risk-red-100"
						onclick={() => auth.clearError()}
					>
						✕
					</button>
				</div>
			{/if}

			<div>
				<label for="email" class="block text-sm font-medium text-gray-300 mb-2">Email</label>
				<input
					type="email"
					id="email"
					bind:value={email}
					class="input-field w-full"
					placeholder="general@risk.com"
					required
				/>
			</div>

			<div>
				<label for="password" class="block text-sm font-medium text-gray-300 mb-2">Password</label>
				<input
					type="password"
					id="password"
					bind:value={password}
					class="input-field w-full"
					placeholder="••••••••"
					required
				/>
			</div>

			<button type="submit" class="btn-primary w-full" disabled={auth.isLoading || !isFormValid}>
				{auth.isLoading ? 'Logging in...' : 'Login'}
			</button>

			{#if !isFormValid && (email || password)}
				<div class="text-sm text-gray-500">
					{#if !isEmailValid && email}
						<p>• Please enter a valid email address</p>
					{/if}
					{#if !isPasswordValid && password}
						<p>• Password must be at least 8 characters</p>
					{/if}
				</div>
			{/if}
		</form>

		<p class="text-center text-gray-400 mt-6">
			Don't have an account?
			<a href="/register" class="text-risk-blue-400 hover:text-risk-blue-300"> Register </a>
		</p>
	</div>
</div>
