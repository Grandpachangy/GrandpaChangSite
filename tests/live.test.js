const test = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");

for (const itzon of [true, false, null]) {
  for (const twitch of [true, false, null]) {
    test(`ITZon ${itzon}, Twitch ${twitch}`, async () => {
      const module = {};
      const deps = {
        "./_twitch": {
          CHANNEL_LOGIN: "grandpachang",
          twitchFetch: async () => {
            if (twitch === null) throw Error("unavailable");
            return { data: twitch ? [{ title: "Test", thumbnail_url: "/poster" }] : [] };
          }
        },
        "./_img": { proxiedImage: url => url }
      };
      vm.runInNewContext(fs.readFileSync("api/live.js", "utf8"), {
        module, require: name => deps[name], AbortSignal, console: { error() {} },
        fetch: async () => ({ ok: true, json: async () => ({ live: itzon }) })
      });
      let status, body;
      await module.exports({}, {
        setHeader() {}, status(code) { status = code; return this; },
        json(data) { body = data; }
      });
      if (itzon === null && twitch === null) return assert.equal(status, 500);
      assert.equal(status, 200);
      assert.equal(body.sources.itzon, itzon);
      assert.equal(body.sources.twitch, twitch);
      assert.equal(body.live, Boolean(itzon || twitch));
    });
  }
}
