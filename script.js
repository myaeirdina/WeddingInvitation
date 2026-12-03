/* Ibrahim & Nadirah — jemputan walimatulurus digital
   Vanilla JS: countdown, schedule render, RSVP form, guest wishes, scroll reveal. */

// Rows without a time follow on from the previous item (s/s).
var SCHEDULE = [
  { time: "7:00", title: "Ketibaan tetamu" },
  { time: "~8:00", title: "Perarakan pengantin & bacaan doa" },
  { time: "~8:30", title: "Jamuan makan & sesi bergambar" },
  { time: "~11:00", title: "Majlis bersurai" }
];

// Parking & directions, from the venue's own walkthrough videos.
var ROUTES = [
  {
    id: "basement",
    tab: "Parking Basement",
    lead: "Masuk ke basement parking Shoppes @ Cappella Embassy. Dari basement, boleh terus naik ke dewan.",
    video: "assets/panduan/basement.mp4",
    poster: "assets/panduan/basement-poster.jpg",
    steps: [
      { img: "assets/panduan/basement-1.jpg", text: "Masuk ke basement parking." },
      { img: "assets/panduan/basement-2.jpg", text: "Ikut papan tanda Nakhoda Three Empire (Level 2)." },
      { img: "assets/panduan/basement-3.jpg", text: "Masuk melalui pintu ini untuk ke lif." },
      { img: "assets/panduan/basement-4.jpg", text: "Naik lif ke Tingkat 2." },
      { img: "assets/panduan/basement-5.jpg", text: "Pusing ke kanan, dan anda sudah sampai di The Captain Love Hall." }
    ]
  }
];

// Wedding date & time — 5 December 2026, 7:00 PM, Malaysia time (UTC+8).
var TARGET = new Date("2026-12-05T19:00:00+08:00").getTime();

// Where the wishes list reads from.
// Live (recommended): set WISHES_SHEET_ID to the RSVP sheet's ID — the long
// part of its URL, docs.google.com/spreadsheets/d/<ID>/edit — and share the
// sheet as "Anyone with the link: Viewer". New wishes then show within ~30s.
// Fallback: the "Publish to web" CSV, which Google only refreshes every ~5 min.
var WISHES_SHEET_ID = "1WB5FZbZHlrmUUOVz2RyQUm5j7Pl5b5IhObKCZdyF060";
var WISHES_SHEET_GID = "1944749942";   // the "Form responses" tab
var WISHES_CSV = "https://docs.google.com/spreadsheets/d/e/2PACX-1vRaBgiPn82Y_laejF0Q01LrDsZL5yS5b2Uz7G5nFfIE0sjFGvBs2Vgrnd5hV5Ex4KVOlO6m_aoXlWBl/pub?output=csv";

// Column headers in the sheet (case-insensitive match; falls back to
// these positions if a header is renamed).
var WISHES_NAME_HEADER = "your name";
var WISHES_TEXT_HEADER = "a wish for us";
var WISHES_NAME_FALLBACK = 1;
var WISHES_TEXT_FALLBACK = 4;

var WISHES_MAX = 50;
var WISHES_PER_PAGE = 3;

// Google Form the RSVP writes to (responses, including wishes, land in its sheet).
// entry.* IDs come from the form's FB_PUBLIC_LOAD_DATA_.
var RSVP_ACTION = "https://docs.google.com/forms/d/e/1FAIpQLSfXLFhTfwiJSHoRm77XYOW0ZfdyNVU6vOCEfyl9-wC3JK4WoQ/formResponse";
var RSVP_ENTRY = {
  name:   "entry.1406225363",
  attend: "entry.98086365",    // multiple choice: "Yes" / "No"
  guests: "entry.1206663146",
  wish:   "entry.1397502795"
};

var state = { attend: "" };

function pad(n) { return String(n).padStart(2, "0"); }

function renderSchedule() {
  var rows = SCHEDULE;
  var html = "";
  for (var i = 0; i < rows.length; i++) {
    var r = rows[i];
    html += '<div class="sched-row' + (r.time ? '' : ' sched-follow') + '">'
      + '<div class="sched-time">' + (r.time || '<span class="sched-dot"></span>') + '</div>'
      + '<div><div class="sched-name">' + r.title + '</div>'
      + (r.note ? '<div class="sched-note">' + r.note + '</div>' : '')
      + '</div></div>';
  }
  document.getElementById("sched-list").innerHTML = html;
}

function tick() {
  var diff = Math.max(0, TARGET - Date.now());
  var s = Math.floor(diff / 1000);
  document.getElementById("cd-d").textContent = pad(Math.floor(s / 86400));
  document.getElementById("cd-h").textContent = pad(Math.floor(s / 3600) % 24);
  document.getElementById("cd-m").textContent = pad(Math.floor(s / 60) % 60);
  document.getElementById("cd-s").textContent = pad(s % 60);
}

function refreshSubmit() {
  var name = document.getElementById("f-name").value.trim();
  var ready = !!name && !!state.attend;
  document.getElementById("f-submit").disabled = !ready;
}

function pickAttend(val) {
  state.attend = val;
  document.getElementById("f-yes").setAttribute("aria-pressed", String(val === "yes"));
  document.getElementById("f-no").setAttribute("aria-pressed", String(val === "no"));

  // No headcount needed when they aren't coming — lock the guests field.
  var guests = document.getElementById("f-guests");
  var notComing = val === "no";
  guests.disabled = notComing;
  guests.closest(".field").classList.toggle("field-off", notComing);

  refreshSubmit();
}

document.getElementById("f-name").addEventListener("input", refreshSubmit);
document.getElementById("f-yes").addEventListener("click", function () { pickAttend("yes"); });
document.getElementById("f-no").addEventListener("click", function () { pickAttend("no"); });

document.getElementById("rsvp-form").addEventListener("submit", function (e) {
  e.preventDefault();
  var submit = document.getElementById("f-submit");
  if (submit.disabled) return;

  var coming = state.attend === "yes";

  var body = new URLSearchParams();
  body.set(RSVP_ENTRY.name, document.getElementById("f-name").value.trim());
  body.set(RSVP_ENTRY.attend, coming ? "Yes" : "No");
  body.set(RSVP_ENTRY.guests, coming ? document.getElementById("f-guests").value : "");
  body.set(RSVP_ENTRY.wish, document.getElementById("f-wish").value.trim());

  submit.disabled = true;

  var guestName = document.getElementById("f-name").value.trim();
  var guestWish = document.getElementById("f-wish").value.trim();

  function done() {
    addPendingWish(guestName, guestWish);
    document.getElementById("rsvp-form").classList.add("hidden");
    document.getElementById("rsvp-thanks").classList.remove("hidden");
  }

  // Google Forms doesn't send CORS headers — fire it off no-cors (the response
  // is opaque, but the submission is recorded) and thank the guest either way.
  fetch(RSVP_ACTION, { method: "POST", mode: "no-cors", body: body })
    .then(done, done);
});

/* ---- Guest wishes ------------------------------------------------------- */

// RFC 4180-style CSV parser: handles quoted fields containing commas,
// newlines and "" escaped quotes. Returns an array of string arrays.
function parseCSV(text) {
  var rows = [];
  var row = [];
  var field = "";
  var inQuotes = false;

  for (var i = 0; i < text.length; i++) {
    var c = text[i];

    if (inQuotes) {
      if (c === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; }   // escaped quote
        else { inQuotes = false; }
      } else {
        field += c;
      }
      continue;
    }

    if (c === '"') { inQuotes = true; }
    else if (c === ",") { row.push(field); field = ""; }
    else if (c === "\r") { /* ignore, handle on \n */ }
    else if (c === "\n") { row.push(field); rows.push(row); row = []; field = ""; }
    else { field += c; }
  }
  // Trailing field / row when the file doesn't end with a newline.
  if (field !== "" || row.length) { row.push(field); rows.push(row); }
  return rows;
}

// How often to re-check the sheet while the page is open.
var WISHES_POLL_MS = 30 * 1000;

// Wishes this guest just sent. They show immediately and stay until the
// published sheet catches up (kept in localStorage so a reload keeps them).
var PENDING_KEY = "pendingWishes";
var wishesFeed = [];
var pendingWishes = loadPending();

function loadPending() {
  try { return JSON.parse(localStorage.getItem(PENDING_KEY)) || []; } catch (e) { return []; }
}
function savePending() {
  try { localStorage.setItem(PENDING_KEY, JSON.stringify(pendingWishes)); } catch (e) {}
}
function sameWish(a, b) {
  return a.wish === b.wish && a.name.toLowerCase() === b.name.toLowerCase();
}

function addPendingWish(name, wish) {
  if (!wishesSource() || !wish) return;
  pendingWishes.push({ name: name, wish: wish, at: Date.now() });
  savePending();
  renderWishes();
}

function renderWishes() {
  var section = document.getElementById("wishes");
  var list = document.getElementById("wishes-list");

  // Drop pending wishes once they appear in the sheet (or after a day, as a safety net).
  var dayAgo = Date.now() - 24 * 60 * 60 * 1000;
  pendingWishes = pendingWishes.filter(function (p) {
    return p.at > dayAgo && !wishesFeed.some(function (w) { return sameWish(w, p); });
  });
  savePending();

  var wishes = pendingWishes.slice().reverse().concat(wishesFeed).slice(0, WISHES_MAX);
  if (!wishes.length) return;

  var frag = document.createDocumentFragment();
  var page = null;
  wishes.forEach(function (w, i) {
    if (i % WISHES_PER_PAGE === 0) {
      page = document.createElement("div");
      page.className = "wishes-page";
      frag.appendChild(page);
    }
    var card = document.createElement("div");
    card.className = "wish-card";

    var body = document.createElement("p");
    body.className = "wish-text";
    body.textContent = w.wish;                    // textContent — no HTML from guests
    card.appendChild(body);

    if (w.name) {
      var who = document.createElement("div");
      who.className = "wish-name";
      who.textContent = w.name;
      card.appendChild(who);
    }
    page.appendChild(card);
  });

  // Re-rendering (every poll) keeps the guest on the page they were reading.
  var keep = wishesPage;
  list.textContent = "";
  list.appendChild(frag);
  document.getElementById("wishes-loading").classList.add("hidden");
  section.classList.remove("hidden");
  goToWishesPage(Math.min(keep, list.children.length - 1), false);
}

/* ---- Wishes carousel ---- */
var wishesPage = 0;

function goToWishesPage(n, smooth) {
  var list = document.getElementById("wishes-list");
  var pages = list.children.length;
  if (!pages) return;
  wishesPage = Math.max(0, Math.min(n, pages - 1));
  list.scrollTo({ left: wishesPage * list.clientWidth, behavior: smooth ? "smooth" : "auto" });
  updateWishesNav();
}

function updateWishesNav() {
  var list = document.getElementById("wishes-list");
  var pages = list.children.length;
  var nav = document.getElementById("wishes-nav");
  nav.classList.toggle("hidden", pages < 2);
  document.getElementById("wishes-count").textContent = (wishesPage + 1) + " / " + pages;
  document.getElementById("wishes-prev").disabled = wishesPage === 0;
  document.getElementById("wishes-next").disabled = wishesPage >= pages - 1;
  // Fit the track to the page being shown, so a short last page leaves no gap.
  var current = list.children[wishesPage];
  if (current) list.style.height = current.offsetHeight + "px";
}

(function initWishesCarousel() {
  var list = document.getElementById("wishes-list");
  var timer = null;
  document.getElementById("wishes-prev").addEventListener("click", function () { goToWishesPage(wishesPage - 1, true); });
  document.getElementById("wishes-next").addEventListener("click", function () { goToWishesPage(wishesPage + 1, true); });
  // Swiping: work out which page we landed on once scrolling settles.
  list.addEventListener("scroll", function () {
    clearTimeout(timer);
    timer = setTimeout(function () {
      if (!list.clientWidth) return;
      var n = Math.round(list.scrollLeft / list.clientWidth);
      if (n !== wishesPage) { wishesPage = n; updateWishesNav(); }
    }, 90);
  });
  window.addEventListener("resize", function () { goToWishesPage(wishesPage, false); });
})();

function wishesSource() {
  if (WISHES_SHEET_ID) {
    return "https://docs.google.com/spreadsheets/d/" + WISHES_SHEET_ID + "/gviz/tq?tqx=out:csv&gid=" + WISHES_SHEET_GID;
  }
  return WISHES_CSV;
}

function fetchWishes() {
  // Cache-bust so the browser doesn't reuse an older copy.
  var src = wishesSource();
  var url = src + (src.indexOf("?") === -1 ? "?" : "&") + "t=" + Date.now();

  return fetch(url, { cache: "no-store" })
    .then(function (res) {
      if (!res.ok) throw new Error("HTTP " + res.status);
      return res.text();
    })
    .then(function (text) {
      var rows = parseCSV(text);
      if (rows.length < 2) { wishesFeed = []; renderWishes(); return; }

      var header = rows.shift().map(function (h) { return String(h).trim().toLowerCase(); });
      var nameIdx = header.indexOf(WISHES_NAME_HEADER);
      var textIdx = header.indexOf(WISHES_TEXT_HEADER);
      if (nameIdx === -1) nameIdx = WISHES_NAME_FALLBACK;
      if (textIdx === -1) textIdx = WISHES_TEXT_FALLBACK;

      var feed = [];
      for (var i = 0; i < rows.length; i++) {
        var wish = (rows[i][textIdx] || "").trim();
        if (!wish) continue;                          // skip empty / whitespace-only
        feed.push({ wish: wish, name: (rows[i][nameIdx] || "").trim() });
      }

      // Form responses are appended in submission order, so newest is last.
      wishesFeed = feed.reverse();
      renderWishes();
    });
}

function initWishes() {
  if (!wishesSource()) return;

  var section = document.getElementById("wishes");
  var hasShown = false;

  // Show the section (with its loading state) while the first fetch runs.
  section.classList.remove("hidden");
  renderWishes();

  function refresh() {
    fetchWishes()
      .then(function () {
        hasShown = true;
        if (!wishesFeed.length && !pendingWishes.length) section.classList.add("hidden");
      })
      .catch(function () {
        // Decorative section — fail silently, but keep whatever is already showing.
        if (!hasShown && !pendingWishes.length) section.classList.add("hidden");
      });
  }

  refresh();
  setInterval(function () { if (!document.hidden) refresh(); }, WISHES_POLL_MS);
  document.addEventListener("visibilitychange", function () { if (!document.hidden) refresh(); });
}

/* ---- Parking & directions ---------------------------------------------- */

// A swipeable strip with ‹ › arrows and an "n / total" counter.
function makeStepper(track, prev, next, count) {
  var cur = 0, timer = null;
  function total() { return track.children.length; }
  function sync() {
    count.textContent = (cur + 1) + " / " + total();
    prev.disabled = cur === 0;
    next.disabled = cur >= total() - 1;
  }
  function go(n) {
    cur = Math.max(0, Math.min(n, total() - 1));
    track.scrollTo({ left: cur * track.clientWidth, behavior: "smooth" });
    sync();
  }
  prev.addEventListener("click", function () { go(cur - 1); });
  next.addEventListener("click", function () { go(cur + 1); });
  track.addEventListener("scroll", function () {
    clearTimeout(timer);
    timer = setTimeout(function () {
      if (!track.clientWidth) return;
      var n = Math.round(track.scrollLeft / track.clientWidth);
      if (n !== cur) { cur = n; sync(); }
    }, 90);
  });
  sync();
}

function initGuide() {
  var tabs = document.getElementById("guide-tabs");
  var panels = document.getElementById("guide-panels");

  ROUTES.forEach(function (r, i) {
    var tab = document.createElement("button");
    tab.type = "button";
    tab.className = "guide-tab";
    tab.id = "tab-" + r.id;
    tab.setAttribute("role", "tab");
    tab.setAttribute("aria-controls", "panel-" + r.id);
    tab.textContent = r.tab;
    tabs.appendChild(tab);

    var steps = r.steps.map(function (st, k) {
      return '<figure class="step">'
        + '<div class="step-img"><img src="' + st.img + '" alt="" loading="lazy"></div>'
        + '<figcaption><div class="step-num">Langkah ' + (k + 1) + '</div>'
        + '<div class="step-text">' + st.text + '</div></figcaption></figure>';
    }).join("");

    var panel = document.createElement("div");
    panel.id = "panel-" + r.id;
    panel.className = "guide-panel";
    panel.setAttribute("role", "tabpanel");
    panel.setAttribute("aria-labelledby", tab.id);
    panel.innerHTML = '<p class="guide-lead">' + r.lead + '</p>'
      + '<div class="steps">' + steps + '</div>'
      + '<div class="steps-nav">'
      + '<button type="button" class="wishes-arrow" aria-label="Langkah sebelumnya">&lsaquo;</button>'
      + '<div class="wishes-count" aria-live="polite"></div>'
      + '<button type="button" class="wishes-arrow" aria-label="Langkah seterusnya">&rsaquo;</button>'
      + '</div>'
      + '<details class="guide-video"><summary>&#9654; Tonton video panduan</summary>'
      + '<video controls playsinline preload="none" poster="' + r.poster + '" src="' + r.video + '"></video>'
      + '</details>';
    panels.appendChild(panel);

    var btns = panel.querySelectorAll(".steps-nav button");
    makeStepper(panel.querySelector(".steps"), btns[0], btns[1], panel.querySelector(".steps-nav .wishes-count"));

    tab.addEventListener("click", function () { selectRoute(i); });
  });

  function selectRoute(n) {
    ROUTES.forEach(function (r, i) {
      var on = i === n;
      document.getElementById("tab-" + r.id).setAttribute("aria-selected", String(on));
      var panel = document.getElementById("panel-" + r.id);
      panel.classList.toggle("hidden", !on);
      if (!on) panel.querySelectorAll("video").forEach(function (v) { v.pause(); });
    });
  }
  selectRoute(0);
  // With only one route there's nothing to choose between.
  tabs.classList.toggle("hidden", ROUTES.length < 2);
}

/* ---- Background music --------------------------------------------------- */

function initMusic() {
  var audio = document.getElementById("bg-music");
  var btn = document.getElementById("music-btn");
  var TARGET_VOL = 0.5;
  var userMuted = false;      // guest switched it off — don't auto-start again
  var wasPlaying = false;     // for resuming after the tab comes back

  function setState(on) { btn.setAttribute("aria-pressed", String(on)); }

  function fadeIn() {
    audio.volume = 0;
    var step = setInterval(function () {
      audio.volume = Math.min(TARGET_VOL, audio.volume + 0.05);
      if (audio.volume >= TARGET_VOL) clearInterval(step);
    }, 120);
  }

  // The button always mirrors what the audio is actually doing.
  audio.addEventListener("play", function () { setState(true); });
  audio.addEventListener("pause", function () { setState(false); });

  function play() {
    fadeIn();
    var p = audio.play();
    if (p && p.catch) p.catch(function () { setState(false); });
  }
  function pause() { audio.pause(); }

  btn.addEventListener("click", function (e) {
    e.stopPropagation();
    if (audio.paused) { userMuted = false; play(); }
    else { userMuted = true; pause(); }
  });

  // Phones only allow sound after the guest interacts, so start on the first touch.
  function firstTouch(e) {
    if (e && btn.contains(e.target)) return;   // the button's own click handles that tap
    ["pointerdown", "touchend", "keydown"].forEach(function (ev) { document.removeEventListener(ev, firstTouch, true); });
    if (!userMuted && audio.paused) play();
  }
  ["pointerdown", "touchend", "keydown"].forEach(function (ev) { document.addEventListener(ev, firstTouch, true); });

  // Quiet when the guest leaves the tab; pick up again when they return.
  document.addEventListener("visibilitychange", function () {
    if (document.hidden) { wasPlaying = !audio.paused; if (wasPlaying) audio.pause(); }
    else if (wasPlaying && !userMuted) { audio.play().catch(function () {}); }
  });

  // Don't talk over the directions video.
  document.querySelectorAll(".guide-video video").forEach(function (v) {
    v.addEventListener("play", function () { if (!audio.paused) pause(); });
  });
}

// Scroll-reveal
var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
if (reduce) {
  document.querySelectorAll("[data-reveal]").forEach(function (n) { n.classList.add("in"); });
} else {
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (en) {
      if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); }
    });
  }, { rootMargin: "0px 0px -12% 0px" });
  document.querySelectorAll("[data-reveal]").forEach(function (n) { io.observe(n); });
}

renderSchedule();
initGuide();
initMusic();
tick();
setInterval(tick, 1000);
initWishes();
