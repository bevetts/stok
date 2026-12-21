const {test} = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const path = require("node:path");
const read = name => fs.readFileSync(path.resolve(__dirname, "..", name), "utf8");
const data = read("data.js");
function at(instant = "2026-12-21T16:10:00Z") {
  class Clock extends Date {
    constructor(...args) { super(...(args.length ? args : [instant])); }
  }
  const context = vm.createContext({Date: Clock});
  vm.runInContext(data, context);
  return code => vm.runInContext(code, context);
}
test("a failed load never invents appointments, free time or temperatures", () => {
  const run = at();
  const text = run('JSON.stringify(getMorningBriefing("C"))');
  assert.doesNotMatch(text, /appointment|practice|light day|64 degrees|Nothing else/);
  assert.match(text, /couldn't check/);
  assert.match(text, /couldn't get/);
  assert.match(run('solaceData.calendarReady = true; getCalendarSummary().spoken'), /Nothing else/);
});
test("today in Pacific time stays correct even after UTC midnight", () => {
  const run = at("2026-12-22T02:10:00Z");
  assert.equal(run("pacificToday()"), "2026-12-21");
  run(`solaceData.calendarReady = true; solaceData.calendar = [
    {date:"2026-12-22", title:"Tomorrow", time:"8:00 AM", leaveBy:"7:00 AM"},
    {date:"2026-12-21", title:"Previous", time:"5:30 PM"},
    {date:"2026-12-21", title:"Birthday", time:"All day"}
  ]`);
  assert.equal(run("getNextEvent()"), null);
  assert.equal(run("getCalendarSummary().spoken"), "All day, Birthday.");
});
test("choose nearest timed event and never read past leave times", () => {
  const run = at();
  run(`solaceData.calendarReady = true; solaceData.calendar = [
    {date:"2026-12-21",title:"Lunch", time:"12:10 PM"},
    {date:"2026-12-21",title:"Class", time:"8:30 AM", leaveBy:"8:00 AM"}
  ]`);
  assert.equal(run("getNextEvent().title"), "Class");
  assert.doesNotMatch(run("getCalendarSummary().spoken"), /Leave by/);
  assert.equal(run('parseDisplayTimeMinutes("12:00 AM")'), 0);
  assert.equal(run('parseDisplayTimeMinutes("12:00 PM")'), 720);
  assert.equal(run('parseDisplayTimeMinutes("13:90 PM")'), null);
});
test("zero temperatures and incomplete forecasts are safe to read", () => {
  const run = at();
  run('solaceData.weather = {currentTemp:0, condition:null, rainChance:0, aqi:120}');
  assert.equal(run("getWeatherSummary().temperature"), "0°");
  assert.equal(run("getWeatherSummary().range"), "0% chance of rain");
  assert.doesNotMatch(run("getWeatherSummary().spoken"), /undefined|null/);
});

test("failed and pending feed sync never announce a free day", () => {
  const run = at();
  run('solaceData.calendarReady = true');
  for (const feeds of [[], [{last_sync_error:"timeout"}], [{last_synced_at:null}]]) {
    run(`solaceData.calendarWarning = calendarWarning(${JSON.stringify(feeds)})`);
    assert.doesNotMatch(run("getCalendarSummary().spoken"), /nothing|free/i);
    assert.equal(run("getContextualSentence()"), "");
  }
  assert.equal(run('calendarWarning([{last_synced_at:"2026-12-21T16:00:00Z"}])'), "");
});

test("spoken highlights are brief but the full agenda stays intact", () => {
  const run = at();
  run(`solaceData.calendarReady = true;
    solaceData.calendar = [1,2,3,4,5].map(n => ({
      date:pacificToday(), title:"Meeting "+n, time:n+":00 PM"
    }));`);
  assert.equal(run("getCalendarSummary().events.length"), 5);
  const summary = run("getCalendarSummary().spoken");
  assert.match(summary, /Plus 2 more/);
  assert.doesNotMatch(summary, /Meeting 4/);
});

test("Pacific spring and fall time changes keep events on the right day", () => {
  for (const [timestamp, day, minutes] of [
    ["2026-03-08T10:05:00Z", "2026-03-08", 185],
    ["2026-11-01T09:05:00Z", "2026-11-01", 65],
    ["2026-12-22T08:00:00Z", "2026-12-22", 0]
  ]) {
    const run = at(timestamp);
    assert.equal(run("pacificToday()"), day);
    assert.equal(run("nowMinutesPacific()"), minutes);
  }
});
