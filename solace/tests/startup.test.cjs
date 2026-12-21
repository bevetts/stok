const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const read = file => fs.readFileSync(require("node:path").join(__dirname, "..", file), "utf8");

test("all local launch assets have the same release identifier", () => {
  const html = read("index.html");
  const versions = ["app.js","styles.css","data.js","vendor/supabase.js","heart.js"].map(file =>
    html.match(new RegExp('(?:src|href)="' + file + '[?]v=([^"]+)"'))[1]);
  assert.equal(new Set(versions).size, 1);
  assert.ok(read("app.js").includes('set("refresh", "' + versions[0] + '")'));
});

for (const stale of ["html","data"]) test("old " + stale + " triggers one refresh without touching local data", () => {
  const redirects = [], links = [];
  const location = { href: "https://example.com/stok/solace/index.html?source=home#clock", replace(url) { redirects.push(url); } };
  const context = {
    location, URL, document: {
      getElementById: id => stale === "html" && id === "briefingNext" ? null : {},
      body: {append: a => links.push(a)}, createElement: () => ({style:{}})
    }
  };
  if (stale !== "data") Object.assign(context,{remainingToday(){},calendarWarning(){}});
  vm.runInNewContext(read("app.js"), context);
  assert.equal(redirects.length,1);
  assert.match(redirects[0], /index.html\?source=home&refresh=\w+#clock/);
  location.href = redirects[0];
  vm.runInNewContext(read("app.js"), context);
  assert.equal(redirects.length,1);
  assert.match(links[0].href,/index.html\?retry=/);
});
