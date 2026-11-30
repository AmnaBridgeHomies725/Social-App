const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:3001";

export function apiAssetUrl(path?: string | null) {
	if (!path) return undefined;
	return path.startsWith("/uploads/") ? `${API_URL}${path}` : path;
}

export async function apiFetch<T>(
	path: string,
	init: RequestInit = {},
): Promise<T> {
	const response = await fetch(`${API_URL}${path}`, {
		...init,
		credentials: "include",
		headers: {
			...(init.body instanceof FormData
				? {}
				: { "Content-Type": "application/json" }),
			...init.headers,
		},
	});

	if (!response.ok) {
		const responseText = await response.text();
		let message = responseText;
		try {
			const errorBody = JSON.parse(responseText) as { message?: string };
			message = errorBody.message ?? responseText;
		} catch {}
		throw new Error(message || `API request failed: ${response.status}`);
	}

	return response.json() as Promise<T>;
}
