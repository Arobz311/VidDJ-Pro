const UPSTREAM = "https://songfinder.dev";
const ALLOWED_ORIGIN = "https://arobz311.github.io";
const ALLOWED_PATHS = new Set([
  "/api/music/recognize",
  "/api/track/search",
  "/api/track/detail"
]);

function cors(origin) {
  return {
    "Access-Control-Allow-Origin": origin === ALLOWED_ORIGIN ? origin : "*",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Accept, X-SongFinder-Client",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin"
  };
}

export default {
  async fetch(request) {
    const incoming = new URL(request.url);
    const path = incoming.pathname;
    const origin = request.headers.get("Origin") || "";

    if (path === "/health" && request.method === "GET") {
      return Response.json({
        ok: true,
        service: "VidDJ Pro Song Finder proxy",
        upstream: UPSTREAM,
        deployed: true
      }, { headers: cors(origin) });
    }

    if (origin !== ALLOWED_ORIGIN) {
      return new Response("Origin not allowed", { status: 403, headers: cors(origin) });
    }
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: cors(origin) });
    }
    if (!ALLOWED_PATHS.has(path)) {
      return new Response("Endpoint not allowed", { status: 404, headers: cors(origin) });
    }
    if (!["GET", "POST"].includes(request.method)) {
      return new Response("Method not allowed", { status: 405, headers: cors(origin) });
    }
    if ((path === "/api/music/recognize") !== (request.method === "POST")) {
      return new Response("Method not allowed for endpoint", { status: 405, headers: cors(origin) });
    }

    const target = new URL(UPSTREAM + path);
    if (request.method === "GET") {
      for (const [key, value] of incoming.searchParams) target.searchParams.append(key, value);
    }

    const headers = new Headers({
      "Accept": "application/json",
      "X-SongFinder-Client": "cli"
    });
    let body;
    if (request.method === "POST") {
      const contentType = request.headers.get("Content-Type") || "";
      if (!contentType.toLowerCase().includes("multipart/form-data")) {
        return new Response("Expected multipart form data", { status: 400, headers: cors(origin) });
      }
      body = await request.arrayBuffer();
      headers.set("Content-Type", contentType);
    }

    try {
      const upstream = await fetch(target.toString(), {
        method: request.method,
        headers,
        body
      });
      const responseHeaders = new Headers(cors(origin));
      responseHeaders.set("Content-Type", upstream.headers.get("Content-Type") || "application/json");
      responseHeaders.set("Cache-Control", "no-store");
      responseHeaders.set("X-Proxy-Upstream-Status", String(upstream.status));
      return new Response(upstream.body, { status: upstream.status, headers: responseHeaders });
    } catch (error) {
      return Response.json({
        code: 1,
        message: "Song Finder upstream unavailable",
        detail: error instanceof Error ? error.message : String(error)
      }, { status: 502, headers: cors(origin) });
    }
  }
};
