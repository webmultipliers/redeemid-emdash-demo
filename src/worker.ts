import handler, { createScheduledHandler, PluginBridge } from "@emdash-cms/cloudflare/worker";

export { PluginBridge };

const fetchHandler = handler.fetch;
if (!fetchHandler) throw new Error("The EmDash Worker handler is missing fetch().");

/** Is the path under /_emdash, however it is percent-encoded? A path that won't decode counts as yes. */
function underEmDash(path: string): boolean {
	let p = path;
	for (let pass = 0; pass < 8; pass++) {
		let next: string;
		try {
			next = decodeURIComponent(p);
		} catch {
			return true;
		}
		if (next === p) break;
		p = next;
	}
	p = p.toLowerCase();
	return p === "/_emdash" || p.startsWith("/_emdash/");
}

export default {
	...handler,
	async fetch(request, env, ctx) {
		const response = await fetchHandler(request, env, ctx);
		if (!response.headers.get("Content-Type")?.includes("text/html")) return response;
		// EmDash's admin, API and sign-in pages keep their headers, so no other site can frame them.
		if (underEmDash(new URL(request.url).pathname)) return response;
		const headers = new Headers(response.headers);
		headers.delete("X-Frame-Options");
		headers.delete("Content-Security-Policy");
		return new Response(response.body, {
			status: response.status,
			statusText: response.statusText,
			headers,
		});
	},
	scheduled: createScheduledHandler(),
} satisfies ExportedHandler<Env>;
