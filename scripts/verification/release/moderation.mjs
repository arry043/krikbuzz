// Disposable production Compose rehearsal with both provider credentials absent.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
const origin = process.env.CONTROL_URL;
assert(
  /^http:\/\/127\.0\.0\.1:\d+$/.test(origin) && process.env.CONTROL_PROJECT?.startsWith("kr15_"),
);
const post = (route, body, token) =>
  fetch(origin + "/api/" + route, {
    method: "POST",
    redirect: "error",
    signal: AbortSignal.timeout(10000),
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: "Bearer " + token } : {}),
    },
    body: JSON.stringify(body),
  });
const id = randomUUID();
const signup = await post("auth/signup", {
  name: "Outage test",
  email: id + "@example.test",
  password: randomUUID(),
});
assert.equal(signup.status, 201);
const { token } = await signup.json();
assert(token);
const route = "matches/demo/chat";
const res = await post(route, { text: "Great over " + id }, token);
const { code } = await res.json();
const history = await fetch(origin + "/api/" + route + "?limit=20", { redirect: "error" });
assert.equal(history.status, 200);
const { messages } = await history.json();
const published = messages.some((m) => m.text.includes(id));
console.log(
  JSON.stringify({
    utc: new Date(),
    appSha: process.env.APP_SHA,
    hub: res.headers.get("x-instance-id"),
    status: res.status,
    code,
    published,
  }),
);
assert.equal(res.status, 503);
assert.equal(code, "MODERATION_UNAVAILABLE");
assert.equal(published, false);
