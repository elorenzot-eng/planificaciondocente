const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { stripTypeScriptTypes } = require("node:module");
const read = (name) => fs.readFileSync(path.join(__dirname, "..", name), "utf8");

test("Individual home always offers plan management regardless of remaining IA", () => {
  const source = read("app/educantay-client.tsx");
  const home = source.slice(source.indexOf("function IndividualHome("), source.indexOf("function IndividualHome(") + 12000);
  assert.match(home, /\{d\?\.profile&&<button onClick=\{\(\)=>setTab\("Mi cuenta y suscripción"\)\}>\{nativeApp\?"Ver mi suscripción →":d\.profile\.subscriptionStatus==="TRIAL"\?"Activar mi plan →":d\.profile\.subscriptionStatus==="ACTIVE"\?"Renovar mi plan →"/);
  const profile = source.slice(source.indexOf("function IndividualProfile("), source.indexOf("function TeacherPortfolio("));
  assert.match(profile, /const canPay=\["TRIAL","ACTIVE","PAST_DUE","CANCELED"\]\.includes\(p\?\.subscriptionStatus\)/);
  assert.match(profile, /\{canPay&&!nativeApp&&<div className="renewalBox">/);
  assert.match(profile, /onClick=\{pay\} disabled=\{paying\}/);
  assert.match(profile, /sin agotar la prueba gratuita/);
  assert.match(profile, /los créditos restantes no se acumulan/);
});

function harness(user, session = { id: "u" }) {
  const code = stripTypeScriptTypes(read("app/api/flow-checkout/route.ts").replace(/^import .*;\n/gm, "").replace(/^export /gm, ""), { mode: "transform" });
  const calls = { orders: [], requests: [] };
  const prisma = {
    user: { findUnique: async () => user },
    subscriptionPayment: {
      create: async ({ data }) => { calls.orders.push(data); },
      update: async () => {},
    },
  };
  const fetch = async (url, options) => {
    calls.requests.push({ url, body: options.body });
    return Response.json({ url: "https://flow.example.invalid/pay", token: "test-token" });
  };
  const post = new Function("NextResponse", "crypto", "getSession", "prisma", "isEducAntayAndroidUserAgent", "fetch", "process", code + "\nreturn POST;")(
    { json: (data, options) => Response.json(data, options) }, crypto, async () => session, prisma,
    ua => /EducAntayAndroid\//i.test(ua || ""), fetch, { env: { FLOW_API_KEY: "test", FLOW_SECRET_KEY: "test", FLOW_API_URL: "https://flow.example.invalid/api" } }
  );
  return { calls, post: (ua = "Mozilla/5.0") => post(new Request("https://educantay.invalid/api/flow-checkout", { method: "POST", headers: { "user-agent": ua } })) };
}
test("Flow checkout permits activation and renewal with full, partial or exhausted IA balances without changing quota before payment", async () => {
  for (const status of ["TRIAL", "ACTIVE", "PAST_DUE", "CANCELED"]) {
    const limit = status === "TRIAL" ? 5 : 60;
    for (const used of [0, 2, limit]) {
      const user = { id: "u", email: "test@example.invalid", active: true, accountType: "INDIVIDUAL", subscriptionStatus: status, monthlyAiLimit: limit, monthlyAiUsed: used };
      const { post, calls } = harness(user);
      const result = await post();
      assert.equal(result.status, 200, status + " / " + used);
      assert.equal((await result.json()).checkoutUrl, "https://flow.example.invalid/pay?token=test-token");
      assert.equal(calls.orders.length, 1);
      assert.equal(calls.orders[0].amount, 9990);
      assert.equal(calls.requests[0].body.get("amount"), "9990");
      assert.equal(user.monthlyAiUsed, used);
      assert.equal(user.subscriptionStatus, status);
    }
  }
});
test("Checkout still rejects unauthenticated, inactive, institutional and native Android requests", async () => {
  const user = { id: "u", email: "test@example.invalid", active: true, accountType: "INDIVIDUAL" };
  for (const [h, ua, status] of [
    [harness(user, null), undefined, 401],
    [harness({ ...user, active: false }), undefined, 403],
    [harness({ ...user, accountType: "INSTITUTIONAL" }), undefined, 403],
    [harness(user), "EducAntayAndroid/1.0.1", 403],
  ]) {
    assert.equal((await h.post(ua)).status, status);
    assert.equal(h.calls.orders.length, 0);
  }
});
