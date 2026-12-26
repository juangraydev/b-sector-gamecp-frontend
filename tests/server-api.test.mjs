import assert from "node:assert/strict";
import { createServer } from "node:http";
import { after, before, test } from "node:test";
import next from "next";

const responses = {
  "/server/banned-users": { banned_users: [] },
  "/server/status": {
    last_updated: "2026-11-29T14:06:57", source_file: "ServerDisplay.ini",
    users: null, races: { bellato: 6, cora: 0, accretia: 2, total: 8 },
    close: null, abnormal: null, accept: null, main_fps: null, send_fps: null,
  },
  "/server/wealth": { gold: [], dalant: [], totals: { gold: 0, dalant: 0 } },
};

let desktopCalls = 0;
let desktopFailure = false;
let forwardedAuthorization;
let accessCalls = 0;
let accessRequest;
let adminCalls = 0;
let adminRequest;
let backend;
let frontend;
let app;
let base;

async function listen(server) {
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  return `http://127.0.0.1:${server.address().port}`;
}

async function close(server) {
  await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
}

before(async () => {
  backend = createServer(async (request, response) => {
    response.setHeader("Content-Type", "application/json");
    const token = request.headers.authorization;
    const path = new URL(request.url, "http://localhost").pathname;
    if (path === "/access/me") {
      response.statusCode = token === "Bearer valid-session" ? 200 : token === "Bearer unavailable" ? 503 : 401;
      response.end(JSON.stringify({ username: "Owner", role: 2, pages: ["/admin/management"] }));
      return;
    }
    if (path === "/access/management" || path === "/access/admins") {
      accessCalls++;
      let body = "";
      for await (const chunk of request) body += chunk;
      accessRequest = { path, method: request.method, token, body: body ? JSON.parse(body) : undefined };
      response.statusCode = token === "Bearer valid-session" ? 200 : 403;
      response.end(JSON.stringify({ message: "ok" }));
      return;
    }
    if (path.startsWith("/admin/")) {
      adminCalls++;
      let body = "";
      for await (const chunk of request) body += chunk;
      adminRequest = { url: request.url, method: request.method, token, body: body ? JSON.parse(body) : undefined };
      response.setHeader("X-GameCP-Audit-Warning", "Audit logging unavailable");
      response.end(JSON.stringify({ message: "ok" }));
      return;
    }
    desktopCalls++;
    forwardedAuthorization = token;
    if (desktopFailure) {
      response.statusCode = 503;
      response.end(JSON.stringify({ error: "internal detail" }));
    } else {
      response.statusCode = token === "Bearer valid-session" ? 200 : 401;
      response.end(JSON.stringify(responses[path] ?? {}));
    }
  });
  process.env.API_URL = await listen(backend);
  app = next({ dev: false, hostname: "127.0.0.1", port: 0 });
  await app.prepare();
  frontend = createServer(app.getRequestHandler());
  base = await listen(frontend);
});

after(async () => {
  if (frontend) await close(frontend);
  if (app) await app.close();
  if (backend) await close(backend);
});

test("valid sessions can read only the three server endpoints", async () => {
  for (const resource of ["banned-users", "status", "wealth"]) {
    const response = await fetch(`${base}/api/server/${resource}`, { headers: { Cookie: "bsector_session=valid-session" } });
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("cache-control"), "no-store");
    assert.deepEqual(await response.json(), responses[`/server/${resource}`]);
    assert.equal(forwardedAuthorization, "Bearer valid-session");
  }
  const calls = desktopCalls;
  const unknown = await fetch(`${base}/api/server/other`, { headers: { Cookie: "bsector_session=valid-session" } });
  assert.equal(unknown.status, 404);
  assert.equal(desktopCalls, calls);
});

test("missing, invalid, and unverifiable sessions cannot reach the desktop API", async () => {
  const calls = desktopCalls;
  for (const [cookie, expected] of [["", 401], ["bsector_session=invalid", 401], ["bsector_session=unavailable", 503]]) {
    const response = await fetch(`${base}/api/server/status`, { headers: { Cookie: cookie } });
    assert.equal(response.status, expected);
  }
  assert.equal(desktopCalls, calls);
});

test("merged API failures are reported without exposing internal details", async () => {
  desktopFailure = true;
  try {
    const response = await fetch(`${base}/api/server/status`, { headers: { Cookie: "bsector_session=valid-session" } });
    assert.equal(response.status, 503);
    assert.deepEqual(await response.json(), { detail: "Server data is unavailable." });
  } finally {
    desktopFailure = false;
  }
});

test("server-data access forwards the verified session to only allowlisted endpoints", async () => {
  const calls = desktopCalls;
  const response = await fetch(`${base}/api/server/other`, { headers: { Cookie: "bsector_session=valid-session" } });
  assert.equal(response.status, 404);
  assert.equal(desktopCalls, calls);
  assert.equal(forwardedAuthorization, "Bearer valid-session");
});

test("access management proxy requires a session and same-origin writes", async () => {
  const calls = accessCalls;
  const noSession = await fetch(`${base}/api/access/management`);
  assert.equal(noSession.status, 401);
  const forbidden = await fetch(`${base}/api/access/admins`, {
    method: "POST", headers: { Cookie: "bsector_session=valid-session", Origin: "https://other.example" },
    body: JSON.stringify({ username: "Player1", pages: ["/dashboard"] }),
  });

  assert.equal(forbidden.status, 403);
  assert.equal(accessCalls, calls);
  const success = await fetch(`${base}/api/access/admins`, {
    method: "POST", headers: { Cookie: "bsector_session=valid-session", Origin: base, "Content-Type": "application/json" },
    body: JSON.stringify({ username: "Player1", pages: ["/dashboard"] }),
  });
  assert.equal(success.status, 200);
  assert.deepEqual(accessRequest, { path: "/access/admins", method: "POST", token: "Bearer valid-session", body: { username: "Player1", pages: ["/dashboard"] } });
  const updated = await fetch(`${base}/api/access/admins`, {
    method: "PUT", headers: { Cookie: "bsector_session=valid-session", Origin: base, "Content-Type": "application/json" },
    body: JSON.stringify({ username: "Player1", pages: ["/account/change-pin"] }),
  });
  assert.equal(updated.status, 200);
  assert.deepEqual(accessRequest, { path: "/access/admins", method: "PUT", token: "Bearer valid-session", body: { username: "Player1", pages: ["/account/change-pin"] } });
  const unknown = await fetch(`${base}/api/access/anything`, { headers: { Cookie: "bsector_session=valid-session" } });
  assert.equal(unknown.status, 404);
  assert.equal(accessCalls, calls + 2);
});

test("admin proxy restricts routes and forwards audit warnings", async () => {
  const calls = adminCalls;
  assert.equal((await fetch(`${base}/api/admin/give-item`)).status, 401);
  assert.equal((await fetch(`${base}/api/admin/not-allowed`, {
    headers: { Cookie: "bsector_session=valid-session" },
  })).status, 404);
  assert.equal((await fetch(`${base}/api/admin/give-item`, {
    method: "POST", headers: { Cookie: "bsector_session=valid-session", Origin: "https://other.example" },
    body: "{}",
  })).status, 403);
  assert.equal(adminCalls, calls);
  const response = await fetch(`${base}/api/admin/give-item?serial=42`, {
    method: "POST",
    headers: { Cookie: "bsector_session=valid-session", Origin: base, "Content-Type": "application/json" },
    body: JSON.stringify({ characterSerial: 42, items: [] }),
  });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("x-gamecp-audit-warning"), "Audit logging unavailable");
  assert.deepEqual(adminRequest, {
    url: "/admin/give-item?serial=42", method: "POST", token: "Bearer valid-session",
    body: { characterSerial: 42, items: [] },
  });
  assert.equal(adminCalls, calls + 1);
});
