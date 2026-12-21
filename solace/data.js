// Keep missing data distinct from an empty day or a real zero reading.
const solaceData = {
  weather: { locationLabel: "" },
  calendar: [],
  calendarReady: false,
  calendarWarning: "",
};

function getWeatherSummary() {
  const w = solaceData.weather;
  const available = Number.isFinite(w.currentTemp);
  const condition = available ? (w.condition || "") : "Weather unavailable";
  const highLow = [
    Number.isFinite(w.high) && `High ${w.high}°`,
    Number.isFinite(w.low) && `Low ${w.low}°`,
  ].filter(Boolean).join(" · ");
  const details = [
    `It's ${w.currentTemp} degrees${condition ? " and " + condition.toLowerCase() : ""}.`,
    Number.isFinite(w.high) && `The high is ${w.high} degrees.`,
    w.rainChance >= 20 && `There's a ${w.rainChance} percent chance of rain.`,
    w.aqi > 100 && `The air quality index is ${w.aqi}.`,
  ];
  return {
    ...w, available, condition,
    temperature: available ? `${w.currentTemp}°` : "—",
    highLow: available ? highLow : "",
    range: available ? [highLow, Number.isFinite(w.rainChance) && `${w.rainChance}% chance of rain`].filter(Boolean).join(" · ") : "",
    forecastPeriods: Array.isArray(w.forecastPeriods) ? w.forecastPeriods : [],
    spoken: available ? details.filter(Boolean).join(" ") : "I couldn't get the weather right now.",
  };
}

// Events carry a plain YYYY-MM-DD `date` (the Pacific calendar day they
// belong to) and a `time` string like "4:30 PM" or "All day". Comparing
// against "now" is done in those same terms rather than storing a real
// timestamp, since that's all the sync currently gives us to work with.
function pacificToday() {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Los_Angeles", year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(new Date());
  return ["year", "month", "day"].map(type => parts.find(p => p.type === type).value).join("-");
}

function parseDisplayTimeMinutes(timeStr) {
  if (!timeStr) return null;
  const m = String(timeStr).trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (!m || +m[1] < 1 || +m[1] > 12 || +m[2] > 59) return null; // "All day" and anything unrecognized never counts as past
  let hour = parseInt(m[1], 10) % 12;
  if (/pm/i.test(m[3])) hour += 12;
  return hour * 60 + parseInt(m[2], 10);
}

function nowMinutesPacific() {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Los_Angeles",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(new Date());
  const h = Number(parts.find((p) => p.type === "hour")?.value ?? "0");
  const m = Number(parts.find((p) => p.type === "minute")?.value ?? "0");
  return (h === 24 ? 0 : h) * 60 + m;
}

function isEventPast(ev) {
  const today = pacificToday();
  if (ev.date && ev.date !== today) return ev.date < today;
  const mins = parseDisplayTimeMinutes(ev.time);
  return mins != null && mins < nowMinutesPacific();
}

function remainingToday() {
  if (!solaceData.calendarReady) return [];
  const today = pacificToday();
  return solaceData.calendar.filter(ev => ev.date === today && !isEventPast(ev))
    .sort((a, b) => (parseDisplayTimeMinutes(a.time) ?? 1440) - (parseDisplayTimeMinutes(b.time) ?? 1440));
}

function getNextEvent() {
  return remainingToday().find(ev => parseDisplayTimeMinutes(ev.time) != null) || null;
}

function calendarWarning(feeds, error) {
  if (error || !Array.isArray(feeds)) return "Calendar sync unverified.";
  if (!feeds.length) return "No calendars enabled.";
  if (feeds.some(feed => feed.last_sync_error)) return "Some calendars failed to sync.";
  if (feeds.some(feed => !feed.last_synced_at)) return "Calendar sync pending.";
  return "";
}

function getCalendarSummary() {
  const events = remainingToday();
  if (!solaceData.calendarReady) return { events, spoken: "I couldn't check your calendar." };
  if (!events.length) return { events, spoken: solaceData.calendarWarning || "Nothing else is scheduled today." };
  const lines = events.slice(0, 3).map(ev => {
    const timed = parseDisplayTimeMinutes(ev.time) != null;
    const leave = parseDisplayTimeMinutes(ev.leaveBy);
    const reminder = timed && leave != null && leave >= nowMinutesPacific() ? ` Leave by ${ev.leaveBy}.` : "";
    if (timed) return `${ev.title} at ${ev.time}.${reminder}`;
    return /^all day$/i.test(ev.time) ? `All day, ${ev.title}.` : `${ev.title}.`;
  });
  if (solaceData.calendarWarning) lines.unshift(solaceData.calendarWarning);
  if (events.length > 3) lines.push(`Plus ${events.length - 3} more today.`);
  return { events, spoken: lines.join(" ") };
}

function getMorningBriefing(name) {
  const weather = getWeatherSummary();
  const calendar = getCalendarSummary();

  return [
    { stage: "greeting", text: `Good ${getDayPeriod(new Date().getHours())}, ${name}.` },
    { stage: "weather", text: weather.spoken },
    { stage: "calendar", text: calendar.spoken },
    { stage: "media", text: "Would you like some music or something to watch while you get ready?" },
  ];
}

function getDayPeriod(hour) {
  if (hour < 12) return "morning";
  if (hour < 17) return "afternoon";
  return "evening";
}

function getContextualSentence() {
  const next = getNextEvent();
  if (next) return `${next.time} · ${next.title}`;
  if (!solaceData.calendarReady) return "";
  const allDay = remainingToday();
  if (allDay.length) return [allDay[0].time, allDay[0].title].filter(Boolean).join(" · ");
  return solaceData.calendarWarning ? "" : "Nothing else scheduled today.";
}

const QUOTES = {
  morning: [
    "Your day is already unfolding. Let's make it a good one.",
    "Small steps this morning become big wins by tonight.",
    "Breathe in the calm — you've got this.",
    "Today is a blank page. Write something beautiful.",
  ],
  afternoon: [
    "You're halfway through — keep your pace gentle and steady.",
    "A pause now is not a setback. It's wisdom.",
    "The afternoon light is on your side.",
    "One thing at a time. That's always enough.",
  ],
  evening: [
    "The day did its part. Now let yourself unwind.",
    "Rest is not a reward — it's a requirement.",
    "Tomorrow will meet you when it's ready.",
    "You showed up today. That matters.",
  ],
};

function getQuoteLine() {
  const hour = new Date().getHours();
  const period = hour < 12 ? "morning" : hour < 17 ? "afternoon" : "evening";
  const pool = QUOTES[period];
  const dayIndex = new Date().getDate() % pool.length;
  return pool[dayIndex];
}

function getGlanceLine() {
  const weather = getWeatherSummary();
  return getContextualSentence() || (weather.available ? [weather.temperature, weather.condition].filter(Boolean).join(" · ") : "");
}

function getMorningCloseText(name) {
  const lines = [
    `You're set, ${name}. Go gently.`,
    `The day can wait. You've got this, ${name}.`,
    `Ready when you are, ${name}.`,
  ];
  return lines[new Date().getDate() % lines.length];
}

const DEFAULT_ROUTINE = ["Water", "Vitamins", "Pack bag"];
