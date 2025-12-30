/**
 * Login API endpoint
 *
 * Proxies login requests to the game server.
 */

import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { PUBLIC_API_URL } from '$env/static/public';

export const POST: RequestHandler = async ({ request }) => {
	try {
		const body = await request.json();
		const { email, password } = body;

		// Validate input
		if (!email || !password) {
			throw error(400, { message: 'Email and password are required' });
		}

		// Forward to game server
		const serverUrl = PUBLIC_API_URL || 'http://localhost:3000';
		const response = await fetch(`${serverUrl}/auth/login`, {
			method: 'POST',
			headers: {
				'Content-Type': 'application/json'
			},
			body: JSON.stringify({ email, password })
		});

		const data = await response.json();

		if (!response.ok) {
			throw error(response.status, { message: data.message || 'Login failed' });
		}

		return json(data);
	} catch (err) {
		if (err && typeof err === 'object' && 'status' in err) {
			throw err;
		}
		console.error('Login error:', err);
		throw error(500, { message: 'Internal server error' });
	}
};
