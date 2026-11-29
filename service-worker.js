const CACHE_PREFIX = "schoolar-static-";
const CACHE_NAME = CACHE_PREFIX + "v8";
const OFFLINE_PAGE = "/offline";
const APP_PAGES = [
    "/", "/login", "/register", "/forgot-password", "/admin/sign-in",
    "/admin", "/admin/scholarships", "/dashboard", "/profile", "/search",
    "/nearby", "/saved", "/notifications", "/settings", "/scholarships/1",
    "/eligibility/1"
];
const PUBLIC_ASSETS = new Set([
    "/SCHOOlar/css/auth.css",
    "/SCHOOlar/images/logo.png",
    "/SCHOOlar/images/schoolar-icon-192.png",
    "/SCHOOlar/images/schoolar-icon-512.png",
    "/SCHOOlar/images/schoolar-maskable-512.png",
    "/SCHOOlar/images/schoolar-touch-180.png"
]);
const PUBLIC_ASSET_ROOTS = [
    "/SCHOOlar/css/",
    "/SCHOOlar/javascript/",
    "/SCHOOlar/icons/",
    "/SCHOOlar/images/"
];

self.addEventListener("install", event => {
    const precache = [OFFLINE_PAGE, ...APP_PAGES, ...PUBLIC_ASSETS].map(path => new Request(path, {
        cache: "reload",
        credentials: "omit",
        redirect: "error"
    }));
    event.waitUntil(caches.open(CACHE_NAME)
        .then(cache => cache.addAll(precache))
        .then(() => self.skipWaiting()));
});

self.addEventListener("activate", event => {
    event.waitUntil((async () => {
        const keys = await caches.keys();
        await Promise.all(keys.filter(key => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
            .map(key => caches.delete(key)));
        await self.clients.claim();
    })());
});

function appPageKey(url) {
    if (url.search) return null;
    const path = url.pathname.replace(/\/$/, "") || "/";
    if (APP_PAGES.includes(path)) return path;
    if (/^\/(?:scholarships|eligibility)\/\d+$/.test(path)) {
        return path.startsWith("/scholarships/") ? "/scholarships/1" : "/eligibility/1";
    }
    return null;
}

async function refreshPage(request, key, cache) {
    const response = await fetch(request, { cache: "no-store" });
    if (response.ok && (response.headers.get("content-type") || "").includes("text/html")) {
        await cache.put(key, response.clone());
    }
    return response;
}

async function loadPage(request, key, event) {
    const cache = await caches.open(CACHE_NAME);
    if (key) {
        const cached = await cache.match(key);
        if (cached) {
            event.waitUntil(refreshPage(request, key, cache).catch(() => {}));
            return cached;
        }
        try {
            return await refreshPage(request, key, cache);
        } catch {
            return (await cache.match(OFFLINE_PAGE)) || Response.error();
        }
    }

    try {
        return await fetch(request, { cache: "no-store" });
    } catch {
        return (await cache.match(OFFLINE_PAGE)) || Response.error();
    }
}

async function loadPublicAsset(request, path, event) {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(request);
    if (cached) {
        event.waitUntil(fetch(request).then(response => {
            if (response.ok) return cache.put(request, response.clone());
        }).catch(() => {}));
        return cached;
    }

    try {
        const response = await fetch(request);
        if (response.ok) await cache.put(request, response.clone());
        return response;
    } catch {
        return (await cache.match(path)) || Response.error();
    }
}

self.addEventListener("fetch", event => {
    const { request } = event;
    const url = new URL(request.url);
    if (request.method !== "GET" || url.origin !== self.location.origin ||
        url.pathname.startsWith("/SCHOOlar/api/")) return;

    if (request.mode === "navigate") {
        event.respondWith(loadPage(request, appPageKey(url), event));
    } else if ((request.destination === "style" || request.destination === "script" ||
        request.destination === "image") && (PUBLIC_ASSETS.has(url.pathname) ||
        PUBLIC_ASSET_ROOTS.some(root => url.pathname.startsWith(root)))) {
        event.respondWith(loadPublicAsset(request, url.pathname, event));
    }
});
