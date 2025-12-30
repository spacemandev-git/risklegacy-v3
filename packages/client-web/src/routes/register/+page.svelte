<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/stores';
	import { auth } from '$lib/stores/auth.js';
	import { onMount } from 'svelte';

	let email = $state('');
	let username = $state('');
	let password = $state('');
	let confirmPassword = $state('');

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
	let isUsernameValid = $derived(username.length >= 3 && username.length <= 20 && /^[a-zA-Z0-9_]+$/.test(username));
	let isPasswordValid = $derived(password.length >= 8);
	let isPasswordMatch = $derived(password === confirmPassword && confirmPassword.length > 0);
	let isFormValid = $derived(isEmailValid && isUsernameValid && isPasswordValid && isPasswordMatch);

	async function handleRegister(e: Event) {
		e.preventDefault();

		if (!isFormValid) return;

		const success = await auth.register({ email, username, password });

		if (success) {
			goto(returnUrl);
		}
	}
</script>

<svelte:head>
	<title>Register - Risk Legacy</title>
</svelte:head>

<div class="flex items-center justify-center min-h-[calc(100vh-8rem)] px-4">
	<div class="card p-8 w-full max-w-md">
		<h1 class="heading-display text-3xl text-center text-risk-gold-400 mb-8">Register</h1>

		<form onsubmit={handleRegister} class="space-y-6">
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
				<label for="username" class="block text-sm font-medium text-gray-300 mb-2">Username</label>
				<input
					type="text"
					id="username"
					bind:value={username}
					class="input-field w-full"
					placeholder="GeneralPatton"
					required
					minlength="3"
					maxlength="20"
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
					minlength="8"
				/>
			</div>

			<div>
				<label for="confirmPassword" class="block text-sm font-medium text-gray-300 mb-2"
					>Confirm Password</label
				>
				<input
					type="password"
					id="confirmPassword"
					bind:value={confirmPassword}
					class="input-field w-full"
					placeholder="••••••••"
					required
				/>
			</div>

			<button type="submit" class="btn-primary w-full" disabled={auth.isLoading || !isFormValid}>
				{auth.isLoading ? 'Creating account...' : 'Register'}
			</button>

			{#if (email || username || password || confirmPassword) && !isFormValid}
				<div class="text-sm text-gray-500 space-y-1">
					{#if !isEmailValid && email}
						<p>• Please enter a valid email address</p>
					{/if}
					{#if !isUsernameValid && username}
						<p>• Username must be 3-20 characters (letters, numbers, underscore only)</p>
					{/if}
					{#if !isPasswordValid && password}
						<p>• Password must be at least 8 characters</p>
					{/if}
					{#if !isPasswordMatch && confirmPassword}
						<p>• Passwords do not match</p>
					{/if}
				</div>
			{/if}
		</form>

		<p class="text-center text-gray-400 mt-6">
			Already have an account?
			<a href="/login" class="text-risk-blue-400 hover:text-risk-blue-300"> Login </a>
		</p>
	</div>
</div>
