/*
 * Solace OS — app behavior
 * Vanilla JS, no build step. Talks to the DOM directly and reads
 * everything it needs to say/show through data.js's helper functions.
 * Live data comes straight from Supabase via the anon key (protected by
 * Row Level Security, not secrecy — that's the normal Supabase model).
 */

(() => {
  "use strict";

  // Old standalone windows can combine a cached document with today's scripts.
  // Reload once before binding any controls. Never clear the user's device data.
  if (!document.getElementById("briefingNext") || !document.getElementById("speechStatus") ||
      typeof remainingToday !== "function" || typeof calendarWarning !== "function") {
    const url = new URL(location.href);
    if (url.searchParams.get("refresh") !== "morning21c") {
      url.searchParams.set("refresh", "morning21c");
      location.replace(url.href);
    } else {
      const retry = document.createElement("a");
      retry.href = "./index.html?retry=" + Date.now();
      retry.textContent = "Tap to reload Solace";
      retry.style.cssText = "position:fixed;inset:0;z-index:10000;display:grid;place-items:center;background:#18161b;color:white";
      document.body.append(retry);
    }
    return;
  }

  const SUPABASE_URL = "https://pftwellkloafqbpnhpyt.supabase.co";
  const SUPABASE_ANON_KEY =
    "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBmdHdlbGxrbG9hZnFicG5ocHl0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NDAyMTMwOTAsImV4cCI6MjA1NTc4OTA5MH0.Gu5F-2uRQ6Bi43M858-wVp4xiS6YKRasCnWO-nr5nQc";
  const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

  const STORAGE_KEY = "solace.settings";
  const WALLPAPER_KEY = "solace.wallpaper";
  const SLIDESHOW_KEY = "solace.slideshow";
  const ROUTINE_KEY = "solace.routine";
  const AUTOSTART_KEY = "solace.lastAutoStart";
  const IDLE_MS = 30000;
  const IDLE_MS_AMBIENT = 15000;
  const SLIDESHOW_INTERVAL_MS = 8000;
  const PHOTOS_BUCKET = "solace-photos";

  const HEART = "kokoro:af_heart";
  const defaultSettings = {
    name: "Chayla",
    deviceName: "Solace",
    voiceURI: HEART,
    voiceEnabled: true,
    autoStart: false,
    startTime: "07:00",
    spotifyUrl: "",
    weatherZip: "97062",
    wallpaperUrl: "",
    displayMode: "standard",
    idleSlideshow: false,
    morningClose: true,
  };

  let settings = loadSettings();
  // Older releases stored an empty string for the automatic voice.
  if (!settings.voiceURI) settings.voiceURI = HEART;

  // ---------- element refs ----------

  const el = (id) => document.getElementById(id);

  const appEl = el("app");
  const wallpaperEl = el("wallpaper");
  const clockEl = el("clock");
  const clockAmpmEl = el("clockAmpm");
  const dateLineEl = el("dateLine");
  const greetingEl = el("greeting");
  const contextLineEl = el("contextLine");
  const glanceLineEl = el("glanceLine");
  const leaveByPill = el("leaveByPill");
  const leaveByPillText = el("leaveByPillText");
  const vanityStartBtn = el("vanityStartBtn");
  const quoteLineEl = el("quoteLine");
  const statusTempEl = el("statusTemp");
  const avatarInitialEl = el("avatarInitial");
  const profileNameEl = el("profileName");

  const weatherTempPreview = el("weatherTempPreview");
  const weatherCondPreview = el("weatherCondPreview");
  const weatherHighLowPreview = el("weatherHighLowPreview");
  const weatherWidget = el("weatherWidget");
  const weatherWidgetIcon = el("weatherWidgetIcon");
  const calendarWidget = el("calendarWidget");
  const homeAgendaList = el("homeAgendaList");
  const agendaDays = el("agendaDays");
  const openFullCalendarBtn = el("openFullCalendarBtn");
  const calendarPageOverlay = el("calendarPageOverlay");
  const calendarPageClose = el("calendarPageClose");
  const calendarPageTabs = el("calendarPageTabs");
  const calendarPagePrev = el("calendarPagePrev");
  const calendarPageNext = el("calendarPageNext");
  const calendarPageTodayBtn = el("calendarPageTodayBtn");
  const calendarPageRange = el("calendarPageRange");
  const calendarPageBody = el("calendarPageBody");

  const dock = el("dock");
  const panels = {
    weather: el("panel-weather"),
    calendar: el("panel-calendar"),
    music: el("panel-music"),
    watch: el("panel-watch"),
    timer: el("panel-timer"),
  };

  const startMorningCard = el("startMorningCard");
  const briefingOverlay = el("briefingOverlay");
  const briefingText = el("briefingText");
  const briefingChoices = el("briefingChoices");
  const briefingClose = el("briefingClose");
  const briefingProgressBar = el("briefingProgressBar");
  const briefingProgressLabel = el("briefingProgressLabel");

  const timerBadge = el("timerBadge");
  const timerBadgeText = el("timerBadgeText");
  const timerSetup = el("timerSetup");
  const timerDisplay = el("timerDisplay");
  const timerCountdown = el("timerCountdown");
  const timerPauseBtn = el("timerPauseBtn");
  const timerCancelBtn = el("timerCancelBtn");
  const timerStartBtn = el("timerStartBtn");
  const timerCustomMinutes = el("timerCustomMinutes");
  const alarmList = el("alarmList");
  const newAlarmTime = el("newAlarmTime");
  const newAlarmLabel = el("newAlarmLabel");
  const addAlarmBtn = el("addAlarmBtn");
  const alertOverlay = el("alertOverlay");
  const alertText = el("alertText");
  const alertSnoozeBtn = el("alertSnoozeBtn");
  const alertDismissBtn = el("alertDismissBtn");

  const settingsBtn = el("settingsBtn");
  const settingsOverlay = el("settingsOverlay");
  const settingsClose = el("settingsClose");
  const settingName = el("settingName");
  const settingDevice = el("settingDevice");
  const settingSpotifyUrl = el("settingSpotifyUrl");
  const settingWeatherZip = el("settingWeatherZip");
  const weatherLocationHint = el("weatherLocationHint");
  const watchGrid = el("watchGrid");
  const watchTileList = el("watchTileList");
  const newWatchLabel = el("newWatchLabel");
  const newWatchUrl = el("newWatchUrl");
  const addWatchBtn = el("addWatchBtn");
  const watchHint = el("watchHint");
  const calendarFeedList = el("calendarFeedList");
  const newFeedLabel = el("newFeedLabel");
  const newFeedUrl = el("newFeedUrl");
  const addFeedBtn = el("addFeedBtn");
  const feedHint = el("feedHint");
  const settingVoice = el("settingVoice");
  const voicePreviewBtn = el("voicePreviewBtn");
  const settingStartTime = el("settingStartTime");
  const toggleVoice = el("toggleVoice");
  const toggleAutoStart = el("toggleAutoStart");
  const settingsSaveBtn = el("settingsSaveBtn");
  const wallpaperUploadBtn = el("wallpaperUploadBtn");
  const wallpaperResetBtn = el("wallpaperResetBtn");
  const wallpaperInput = el("wallpaperInput");
  const wallpaperHint = el("wallpaperHint");

  const nightModeBtn = el("nightModeBtn");
  const musicPlayBtn = el("musicPlayBtn");
  const spotifyEmbedWrap = el("spotifyEmbedWrap");
  const spotifyEmbed = el("spotifyEmbed");
  const spotifyEmptyState = el("spotifyEmptyState");

  const routineList = el("routineList");
  const routineProgress = el("routineProgress");
  const routineSettingsList = el("routineSettingsList");
  const newRoutineItem = el("newRoutineItem");
  const addRoutineBtn = el("addRoutineBtn");

  const settingDisplayMode = el("settingDisplayMode");
  const toggleSlideshow = el("toggleSlideshow");
  const toggleMorningClose = el("toggleMorningClose");
  const slideshowUploadBtn = el("slideshowUploadBtn");
  const slideshowClearBtn = el("slideshowClearBtn");
  const slideshowInput = el("slideshowInput");
  const slideshowHint = el("slideshowHint");

  // ---------- settings persistence ----------

  function loadSettings() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? { ...defaultSettings, ...JSON.parse(raw) } : { ...defaultSettings };
    } catch {
      return { ...defaultSettings };
    }
  }

  function saveSettings() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch {
      /* storage unavailable — settings just won't persist across reloads */
    }
  }

  function applyWallpaperFromStorage() {
    let dataUrl = null;
    try {
      dataUrl = localStorage.getItem(WALLPAPER_KEY);
    } catch {
      dataUrl = null;
    }
    if (dataUrl) {
      applyWallpaper(dataUrl);
    } else {
      wallpaperEl.classList.remove("custom");
      wallpaperEl.style.removeProperty("--custom-wallpaper");
    }
  }

  function applyWallpaper(dataUrl) {
    wallpaperEl.style.setProperty("--custom-wallpaper", `url("${dataUrl}")`);
    wallpaperEl.classList.add("custom");
  }

  function hasSavedWallpaper() {
    try {
      return !!localStorage.getItem(WALLPAPER_KEY);
    } catch {
      return false;
    }
  }

  function updateWallpaperHint() {
    if (!wallpaperHint) return;
    if (hasSavedWallpaper()) {
      wallpaperHint.textContent = "Custom wallpaper saved on this device.";
    } else {
      wallpaperHint.textContent = "Upload a photo — it will be resized to fit local storage.";
    }
  }

  /**
   * Camera photos as raw data URLs routinely blow past localStorage's ~5 MB
   * per-origin cap. Resize + JPEG compress so a typical wallpaper lands around
   * 200–600 KB and actually survives a reload.
   */
  function compressWallpaperFile(file, { maxEdge = 1920, quality = 0.82 } = {}) {
    return new Promise((resolve, reject) => {
      const objectUrl = URL.createObjectURL(file);
      const img = new Image();

      img.onload = () => {
        URL.revokeObjectURL(objectUrl);
        const scale = Math.min(1, maxEdge / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Canvas not supported"));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL("image/jpeg", quality);
        if (!dataUrl || dataUrl.length < 32) {
          reject(new Error("Compression failed"));
          return;
        }
        resolve(dataUrl);
      };

      img.onerror = () => {
        URL.revokeObjectURL(objectUrl);
        reject(new Error("Couldn't decode image"));
      };

      img.src = objectUrl;
    });
  }

  function persistWallpaper(dataUrl) {
    try {
      localStorage.setItem(WALLPAPER_KEY, dataUrl);
      return localStorage.getItem(WALLPAPER_KEY) === dataUrl;
    } catch {
      return false;
    }
  }

  /**
   * Uploads a compressed photo (as a data URL) to Supabase Storage so it
   * follows the user across devices, instead of staying trapped in one
   * browser's localStorage. Returns the public URL, or null on failure —
   * callers fall back to the local-only copy already applied/cached.
   */
  async function uploadPhotoToStorage(dataUrl, pathPrefix) {
    try {
      const blob = await (await fetch(dataUrl)).blob();
      const path = `${pathPrefix}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;
      const { error } = await db.storage.from(PHOTOS_BUCKET).upload(path, blob, {
        contentType: "image/jpeg",
        upsert: true,
      });
      if (error) {
        console.warn("Solace: photo upload to storage failed.", error);
        return null;
      }
      const { data } = db.storage.from(PHOTOS_BUCKET).getPublicUrl(path);
      return (data && data.publicUrl) || null;
    } catch (err) {
      console.warn("Solace: photo upload to storage failed.", err);
      return null;
    }
  }

  // ---------- display presets ----------

  function applyDisplayMode() {
    document.body.classList.remove("mode-standard", "mode-vanity", "mode-ambient");
    const mode = settings.displayMode || "standard";
    document.body.classList.add(`mode-${mode}`);
  }

  function getIdleMs() {
    return settings.displayMode === "ambient" ? IDLE_MS_AMBIENT : IDLE_MS;
  }

  // ---------- morning routine ----------

  function todayKey() {
    return ymd(new Date());
  }

  function loadRoutineState() {
    try {
      const raw = localStorage.getItem(ROUTINE_KEY);
      if (!raw) {
        return {
          date: todayKey(),
          items: DEFAULT_ROUTINE.map((label) => ({
            id: crypto.randomUUID(),
            label,
            done: false,
          })),
        };
      }
      const parsed = JSON.parse(raw);
      if (parsed.date !== todayKey()) {
        parsed.date = todayKey();
        parsed.items = (parsed.items || []).map((item) => ({ ...item, done: false }));
        saveRoutineState(parsed);
      }
      return parsed;
    } catch {
      return {
        date: todayKey(),
        items: DEFAULT_ROUTINE.map((label) => ({
          id: crypto.randomUUID(),
          label,
          done: false,
        })),
      };
    }
  }

  function saveRoutineState(state) {
    try {
      localStorage.setItem(ROUTINE_KEY, JSON.stringify(state));
    } catch {
      /* ignore */
    }
  }

  let routineState = loadRoutineState();

  function renderRoutineList() {
    if (!routineList) return;
    routineList.innerHTML = "";
    const items = routineState.items || [];
    if (!items.length) {
      const li = document.createElement("li");
      li.className = "feed-list-empty";
      li.textContent = "Add items in Settings.";
      routineList.appendChild(li);
      if (routineProgress) routineProgress.textContent = "0/0";
      return;
    }

    const doneCount = items.filter((i) => i.done).length;
    if (routineProgress) routineProgress.textContent = `${doneCount}/${items.length}`;

    items.forEach((item) => {
      const li = document.createElement("li");
      li.className = `routine-item${item.done ? " done" : ""}`;
      li.dataset.routineId = item.id;
      li.setAttribute("role", "checkbox");
      li.setAttribute("aria-checked", String(item.done));
      li.tabIndex = 0;
      li.innerHTML = `
        <span class="routine-check" aria-hidden="true">${item.done ? "✓" : ""}</span>
        <span>${escapeHtml(item.label)}</span>`;
      routineList.appendChild(li);
    });
  }

  function renderRoutineSettingsList() {
    if (!routineSettingsList) return;
    routineSettingsList.innerHTML = "";
    const items = routineState.items || [];
    if (!items.length) {
      const li = document.createElement("li");
      li.className = "feed-list-empty";
      li.textContent = "No routine items yet.";
      routineSettingsList.appendChild(li);
      return;
    }
    items.forEach((item) => {
      const li = document.createElement("li");
      li.innerHTML = `
        <span class="feed-info"><span class="feed-label">${escapeHtml(item.label)}</span></span>
        <button class="feed-remove-btn" data-routine-remove="${escapeHtml(item.id)}" aria-label="Remove ${escapeHtml(item.label)}">
          <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 6l12 12M18 6 6 18"/></svg>
        </button>`;
      routineSettingsList.appendChild(li);
    });
  }

  function activateOnKey(event) {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    if (!event.repeat) event.target.click();
  }
  routineList.addEventListener("keydown", activateOnKey);
  routineList.addEventListener("click", (e) => {
    const row = e.target.closest("[data-routine-id]");
    if (!row) return;
    registerInteraction();
    const item = routineState.items.find((i) => i.id === row.dataset.routineId);
    if (!item) return;
    resetRoutineIfNeeded();
    item.done = !item.done;
    saveRoutineState(routineState);
    renderRoutineList();
    routineList.children[routineState.items.indexOf(item)]?.focus({ preventScroll: true });
  });

  addRoutineBtn.addEventListener("click", () => {
    const label = newRoutineItem.value.trim();
    if (!label) return;
    registerInteraction();
    routineState.items.push({ id: crypto.randomUUID(), label, done: false });
    saveRoutineState(routineState);
    newRoutineItem.value = "";
    renderRoutineList();
    renderRoutineSettingsList();
  });

  routineSettingsList.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-routine-remove]");
    if (!btn) return;
    registerInteraction();
    routineState.items = routineState.items.filter((i) => i.id !== btn.dataset.routineRemove);
    saveRoutineState(routineState);
    renderRoutineList();
    renderRoutineSettingsList();
  });

  // ---------- idle slideshow ----------

  let slideshowIndex = 0;
  let slideshowIntervalId = null;
  let savedWallpaperBeforeSlideshow = null;

  function loadSlideshow() {
    try {
      const raw = localStorage.getItem(SLIDESHOW_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  function saveSlideshow(images) {
    try {
      localStorage.setItem(SLIDESHOW_KEY, JSON.stringify(images));
    } catch {
      /* ignore */
    }
  }

  let slideshowImages = loadSlideshow();

  async function loadSlideshowImages() {
    const result = await withTimeout(
      db.from("solace_slideshow_images").select("id, image_url").order("sort_order", { ascending: true }),
      8000
    );
    if (!result || result.error) {
      console.warn("Solace: couldn't load slideshow images — using cached copy.", result && result.error);
      return;
    }
    slideshowImages = (result.data || []).map((row) => row.image_url);
    saveSlideshow(slideshowImages);
    updateSlideshowHint();
  }

  function updateSlideshowHint() {
    if (!slideshowHint) return;
    const n = slideshowImages.length;
    slideshowHint.textContent = n
      ? `${n} photo${n === 1 ? "" : "s"} in idle rotation.`
      : "Add photos to cycle when idle (if slideshow is on).";
  }

  function stopSlideshow() {
    if (slideshowIntervalId !== null) {
      clearInterval(slideshowIntervalId);
      slideshowIntervalId = null;
    }
    if (savedWallpaperBeforeSlideshow !== null) {
      if (savedWallpaperBeforeSlideshow) {
        applyWallpaper(savedWallpaperBeforeSlideshow);
      } else {
        wallpaperEl.classList.remove("custom");
        wallpaperEl.style.removeProperty("--custom-wallpaper");
      }
      savedWallpaperBeforeSlideshow = null;
    }
  }

  function startSlideshow() {
    if (!settings.idleSlideshow || slideshowImages.length < 1) return;
    stopSlideshow();
    try {
      savedWallpaperBeforeSlideshow = localStorage.getItem(WALLPAPER_KEY) || "";
    } catch {
      savedWallpaperBeforeSlideshow = "";
    }
    slideshowIndex = 0;
    applyWallpaper(slideshowImages[slideshowIndex]);
    slideshowIntervalId = setInterval(() => {
      slideshowIndex = (slideshowIndex + 1) % slideshowImages.length;
      applyWallpaper(slideshowImages[slideshowIndex]);
    }, SLIDESHOW_INTERVAL_MS);
  }

  // ---------- Supabase (live data) ----------

  let supabaseStatus = "unknown"; // "connected" | "partial" | "unavailable"

  let syncRevision = 0;
  let localSettingsPending = Boolean(settings.pendingSync);
  async function readDashboard(query, timeout = 4300) {
    try {
      return await withTimeout(query, timeout) || { error: new Error("Sync timed out") };
    } catch (error) {
      return { error };
    }
  }

  async function loadFromSupabase() {
    const revision = ++syncRevision;
    let anySucceeded = false;
    let anyFailed = false;

    const [
      { data: settingsRow, error: settingsErr },
      { data: weatherRow, error: weatherErr },
      { data: eventRows, error: eventsErr },
      { data: feeds, error: feedError },
    ] = await Promise.all([
      readDashboard(db
        .from("solace_settings")
        .select("name, device_name, voice_enabled, auto_start, start_time, spotify_url, weather_zip, weather_location_label, wallpaper_url")
        .eq("id", 1)
        .maybeSingle()),
      readDashboard(db
        .from("solace_weather")
        .select("current_temp, condition, high, low, rain_chance, sunrise, sunset, aqi, aqi_category, forecast_periods")
        .eq("id", 1)
        .maybeSingle()),
      readDashboard(db.rpc("get_upcoming_events")),
      readDashboard(db.from("solace_calendar_feeds").select("last_sync_error,last_synced_at").eq("enabled", true)),
    ]);
    if (revision !== syncRevision) return;
    if (settingsErr) {
      anyFailed = true;
      console.warn("Solace: couldn't load settings from Supabase.", settingsErr);
    } else {
      anySucceeded = true;
      if (settingsRow && !localSettingsPending) {
        const previousWallpaper = settings.wallpaperUrl;
        settings = {
          ...settings,
          name: settingsRow.name || defaultSettings.name,
          deviceName: settingsRow.device_name,
          voiceEnabled: settingsRow.voice_enabled,
          autoStart: settingsRow.auto_start,
          startTime: settingsRow.start_time,
          spotifyUrl: settingsRow.spotify_url || "",
          weatherZip: settingsRow.weather_zip || "",
          wallpaperUrl: settingsRow.wallpaper_url || "",
        };
        solaceData.weather.locationLabel = settingsRow.weather_location_label || "";
        saveSettings();
        // Cross-device sync: another device's wallpaper wins over whatever
        // is cached locally, so a photo uploaded anywhere shows up everywhere.
        if (settingsRow.wallpaper_url && (settingsRow.wallpaper_url !== previousWallpaper || !hasSavedWallpaper())) {
          if (slideshowIntervalId) savedWallpaperBeforeSlideshow = settingsRow.wallpaper_url;
          else applyWallpaper(settingsRow.wallpaper_url);
          persistWallpaper(settingsRow.wallpaper_url);
        }
      }
    }

    if (weatherErr || !Number.isFinite(weatherRow?.current_temp)) {
      solaceData.weather = { locationLabel: solaceData.weather.locationLabel };
      anyFailed = true;
      console.warn("Solace: couldn't load weather from Supabase.", weatherErr);
    } else {
      anySucceeded = true;
      if (weatherRow) {
        solaceData.weather = {
          ...solaceData.weather,
          currentTemp: weatherRow.current_temp,
          condition: weatherRow.condition,
          high: weatherRow.high,
          low: weatherRow.low,
          rainChance: weatherRow.rain_chance,
          sunrise: weatherRow.sunrise,
          sunset: weatherRow.sunset,
          aqi: weatherRow.aqi,
          aqiCategory: weatherRow.aqi_category,
          forecastPeriods: weatherRow.forecast_periods || [],
        };
      }
    }

    // An empty RPC result does not prove that an upstream feed synced.
    solaceData.calendarWarning = calendarWarning(feeds, feedError);
    if (solaceData.calendarWarning) anyFailed = true;
    solaceData.calendarReady = !eventsErr && Array.isArray(eventRows);
    if (!solaceData.calendarReady) {
      solaceData.calendar = [];
      anyFailed = true;
      console.warn("Solace: couldn't load upcoming events from Supabase.", eventsErr);
    } else {
      anySucceeded = true;
      // Unconditional: a genuinely empty day is real data, not a reason
      // to keep whatever was there before.
      solaceData.calendar = (eventRows || []).map((e) => ({
        date: e.event_date,
        time: e.display_time,
        title: (e.title || "").trim() || "Untitled event",
        location: (e.location || "").trim(),
        leaveBy: e.leave_by || undefined,
      }));
    }

    if (!anyFailed) supabaseStatus = "connected";
    else if (anySucceeded) supabaseStatus = "partial";
    else supabaseStatus = "unavailable";
  }

  async function persistSettingsToSupabase() {
    const { error, data } = await readDashboard(db
      .from("solace_settings")
      .update({
        name: settings.name,
        device_name: settings.deviceName,
        voice_enabled: settings.voiceEnabled,
        auto_start: settings.autoStart,
        start_time: settings.startTime,
        spotify_url: settings.spotifyUrl || null,
        weather_zip: settings.weatherZip || null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", 1).select("id").maybeSingle(), 8000);
    return !error && data?.id === 1;
  }

  async function triggerWeatherSync() {
    try {
      await withTimeout(
        fetch(`${SUPABASE_URL}/functions/v1/solace-weather-sync`, {
          method: "POST",
          headers: { Authorization: `Bearer ${SUPABASE_ANON_KEY}`, "Content-Type": "application/json" },
        }),
        8000
      );
    } catch (err) {
      console.warn("Solace: weather sync trigger failed — it'll still run on the next scheduled sync.", err);
    }
  }

  // ---------- calendar feeds (onboarding: add/remove without a migration) ----------

  async function loadCalendarFeeds() {
    const result = await readDashboard(
      db
        .from("solace_calendar_feeds")
        .select("id, label, enabled, color, last_synced_at, last_sync_error")
        .order("created_at", { ascending: true }),
      8000
    );
    if (!result) {
      console.warn("Solace: loading calendar feeds timed out.");
      return;
    }
    if (result.error) {
      feedHint.textContent = "Couldn't check calendar connections.";
      console.warn("Solace: couldn't load calendar feeds.", result.error);
      return;
    }
    const feeds = result.data || [];
    feedMeta = {};
    feeds.forEach((f) => {
      feedMeta[f.id] = { label: f.label, color: /^#[a-f0-9]{6}$/i.test(f.color) ? f.color : "#e8b87a" };
    });
    renderFeedList(feeds);
  }

  function feedStatusText(feed) {
    if (feed.last_sync_error) return { text: `Error: ${feed.last_sync_error}`, isError: true };
    if (!feed.last_synced_at) return { text: "Not synced yet", isError: false };
    const mins = Math.round((Date.now() - new Date(feed.last_synced_at).getTime()) / 60000);
    const when = mins < 1 ? "just now" : mins < 60 ? `${mins} min ago` : `${Math.round(mins / 60)} hr ago`;
    return { text: `Synced ${when}`, isError: false };
  }

  function renderFeedList(feeds) {
    calendarFeedList.innerHTML = "";
    if (!feeds.length) {
      const li = document.createElement("li");
      li.className = "feed-list-empty";
      li.textContent = "No calendars added yet.";
      calendarFeedList.appendChild(li);
      return;
    }
    feeds.forEach((feed) => {
      const status = feedStatusText(feed);
      const li = document.createElement("li");
      li.innerHTML = `
        <span class="feed-info">
          <span class="feed-label">${escapeHtml(feed.label)}</span>
          <span class="feed-status${status.isError ? " feed-status-error" : ""}">${escapeHtml(status.text)}</span>
        </span>
        <span class="feed-actions">
          <input type="color" class="feed-color-input" data-feed-color-id="${feed.id}" value="${feedColorFor(feed.id)}" aria-label="${escapeHtml(feed.label)} color" />
          <button class="toggle toggle-sm" data-feed-toggle-id="${feed.id}" role="switch" aria-checked="${feed.enabled}" aria-label="${escapeHtml(feed.label)} enabled"><span class="toggle-knob"></span></button>
          <button class="feed-remove-btn" data-feed-id="${feed.id}" aria-label="Remove ${escapeHtml(feed.label)}">
            <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 6l12 12M18 6 6 18"/></svg>
          </button>
        </span>`;
      calendarFeedList.appendChild(li);
    });
  }

  calendarFeedList.addEventListener("click", async (e) => {
    const toggleBtn = e.target.closest("[data-feed-toggle-id]");
    if (toggleBtn) {
      registerInteraction();
      const newEnabled = toggleBtn.getAttribute("aria-checked") !== "true";
      toggleBtn.setAttribute("aria-checked", String(newEnabled));
      const result = await withTimeout(
        db.from("solace_calendar_feeds").update({ enabled: newEnabled }).eq("id", toggleBtn.dataset.feedToggleId),
        8000
      );
      if (!result || result.error) {
        toggleBtn.setAttribute("aria-checked", String(!newEnabled));
        feedHint.textContent = "Couldn't update that calendar — try again.";
        return;
      }
      feedHint.textContent = newEnabled ? "Enabled — syncing…" : "Disabled.";
      await triggerCalendarSync();
      await loadCalendarFeeds();
      await loadFromSupabase();
      renderStaticContent({ animateWidgets: true });
      return;
    }

    const removeBtn = e.target.closest("[data-feed-id]");
    if (!removeBtn) return;
    registerInteraction();
    const result = await withTimeout(db.from("solace_calendar_feeds").delete().eq("id", removeBtn.dataset.feedId), 8000);
    if (!result || result.error) {
      feedHint.textContent = "Couldn't remove that calendar — try again.";
      return;
    }
    await loadCalendarFeeds();
    feedHint.textContent = "Removed. Refreshing today's events…";
    await triggerCalendarSync();
    await loadFromSupabase();
    renderStaticContent({ animateWidgets: true });
  });

  calendarFeedList.addEventListener("change", async (e) => {
    const colorInput = e.target.closest("[data-feed-color-id]");
    if (!colorInput) return;
    registerInteraction();
    const result = await withTimeout(
      db.from("solace_calendar_feeds").update({ color: colorInput.value }).eq("id", colorInput.dataset.feedColorId),
      8000
    );
    if (!result || result.error) {
      feedHint.textContent = "Couldn't save that color — try again.";
      return;
    }
    await loadCalendarFeeds();
    feedHint.textContent = "Color saved.";
  });

  addFeedBtn.addEventListener("click", async () => {
    registerInteraction();
    const label = newFeedLabel.value.trim();
    const url = newFeedUrl.value.trim();
    if (!label || !url) {
      feedHint.textContent = "Add a label and a calendar link first.";
      return;
    }
    if (!/^(https?|webcal):\/\//i.test(url)) {
      feedHint.textContent = "That doesn't look like a calendar link — should start with webcal:// or https://";
      return;
    }
    addFeedBtn.disabled = true;
    addFeedBtn.textContent = "Adding…";
    const result = await readDashboard(db.from("solace_calendar_feeds").insert({ label, ics_url: url, enabled: true }), 8000);
    addFeedBtn.disabled = false;
    addFeedBtn.textContent = "Add calendar";
    if (!result || result.error) {
      feedHint.textContent = "Couldn't add that calendar — try again.";
      return;
    }
    newFeedLabel.value = "";
    newFeedUrl.value = "";
    await loadCalendarFeeds();
    feedHint.textContent = "Added — syncing now…";
    await triggerCalendarSync();
    await loadCalendarFeeds();
    await loadFromSupabase();
    renderStaticContent({ animateWidgets: true });
    feedHint.textContent = "Calendar added. Check its sync status above.";
  });

  async function triggerCalendarSync() {
    try {
      await withTimeout(
        fetch(`${SUPABASE_URL}/functions/v1/solace-calendar-sync`, {
          method: "POST",
          headers: { Authorization: `Bearer ${SUPABASE_ANON_KEY}`, "Content-Type": "application/json" },
        }),
        8000
      );
    } catch (err) {
      console.warn("Solace: calendar sync trigger failed — it'll still run on the next scheduled sync.", err);
    }
  }

  function updateDataSourceHint() {
    const hintEl = document.getElementById("dataSourceHint");
    if (!hintEl) return;
    const copy = {
      connected: "Weather and calendar synced.",
      partial: "Some updates are unavailable.",
      unavailable: "Offline. Check your connection.",
      unknown: "Checking for live updates…",
    };
    hintEl.textContent = localSettingsPending ? "Using local settings. Tap Save to retry sync." : copy[supabaseStatus] || copy.unavailable;
  }

  // ---------- clock / date / greeting ----------

  function dayPeriodGreeting(hour) {
    if (hour < 12) return "Good morning";
    if (hour < 17) return "Good afternoon";
    return "Good evening";
  }

  function resetRoutineIfNeeded() {
    if (routineState.date === todayKey()) return;
    routineState.date = todayKey();
    routineState.items.forEach(item => { item.done = false; });
    saveRoutineState(routineState);
    renderRoutineList();
  }

  let lastMinute;
  function renderClock() {
    const now = new Date();
    let hours = now.getHours();
    const minutes = String(now.getMinutes()).padStart(2, "0");
    const ampm = hours >= 12 ? "PM" : "AM";
    hours = hours % 12 || 12;

    clockEl.firstChild.textContent = `${hours}:${minutes}`;
    clockAmpmEl.textContent = ampm;

    dateLineEl.textContent = now.toLocaleDateString(undefined, {
      weekday: "long",
      month: "long",
      day: "numeric",
    });

    greetingEl.textContent = `${dayPeriodGreeting(now.getHours())}, ${settings.name}.`;
    const minute = Math.floor(now.getTime() / 60000);
    if (minute !== lastMinute) {
      lastMinute = minute;
      resetRoutineIfNeeded();
      renderSchedule();
    }
    updateLeaveByUrgency();
    return now;
  }

  function updateLeaveByUrgency() {
    if (!leaveByPill || leaveByPill.hidden) return;
    const next = getNextEvent();
    const leave = parseDisplayTimeMinutes(next?.leaveBy);
    leaveByPill.classList.remove("leave-soon", "leave-urgent");
    if (leave == null) return;
    const minutesUntil = leave - nowMinutesPacific();
    leaveByPillText.textContent = minutesUntil <= 0 ? "Time to leave" : `Leave by ${next.leaveBy}`;
    if (minutesUntil <= 10) {
      leaveByPill.classList.add("leave-urgent");
    } else if (minutesUntil <= 30) {
      leaveByPill.classList.add("leave-soon");
    }
  }

  function markDataLoading() {
    statusTempEl.classList.add("skeleton");
    weatherTempPreview.classList.add("skeleton");
    weatherCondPreview.classList.add("skeleton");
    weatherHighLowPreview.classList.add("skeleton");
    if (homeAgendaList) homeAgendaList.classList.add("skeleton");
  }

  function clearDataLoading() {
    [statusTempEl, weatherTempPreview, weatherCondPreview, weatherHighLowPreview, homeAgendaList].forEach((node) => {
      if (node) node.classList.remove("skeleton");
    });
  }

  function weatherIconSvg(condition) {
    const c = (condition || "").toLowerCase();
    const wrap = (path) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6">${path}</svg>`;
    if (/thunder|storm/.test(c)) {
      return wrap('<path d="M13 2 5 14h5l-1 8 9-13h-5l1-7z" fill="currentColor" stroke="none"/>');
    }
    if (/snow|flurr|sleet/.test(c)) {
      return wrap('<path d="M12 2v20M4.5 6.5l15 11M19.5 6.5l-15 11" /><circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none"/>');
    }
    if (/rain|shower|drizzle/.test(c)) {
      return wrap('<path d="M7 16a4.5 4.5 0 0 1-.9-8.9 5.5 5.5 0 0 1 10.6-1.9A4.5 4.5 0 0 1 17.5 14H7Z"/><path d="M9 19l-1 2M13 19l-1 2M17 19l-1 2"/>');
    }
    if (/fog|haze|mist|smoke/.test(c)) {
      return wrap('<path d="M4 8h16M3 12h18M5 16h14M7 20h10"/>');
    }
    if (/cloud|overcast/.test(c) && !/partly|partial/.test(c)) {
      return wrap('<path d="M7 17.5a4.5 4.5 0 0 1-.9-8.9 5.5 5.5 0 0 1 10.6-1.9A4.5 4.5 0 0 1 17.5 15.5H7Z"/>');
    }
    if (/partly|partial/.test(c)) {
      return wrap('<circle cx="9" cy="9" r="3.5"/><path d="M9 3v1.6M9 12.4V14M3 9h1.6M12.4 9H14M4.9 4.9l1.1 1.1M11.1 4.9l-1.1 1.1"/><path d="M11 18a4 4 0 0 1-.7-7.94 5 5 0 0 1 8.7 3.4A4 4 0 0 1 16.5 18H11Z"/>');
    }
    // Clear / sunny default
    return wrap('<circle cx="12" cy="12" r="4.5"/><path d="M12 2.5v2M12 19.5v2M21.5 12h-2M4.5 12h-2M18.4 5.6l-1.4 1.4M7 17l-1.4 1.4M18.4 18.4 17 17M7 7 5.6 5.6"/>');
  }

  function pulseWidgets() {
    [weatherWidget, calendarWidget].forEach((widget) => {
      if (!widget) return;
      widget.classList.remove("data-refresh");
      void widget.offsetWidth; // reflow so the animation can replay
      widget.classList.add("data-refresh");
      widget.addEventListener("animationend", () => widget.classList.remove("data-refresh"), { once: true });
    });
  }

  function renderStaticContent({ animateWidgets = false } = {}) {
    profileNameEl.textContent = settings.name;
    avatarInitialEl.textContent = settings.name.charAt(0).toUpperCase() || "S";
    document.title = settings.deviceName || "Solace";

    renderSpotifyEmbed();

    renderSchedule();
    clearDataLoading();
    renderWeather();
    if (animateWidgets) pulseWidgets();
    renderRoutineList();
  }

  function renderSchedule() {
    renderHomeAgenda();
    contextLineEl.textContent = getContextualSentence();
    if (quoteLineEl) quoteLineEl.textContent = getQuoteLine();
    if (glanceLineEl) glanceLineEl.textContent = getGlanceLine();

    const next = getNextEvent();
    if (leaveByPill && leaveByPillText) {
      if (next && parseDisplayTimeMinutes(next.leaveBy) != null) {
        leaveByPillText.textContent = `Leave by ${next.leaveBy}`;
        leaveByPill.hidden = false;
      } else {
        leaveByPill.hidden = true;
      }
    }

    updateLeaveByUrgency();
  }

  function renderWeather() {
    const weather = getWeatherSummary();
    statusTempEl.hidden = !weather.available;
    statusTempEl.textContent = weather.temperature;
    weatherTempPreview.textContent = weather.temperature;
    weatherCondPreview.textContent = weather.condition;
    weatherHighLowPreview.textContent = weather.highLow;
    const weatherIcon = weather.available && weather.condition ? weatherIconSvg(weather.condition) : "";
    if (weatherWidgetIcon) weatherWidgetIcon.innerHTML = weatherIcon;
    const panelWeatherIconEl = el("panelWeatherIcon");
    if (panelWeatherIconEl) panelWeatherIconEl.innerHTML = weatherIcon;

    // Weather panel
    el("panelWeatherTemp").textContent = weather.temperature;
    el("panelWeatherCond").textContent = weather.condition;
    el("panelWeatherRange").textContent = weather.range;
    el("panelWeatherNote").textContent = weather.spoken;
    const panelLocationEl = el("panelWeatherLocation");
    if (panelLocationEl) panelLocationEl.textContent = weather.locationLabel || "Your day";
    const sunriseEl = el("panelSunrise");
    if (sunriseEl) sunriseEl.textContent = weather.sunrise || "—";
    const sunsetEl = el("panelSunset");
    if (sunsetEl) sunsetEl.textContent = weather.sunset || "—";
    const aqiEl = el("panelAqi");
    if (aqiEl) aqiEl.textContent = weather.aqi != null ? [weather.aqi, weather.aqiCategory].filter(v => v != null).join(" · ") : "—";

    const forecastListEl = el("forecastList");
    if (forecastListEl) {
      forecastListEl.innerHTML = "";
      if (!weather.forecastPeriods.length) {
        const li = document.createElement("li");
        li.className = "feed-list-empty";
        li.textContent = "Forecast not available yet.";
        forecastListEl.appendChild(li);
      } else {
        weather.forecastPeriods.filter(Boolean).forEach((p) => {
          const li = document.createElement("li");
          li.innerHTML = `
            <span class="forecast-period-name">${escapeHtml(p.name)}</span>
            <span class="forecast-period-desc">${escapeHtml(p.shortForecast)}</span>
            <span class="forecast-period-temp">${escapeHtml(p.temperature)}°</span>`;
          forecastListEl.appendChild(li);
        });
      }
    }

  }

  // ---------- calendar: agenda / week / month ----------

  // Calendar event titles/locations come from external ICS feeds — never
  // trust them into innerHTML unescaped.
  function escapeHtml(str) {
    return String(str ?? "").replace(/[&<>"']/g, (c) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
    }[c]));
  }

  function ymd(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  function addDays(date, n) {
    const d = new Date(date);
    d.setDate(d.getDate() + n);
    return d;
  }

  function parseYmd(str) {
    const [y, m, d] = str.split("-").map(Number);
    return new Date(y, m - 1, d);
  }

  function startOfWeek(date) {
    const d = new Date(date);
    d.setDate(d.getDate() - d.getDay());
    return d;
  }

  function dayLabel(dateStr, todayStr) {
    if (dateStr === todayStr) return "Today";
    const diffDays = Math.round((parseYmd(dateStr) - parseYmd(todayStr)) / 86400000);
    if (diffDays === 1) return "Tomorrow";
    if (diffDays > 1 && diffDays < 7) return parseYmd(dateStr).toLocaleDateString(undefined, { weekday: "long" });
    return parseYmd(dateStr).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
  }

  // id -> { label, color } for the household's connected calendars, kept in
  // sync by loadCalendarFeeds() so agenda/week/month views can color-code
  // events by source without an extra round trip per render.
  let feedMeta = {};

  function feedColorFor(feedId) {
    return (feedMeta[feedId] && feedMeta[feedId].color) || "#e8b87a";
  }

  function renderHomeAgenda() {
    if (!homeAgendaList) return;
    homeAgendaList.innerHTML = "";
    const events = remainingToday().slice(0, 4);
    if (solaceData.calendarReady && solaceData.calendarWarning) {
      const warning = document.createElement("li");
      warning.className = "sync-warning";
      warning.textContent = solaceData.calendarWarning;
      homeAgendaList.appendChild(warning);
      if (!events.length) return;
    }
    if (!events.length) {
      const li = document.createElement("li");
      li.className = "home-agenda-empty";
      li.textContent = solaceData.calendarReady ? "No more events today" : "Calendar unavailable";
      homeAgendaList.appendChild(li);
      return;
    }
    events.forEach((ev) => {
      const li = document.createElement("li");
      li.innerHTML = `<span class="home-agenda-time">${escapeHtml(ev.time)}</span><span class="home-agenda-title">${escapeHtml(ev.title)}</span>`;
      homeAgendaList.appendChild(li);
    });
  }

  async function fetchEventsInRange(startStr, endStr) {
    const result = await readDashboard(
      db
        .from("solace_calendar_events")
        .select("id, event_date, display_time, title, location, leave_by, feed_id, sort_order")
        .gte("event_date", startStr)
        .lte("event_date", endStr)
        .order("event_date", { ascending: true })
        .order("sort_order", { ascending: true })
    );
    if (!result || result.error) {
      console.warn("Solace: couldn't load calendar events for range.", result && result.error);
      return null;
    }
    return result.data || [];
  }

  function groupEventsByDate(events) {
    const map = {};
    events.forEach((e) => {
      if (!map[e.event_date]) map[e.event_date] = [];
      map[e.event_date].push(e);
    });
    return map;
  }

  function eventRowHtml(ev) {
    return `
      <span class="event-time">${escapeHtml(ev.display_time)}</span>
      <span class="event-body">
        <span class="event-title-row"><span class="event-dot" style="background:${feedColorFor(ev.feed_id)}"></span><span class="event-title">${escapeHtml(ev.title)}</span></span>
        ${ev.leave_by ? `<div class="event-leave">Leave by ${escapeHtml(ev.leave_by)}</div>` : ""}
        ${ev.location ? `<div class="event-loc">${escapeHtml(ev.location)}</div>` : ""}
      </span>`;
  }

  // Shared by the 7-day panel and the Agenda tab of the full calendar page.
  function renderAgendaInto(container, events, { fromDate, toDate, todayStr }) {
    container.innerHTML = "";
    if (solaceData.calendarWarning) {
      const warning = document.createElement("div");
      warning.className = "sync-warning";
      warning.textContent = solaceData.calendarWarning;
      container.appendChild(warning);
    }
    const grouped = groupEventsByDate(events);
    let cursor = new Date(fromDate);
    const end = new Date(toDate);
    while (cursor <= end) {
      const dateStr = ymd(cursor);
      const dayEvents = grouped[dateStr] || [];
      const group = document.createElement("div");
      group.className = "agenda-day-group";
      const header = document.createElement("div");
      header.className = "agenda-day-header";
      header.textContent = dayLabel(dateStr, todayStr);
      group.appendChild(header);
      if (!dayEvents.length) {
        const empty = document.createElement("div");
        empty.className = "agenda-day-empty";
        empty.textContent = solaceData.calendarWarning ? "—" : "Nothing scheduled.";
        group.appendChild(empty);
      } else {
        const ul = document.createElement("ul");
        ul.className = "event-list";
        dayEvents.forEach((ev) => {
          const li = document.createElement("li");
          li.innerHTML = eventRowHtml(ev);
          ul.appendChild(li);
        });
        group.appendChild(ul);
      }
      container.appendChild(group);
      cursor = addDays(cursor, 1);
    }
  }

  async function loadAndRenderAgendaPanel() {
    if (!agendaDays) return;
    const today = parseYmd(pacificToday());
    const todayStr = ymd(today);
    const rangeEnd = addDays(today, 6);
    agendaDays.textContent = "Loading…";
    const events = await fetchEventsInRange(todayStr, ymd(rangeEnd));
    if (!events) {
      agendaDays.textContent = "Calendar unavailable. Reopen to retry.";
      return;
    }
    renderAgendaInto(agendaDays, events, { fromDate: today, toDate: rangeEnd, todayStr });
  }

  // ---------- full calendar page (Agenda / Week / Month) ----------

  // Must match solace-calendar-sync's actual sync window, or prev/next
  // navigation lets you page into days that were never synced.
  const CAL_SYNC_PAST_DAYS = 1;
  const CAL_SYNC_FUTURE_DAYS = 60;

  let calendarPageView = "agenda";
  let calendarPageAnchor = parseYmd(pacificToday());
  let calendarWindowEvents;
  let calendarRequest = 0;

  function calendarWindowBounds() {
    const today = parseYmd(pacificToday());
    return { min: addDays(today, -CAL_SYNC_PAST_DAYS), max: addDays(today, CAL_SYNC_FUTURE_DAYS) };
  }

  function clampToWindow(date) {
    const { min, max } = calendarWindowBounds();
    if (date < min) return min;
    if (date > max) return max;
    return date;
  }

  async function refreshCalendarWindowEvents() {
    const { min, max } = calendarWindowBounds();
    const request = ++calendarRequest;
    calendarWindowEvents = undefined;
    const rows = await fetchEventsInRange(ymd(min), ymd(max));
    if (request === calendarRequest) calendarWindowEvents = rows;
  }

  function updateCalTabsUI() {
    if (!calendarPageTabs) return;
    calendarPageTabs.querySelectorAll(".cal-tab").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.calView === calendarPageView);
    });
  }

  function updateCalNavButtonsState() {
    const { min, max } = calendarWindowBounds();
    let atMin, atMax;
    if (calendarPageView === "month") {
      atMin = calendarPageAnchor.getFullYear() === min.getFullYear() && calendarPageAnchor.getMonth() === min.getMonth();
      atMax = calendarPageAnchor.getFullYear() === max.getFullYear() && calendarPageAnchor.getMonth() === max.getMonth();
    } else if (calendarPageView === "week") {
      const first = startOfWeek(calendarPageAnchor);
      atMin = first <= min;
      atMax = addDays(first, 6) >= max;
    } else {
      atMin = ymd(calendarPageAnchor) <= ymd(min);
      atMax = ymd(addDays(calendarPageAnchor, 6)) >= ymd(max);
    }
    if (calendarPagePrev) calendarPagePrev.disabled = atMin;
    if (calendarPageNext) calendarPageNext.disabled = atMax;
  }

  function dayAttributes(d) {
    const label = d.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" });
    const { min, max } = calendarWindowBounds();
    return `type="button" data-day="${ymd(d)}" aria-label="${escapeHtml(label)}"${d < min || d > max ? " disabled" : ""}`;
  }

  calendarPageBody.addEventListener("click", event => {
    const day = event.target.closest("button[data-day]");
    if (!day || day.disabled) return;
    calendarPageAnchor = parseYmd(day.dataset.day);
    calendarPageView = "agenda";
    updateCalTabsUI();
    renderCalendarPage();
    calendarPageTabs.querySelector(".active").focus({ preventScroll: true });
  });

  function renderWeekView(todayStr) {
    const weekStart = startOfWeek(calendarPageAnchor);
    const weekEnd = addDays(weekStart, 6);
    calendarPageRange.textContent = `${weekStart.toLocaleDateString(undefined, { month: "short", day: "numeric" })} – ${weekEnd.toLocaleDateString(undefined, { month: "short", day: "numeric" })}`;
    const grouped = groupEventsByDate(calendarWindowEvents);
    let html = `<div class="cal-week-grid">`;
    for (let i = 0; i < 7; i++) {
      const d = addDays(weekStart, i);
      const dateStr = ymd(d);
      const dayEvents = grouped[dateStr] || [];
      html += `<button ${dayAttributes(d)} class="cal-week-day${dateStr === todayStr ? " is-today" : ""}">
        <div class="cal-week-day-label">${d.toLocaleDateString(undefined, { weekday: "short" })}</div>
        <div class="cal-week-day-num">${d.getDate()}</div>`;
      if (!dayEvents.length) {
        html += `<div class="cal-week-day-empty">—</div>`;
      } else {
        dayEvents.slice(0, 5).forEach((ev) => {
          html += `<div class="cal-week-event"><span class="event-dot" style="background:${feedColorFor(ev.feed_id)}"></span><span>${escapeHtml(ev.title)}</span></div>`;
        });
        if (dayEvents.length > 5) html += `<div class="cal-week-event">+${dayEvents.length - 5} more</div>`;
      }
      html += `</button>`;
    }
    html += `</div>`;
    calendarPageBody.innerHTML = html;
  }

  function renderMonthView(todayStr) {
    const year = calendarPageAnchor.getFullYear();
    const month = calendarPageAnchor.getMonth();
    calendarPageRange.textContent = calendarPageAnchor.toLocaleDateString(undefined, { month: "long", year: "numeric" });
    const firstOfMonth = new Date(year, month, 1);
    const gridStart = addDays(firstOfMonth, -firstOfMonth.getDay());
    const grouped = groupEventsByDate(calendarWindowEvents);
    const weekdayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    let html = `<div class="cal-month-grid">`;
    weekdayNames.forEach((w) => { html += `<div class="cal-month-weekday">${w}</div>`; });
    for (let i = 0; i < 42; i++) {
      const d = addDays(gridStart, i);
      const dateStr = ymd(d);
      const dayEvents = grouped[dateStr] || [];
      const isToday = dateStr === todayStr;
      const isOutside = d.getMonth() !== month;
      html += `<button ${dayAttributes(d)} class="cal-month-cell${isToday ? " is-today" : ""}${isOutside ? " is-outside" : ""}">
        <div class="cal-month-cell-num">${d.getDate()}</div>`;
      if (dayEvents.length) {
        html += `<div class="cal-month-dots">`;
        dayEvents.slice(0, 4).forEach((ev) => {
          html += `<span class="event-dot" style="background:${feedColorFor(ev.feed_id)}"></span>`;
        });
        html += `</div>`;
        if (dayEvents.length > 4) html += `<div class="cal-month-more">+${dayEvents.length - 4}</div>`;
      }
      html += `</button>`;
    }
    html += `</div>`;
    calendarPageBody.innerHTML = html;
  }

  function renderCalendarPage() {
    calendarPageBody.closest(".settings-panel").scrollTop = 0;
    if (calendarWindowEvents === undefined) return;
    if (!calendarWindowEvents) {
      calendarPageRange.textContent = "";
      calendarPageBody.textContent = "Calendar unavailable. Reopen to retry.";
      return;
    }
    const todayStr = pacificToday();
    if (calendarPageView === "agenda") {
      const rangeEnd = clampToWindow(addDays(calendarPageAnchor, 6));
      calendarPageRange.textContent = `${calendarPageAnchor.toLocaleDateString(undefined, { month: "short", day: "numeric" })} – ${rangeEnd.toLocaleDateString(undefined, { month: "short", day: "numeric" })}`;
      calendarPageBody.innerHTML = `<div class="agenda-days" id="calendarPageAgendaDays"></div>`;
      renderAgendaInto(el("calendarPageAgendaDays"), calendarWindowEvents, { fromDate: calendarPageAnchor, toDate: rangeEnd, todayStr });
    } else if (calendarPageView === "week") {
      renderWeekView(todayStr);
    } else {
      renderMonthView(todayStr);
    }
    updateCalNavButtonsState();
  }

  function navigateCalendarPage(direction) {
    registerInteraction();
    if (calendarPageView === "month") {
      const d = new Date(calendarPageAnchor);
      d.setMonth(d.getMonth() + direction, 1);
      calendarPageAnchor = clampToWindow(d);
    } else {
      calendarPageAnchor = clampToWindow(addDays(calendarPageAnchor, direction * 7));
    }
    renderCalendarPage();
  }

  async function openCalendarPage() {
    registerInteraction();
    if (!calendarPageOverlay) return;
    calendarPageView = "agenda";
    calendarPageAnchor = parseYmd(pacificToday());
    updateCalTabsUI();
    calendarPageOverlay.hidden = false;
    calendarPageRange.textContent = "";
    calendarPageBody.innerHTML = `<div class="agenda-days"><div class="agenda-day-empty">Loading…</div></div>`;
    await refreshCalendarWindowEvents();
    renderCalendarPage();
  }

  function closeCalendarPage() {
    if (calendarPageOverlay) calendarPageOverlay.hidden = true;
    registerInteraction();
  }

  if (openFullCalendarBtn) openFullCalendarBtn.addEventListener("click", openCalendarPage);
  if (calendarPageClose) calendarPageClose.addEventListener("click", closeCalendarPage);
  if (calendarPageOverlay) {
    calendarPageOverlay.addEventListener("click", (e) => {
      if (e.target === calendarPageOverlay) closeCalendarPage();
    });
  }
  if (calendarPagePrev) calendarPagePrev.addEventListener("click", () => navigateCalendarPage(-1));
  if (calendarPageNext) calendarPageNext.addEventListener("click", () => navigateCalendarPage(1));
  if (calendarPageTodayBtn) {
    calendarPageTodayBtn.addEventListener("click", () => {
      registerInteraction();
      calendarPageAnchor = parseYmd(pacificToday());
      renderCalendarPage();
    });
  }
  if (calendarPageTabs) {
    calendarPageTabs.addEventListener("click", (e) => {
      const btn = e.target.closest(".cal-tab");
      if (!btn) return;
      registerInteraction();
      calendarPageView = btn.dataset.calView;
      updateCalTabsUI();
      renderCalendarPage();
    });
  }

  // ---------- view / dock navigation ----------

  for (const [card, view] of [[weatherWidget, "weather"], [calendarWidget, "calendar"]]) {
    card.addEventListener("click", () => {
      showView(view);
      panels[view].querySelector("[data-close-panel]").focus({ preventScroll: true });
    });
    card.addEventListener("keydown", activateOnKey);
  }

  function showView(view) {
    Object.entries(panels).forEach(([name, panel]) => {
      panel.hidden = name !== view;
      if (!panel.hidden) panel.scrollTop = 0;
    });
    document.querySelectorAll(".dock-item").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.view === view);
    });
    if (view === "calendar") loadAndRenderAgendaPanel();
    if (view === "morning") window.scrollTo(0, 0);
  }

  dock.addEventListener("click", (e) => {
    const btn = e.target.closest(".dock-item");
    if (!btn) return;
    registerInteraction();
    showView(btn.dataset.view);
  });

  // Close button on each content panel, plus click-on-the-dimmed-backdrop
  // to dismiss — previously the only way out was clicking a different
  // dock item, which wasn't discoverable and left people feeling stuck.
  document.querySelectorAll("[data-close-panel]").forEach((btn) => {
    btn.addEventListener("click", () => {
      registerInteraction();
      showView("morning");
    });
  });
  Object.values(panels).forEach((panel) => {
    panel.addEventListener("click", (e) => {
      if (e.target === panel) {
        registerInteraction();
        showView("morning");
      }
    });
  });

  const DEFAULT_WATCH_TILES = [
    { label: "YouTube", url: "https://www.youtube.com" },
    { label: "Netflix", url: "https://www.netflix.com" },
    { label: "Peacock", url: "https://www.peacocktv.com" },
  ];
  let watchTiles = DEFAULT_WATCH_TILES.map((t) => ({ ...t, id: null }));

  function watchTileIconSvg(label) {
    const l = (label || "").toLowerCase();
    if (l.includes("youtube")) {
      return '<svg viewBox="0 0 24 24" width="28" height="28" fill="currentColor"><path d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.5 12 3.5 12 3.5s-7.5 0-9.4.6A3 3 0 0 0 .5 6.2 31.5 31.5 0 0 0 0 12a31.5 31.5 0 0 0 .5 5.8 3 3 0 0 0 2.1 2.1c1.9.6 9.4.6 9.4.6s7.5 0 9.4-.6a3 3 0 0 0 2.1-2.1A31.5 31.5 0 0 0 24 12a31.5 31.5 0 0 0-.5-5.8zM9.7 15.5V8.5L15.8 12l-6.1 3.5z"/></svg>';
    }
    if (l.includes("netflix")) {
      return '<svg viewBox="0 0 24 24" width="28" height="28" fill="currentColor"><path d="M5.4 3h3.6l3.2 8.6L15.4 3h3.6l-5.2 18h-3.6L5.4 3zm13.2 0h3.6L24 21h-3.6l-2.4-8.4L15.6 21H12l6.6-18z"/></svg>';
    }
    if (l.includes("peacock")) {
      return '<svg viewBox="0 0 24 24" width="28" height="28" fill="currentColor"><circle cx="12" cy="12" r="9"/><path d="M8 14c1.5-2 3-3 4-3s2.5 1 4 3" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>';
    }
    return '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="12" cy="12" r="9"/><path d="M10 8.5l6 3.5-6 3.5v-7z" fill="currentColor" stroke="none"/></svg>';
  }

  function watchTileClass(label) {
    const l = (label || "").toLowerCase();
    if (l.includes("youtube")) return "watch-tile-youtube";
    if (l.includes("netflix")) return "watch-tile-netflix";
    if (l.includes("peacock")) return "watch-tile-peacock";
    return "watch-tile-custom";
  }

  function renderWatchGrid() {
    if (!watchGrid) return;
    watchGrid.innerHTML = "";
    watchTiles.forEach((tile) => {
      if (!/^https?:\/\//i.test(tile.url)) return;
      const btn = document.createElement("button");
      btn.className = `watch-tile ${watchTileClass(tile.label)}`;
      btn.dataset.url = tile.url;
      btn.innerHTML = `
        <span class="watch-tile-icon" aria-hidden="true">${watchTileIconSvg(tile.label)}</span>
        <span class="watch-tile-name">${escapeHtml(tile.label)}</span>`;
      btn.addEventListener("click", () => {
        window.open(tile.url, "_blank", "noopener");
      });
      watchGrid.appendChild(btn);
    });
    if (!watchGrid.childElementCount) {
      const add = document.createElement("button");
      add.className = "ghost-btn";
      add.textContent = "Add streaming link";
      add.onclick = () => {
        showView("morning");
        openSettings();
        newWatchLabel.closest("details").open = true;
        newWatchLabel.focus();
      };
      watchGrid.appendChild(add);
    }
  }

  function renderWatchSettingsList() {
    if (!watchTileList) return;
    watchTileList.innerHTML = "";
    if (!watchTiles.length) {
      const li = document.createElement("li");
      li.className = "feed-list-empty";
      li.textContent = "No tiles yet.";
      watchTileList.appendChild(li);
      return;
    }
    watchTiles.forEach((tile) => {
      const li = document.createElement("li");
      li.innerHTML = `
        <span class="feed-info">
          <span class="feed-label">${escapeHtml(tile.label)}</span>
          <span class="feed-status">${escapeHtml(tile.url)}</span>
        </span>
        <button class="feed-remove-btn" data-watch-id="${escapeHtml(tile.id ?? "")}" aria-label="Remove ${escapeHtml(tile.label)}">
          <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 6l12 12M18 6 6 18"/></svg>
        </button>`;
      watchTileList.appendChild(li);
    });
  }

  async function loadWatchTiles() {
    const result = await withTimeout(
      db.from("solace_watch_tiles").select("id, label, url, sort_order").eq("enabled", true).order("sort_order", { ascending: true }),
      8000
    );
    if (!result || result.error) {
      console.warn("Solace: couldn't load watch tiles — keeping current tiles.", result && result.error);
      renderWatchGrid();
      renderWatchSettingsList();
      return;
    }
    if (Array.isArray(result.data)) {
      watchTiles = result.data.map((row) => ({ id: row.id, label: row.label, url: row.url }));
    }
    renderWatchGrid();
    renderWatchSettingsList();
  }

  if (watchTileList) {
    watchTileList.addEventListener("click", async (e) => {
      const btn = e.target.closest("[data-watch-id]");
      if (!btn || !btn.dataset.watchId) return;
      registerInteraction();
      const result = await withTimeout(db.from("solace_watch_tiles").delete().eq("id", btn.dataset.watchId), 8000);
      if (!result || result.error) {
        if (watchHint) watchHint.textContent = "Couldn't remove that tile — try again.";
        return;
      }
      await loadWatchTiles();
      if (watchHint) watchHint.textContent = "Removed.";
    });
  }

  if (addWatchBtn) {
    addWatchBtn.addEventListener("click", async () => {
      registerInteraction();
      const label = newWatchLabel.value.trim();
      const url = newWatchUrl.value.trim();
      if (!label || !url) {
        watchHint.textContent = "Add a label and a link first.";
        return;
      }
      if (!/^https?:\/\//i.test(url)) {
        watchHint.textContent = "That doesn't look like a link — should start with https://";
        return;
      }
      addWatchBtn.textContent = "Adding…";
      const result = await withTimeout(
        db.from("solace_watch_tiles").insert({ label, url, sort_order: watchTiles.length, enabled: true }),
        8000
      );
      addWatchBtn.textContent = "Add";
      if (!result || result.error) {
        watchHint.textContent = "Couldn't add that tile — try again.";
        return;
      }
      newWatchLabel.value = "";
      newWatchUrl.value = "";
      await loadWatchTiles();
      watchHint.textContent = "Added.";
    });
  }

  renderWatchGrid();

  function parseSpotifyEmbedUrl(input) {
    if (!input) return null;
    const trimmed = input.trim();
    if (!trimmed) return null;
    // spotify:playlist:<id> URI form
    let m = trimmed.match(/^spotify:(playlist|album|track|artist|show|episode):([a-zA-Z0-9]+)/i);
    if (m) return `https://open.spotify.com/embed/${m[1]}/${m[2]}`;
    // open.spotify.com/[embed/]<type>/<id>[?...] — covers regular share
    // links, embed links, and links with a trailing ?si=... token.
    m = trimmed.match(/open\.spotify\.com\/(?:embed\/)?(playlist|album|track|artist|show|episode)\/([a-zA-Z0-9]+)/i);
    if (m) return `https://open.spotify.com/embed/${m[1]}/${m[2]}`;
    return null;
  }

  function renderSpotifyEmbed() {
    const embedUrl = parseSpotifyEmbedUrl(settings.spotifyUrl);
    if (embedUrl) {
      if (spotifyEmbed.src !== embedUrl) spotifyEmbed.src = embedUrl;
      spotifyEmbedWrap.hidden = false;
      spotifyEmptyState.hidden = true;
    } else {
      spotifyEmbed.removeAttribute("src");
      spotifyEmbedWrap.hidden = true;
      spotifyEmptyState.hidden = false;
    }
  }

  function openSpotify() {
    const url = settings.spotifyUrl && settings.spotifyUrl.trim()
      ? settings.spotifyUrl.trim()
      : "https://open.spotify.com";
    const target = /^(https:\/\/open\.spotify\.com\/|spotify:)/i.test(url) ? url : "https://open.spotify.com";
    window.open(target, "_blank", "noopener");
  }

  musicPlayBtn.addEventListener("click", () => {
    registerInteraction();
    openSpotify();
  });

  document.addEventListener("keydown", event => {
    if (event.key !== "Escape" || !alertOverlay.hidden) return;
    if (!calendarPageOverlay.hidden) closeCalendarPage();
    else if (!settingsOverlay.hidden) closeSettings();
    else if (!briefingOverlay.hidden) closeBriefing();
    else showView("morning");
  });

  // ---------- ambient / idle mode ----------

  let lastInteraction = Date.now();

  function registerInteraction() {
    lastInteraction = Date.now();
    if (appEl.classList.contains("idle")) {
      appEl.classList.remove("idle");
      document.body.classList.remove("app-idle-host");
      stopSlideshow();
    }
  }

  function idleTick() {
    const overlayOpen = !briefingOverlay.hidden || !settingsOverlay.hidden || !alertOverlay.hidden || !calendarPageOverlay.hidden;
    const panelOpen = Object.values(panels).some((p) => !p.hidden);
    const idleMs = getIdleMs();
    if (!overlayOpen && !panelOpen && Date.now() - lastInteraction > idleMs) {
      if (!appEl.classList.contains("idle")) {
        appEl.classList.add("idle");
        document.body.classList.add("app-idle-host");
        startSlideshow();
      }
    }
  }

  ["mousemove", "touchstart", "keydown", "click", "wheel"].forEach((evt) => {
    window.addEventListener(evt, registerInteraction, { passive: true });
  });

  setInterval(idleTick, 1000);

  // ---------- morning briefing ----------

  let voices = [];
  const speechStatus = el("speechStatus");
  const retrySpeech = el("retrySpeech");
  const voiceHint = el("voiceHint");
  const heart = typeof createHeartVoice === "function" ? createHeartVoice(() => {
    ensureAudioContext();
    return audioCtx;
  }) : null;
  let previewing = false, previewRun = 0;
  function stopSpeech() {
    heart?.stop();
    window.speechSynthesis?.cancel();
    speechStatus.textContent = "";
    retrySpeech.hidden = true;
    retrySpeech.onclick = null;
  }
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && previewing) stopPreview();
  });
  function stopPreview() {
    ++previewRun;
    if (previewing) stopSpeech();
    previewing = false;
    voicePreviewBtn.textContent = "Preview";
    voiceHint.textContent = settingVoice.value === HEART ? "Kokoro AI · ~100 MB on first use" : "Device voice";
  }
  settingVoice.addEventListener("change", stopPreview);

  function loadVoices() {
    const selected = !settingsOverlay.hidden && settingVoice.selectedIndex >= 0 ? settingVoice.value : settings.voiceURI;
    try { voices = window.speechSynthesis?.getVoices() || []; } catch { voices = []; }
    settingVoice.innerHTML = "";
    const autoOpt = document.createElement("option");
    settingVoice.appendChild(new Option("Heart · AI", HEART));
    autoOpt.value = "device:default";
    autoOpt.textContent = "Device default";
    settingVoice.appendChild(autoOpt);

    // Network voices (server-rendered, e.g. Chrome's "Google" voices) sound
    // far more natural than the local/device ones most platforms fall back
    // to by default — surface those first instead of insertion order, and
    // label which is which so it's obvious what to try.
    const sorted = [...voices].sort((a, b) => {
      if (a.localService !== b.localService) return a.localService ? 1 : -1;
      const aEn = a.lang.startsWith("en") ? 0 : 1;
      const bEn = b.lang.startsWith("en") ? 0 : 1;
      if (aEn !== bEn) return aEn - bEn;
      return a.name.localeCompare(b.name);
    });

    sorted.forEach((v) => {
      const opt = document.createElement("option");
      opt.value = v.voiceURI;
      opt.textContent = `${v.name} (${v.lang}) · ${v.localService ? "Device" : "Network"}`;
      settingVoice.appendChild(opt);
    });
    settingVoice.value = selected || HEART;
  }

  loadVoices();
  window.speechSynthesis?.addEventListener?.("voiceschanged", loadVoices);

  async function previewVoice() {
    if (previewing) return stopPreview();
    const hint = voiceHint;
    if (settingVoice.value === HEART) {
      if (!heart) {
        hint.textContent = "Voice module unavailable. Reload Solace.";
        return;
      }
      stopSpeech();
      const run = ++previewRun;
      previewing = true;
      voicePreviewBtn.textContent = "Stop";
      const ok = await heart.preview(message => { if (run === previewRun) hint.textContent = message; });
      if (run !== previewRun) return;
      previewing = false;
      voicePreviewBtn.textContent = "Preview";
      if (ok) hint.textContent = "Heart is ready.";
      return;
    }
    if (!window.speechSynthesis) {
      hint.textContent = "Voice unavailable. The briefing still works on screen.";
      return;
    }
    window.speechSynthesis.cancel();
    const chosen = voices.find((v) => v.voiceURI === settingVoice.value);
    const utter = new SpeechSynthesisUtterance("Good morning. This is a preview of this voice.");
    if (chosen) utter.voice = chosen;
    utter.rate = 0.98;
    hint.textContent = "Starting preview…";
    utter.onstart = () => { hint.textContent = "Playing preview…"; };
    utter.onend = () => { hint.textContent = "Preview finished."; };
    utter.onerror = () => { hint.textContent = "Couldn't play this voice. Try another."; };
    try { window.speechSynthesis.speak(utter); }
    catch { utter.onerror(); }
  }

  if (voicePreviewBtn) {
    voicePreviewBtn.addEventListener("click", () => {
      registerInteraction();
      previewVoice();
    });
  }

  function speak(text, ahead) {
    if (!settings.voiceEnabled) return Promise.resolve(false);
    if (settings.voiceURI === HEART) {
      if (!heart) {
        speechStatus.textContent = "Voice module unavailable. Reload Solace.";
        return Promise.resolve(false);
      }
      return heart.say(text, message => {
        speechStatus.textContent = message === "Playing" ? "" : message;
      }, ahead);
    }
    return new Promise((resolve) => {
      if (!settings.voiceEnabled || !window.speechSynthesis) {
        resolve();
        return;
      }
      const utter = new SpeechSynthesisUtterance(text);
      const chosen = voices.find((v) => v.voiceURI === settings.voiceURI);
      if (chosen) utter.voice = chosen;
      utter.rate = 0.98;

      let settled = false;
      let timeout;
      const finish = (played) => {
        if (settled) return;
        settled = true;
        clearTimeout(timeout);
        resolve(played);
      };
      utter.onend = () => finish(true);
      utter.onerror = () => finish(false);

      // Safety net only — real completion should come from onend. Kept
      // generous on purpose: a briefing that runs a bit long is far
      // better than one that cuts a sentence off mid-word, which is what
      // a tight estimate here caused (the next stage's speak() call
      // cancels whatever is still speaking when it starts).
      const safetyMs = Math.max(4000, text.length * 110) + 4000;
      timeout = setTimeout(() => finish(false), safetyMs);
      try { window.speechSynthesis.speak(utter); }
      catch { finish(false); }
    });
  }

  function splitSentences(text) {
    const parts = text.match(/.*?(?:[.!?]+(?:\s+|$)|$)/gs);
    return parts && parts.length ? parts.map((s) => s.trim()).filter(Boolean) : [text];
  }

  async function speakStage(text, run, signal, nextStage) {
    if (!settings.voiceEnabled || (settings.voiceURI !== HEART && !window.speechSynthesis)) {
      await pause(Math.min(16000, Math.max(2000, text.split(/\s+/).length * 320)));
      return;
    }
    // Speaking one sentence per utterance (rather than one long utterance
    // per stage) sidesteps a known issue where some speech engines
    // silently stop partway through very long single utterances.
    const sentences = splitSentences(text);
    for (const [index, sentence] of sentences.entries()) {
      const ahead = sentences[index + 1] || (nextStage && splitSentences(nextStage)[0]);
      if (signal.aborted || !briefingActive || briefingRun !== run) return;
      const played = await speak(sentence, ahead);
      if (signal.aborted || briefingRun !== run) return;
      if (!played) {
        // A scheduled start may lack a user gesture. Retry the same stage, never
        // switch to browser speech or replay after a skip.
        if (settings.voiceURI === HEART) {
          if (retrySpeech.hidden && heart) {
            retrySpeech.hidden = false;
            const retry = await new Promise(resolve => {
              const abort = () => resolve(null);
              signal.addEventListener("abort", abort, { once: true });
              retrySpeech.onclick = () => {
                signal.removeEventListener("abort", abort);
                retrySpeech.hidden = true;
                retrySpeech.onclick = null;
                resolve(speak(sentence, ahead));
              };
            });
            if (signal.aborted || briefingRun !== run) return;
            if (retry) continue;
          }
        } else window.speechSynthesis?.cancel();
        await pause(Math.min(16000, Math.max(2000, text.split(/\s+/).length * 320)));
        return;
      }
    }
  }

  function pause(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  function withTimeout(promise, ms) {
    // The underlying fetch has no built-in deadline, so a slow or stuck
    // connection (a wifi hiccup, Supabase briefly unreachable) would
    // otherwise block whatever awaited it indefinitely — confirmed, not
    // theoretical: a blocked connection during testing left the briefing
    // stuck on "One moment…" forever with no way out but the close
    // button. The fetch keeps running in the background either way and
    // will still update the data whenever/if it resolves.
    return Promise.race([promise, pause(ms)]);
  }

  let briefingActive = false;
  let briefingRun = 0;
  const briefingNext = el("briefingNext");
  let skipStage;
  briefingNext.addEventListener("click", () => skipStage?.());

  const BRIEFING_STAGE_LABELS = {
    greeting: "Greeting",
    weather: "Weather",
    calendar: "Calendar",
    media: "Your choice",
  };

  function setBriefingProgress(stageIndex, totalStages) {
    const pct = Math.round(((stageIndex + 1) / totalStages) * 100);
    if (briefingProgressBar) briefingProgressBar.style.width = `${pct}%`;
  }

  function resetBriefingProgress() {
    if (briefingProgressBar) briefingProgressBar.style.width = "0%";
    if (briefingProgressLabel) briefingProgressLabel.textContent = "Morning briefing";
  }

  async function runMorningBriefing() {
    if (briefingActive) return;
    const run = ++briefingRun;
    briefingActive = true;
    if (settings.voiceEnabled && settings.voiceURI === HEART) {
      try { ensureAudioContext(); } catch { /* A tap can retry if audio is unavailable. */ }
    }
    briefingOverlay.hidden = false;
    briefingChoices.hidden = true;
    briefingText.textContent = "One moment…";
    briefingText.className = "briefing-text stage-visible";
    resetBriefingProgress();
    registerInteraction();

    // Refresh before speaking rather than trusting whatever the last
    // background sync happened to have (up to 5 minutes stale) — a
    // recent calendar/weather edit should always be reflected in the
    // thing that's about to be read aloud. Capped so a slow connection
    // doesn't block the whole briefing — proceeds with whatever data is
    // already on hand if the fetch takes too long.
    await withTimeout(loadFromSupabase(), 5000);
    updateDataSourceHint();
    if (!briefingActive || briefingRun !== run) return;

    renderStaticContent();
    const stages = getMorningBriefing(settings.name);

    for (let i = 0; i < stages.length; i++) {
      const stage = stages[i];
      if (!briefingActive || briefingRun !== run) return;

      if (briefingProgressLabel) {
        briefingProgressLabel.textContent = BRIEFING_STAGE_LABELS[stage.stage] || "Morning briefing";
      }
      setBriefingProgress(i, stages.length);

      briefingText.classList.remove("stage-visible");
      briefingText.classList.add("stage-enter");
      await pause(200);
      if (briefingRun !== run) return;
      briefingText.textContent = stage.text;
      briefingText.classList.remove("stage-enter");
      briefingText.classList.add("stage-visible");
      briefingText.scrollTop = 0;
      const stageController = new AbortController();
      const skipped = new Promise(resolve => {
        skipStage = () => {
          stageController.abort();
          stopSpeech();
          resolve();
        };
      });
      briefingNext.hidden = false;
      await Promise.race([speakStage(stage.text, run, stageController.signal, stages[i + 1]?.text).then(() => pause(500)), skipped]);
      if (!briefingActive || briefingRun !== run) return;
      briefingNext.hidden = true;
      speechStatus.textContent = "";
      skipStage = null;
    }

    if (!briefingActive || briefingRun !== run) return;
    setBriefingProgress(stages.length, stages.length);
    if (briefingProgressLabel) briefingProgressLabel.textContent = "All set";
    briefingChoices.hidden = false;
  }

  function closeBriefing() {
    ++briefingRun;
    skipStage?.();
    skipStage = null;
    briefingNext.hidden = true;
    briefingActive = false;
    stopSpeech();
    briefingOverlay.hidden = true;
    briefingChoices.hidden = true;
    resetBriefingProgress();
    registerInteraction();
  }

  async function finishBriefingWithClose(afterClose) {
    const run = briefingRun;
    if (!settings.morningClose) {
      closeBriefing();
      if (afterClose) await afterClose();
      return;
    }

    briefingChoices.hidden = true;
    const closeText = getMorningCloseText(settings.name);
    briefingText.classList.remove("stage-visible");
    briefingText.classList.add("stage-enter");
    await pause(150);
    if (briefingRun !== run) return;
    briefingText.textContent = closeText;
    briefingText.classList.remove("stage-enter");
    briefingText.classList.add("stage-visible");
    if (briefingProgressLabel) briefingProgressLabel.textContent = "All set";
    await speak(closeText);
    await pause(1200);
    if (briefingRun !== run) return;
    closeBriefing();
    if (afterClose) await afterClose();
  }

  startMorningCard.addEventListener("click", () => {
    registerInteraction();
    runMorningBriefing();
  });

  if (vanityStartBtn) {
    vanityStartBtn.addEventListener("click", () => {
      registerInteraction();
      runMorningBriefing();
    });
  }

  briefingClose.addEventListener("click", closeBriefing);

  briefingChoices.addEventListener("click", async (e) => {
    const btn = e.target.closest(".choice-btn");
    if (!btn) return;
    briefingChoices.hidden = true;
    const action = btn.dataset.action;

    const urls = {
      youtube: "https://www.youtube.com",
      netflix: "https://www.netflix.com",
      peacock: "https://www.peacocktv.com",
    };

    if (action === "music") {
      const hasEmbed = !!parseSpotifyEmbedUrl(settings.spotifyUrl);
      // External opens must occur inside the original user gesture on iOS.
      if (!hasEmbed) openSpotify();
      await finishBriefingWithClose(() => {
        if (hasEmbed) showView("music");
      });
    } else if (urls[action]) {
      window.open(urls[action], "_blank", "noopener");
      await finishBriefingWithClose();
    } else {
      await finishBriefingWithClose();
    }
  });

  // ---------- auto-start ----------

  let lastAutoStart;
  function checkAutoStart() {
    if (document.hidden || !settings.autoStart || briefingActive || !settingsOverlay.hidden || !alertOverlay.hidden) return;
    const now = new Date();
    const [h, m] = (settings.startTime || "07:00").split(":").map(Number);
    const target = new Date(now);
    target.setHours(h, m, 0, 0);
    const diffMs = now - target;
    const todayKey = ymd(now);

    if (diffMs >= 0 && diffMs < 60000) {
      let lastRun = null;
      try {
        lastRun = localStorage.getItem(AUTOSTART_KEY);
      } catch {
        lastRun = null;
      }
      if (lastRun !== todayKey && lastAutoStart !== todayKey) {
        lastAutoStart = todayKey;
        try {
          localStorage.setItem(AUTOSTART_KEY, todayKey);
        } catch {
          /* ignore */
        }
        runMorningBriefing();
      }
    }
  }

  // ---------- settings overlay ----------

  function openSettings() {
    settingName.value = settings.name;
    settingDevice.value = settings.deviceName;
    settingSpotifyUrl.value = settings.spotifyUrl || "";
    if (settingWeatherZip) settingWeatherZip.value = settings.weatherZip || "";
    if (weatherLocationHint) {
      weatherLocationHint.textContent = solaceData.weather.locationLabel
        ? `Currently: ${solaceData.weather.locationLabel}`
        : "Enter a 5-digit US ZIP code.";
    }
    settingStartTime.value = settings.startTime;
    if (settingDisplayMode) settingDisplayMode.value = settings.displayMode || "standard";
    toggleVoice.setAttribute("aria-checked", String(settings.voiceEnabled));
    toggleAutoStart.setAttribute("aria-checked", String(settings.autoStart));
    if (toggleSlideshow) toggleSlideshow.setAttribute("aria-checked", String(settings.idleSlideshow));
    if (toggleMorningClose) toggleMorningClose.setAttribute("aria-checked", String(settings.morningClose));
    settingVoice.value = settings.voiceURI || HEART;
    if (settingVoice.selectedIndex < 0) settingVoice.value = HEART;
    stopPreview();
    updateWallpaperHint();
    updateSlideshowHint();
    renderRoutineSettingsList();
    updateDataSourceHint();
    loadCalendarFeeds();
    renderWatchSettingsList();
    settingsOverlay.hidden = false;
    settingsOverlay.querySelector(".settings-panel").scrollTop = 0;
    settingsClose.focus({ preventScroll: true });
    registerInteraction();
  }

  function closeSettings() {
    stopPreview();
    stopSpeech();
    settingsOverlay.hidden = true;
    settingsBtn.focus({ preventScroll: true });
    registerInteraction();
  }

  settingsBtn.addEventListener("click", openSettings);
  settingsClose.addEventListener("click", closeSettings);
  settingsOverlay.addEventListener("click", (e) => {
    if (e.target === settingsOverlay) closeSettings();
  });

  [toggleVoice, toggleAutoStart, toggleSlideshow, toggleMorningClose].filter(Boolean).forEach((t) => {
    t.addEventListener("click", () => {
      const next = t.getAttribute("aria-checked") !== "true";
      t.setAttribute("aria-checked", String(next));
    });
  });

  wallpaperUploadBtn.addEventListener("click", () => wallpaperInput.click());

  wallpaperInput.addEventListener("change", async () => {
    const file = wallpaperInput.files[0];
    wallpaperInput.value = "";
    if (!file) return;

    registerInteraction();
    wallpaperHint.textContent = "Preparing photo…";
    wallpaperUploadBtn.disabled = true;

    try {
      const dataUrl = await compressWallpaperFile(file);
      applyWallpaper(dataUrl);
      persistWallpaper(dataUrl);
      wallpaperHint.textContent = "Wallpaper applied — syncing across devices…";

      const url = await withTimeout(uploadPhotoToStorage(dataUrl, "wallpaper"), 15000);
      if (url) {
        const result = await withTimeout(db.from("solace_settings").update({ wallpaper_url: url }).eq("id", 1), 8000);
        if (result && !result.error) {
          settings = { ...settings, wallpaperUrl: url };
          saveSettings();
          wallpaperHint.textContent = "Wallpaper saved — synced across your devices.";
        } else {
          wallpaperHint.textContent = "Wallpaper saved on this device, but couldn't sync — try again.";
        }
      } else {
        wallpaperHint.textContent = "Wallpaper saved on this device, but couldn't sync — try again.";
      }
    } catch {
      wallpaperHint.textContent = "Couldn't use that photo — try a different image.";
    } finally {
      wallpaperUploadBtn.disabled = false;
    }
  });

  wallpaperResetBtn.addEventListener("click", async () => {
    registerInteraction();
    try {
      localStorage.removeItem(WALLPAPER_KEY);
    } catch {
      /* ignore */
    }
    wallpaperEl.classList.remove("custom");
    wallpaperEl.style.removeProperty("--custom-wallpaper");
    updateWallpaperHint();
    wallpaperHint.textContent = "Restored the default wallpaper.";
    settings = { ...settings, wallpaperUrl: "" };
    saveSettings();
    await withTimeout(db.from("solace_settings").update({ wallpaper_url: null }).eq("id", 1), 8000);
  });

  if (slideshowUploadBtn) {
    slideshowUploadBtn.addEventListener("click", () => slideshowInput.click());
  }

  if (slideshowInput) {
    slideshowInput.addEventListener("change", async () => {
      const files = [...slideshowInput.files];
      slideshowInput.value = "";
      if (!files.length) return;
      registerInteraction();
      slideshowHint.textContent = "Uploading photos…";
      slideshowUploadBtn.disabled = true;
      try {
        let nextOrder = slideshowImages.length;
        let syncedAll = true;
        for (const file of files.slice(0, 8)) {
          const dataUrl = await compressWallpaperFile(file, { maxEdge: 1600, quality: 0.8 });
          const url = await withTimeout(uploadPhotoToStorage(dataUrl, "slideshow"), 15000);
          if (url) {
            const result = await withTimeout(
              db.from("solace_slideshow_images").insert({ image_url: url, sort_order: nextOrder++ }),
              8000
            );
            if (!result || result.error) syncedAll = false;
          } else {
            syncedAll = false;
          }
        }
        await loadSlideshowImages();
        if (!syncedAll) slideshowHint.textContent = "Some photos couldn't sync — try again.";
      } catch {
        slideshowHint.textContent = "Couldn't add those photos — try smaller images.";
      } finally {
        slideshowUploadBtn.disabled = false;
      }
    });
  }

  if (slideshowClearBtn) {
    slideshowClearBtn.addEventListener("click", async () => {
      registerInteraction();
      stopSlideshow();
      slideshowHint.textContent = "Clearing…";
      const result = await withTimeout(
        db.from("solace_slideshow_images").delete().gte("created_at", "1970-01-01T00:00:00Z"),
        8000
      );
      slideshowImages = [];
      saveSlideshow([]);
      updateSlideshowHint();
      slideshowHint.textContent = result && !result.error ? "Slideshow cleared." : "Cleared on this device — sync may retry later.";
    });
  }

  settingsSaveBtn.addEventListener("click", async () => {
    if (!settingWeatherZip.validity.valid) {
      settingWeatherZip.closest("details").open = true;
      settingWeatherZip.reportValidity();
      return;
    }
    if (settingSpotifyUrl.value.trim() && !parseSpotifyEmbedUrl(settingSpotifyUrl.value) &&
        !/^https:\/\/open\.spotify\.com(?:\/|$)/i.test(settingSpotifyUrl.value.trim())) {
      settingSpotifyUrl.closest("details").open = true;
      settingSpotifyUrl.setCustomValidity("Use a Spotify share link.");
      settingSpotifyUrl.reportValidity();
      settingSpotifyUrl.setCustomValidity("");
      return;
    }
    stopPreview();
    const previousZip = settings.weatherZip;
    const newZip = settingWeatherZip ? settingWeatherZip.value.trim() : previousZip;

    settings = {
      ...settings,
      name: settingName.value.trim() || defaultSettings.name,
      deviceName: settingDevice.value.trim() || defaultSettings.deviceName,
      spotifyUrl: settingSpotifyUrl.value.trim(),
      weatherZip: /^\d{5}$/.test(newZip) ? newZip : previousZip,
      voiceURI: settingVoice.value,
      voiceEnabled: toggleVoice.getAttribute("aria-checked") === "true",
      autoStart: toggleAutoStart.getAttribute("aria-checked") === "true",
      startTime: settingStartTime.value || defaultSettings.startTime,
      displayMode: settingDisplayMode ? settingDisplayMode.value : "standard",
      idleSlideshow: toggleSlideshow ? toggleSlideshow.getAttribute("aria-checked") === "true" : false,
      morningClose: toggleMorningClose ? toggleMorningClose.getAttribute("aria-checked") === "true" : true,
    };
    localSettingsPending = true;
    settings.pendingSync = true;
    if (settings.weatherZip !== previousZip) settings.pendingWeather = true;
    saveSettings();
    applyDisplayMode();
    renderStaticContent();
    renderClock();
    settingsSaveBtn.disabled = true;
    settingsSaveBtn.textContent = "Saving…";
    const saved = await persistSettingsToSupabase();
    settingsSaveBtn.disabled = false;
    settingsSaveBtn.textContent = "Save changes";
    if (!saved) {
      el("dataSourceHint").textContent = "Using local settings. Tap Save to retry sync.";
      return;
    }
    ++syncRevision;
    localSettingsPending = false;
    const syncWeather = settings.pendingWeather;
    delete settings.pendingSync;
    delete settings.pendingWeather;
    saveSettings();
    closeSettings();
    if (syncWeather) {
      await triggerWeatherSync();
      await withTimeout(loadFromSupabase(), 8000);
      renderStaticContent();
    }
  });

  nightModeBtn.addEventListener("click", () => {
    document.body.classList.toggle("night");
    nightModeBtn.textContent = document.body.classList.contains("night") ? "Day mode" : "Night mode";
  });

  // ---------- chime (synthesized — no audio file dependency) ----------

  let audioCtx = null;
  let chimeIntervalId = null;

  function ensureAudioContext() {
    // Browsers require an AudioContext to be created/resumed from a real
    // user gesture before it can produce sound — a timer or alarm can
    // fire with no gesture anywhere nearby, so this is called from clear,
    // deliberate gestures (starting a timer, adding an alarm) to "unlock"
    // audio ahead of time rather than only at the moment a chime is needed.
    if (!audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      audioCtx = new Ctx();
    }
    if (audioCtx.state === "suspended" || audioCtx.state === "interrupted") audioCtx.resume().catch(() => {});
  }

  function playChime() {
    ensureAudioContext();
    if (!audioCtx) return;
    const playTone = (freq, startTime, duration) => {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0, startTime);
      gain.gain.linearRampToValueAtTime(0.2, startTime + 0.02);
      gain.gain.linearRampToValueAtTime(0, startTime + duration);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(startTime);
      osc.stop(startTime + duration);
    };
    const playPattern = () => {
      const t = audioCtx.currentTime;
      playTone(880, t, 0.18);
      playTone(1108.7, t + 0.22, 0.18);
      playTone(1318.5, t + 0.44, 0.3);
    };
    playPattern();
    stopChime();
    chimeIntervalId = setInterval(playPattern, 2200);
  }

  function stopChime() {
    if (chimeIntervalId) {
      clearInterval(chimeIntervalId);
      chimeIntervalId = null;
    }
  }

  // ---------- shared timer/alarm alert ----------

  let snoozeContext = null;

  function fireAlert(text, { allowSnooze = false, snoozeMinutes = 5, kind = "timer" } = {}) {
    alertText.textContent = text;
    alertSnoozeBtn.hidden = !allowSnooze;
    alertSnoozeBtn.textContent = `Snooze ${snoozeMinutes} min`;
    snoozeContext = { kind, snoozeMinutes };
    alertOverlay.hidden = false;
    registerInteraction();
    playChime();
  }

  function dismissAlert() {
    alertOverlay.hidden = true;
    stopChime();
    registerInteraction();
  }

  alertDismissBtn.addEventListener("click", dismissAlert);

  alertSnoozeBtn.addEventListener("click", () => {
    const ctx = snoozeContext;
    dismissAlert();
    if (!ctx) return;
    if (ctx.kind === "timer") {
      startTimer(ctx.snoozeMinutes);
    } else if (ctx.kind === "alarm") {
      // Ephemeral on purpose — a snoozed alarm doesn't survive a reload,
      // same as most alarm clocks' snooze not surviving a power cycle.
      setTimeout(() => fireAlert(alertText.textContent, { allowSnooze: true, snoozeMinutes: ctx.snoozeMinutes, kind: "alarm" }), ctx.snoozeMinutes * 60000);
    }
  });

  // ---------- timer ----------

  const TIMER_KEY = "solace.timer";

  function loadTimerState() {
    try {
      const raw = localStorage.getItem(TIMER_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  function saveTimerState(state) {
    try {
      if (state) localStorage.setItem(TIMER_KEY, JSON.stringify(state));
      else localStorage.removeItem(TIMER_KEY);
    } catch {
      /* ignore */
    }
  }

  let timerState = loadTimerState(); // null | {endTs, durationMs} running | {pausedRemainingMs, durationMs} paused

  function formatMMSS(ms) {
    const totalSec = Math.max(0, Math.ceil(ms / 1000));
    const m = Math.floor(totalSec / 60);
    const s = totalSec % 60;
    return `${m}:${String(s).padStart(2, "0")}`;
  }

  function startTimer(minutes) {
    const durationMs = Math.round(minutes * 60000);
    timerState = { endTs: Date.now() + durationMs, durationMs };
    saveTimerState(timerState);
    renderTimerUI();
  }

  function pauseTimer() {
    if (!timerState || timerState.endTs == null) return;
    timerState = { pausedRemainingMs: Math.max(0, timerState.endTs - Date.now()), durationMs: timerState.durationMs };
    saveTimerState(timerState);
    renderTimerUI();
  }

  function resumeTimer() {
    if (!timerState || timerState.pausedRemainingMs == null) return;
    timerState = { endTs: Date.now() + timerState.pausedRemainingMs, durationMs: timerState.durationMs };
    saveTimerState(timerState);
    renderTimerUI();
  }

  function cancelTimer() {
    timerState = null;
    saveTimerState(null);
    renderTimerUI();
  }

  function renderTimerUI() {
    if (!timerState) {
      timerSetup.hidden = false;
      timerDisplay.hidden = true;
      timerBadge.hidden = true;
      return;
    }
    timerSetup.hidden = true;
    timerDisplay.hidden = false;
    timerBadge.hidden = false;

    const remaining = timerState.pausedRemainingMs != null ? timerState.pausedRemainingMs : timerState.endTs - Date.now();
    const label = formatMMSS(remaining);
    timerCountdown.textContent = label;
    timerBadgeText.textContent = label;
    timerPauseBtn.textContent = timerState.pausedRemainingMs != null ? "Resume" : "Pause";
  }

  function timerTick() {
    if (!timerState || timerState.pausedRemainingMs != null) return;
    const remaining = timerState.endTs - Date.now();
    if (remaining <= 0) {
      cancelTimer();
      fireAlert("Time's up!", { allowSnooze: true, snoozeMinutes: 5, kind: "timer" });
      return;
    }
    renderTimerUI();
  }

  document.querySelectorAll(".preset-chip").forEach((chip) => {
    chip.addEventListener("click", () => {
      registerInteraction();
      ensureAudioContext();
      startTimer(Number(chip.dataset.minutes));
    });
  });

  timerStartBtn.addEventListener("click", () => {
    registerInteraction();
    const minutes = Number(timerCustomMinutes.value);
    if (!timerCustomMinutes.reportValidity() || !Number.isInteger(minutes) || minutes < 1 || minutes > 180) return;
    ensureAudioContext();
    startTimer(minutes);
    timerCustomMinutes.value = "";
  });

  timerPauseBtn.addEventListener("click", () => {
    registerInteraction();
    if (timerState && timerState.pausedRemainingMs != null) resumeTimer();
    else pauseTimer();
  });

  timerCancelBtn.addEventListener("click", () => {
    registerInteraction();
    cancelTimer();
  });

  timerBadge.addEventListener("click", () => {
    registerInteraction();
    showView("timer");
  });

  setInterval(timerTick, 1000);

  // ---------- alarms ----------

  const ALARMS_KEY = "solace.alarms";
  const ALARM_FIRED_PREFIX = "solace.alarmFired.";

  function loadAlarms() {
    try {
      const raw = localStorage.getItem(ALARMS_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  function saveAlarms() {
    try {
      localStorage.setItem(ALARMS_KEY, JSON.stringify(alarms));
    } catch {
      /* ignore */
    }
  }

  let alarms = loadAlarms();

  function formatTimeHM(hhmm) {
    const [h, m] = hhmm.split(":").map(Number);
    const ampm = h >= 12 ? "PM" : "AM";
    const h12 = h % 12 || 12;
    return `${h12}:${String(m).padStart(2, "0")} ${ampm}`;
  }

  function renderAlarmList() {
    alarmList.innerHTML = "";
    if (!alarms.length) {
      const li = document.createElement("li");
      li.className = "feed-list-empty";
      li.textContent = "No alarms set.";
      alarmList.appendChild(li);
      return;
    }
    alarms
      .slice()
      .sort((a, b) => a.time.localeCompare(b.time))
      .forEach((alarm) => {
        const li = document.createElement("li");
        li.innerHTML = `
          <span class="feed-info">
            <span class="feed-label">${formatTimeHM(alarm.time)}${alarm.label ? " — " + escapeHtml(alarm.label) : ""}</span>
          </span>
          <span class="alarm-actions">
            <button class="toggle" data-alarm-toggle="${alarm.id}" role="switch" aria-checked="${alarm.enabled}"><span class="toggle-knob"></span></button>
            <button class="feed-remove-btn" data-alarm-remove="${alarm.id}" aria-label="Remove alarm">
              <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 6l12 12M18 6 6 18"/></svg>
            </button>
          </span>`;
        alarmList.appendChild(li);
      });
  }

  addAlarmBtn.addEventListener("click", () => {
    registerInteraction();
    ensureAudioContext();
    const time = newAlarmTime.value;
    if (!time) return;
    alarms.push({ id: crypto.randomUUID(), time, label: newAlarmLabel.value.trim(), enabled: true });
    saveAlarms();
    newAlarmTime.value = "";
    newAlarmLabel.value = "";
    renderAlarmList();
  });

  alarmList.addEventListener("click", (e) => {
    registerInteraction();
    const toggleBtn = e.target.closest("[data-alarm-toggle]");
    if (toggleBtn) {
      const alarm = alarms.find((a) => a.id === toggleBtn.dataset.alarmToggle);
      if (alarm) {
        alarm.enabled = !alarm.enabled;
        saveAlarms();
        renderAlarmList();
      }
      return;
    }
    const removeBtn = e.target.closest("[data-alarm-remove]");
    if (removeBtn) {
      alarms = alarms.filter((a) => a.id !== removeBtn.dataset.alarmRemove);
      saveAlarms();
      renderAlarmList();
    }
  });

  const firedAlarms = new Set();
  function checkAlarms() {
    if (!alertOverlay.hidden) return; // don't stack a new alert on top of one already ringing
    const now = new Date();
    const nowStr = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
    const todayKey = ymd(now);
    for (const alarm of alarms) {
      if (!alarm.enabled || alarm.time !== nowStr) continue;
      const firedKey = ALARM_FIRED_PREFIX + alarm.id + "." + todayKey;
      if (firedAlarms.has(firedKey)) continue;
      firedAlarms.add(firedKey);
      try {
        if (localStorage.getItem(firedKey)) continue;
        localStorage.setItem(firedKey, "1");
      } catch {
        /* ignore */
      }
      fireAlert(alarm.label ? `Alarm — ${alarm.label}` : "Alarm", { allowSnooze: true, snoozeMinutes: 9, kind: "alarm" });
      break; // one at a time — the next tick will catch any others
    }
  }

  setInterval(checkAlarms, 20000);

  // ---------- init ----------

  async function init() {
    applyDisplayMode();
    applyWallpaperFromStorage();
    renderStaticContent();
    markDataLoading();
    renderClock();
    renderTimerUI();
    timerTick();
    checkAlarms();
    renderAlarmList();
    renderRoutineList();
    updateSlideshowHint();
    setInterval(renderClock, 1000 * 10);
    setInterval(checkAutoStart, 20000);
    showView("morning");
    window.dispatchEvent(new Event("solace-ready"));

    async function refresh() {
      await loadFromSupabase();
      renderStaticContent({ animateWidgets: true });
      renderClock();
      updateDataSourceHint();
    }
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) return;
      registerInteraction();
      renderClock();
      timerTick();
      checkAlarms();
      checkAutoStart();
      if (!briefingActive) refresh();
    });
    setInterval(() => {
      if (!document.hidden && !briefingActive) refresh();
    }, 5 * 60 * 1000);
    await refresh();
    checkAutoStart();
    await Promise.allSettled([loadWatchTiles(), loadSlideshowImages(), loadCalendarFeeds()]);
  }

  init();
})();
