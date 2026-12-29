/* ==========================================================================
   BIRTHDAY CELEBRATION UNIVERSE — MAIN APPLICATION CONTROLLER
   ========================================================================== */

(function (ns) {
  "use strict";

  const { THEME_PRESETS, DEFAULT_CONFIG, STARTER_MEMORIES, PLAYLIST_TRACKS, CURATED_QUOTES, Storage, Audio, Confetti, Universe } = ns;

  // Application state
  let config = Storage.getConfig();
  let schedule = Storage.getSchedule();
  let rsvps = Storage.getRsvps();
  let wishes = Storage.getWishes();
  let likes = Storage.getLikes();
  let pollOptions = Storage.getPoll();
  let myVote = Storage.getMyVote();
  let uploadedPhotos = [];

  let currentFilter = "all";
  let currentLayout = "grid";
  let wishFilter = "all";
  let wishSort = "newest";
  let wishQuery = "";
  let quoteIndex = 0;
  let simulateArrival = false;
  let arrivalCelebrated = false;
  let lightboxList = [];
  let lightboxIndex = 0;
  let pendingUploadFiles = [];
  let rsvpStatus = "attending";
  let guestCount = 1;
  let prevSeconds = null;
  let activeStopId = null;

  const $ = (id) => document.getElementById(id);
  const RING_CIRCUMFERENCE = 2 * Math.PI * 52; // 326.73

  /* ------------------------------------------------------------------------
     UTILITIES
     ------------------------------------------------------------------------ */
  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function hexToRgbTriplet(hex) {
    const clean = (hex || "#f6c97a").replace("#", "");
    const full = clean.length === 3 ? clean.split("").map((c) => c + c).join("") : clean;
    const n = parseInt(full, 16);
    if (Number.isNaN(n)) return "246, 201, 122";
    return `${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}`;
  }

  function showToast(msg) {
    const wrap = $("toast-container");
    if (!wrap) return;
    const el = document.createElement("div");
    el.className = "toast";
    el.textContent = msg;
    wrap.appendChild(el);
    setTimeout(() => {
      el.style.opacity = "0";
      el.style.transform = "translateY(10px)";
      el.style.transition = "opacity 0.3s ease, transform 0.3s ease";
      setTimeout(() => el.remove(), 320);
    }, 3200);
  }

  function formatEventDate(isoStr) {
    const d = new Date(isoStr);
    if (Number.isNaN(d.getTime())) return isoStr;
    return d.toLocaleString(undefined, {
      weekday: "long",
      month: "long",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit"
    });
  }

  function formatRelativeTime(ts) {
    const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
    if (diffSec < 60) return "Just now";
    if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
    if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
    return `${Math.floor(diffSec / 86400)}d ago`;
  }

  function numberToWordsSimple(n) {
    const num = Math.max(1, Number(n) || 25);
    const suffix = (num % 100 >= 11 && num % 100 <= 13) ? "th"
      : num % 10 === 1 ? "st" : num % 10 === 2 ? "nd" : num % 10 === 3 ? "rd" : "th";
    return `${num}${suffix}`;
  }

  /* ------------------------------------------------------------------------
     SYNCHRONIZED THEME & PALETTE ENGINE
     ------------------------------------------------------------------------ */
  function getActivePalette() {
    const preset = THEME_PRESETS[config.theme] || THEME_PRESETS["cosmic-rose"];
    if (config.customColors) {
      return {
        ...preset,
        primary: config.customColors.primary || preset.primary,
        secondary: config.customColors.secondary || preset.secondary,
        bg: config.customColors.bg || preset.bg,
        fog: config.customColors.bg || preset.fog
      };
    }
    return preset;
  }

  function applyTheme(syncThree = true) {
    const root = document.documentElement;
    root.setAttribute("data-theme", config.theme);
    const pal = getActivePalette();

    if (config.customColors) {
      root.style.setProperty("--accent-primary", pal.primary);
      root.style.setProperty("--accent-secondary", pal.secondary);
      root.style.setProperty("--bg-void", pal.bg);
      root.style.setProperty("--accent-primary-rgb", hexToRgbTriplet(pal.primary));
      root.style.setProperty("--accent-secondary-rgb", hexToRgbTriplet(pal.secondary));
      root.style.setProperty("--three-bg", pal.bg);
      root.style.setProperty("--three-fog", pal.bg);
    } else {
      ["--accent-primary", "--accent-secondary", "--bg-void", "--accent-primary-rgb", "--accent-secondary-rgb", "--three-bg", "--three-fog"].forEach((prop) => {
        root.style.removeProperty(prop);
      });
    }

    root.style.setProperty("--glass-blur", `${config.glassBlur || 20}px`);

    // Sync color pickers in drawer
    if ($("custom-primary")) $("custom-primary").value = pal.primary;
    if ($("custom-secondary")) $("custom-secondary").value = pal.secondary;
    if ($("custom-bg")) $("custom-bg").value = pal.bg;
    if ($("wish-accent")) $("wish-accent").value = pal.primary;

    // Update theme swatch labels in Bento card
    const swatches = $("bento-swatches");
    if (swatches) {
      const names = pal.swatchNames || ["Void", "Primary", "Secondary", "Accent"];
      const spans = swatches.querySelectorAll("span");
      names.forEach((nm, i) => { if (spans[i]) spans[i].textContent = nm; });
    }

    // Highlight active preset tile
    document.querySelectorAll(".theme-swatch").forEach((el) => {
      el.classList.toggle("active", el.dataset.themeId === config.theme);
    });

    if (syncThree && Universe) {
      Universe.setPalette(pal);
    }
  }

  function renderThemePresets() {
    const grid = $("theme-preset-grid");
    if (!grid) return;
    grid.innerHTML = Object.values(THEME_PRESETS).map((t) => `
      <button type="button" class="theme-swatch ${config.theme === t.id ? "active" : ""}" data-theme-id="${t.id}">
        <div class="theme-preview-bar" style="background: linear-gradient(110deg, ${t.bg} 0%, ${t.primary} 42%, ${t.secondary} 75%, ${t.tertiary} 100%);"></div>
        <span>${escapeHtml(t.name)}</span>
      </button>
    `).join("");

    grid.querySelectorAll(".theme-swatch").forEach((btn) => {
      btn.addEventListener("click", () => {
        config.theme = btn.dataset.themeId;
        config.customColors = null;
        Storage.saveConfig(config);
        applyTheme(true);
        Audio.playSparkle();
        showToast(`Theme synced: ${THEME_PRESETS[config.theme].name}`);
      });
    });
  }

  /* ------------------------------------------------------------------------
     EVENT DETAILS HYDRATION
     ------------------------------------------------------------------------ */
  function applyEventContent() {
    const ord = numberToWordsSimple(config.age);
    const shortTitle = `${config.name}'s ${ord}`;
    document.title = `${shortTitle} — A Celestial Birthday Celebration`;

    $("brand-mark").textContent = (config.name || "E").trim().charAt(0).toUpperCase();
    $("brand-title").textContent = shortTitle;
    $("hero-eyebrow").textContent = config.eyebrow;
    $("hero-title").textContent = shortTitle;
    $("hero-age-chip").textContent = `✦ Celebrating ${config.age} Orbits Around the Sun ✦`;
    $("hero-subtitle").textContent = config.subtitle;
    $("hero-date-label").textContent = formatEventDate(config.eventDate);
    $("hero-venue-label").textContent = config.venue;
    $("hero-dress-label").textContent = config.dressCode;
    $("celebration-headline").textContent = `Happy ${ord} Birthday, ${config.name}!`;
    $("bento-story-title").textContent = `${config.age} Orbits, Endless Spark`;
    $("bento-dress-title").textContent = config.dressCode;
    $("schedule-venue-name").textContent = config.venue;
    $("schedule-venue-address").textContent = config.address;
    $("secret-toast").textContent = `"${config.secretToast}"`;
    $("footer-brand").textContent = `${shortTitle} Universe`;
    $("countdown-target-line").textContent = `Target Orbit · ${formatEventDate(config.eventDate)}`;

    // Sync stat orbit target
    const orbitEl = $("stat-orbits");
    if (orbitEl) orbitEl.textContent = config.age;
    const sunrisesEl = $("stat-sunrises");
    if (sunrisesEl) sunrisesEl.textContent = Math.round(config.age * 365.25).toLocaleString();

    // Backdrop photo tint
    const bgPhoto = $("backdrop-photo");
    if (config.backdropPhoto) {
      bgPhoto.style.backgroundImage = `url("${config.backdropPhoto}")`;
      bgPhoto.classList.add("active");
      $("btn-clear-backdrop").style.display = "inline-flex";
    } else {
      bgPhoto.classList.remove("active");
      bgPhoto.style.backgroundImage = "";
      $("btn-clear-backdrop").style.display = "none";
    }

    // Sync event inputs in customizer
    const map = {
      "cfg-name": config.name,
      "cfg-age": config.age,
      "cfg-eyebrow": config.eyebrow,
      "cfg-subtitle": config.subtitle,
      "cfg-date": config.eventDate,
      "cfg-venue": config.venue,
      "cfg-address": config.address,
      "cfg-dress": config.dressCode,
      "cfg-toast": config.secretToast
    };
    Object.entries(map).forEach(([id, val]) => {
      const el = $(id);
      if (el && document.activeElement !== el) el.value = val ?? "";
    });
  }

  /* ------------------------------------------------------------------------
     INTERACTIVE COUNTDOWN + .ICS EXPORT
     ------------------------------------------------------------------------ */
  function setRing(id, fraction) {
    const el = $(id);
    if (!el) return;
    const clamped = Math.min(1, Math.max(0, fraction));
    el.style.strokeDashoffset = (RING_CIRCUMFERENCE * (1 - clamped)).toFixed(2);
  }

  function updateCountdown() {
    const target = new Date(config.eventDate).getTime();
    const now = Date.now();
    const diff = simulateArrival ? 0 : Math.max(0, target - now);
    const isArrived = diff <= 0;

    $("celebration-banner").classList.toggle("visible", isArrived);
    $("btn-simulate-arrival").textContent = simulateArrival ? "Exit Arrival Preview" : "Preview Arrival Mode";

    const totalSec = Math.floor(diff / 1000);
    const days = Math.floor(totalSec / 86400);
    const hours = Math.floor((totalSec % 86400) / 3600);
    const minutes = Math.floor((totalSec % 3600) / 60);
    const seconds = totalSec % 60;

    $("cd-days").textContent = String(days).padStart(2, "0");
    $("cd-hours").textContent = String(hours).padStart(2, "0");
    $("cd-minutes").textContent = String(minutes).padStart(2, "0");
    const secEl = $("cd-seconds");
    secEl.textContent = String(seconds).padStart(2, "0");

    if (prevSeconds !== seconds) {
      secEl.classList.remove("tick");
      void secEl.offsetWidth;
      secEl.classList.add("tick");
      prevSeconds = seconds;
    }

    setRing("ring-days", days / 365);
    setRing("ring-hours", hours / 24);
    setRing("ring-minutes", minutes / 60);
    setRing("ring-seconds", seconds / 60);

    // Nav mini countdown
    $("nav-countdown").textContent = isArrived
      ? "Celebration Live!"
      : `${days}d · ${String(hours).padStart(2, "0")}h · ${String(minutes).padStart(2, "0")}m`;

    // Orbit progress bar inside Bento Highlights
    const orbitPct = isArrived ? 100 : Math.max(5, Math.min(99, Math.round((1 - Math.min(days, 365) / 365) * 100)));
    $("orbit-pct-label").textContent = `${orbitPct}% Complete`;
    $("orbit-fill").style.width = `${orbitPct}%`;

    if (isArrived && !arrivalCelebrated) {
      arrivalCelebrated = true;
      Confetti.fireworks(3);
      Universe.triggerWishStar();
      Audio.playWishChime();
    } else if (!isArrived) {
      arrivalCelebrated = false;
    }
  }

  function downloadICS() {
    const start = new Date(config.eventDate);
    if (Number.isNaN(start.getTime())) {
      showToast("Please pick a valid event date in Customize → Event.");
      return;
    }
    const end = new Date(start.getTime() + 4 * 3600 * 1000);
    const fmt = (d) => d.toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
    const title = `${config.name}'s ${numberToWordsSimple(config.age)} Birthday Celebration`;
    const ics = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//BirthdayUniverse//EN",
      "BEGIN:VEVENT",
      `UID:bday-${Date.now()}@celebration.local`,
      `DTSTAMP:${fmt(new Date())}`,
      `DTSTART:${fmt(start)}`,
      `DTEND:${fmt(end)}`,
      `SUMMARY:${title}`,
      `LOCATION:${config.venue} - ${config.address}`,
      `DESCRIPTION:${config.subtitle.replace(/\n/g, " ")} Dress Code: ${config.dressCode}.`,
      "END:VEVENT",
      "END:VCALENDAR"
    ].join("\r\n");

    const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${config.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-birthday.ics`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast("Calendar invite (.ics) downloaded!");
  }

  /* ------------------------------------------------------------------------
     BENTO HIGHLIGHTS: PLAYLIST, POLL, QUOTES, COUNT-UP STATS
     ------------------------------------------------------------------------ */
  function renderPlaylist() {
    const list = $("playlist-list");
    const activeId = Audio.getActiveTrackId();
    list.innerHTML = PLAYLIST_TRACKS.map((trk) => `
      <button type="button" class="track-row ${activeId === trk.id ? "playing" : ""}" data-track-id="${trk.id}">
        <div class="track-info">
          <strong>${escapeHtml(trk.title)}</strong>
          <span>${escapeHtml(trk.mood)}</span>
        </div>
        <div class="equalizer" aria-hidden="true"><i></i><i></i><i></i></div>
      </button>
    `).join("");

    list.querySelectorAll(".track-row").forEach((btn) => {
      btn.addEventListener("click", () => {
        const track = PLAYLIST_TRACKS.find((t) => t.id === btn.dataset.trackId);
        if (!track) return;
        const playing = Audio.playAmbientTrack(track);
        syncAudioButtons(Boolean(playing) || Audio.isEnabled());
        renderPlaylist();
        showToast(playing ? `Playing ambient mood: ${track.title}` : "Ambient sound paused");
      });
    });
  }

  function renderPoll() {
    const list = $("poll-list");
    const total = Math.max(1, pollOptions.reduce((sum, o) => sum + o.votes, 0));
    list.innerHTML = pollOptions.map((opt) => {
      const pct = Math.round((opt.votes / total) * 100);
      return `
        <button type="button" class="poll-option ${myVote === opt.id ? "voted" : ""}" data-poll-id="${opt.id}">
          <span class="poll-bar" style="width:${pct}%"></span>
          <span>${escapeHtml(opt.label)}</span>
          <span class="poll-pct">${pct}%</span>
        </button>
      `;
    }).join("");

    list.querySelectorAll(".poll-option").forEach((btn) => {
      btn.addEventListener("click", () => {
        const chosen = btn.dataset.pollId;
        if (myVote === chosen) return;
        if (myVote) {
          const prev = pollOptions.find((o) => o.id === myVote);
          if (prev && prev.votes > 0) prev.votes--;
        }
        const curr = pollOptions.find((o) => o.id === chosen);
        if (curr) curr.votes++;
        myVote = chosen;
        Storage.savePoll(pollOptions);
        Storage.saveMyVote(myVote);
        renderPoll();
        Audio.playSparkle();
        showToast(`Vote saved for ${curr.label}!`);
      });
    });
  }

  function renderQuote() {
    const q = CURATED_QUOTES[quoteIndex % CURATED_QUOTES.length];
    $("quote-text").textContent = `"${q.text}"`;
    $("quote-author").textContent = `— ${q.author}`;
  }

  /* ------------------------------------------------------------------------
     MEMORIES GALLERY + LOCAL PHOTO UPLOAD (INDEXEDDB + CANVAS COMPRESSION)
     ------------------------------------------------------------------------ */
  function getAllMemories() {
    return [...uploadedPhotos, ...STARTER_MEMORIES];
  }

  function getFilteredMemories() {
    const all = getAllMemories();
    if (currentFilter === "all") return all;
    if (currentFilter === "Uploaded") return all.filter((m) => m.isUploaded);
    return all.filter((m) => m.category === currentFilter);
  }

  function renderGallery() {
    const grid = $("gallery-grid");
    const items = getFilteredMemories();
    grid.className = `gallery-grid layout-${currentLayout}${items.length === 4 ? " count-4" : ""}`;
    lightboxList = items;

    if (!items.length) {
      grid.innerHTML = `<div class="empty-state glass-card">No photos in this album yet. Drop your favorite pictures above to add them!</div>`;
      updateDataCounts();
      return;
    }

    const tilts = [-2.2, 1.8, -1.4, 2.1, -1.7, 1.3];
    grid.innerHTML = items.map((m, idx) => {
      const liked = Boolean(likes.memories[m.id]);
      const likeCount = (m.likes || 0) + (liked ? 1 : 0);
      return `
        <article class="memory-card" data-memory-id="${escapeHtml(m.id)}" data-idx="${idx}" style="--tilt:${tilts[idx % tilts.length]}deg">
          <div class="memory-media">
            <img src="${escapeHtml(m.src)}" alt="${escapeHtml(m.title)}" loading="lazy" />
            <span class="memory-badge">${m.isUploaded ? "Uploaded" : escapeHtml(m.category)}</span>
            <button type="button" class="memory-like-btn ${liked ? "liked" : ""}" data-like-id="${escapeHtml(m.id)}" aria-label="Like ${escapeHtml(m.title)}">
              ♥ ${likeCount}
            </button>
          </div>
          <div class="memory-overlay">
            <h4 class="memory-title">${escapeHtml(m.title)}</h4>
            <div class="memory-meta">
              <span>${escapeHtml(m.category)}</span>
              <span>${escapeHtml(m.date)}</span>
            </div>
          </div>
          <div class="memory-polaroid-caption">
            <strong style="font-family:var(--font-display); font-size:1.15rem;">${escapeHtml(m.title)}</strong>
            <span style="font-family:var(--font-mono); font-size:0.7rem; opacity:0.65;">${escapeHtml(m.date)}</span>
          </div>
        </article>
      `;
    }).join("");

    grid.querySelectorAll(".memory-like-btn").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const id = btn.dataset.likeId;
        likes.memories[id] = !likes.memories[id];
        Storage.saveLikes(likes);
        renderGallery();
        Audio.playSparkle();
      });
    });

    grid.querySelectorAll(".memory-card").forEach((card) => {
      card.addEventListener("click", () => {
        openLightbox(Number(card.dataset.idx));
      });
    });

    updateDataCounts();
  }

  function compressImageFile(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error("Read failed"));
      reader.onload = (e) => {
        const img = new Image();
        img.onerror = () => reject(new Error("Decode failed"));
        img.onload = () => {
          const maxDim = 1600;
          let { width, height } = img;
          if (width > maxDim || height > maxDim) {
            const ratio = Math.min(maxDim / width, maxDim / height);
            width = Math.round(width * ratio);
            height = Math.round(height * ratio);
          }
          const c = document.createElement("canvas");
          c.width = width;
          c.height = height;
          c.getContext("2d").drawImage(img, 0, 0, width, height);
          resolve(c.toDataURL("image/jpeg", 0.84));
        };
        img.src = e.target.result;
      };
      reader.readAsDataURL(file);
    });
  }

  async function saveLocalFiles(files, meta = {}) {
    const valid = Array.from(files).filter((f) => f.type.startsWith("image/"));
    if (!valid.length) {
      showToast("Please select image files (JPG, PNG, or WebP).");
      return;
    }

    let savedCount = 0;
    for (const file of valid) {
      try {
        const dataUrl = await compressImageFile(file);
        const cleanName = file.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ");
        const photoObj = {
          id: `up-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          src: dataUrl,
          title: meta.title ? (valid.length > 1 ? `${meta.title} (${savedCount + 1})` : meta.title) : (cleanName || "Shared Memory"),
          date: meta.year || String(new Date().getFullYear()),
          category: meta.category || "Celebrations",
          caption: meta.caption || "Uploaded directly from your device to this private birthday gallery.",
          likes: 0,
          isUploaded: true,
          createdAt: Date.now()
        };
        await Storage.saveUploadedPhoto(photoObj);
        uploadedPhotos.unshift(photoObj);
        savedCount++;
      } catch (err) {
        console.warn("Image upload error:", err);
      }
    }

    if (savedCount > 0) {
      currentFilter = "all";
      document.querySelectorAll("#gallery-filters .pill-btn").forEach((b) => {
        b.classList.toggle("active", b.dataset.filter === "all");
      });
      renderGallery();
      Confetti.burst({ count: 60 });
      Audio.playSparkle();
      showToast(`Added ${savedCount} photo${savedCount > 1 ? "s" : ""} to the gallery!`);
    }
  }

  function openLightbox(idx) {
    if (!lightboxList.length) return;
    lightboxIndex = (idx + lightboxList.length) % lightboxList.length;
    const item = lightboxList[lightboxIndex];
    if (!item) return;

    $("lightbox-img").src = item.src;
    $("lightbox-img").alt = item.title;
    $("lightbox-cat").textContent = item.isUploaded ? "Your Upload" : item.category;
    $("lightbox-title").textContent = item.title;
    $("lightbox-date").textContent = item.date;
    $("lightbox-caption").textContent = item.caption;
    const liked = Boolean(likes.memories[item.id]);
    $("lightbox-like-btn").textContent = liked ? `♥ Liked (${(item.likes || 0) + 1})` : `♥ Like Photo (${item.likes || 0})`;
    $("lightbox-delete-btn").style.display = item.isUploaded ? "inline-flex" : "none";

    openModal("lightbox-modal");
  }

  /* ------------------------------------------------------------------------
     PARTY SCHEDULE & RSVP
     ------------------------------------------------------------------------ */
  function renderSchedule() {
    const list = $("timeline-list");
    list.innerHTML = schedule.map((item, idx) => `
      <div class="timeline-item ${activeStopId === item.id || (!activeStopId && idx === 0) ? "active" : ""}" data-stop-id="${escapeHtml(item.id)}">
        <div class="timeline-head">
          <span class="timeline-time">${escapeHtml(item.time)}</span>
          ${item.isCustom ? `<button type="button" class="btn btn-ghost btn-sm" style="padding:0.15rem 0.5rem; font-size:0.7rem;" data-del-stop="${escapeHtml(item.id)}">Remove</button>` : ""}
        </div>
        <div class="timeline-title">${escapeHtml(item.title)}</div>
        <div class="timeline-desc">${escapeHtml(item.desc)}</div>
      </div>
    `).join("");

    list.querySelectorAll(".timeline-item").forEach((el) => {
      el.addEventListener("click", () => {
        activeStopId = el.dataset.stopId;
        renderSchedule();
      });
    });

    list.querySelectorAll("[data-del-stop]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        schedule = schedule.filter((s) => s.id !== btn.dataset.delStop);
        Storage.saveSchedule(schedule);
        renderSchedule();
        showToast("Timeline stop removed.");
      });
    });
  }

  function renderRsvpSummary() {
    const attending = rsvps.filter((r) => r.status === "attending");
    const totalGuests = attending.reduce((sum, r) => sum + (Number(r.guests) || 1), 0);
    const songs = rsvps.filter((r) => r.song && r.song.trim()).length;

    $("rsvp-confirmed-count").textContent = attending.length;
    $("rsvp-total-guests").textContent = totalGuests;
    $("rsvp-songs-count").textContent = songs;
    updateDataCounts();
  }

  function renderTicket(entry) {
    $("rsvp-ticket-slot").innerHTML = `
      <div class="rsvp-ticket">
        <div style="display:flex; justify-content:space-between; align-items:center;">
          <span class="ticket-code">PASS · ${escapeHtml(entry.code)}</span>
          <span class="status-pill status-${escapeHtml(entry.status)}">${escapeHtml(entry.status)}</span>
        </div>
        <h4 class="ticket-name">${escapeHtml(entry.name)}</h4>
        <div class="ticket-meta">
          <span>Guests: <strong>${entry.guests}</strong></span>
          <span>Meal: <strong>${escapeHtml(entry.meal)}</strong></span>
          ${entry.song ? `<span>Song: <strong>${escapeHtml(entry.song)}</strong></span>` : ""}
        </div>
        <button type="button" class="btn btn-secondary btn-sm" id="btn-ticket-ics">Download Calendar Invite (.ics)</button>
      </div>
    `;
    const ticketIcs = $("btn-ticket-ics");
    if (ticketIcs) ticketIcs.addEventListener("click", downloadICS);
  }

  function renderGuestListModal() {
    const wrap = $("guests-modal-list");
    if (!rsvps.length) {
      wrap.innerHTML = `<p class="bento-copy" style="text-align:center; padding:1.5rem 0;">No RSVPs recorded yet. Be the first to reserve a seat!</p>`;
      return;
    }
    wrap.innerHTML = rsvps.map((r) => `
      <div class="guest-list-item">
        <div>
          <strong>${escapeHtml(r.name)}</strong>
          <div style="font-size:0.76rem; color:var(--text-muted);">${r.guests} guest${r.guests > 1 ? "s" : ""} · ${escapeHtml(r.meal)}${r.song ? ` · ♪ ${escapeHtml(r.song)}` : ""}</div>
        </div>
        <span class="status-pill status-${escapeHtml(r.status)}">${escapeHtml(r.status)}</span>
      </div>
    `).join("");
  }

  /* ------------------------------------------------------------------------
     WISHES GUESTBOOK
     ------------------------------------------------------------------------ */
  function renderWishes() {
    const grid = $("wishes-grid");
    let list = [...wishes];

    if (wishFilter !== "all") {
      list = list.filter((w) => w.relation === wishFilter);
    }
    if (wishQuery.trim()) {
      const q = wishQuery.trim().toLowerCase();
      list = list.filter((w) =>
        (w.name || "").toLowerCase().includes(q) ||
        (w.message || "").toLowerCase().includes(q) ||
        (w.badge || "").toLowerCase().includes(q)
      );
    }

    if (wishSort === "loved") {
      list.sort((a, b) => ((b.likes || 0) + (likes.wishes[b.id] ? 1 : 0)) - ((a.likes || 0) + (likes.wishes[a.id] ? 1 : 0)));
    } else {
      list.sort((a, b) => (b.ts || 0) - (a.ts || 0));
    }

    $("stat-wishes-live").textContent = wishes.length;
    updateDataCounts();

    if (!list.length) {
      grid.innerHTML = `<div class="empty-state glass-card">No matching wishes yet. Share the first note above!</div>`;
      return;
    }

    grid.innerHTML = list.map((w) => {
      const liked = Boolean(likes.wishes[w.id]);
      const count = (w.likes || 0) + (liked ? 1 : 0);
      const initial = (w.name || "G").trim().charAt(0).toUpperCase();
      return `
        <article class="glass-card wish-card" style="--wish-accent: ${escapeHtml(w.accent || "#f6c97a")}">
          <div class="wish-head">
            <div class="wish-author-wrap">
              <div class="wish-avatar">${escapeHtml(initial)}</div>
              <div>
                <div class="wish-author">${escapeHtml(w.name)}</div>
                <div class="wish-relation">${escapeHtml(w.relation)}</div>
              </div>
            </div>
            <span class="wish-badge">${escapeHtml(w.badge)}</span>
          </div>
          <p class="wish-message">${escapeHtml(w.message)}</p>
          <div class="wish-footer">
            <span>${formatRelativeTime(w.ts)}</span>
            <div class="wish-actions">
              ${w.isUser ? `<button type="button" class="btn btn-ghost btn-sm" style="padding:0.2rem 0.55rem; font-size:0.7rem;" data-del-wish="${escapeHtml(w.id)}">Delete</button>` : ""}
              <button type="button" class="heart-btn ${liked ? "liked" : ""}" data-wish-like="${escapeHtml(w.id)}">
                ♥ ${count}
              </button>
            </div>
          </div>
        </article>
      `;
    }).join("");

    grid.querySelectorAll("[data-wish-like]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.dataset.wishLike;
        likes.wishes[id] = !likes.wishes[id];
        Storage.saveLikes(likes);
        renderWishes();
        Audio.playSparkle();
      });
    });

    grid.querySelectorAll("[data-del-wish]").forEach((btn) => {
      btn.addEventListener("click", () => {
        wishes = wishes.filter((w) => w.id !== btn.dataset.delWish);
        Storage.saveWishes(wishes);
        renderWishes();
        showToast("Wish removed from guestbook.");
      });
    });
  }

  /* ------------------------------------------------------------------------
     CAKE CANDLES FINALE
     ------------------------------------------------------------------------ */
  function checkAllCandlesOut() {
    const candles = Array.from(document.querySelectorAll("#candles-row .candle"));
    const allOut = candles.every((c) => c.classList.contains("out"));
    if (allOut) {
      $("secret-toast").classList.add("visible");
      $("finale-instruction").textContent = "Your wish is drifting among the stars. Happy Birthday!";
      Confetti.fireworks(4);
      Universe.triggerWishStar();
      Audio.playWishChime();
    }
  }

  /* ------------------------------------------------------------------------
     DRAWER, MODALS & DATA COUNTS
     ------------------------------------------------------------------------ */
  function openCustomizer() {
    $("customizer-drawer").classList.add("open");
    $("drawer-backdrop").classList.add("open");
    $("customizer-drawer").setAttribute("aria-hidden", "false");
    updateDataCounts();
  }

  function closeCustomizer() {
    $("customizer-drawer").classList.remove("open");
    $("drawer-backdrop").classList.remove("open");
    $("customizer-drawer").setAttribute("aria-hidden", "true");
  }

  function openModal(id) {
    const m = $(id);
    if (m) m.classList.add("open");
  }

  function closeModal(id) {
    const m = $(id);
    if (m) m.classList.remove("open");
  }

  function updateDataCounts() {
    if ($("data-photos-count")) $("data-photos-count").textContent = getAllMemories().length;
    if ($("data-uploads-count")) $("data-uploads-count").textContent = uploadedPhotos.length;
    if ($("data-rsvps-count")) $("data-rsvps-count").textContent = rsvps.length;
    if ($("data-wishes-count")) $("data-wishes-count").textContent = wishes.length;
  }

  function syncAudioButtons(on) {
    const navBtn = $("btn-nav-audio");
    const toggle = $("toggle-audio");
    if (navBtn) navBtn.setAttribute("aria-pressed", String(on));
    if (toggle) {
      toggle.classList.toggle("on", on);
      toggle.setAttribute("aria-pressed", String(on));
    }
    const icon = $("audio-icon");
    if (icon) {
      icon.innerHTML = on
        ? `<path d="M11 5L6 9H2v6h4l5 4V5z"></path><path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path><path d="M19.07 4.93a10 10 0 0 1 0 14.14"></path>`
        : `<path d="M11 5L6 9H2v6h4l5 4V5z"></path><line x1="23" y1="9" x2="17" y2="15"></line><line x1="17" y1="9" x2="23" y2="15"></line>`;
    }
  }

  /* ------------------------------------------------------------------------
     SCROLL EFFECTS, REVEALS & SPOTLIGHT TRACKING
     ------------------------------------------------------------------------ */
  function setupScrollAndMotion() {
    const progressEl = $("scroll-progress");
    const navbar = $("navbar");
    const sections = ["hero", "countdown", "highlights", "memories", "schedule", "wishes", "finale"];

    function onScroll() {
      const y = window.scrollY;
      const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      progressEl.style.width = `${(y / max) * 100}%`;
      navbar.classList.toggle("scrolled", y > 24);
      const fab = $("fab-customize");
      if (fab) fab.classList.toggle("visible", y > 260);

      let current = "hero";
      for (const id of sections) {
        const el = $(id);
        if (el && el.getBoundingClientRect().top <= window.innerHeight * 0.42) {
          current = id;
        }
      }

      document.querySelectorAll("[data-section]").forEach((link) => {
        link.classList.toggle("active", link.dataset.section === current);
      });
    }

    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();

    // IntersectionObserver reveal animations + count-up stats
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("visible");
          entry.target.querySelectorAll("[data-count]").forEach((el) => {
            if (el.dataset.counted) return;
            el.dataset.counted = "1";
            const targetVal = Number(el.dataset.count) || 0;
            if (targetVal <= 0) return;
            if (el.id === "stat-orbits") {
              el.textContent = String(config.age);
              return;
            }
            if (el.id === "stat-sunrises") {
              el.textContent = Math.round(config.age * 365.25).toLocaleString();
              return;
            }
            const startTime = performance.now();
            const duration = 900;
            const step = (now) => {
              const p = Math.min(1, (now - startTime) / duration);
              const eased = 1 - Math.pow(1 - p, 3);
              el.textContent = Math.round(targetVal * eased).toLocaleString();
              if (p < 1) requestAnimationFrame(step);
            };
            requestAnimationFrame(step);
          });
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12 });

    document.querySelectorAll(".reveal").forEach((el) => observer.observe(el));

    // Card pointer spotlight tracking
    document.addEventListener("pointermove", (e) => {
      const card = e.target.closest(".glass-card");
      if (!card) return;
      const r = card.getBoundingClientRect();
      card.style.setProperty("--mx", `${e.clientX - r.left}px`);
      card.style.setProperty("--my", `${e.clientY - r.top}px`);
    }, { passive: true });
  }

  /* ------------------------------------------------------------------------
     EVENT BINDINGS
     ------------------------------------------------------------------------ */
  function bindEvents() {
    // Theme quick cycle button
    $("btn-cycle-theme").addEventListener("click", () => {
      const ids = Object.keys(THEME_PRESETS);
      const next = ids[(ids.indexOf(config.theme) + 1) % ids.length];
      config.theme = next;
      config.customColors = null;
      Storage.saveConfig(config);
      applyTheme(true);
      Audio.playSparkle();
      showToast(`Theme synced: ${THEME_PRESETS[next].name}`);
    });

    // Audio toggle in navbar
    $("btn-nav-audio").addEventListener("click", () => {
      config.audioEnabled = !Audio.isEnabled();
      Audio.setEnabled(config.audioEnabled);
      Storage.saveConfig(config);
      syncAudioButtons(config.audioEnabled);
      if (config.audioEnabled) Audio.playSparkle(true);
      showToast(config.audioEnabled ? "Celebration chimes enabled" : "Audio muted");
    });

    // Confetti triggers
    $("btn-nav-confetti").addEventListener("click", () => {
      Confetti.burst({ count: 95, y: window.innerHeight * 0.25 });
      Universe.triggerWishStar();
      Audio.playSparkle();
    });
    $("btn-hero-celebrate").addEventListener("click", () => {
      Confetti.fireworks(2);
      Universe.triggerWishStar();
      Audio.playWishChime();
    });

    // Mobile menu
    $("btn-mobile-menu").addEventListener("click", () => {
      const nav = $("mobile-nav");
      const open = nav.classList.toggle("open");
      $("btn-mobile-menu").setAttribute("aria-expanded", String(open));
    });
    document.querySelectorAll("#mobile-nav a").forEach((a) => {
      a.addEventListener("click", () => $("mobile-nav").classList.remove("open"));
    });

    // Countdown controls
    $("btn-download-ics").addEventListener("click", downloadICS);
    $("btn-copy-details").addEventListener("click", () => {
      const txt = `${config.name}'s ${numberToWordsSimple(config.age)} Birthday Celebration\nWhen: ${formatEventDate(config.eventDate)}\nWhere: ${config.venue} (${config.address})\nDress Code: ${config.dressCode}`;
      navigator.clipboard?.writeText(txt).then(
        () => showToast("Event invite copied to clipboard!"),
        () => showToast("Invite ready — copy from the event header.")
      );
    });
    $("btn-simulate-arrival").addEventListener("click", () => {
      simulateArrival = !simulateArrival;
      updateCountdown();
    });

    // Bento next quote
    $("btn-next-quote").addEventListener("click", () => {
      quoteIndex = (quoteIndex + 1) % CURATED_QUOTES.length;
      renderQuote();
    });

    // Gallery filters & layout toggle
    $("gallery-filters").querySelectorAll(".pill-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        currentFilter = btn.dataset.filter;
        $("gallery-filters").querySelectorAll(".pill-btn").forEach((b) => b.classList.toggle("active", b === btn));
        renderGallery();
      });
    });

    document.querySelectorAll(".layout-toggle button").forEach((btn) => {
      btn.addEventListener("click", () => {
        currentLayout = btn.dataset.layout;
        document.querySelectorAll(".layout-toggle button").forEach((b) => b.classList.toggle("active", b === btn));
        renderGallery();
      });
    });

    // Inline dropzone
    const dropzone = $("inline-dropzone");
    const quickInput = $("quick-file-input");
    dropzone.addEventListener("click", () => quickInput.click());
    dropzone.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        quickInput.click();
      }
    });
    dropzone.addEventListener("dragover", (e) => {
      e.preventDefault();
      dropzone.classList.add("dragover");
    });
    dropzone.addEventListener("dragleave", () => dropzone.classList.remove("dragover"));
    dropzone.addEventListener("drop", (e) => {
      e.preventDefault();
      dropzone.classList.remove("dragover");
      if (e.dataTransfer?.files?.length) saveLocalFiles(e.dataTransfer.files);
    });
    quickInput.addEventListener("change", (e) => {
      if (e.target.files?.length) {
        saveLocalFiles(e.target.files);
        quickInput.value = "";
      }
    });

    // Upload modal
    $("btn-open-upload").addEventListener("click", () => openModal("upload-modal"));
    $("upload-file-input").addEventListener("change", (e) => {
      pendingUploadFiles = Array.from(e.target.files || []);
      const preview = $("upload-preview-grid");
      preview.innerHTML = "";
      pendingUploadFiles.slice(0, 6).forEach((f) => {
        const url = URL.createObjectURL(f);
        const div = document.createElement("div");
        div.className = "upload-preview-thumb";
        div.innerHTML = `<img src="${url}" alt="preview" />`;
        preview.appendChild(div);
      });
    });
    $("upload-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!pendingUploadFiles.length) {
        showToast("Choose at least one photo first.");
        return;
      }
      await saveLocalFiles(pendingUploadFiles, {
        title: $("upload-title").value.trim(),
        year: $("upload-year").value.trim(),
        category: $("upload-category").value,
        caption: $("upload-caption").value.trim()
      });
      pendingUploadFiles = [];
      $("upload-form").reset();
      $("upload-preview-grid").innerHTML = "";
      closeModal("upload-modal");
    });

    // Lightbox controls
    $("lightbox-prev").addEventListener("click", () => openLightbox(lightboxIndex - 1));
    $("lightbox-next").addEventListener("click", () => openLightbox(lightboxIndex + 1));
    $("lightbox-like-btn").addEventListener("click", () => {
      const item = lightboxList[lightboxIndex];
      if (!item) return;
      likes.memories[item.id] = !likes.memories[item.id];
      Storage.saveLikes(likes);
      renderGallery();
      openLightbox(lightboxIndex);
    });
    $("lightbox-backdrop-btn").addEventListener("click", () => {
      const item = lightboxList[lightboxIndex];
      if (!item) return;
      config.backdropPhoto = item.src;
      Storage.saveConfig(config);
      applyEventContent();
      showToast("Soft backdrop tint updated from this memory!");
    });
    $("lightbox-delete-btn").addEventListener("click", async () => {
      const item = lightboxList[lightboxIndex];
      if (!item || !item.isUploaded) return;
      await Storage.deleteUploadedPhoto(item.id);
      uploadedPhotos = uploadedPhotos.filter((p) => p.id !== item.id);
      if (config.backdropPhoto === item.src) {
        config.backdropPhoto = null;
        Storage.saveConfig(config);
        applyEventContent();
      }
      closeModal("lightbox-modal");
      renderGallery();
      showToast("Uploaded photo deleted.");
    });

    // Copy venue address
    $("btn-copy-address").addEventListener("click", () => {
      navigator.clipboard?.writeText(`${config.venue}, ${config.address}`).then(
        () => showToast("Venue address copied!"),
        () => showToast("Address: " + config.address)
      );
    });

    // Add timeline stop
    $("btn-add-stop").addEventListener("click", () => openModal("stop-modal"));
    $("stop-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const time = $("stop-time").value.trim();
      const title = $("stop-title").value.trim();
      if (!time || !title) return;
      schedule.push({
        id: `stop-${Date.now()}`,
        time,
        title,
        desc: $("stop-desc").value.trim() || "Celebration moment with friends and family.",
        isCustom: true
      });
      Storage.saveSchedule(schedule);
      renderSchedule();
      $("stop-form").reset();
      closeModal("stop-modal");
      showToast("Added stop to the party timeline!");
    });

    // RSVP interactions
    $("rsvp-status-group").querySelectorAll(".seg-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        rsvpStatus = btn.dataset.status;
        $("rsvp-status-group").querySelectorAll(".seg-btn").forEach((b) => b.classList.toggle("active", b === btn));
      });
    });
    $("guest-minus").addEventListener("click", () => {
      guestCount = Math.max(1, guestCount - 1);
      $("guest-count-val").textContent = guestCount;
    });
    $("guest-plus").addEventListener("click", () => {
      guestCount = Math.min(12, guestCount + 1);
      $("guest-count-val").textContent = guestCount;
    });
    $("rsvp-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const name = $("rsvp-name").value.trim();
      if (!name) {
        showToast("Please enter your full name to RSVP.");
        $("rsvp-name").focus();
        return;
      }
      const entry = {
        id: `rsvp-${Date.now()}`,
        code: `ST-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
        status: rsvpStatus,
        name,
        contact: $("rsvp-contact").value.trim(),
        guests: rsvpStatus === "declining" ? 0 : guestCount,
        meal: $("rsvp-meal").value,
        song: $("rsvp-song").value.trim(),
        notes: $("rsvp-notes").value.trim(),
        ts: Date.now()
      };
      rsvps.unshift(entry);
      Storage.saveRsvps(rsvps);
      renderRsvpSummary();
      renderTicket(entry);
      $("rsvp-form").reset();
      guestCount = 1;
      $("guest-count-val").textContent = "1";
      if (rsvpStatus === "attending") {
        Confetti.burst({ count: 100 });
        Universe.triggerWishStar();
        Audio.playWishChime();
        showToast(`You're on the list, ${name}!`);
      } else {
        showToast(`RSVP received — thank you, ${name}.`);
      }
    });
    $("btn-view-guests").addEventListener("click", () => {
      renderGuestListModal();
      openModal("guests-modal");
    });

    // Wishes guestbook
    $("wish-message").addEventListener("input", (e) => {
      $("wish-char-count").textContent = `${e.target.value.length} / 280`;
    });
    document.querySelectorAll(".prompt-chip").forEach((chip) => {
      chip.addEventListener("click", () => {
        const ta = $("wish-message");
        ta.value = chip.dataset.prompt;
        ta.focus();
        $("wish-char-count").textContent = `${ta.value.length} / 280`;
      });
    });
    $("wish-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const name = $("wish-name").value.trim();
      const msg = $("wish-message").value.trim();
      if (!name || !msg) {
        showToast("Please share both your name and birthday message.");
        return;
      }
      wishes.unshift({
        id: `wish-${Date.now()}`,
        name,
        relation: $("wish-relation").value,
        badge: $("wish-badge").value,
        accent: $("wish-accent").value,
        message: msg,
        likes: 0,
        ts: Date.now(),
        isUser: true
      });
      Storage.saveWishes(wishes);
      renderWishes();
      $("wish-form").reset();
      $("wish-accent").value = getActivePalette().primary;
      $("wish-char-count").textContent = "0 / 280";
      Universe.triggerWishStar();
      Confetti.burst({ count: 80 });
      Audio.playWishChime();
      showToast("Your wish launched a shooting star across the sky! ✦");
    });
    $("wishes-filters").querySelectorAll(".pill-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        wishFilter = btn.dataset.rel;
        $("wishes-filters").querySelectorAll(".pill-btn").forEach((b) => b.classList.toggle("active", b === btn));
        renderWishes();
      });
    });
    $("wish-search").addEventListener("input", (e) => {
      wishQuery = e.target.value;
      renderWishes();
    });
    $("wish-sort").addEventListener("change", (e) => {
      wishSort = e.target.value;
      renderWishes();
    });

    // Cake candles finale
    document.querySelectorAll("#candles-row .candle").forEach((c) => {
      const blow = () => {
        if (c.classList.contains("out")) return;
        c.classList.add("out");
        Audio.playBlow();
        checkAllCandlesOut();
      };
      c.addEventListener("click", blow);
      c.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          blow();
        }
      });
    });
    $("btn-blow-candles").addEventListener("click", () => {
      document.querySelectorAll("#candles-row .candle").forEach((c, i) => {
        setTimeout(() => {
          c.classList.add("out");
          if (i === 2) checkAllCandlesOut();
        }, i * 160);
      });
    });
    $("btn-relight-candles").addEventListener("click", () => {
      document.querySelectorAll("#candles-row .candle").forEach((c) => c.classList.remove("out"));
      $("secret-toast").classList.remove("visible");
      $("finale-instruction").textContent = "Close your eyes, think of something magical, and click each glowing candle to blow it out.";
      Audio.playSparkle();
    });

    // Customizer drawer open/close/tabs
    ["btn-open-customizer", "fab-customize", "btn-footer-customize"].forEach((id) => {
      $(id).addEventListener("click", openCustomizer);
    });
    ["btn-close-customizer", "drawer-backdrop", "btn-done-customizer"].forEach((id) => {
      $(id).addEventListener("click", closeCustomizer);
    });
    document.querySelectorAll(".drawer-tab").forEach((tab) => {
      tab.addEventListener("click", () => {
        const target = tab.dataset.tab;
        document.querySelectorAll(".drawer-tab").forEach((t) => t.classList.toggle("active", t === tab));
        document.querySelectorAll(".drawer-pane").forEach((p) => p.classList.toggle("active", p.dataset.pane === target));
      });
    });

    // Theme custom color pickers
    ["custom-primary", "custom-secondary", "custom-bg"].forEach((id) => {
      $(id).addEventListener("input", () => {
        const pal = getActivePalette();
        config.customColors = {
          primary: $("custom-primary").value || pal.primary,
          secondary: $("custom-secondary").value || pal.secondary,
          bg: $("custom-bg").value || pal.bg
        };
        Storage.saveConfig(config);
        applyTheme(true);
      });
    });
    $("btn-reset-colors").addEventListener("click", () => {
      config.customColors = null;
      Storage.saveConfig(config);
      applyTheme(true);
      showToast("Colors reset to preset palette.");
    });
    $("ctrl-blur").addEventListener("input", (e) => {
      config.glassBlur = Number(e.target.value);
      $("val-blur").textContent = `${config.glassBlur}px`;
      Storage.saveConfig(config);
      applyTheme(false);
    });

    // Live Event fields
    const eventBindings = [
      ["cfg-name", "name"],
      ["cfg-age", "age", (v) => Math.max(1, Number(v) || 25)],
      ["cfg-eyebrow", "eyebrow"],
      ["cfg-subtitle", "subtitle"],
      ["cfg-date", "eventDate"],
      ["cfg-venue", "venue"],
      ["cfg-address", "address"],
      ["cfg-dress", "dressCode"],
      ["cfg-toast", "secretToast"]
    ];
    eventBindings.forEach(([id, key, transform]) => {
      $(id).addEventListener("input", (e) => {
        config[key] = transform ? transform(e.target.value) : e.target.value;
        Storage.saveConfig(config);
        applyEventContent();
        updateCountdown();
      });
    });

    // Universe controls
    $("ctrl-geometry").value = config.universe.geometry;
    $("ctrl-geometry").addEventListener("change", (e) => {
      config.universe.geometry = e.target.value;
      Storage.saveConfig(config);
      Universe.updateSettings({ geometry: config.universe.geometry });
    });

    $("ctrl-density").value = config.universe.density;
    $("val-density").textContent = `${config.universe.density}%`;
    $("ctrl-density").addEventListener("input", (e) => {
      config.universe.density = Number(e.target.value);
      $("val-density").textContent = `${config.universe.density}%`;
      Storage.saveConfig(config);
      Universe.updateSettings({ density: config.universe.density });
    });

    $("ctrl-speed").value = config.universe.speed;
    $("val-speed").textContent = `${config.universe.speed.toFixed(1)}×`;
    $("ctrl-speed").addEventListener("input", (e) => {
      config.universe.speed = Number(e.target.value);
      $("val-speed").textContent = `${config.universe.speed.toFixed(1)}×`;
      Storage.saveConfig(config);
      Universe.updateSettings({ speed: config.universe.speed });
    });

    $("ctrl-glow").value = config.universe.glow;
    $("val-glow").textContent = `${config.universe.glow}%`;
    $("ctrl-glow").addEventListener("input", (e) => {
      config.universe.glow = Number(e.target.value);
      $("val-glow").textContent = `${config.universe.glow}%`;
      Storage.saveConfig(config);
      Universe.updateSettings({ glow: config.universe.glow });
    });

    const toggleComets = $("toggle-comets");
    toggleComets.classList.toggle("on", config.universe.comets);
    toggleComets.addEventListener("click", () => {
      config.universe.comets = !config.universe.comets;
      toggleComets.classList.toggle("on", config.universe.comets);
      toggleComets.setAttribute("aria-pressed", String(config.universe.comets));
      Storage.saveConfig(config);
      Universe.updateSettings({ comets: config.universe.comets });
    });

    $("toggle-audio").addEventListener("click", () => {
      config.audioEnabled = !Audio.isEnabled();
      Audio.setEnabled(config.audioEnabled);
      Storage.saveConfig(config);
      syncAudioButtons(config.audioEnabled);
      if (config.audioEnabled) Audio.playSparkle(true);
    });

    const toggleMotion = $("toggle-motion");
    toggleMotion.classList.toggle("on", config.universe.reducedMotion);
    toggleMotion.addEventListener("click", () => {
      config.universe.reducedMotion = !config.universe.reducedMotion;
      toggleMotion.classList.toggle("on", config.universe.reducedMotion);
      toggleMotion.setAttribute("aria-pressed", String(config.universe.reducedMotion));
      Storage.saveConfig(config);
      Universe.updateSettings({ reducedMotion: config.universe.reducedMotion });
    });

    $("btn-drawer-fireworks").addEventListener("click", () => {
      Confetti.fireworks(4);
      Universe.triggerWishStar();
      Audio.playWishChime();
    });

    // Data export / import / reset
    $("btn-export-config").addEventListener("click", () => {
      const payload = JSON.stringify({ config, schedule, rsvps, wishes }, null, 2);
      const blob = new Blob([payload], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "birthday-universe-config.json";
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      showToast("Exported configuration JSON!");
    });
    $("import-config-input").addEventListener("change", (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const data = JSON.parse(String(reader.result));
          if (data.config) {
            config = { ...DEFAULT_CONFIG, ...data.config, universe: { ...DEFAULT_CONFIG.universe, ...(data.config.universe || {}) } };
            Storage.saveConfig(config);
          }
          if (Array.isArray(data.schedule)) { schedule = data.schedule; Storage.saveSchedule(schedule); }
          if (Array.isArray(data.rsvps)) { rsvps = data.rsvps; Storage.saveRsvps(rsvps); }
          if (Array.isArray(data.wishes)) { wishes = data.wishes; Storage.saveWishes(wishes); }
          applyTheme(true);
          applyEventContent();
          renderSchedule();
          renderRsvpSummary();
          renderWishes();
          updateCountdown();
          showToast("Configuration imported & applied!");
        } catch (_) {
          showToast("Invalid JSON configuration file.");
        }
      };
      reader.readAsText(file);
    });
    $("btn-clear-backdrop").addEventListener("click", () => {
      config.backdropPhoto = null;
      Storage.saveConfig(config);
      applyEventContent();
      showToast("Cleared photo backdrop tint.");
    });
    $("btn-reset-all").addEventListener("click", async () => {
      await Storage.clearAll();
      location.reload();
    });

    // Modal close buttons & backdrop clicks
    document.querySelectorAll("[data-close]").forEach((btn) => {
      btn.addEventListener("click", () => closeModal(btn.dataset.close));
    });
    document.querySelectorAll(".modal-backdrop").forEach((bd) => {
      bd.addEventListener("click", (e) => {
        if (e.target === bd) bd.classList.remove("open");
      });
    });

    // Keyboard shortcuts (Esc / Lightbox arrows)
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        closeCustomizer();
        document.querySelectorAll(".modal-backdrop.open").forEach((m) => m.classList.remove("open"));
      }
      if ($("lightbox-modal").classList.contains("open")) {
        if (e.key === "ArrowLeft") openLightbox(lightboxIndex - 1);
        if (e.key === "ArrowRight") openLightbox(lightboxIndex + 1);
      }
    });
  }

  /* ------------------------------------------------------------------------
     INITIALIZE
     ------------------------------------------------------------------------ */
  async function init() {
    Confetti.init();
    renderThemePresets();
    applyTheme(false);
    applyEventContent();
    Universe.init(getActivePalette(), config.universe);
    syncAudioButtons(false);

    // Hydrate blur slider label
    $("ctrl-blur").value = config.glassBlur || 20;
    $("val-blur").textContent = `${config.glassBlur || 20}px`;

    // Start countdown ticker immediately (before async IndexedDB read)
    updateCountdown();
    setInterval(updateCountdown, 1000);

    // Render sections immediately
    renderPlaylist();
    renderPoll();
    renderQuote();
    renderSchedule();
    renderRsvpSummary();
    renderWishes();
    renderGallery();

    // Load uploaded photos from IndexedDB asynchronously and refresh gallery
    uploadedPhotos = await Storage.getAllUploadedPhotos();
    if (uploadedPhotos.length > 0) renderGallery();

    // Display most recent saved RSVP receipt if one exists
    if (rsvps.length > 0) renderTicket(rsvps[0]);

    setupScrollAndMotion();
    bindEvents();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})(window.BirthdayApp);
