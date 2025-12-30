/**
 * Register API endpoint
 *
 * Proxies registration requests to the game server.
 */

import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { PUBLIC_API_URL } from '$env/static/public';

export const POST: RequestHandler = async ({ request }) => {
	try {
		const body = await request.json();
		const { email, username, password } = body;

		// Validate input
		if (!email || !username || !password) {
			throw error(400, { message: 'Email, username, and password are required' });
		}

		if (password.length < 8) {
			throw error(400, { message: 'Password must be at least 8 characters' });
		}

		if (username.length < 3 || username.length > 20) {
			throw error(400, { message: 'Username must be between 3 and 20 characters' });
		}

		if (!/^[a-zA-Z0-9_]+$/.test(username)) {
			throw error(400, { message: 'Username can only contain letters, numbers, and underscores' });
		}

		// Forward to game server
		const serverUrl = PUBLIC_API_URL || 'http://localhost:3000';
		const response = await fetch(`${serverUrl}/auth/register`, {
			method: 'POST',
			headers: {
				'Content-Type': 'application/json'
			},
			body: JSON.stringify({ email, username, password })
		});

		const data = await response.json();

		if (!response.ok) {
			throw error(response.status, { message: data.message || 'Registration failed' });
		}

		return json(data);
	} catch (err) {
		if (err && typeof err === 'object' && 'status' in err) {
			throw err;
		}
		console.error('Registration error:', err);
		throw error(500, { message: 'Internal server error' });
	}
};
