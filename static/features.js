/* Bolo-Once workspace extensions — local-first prototype features.
 * All records are synthetic demo data. This file does not connect to government systems.
 */
(() => {
  "use strict";

  const $ = (id) => document.getElementById(id);

  const KEYS = {
    households: "bolo-workspace-households-v1",
    followups: "bolo-workspace-followups-v1",
    drafts: "bolo-workspace-drafts-v1",
    reviews: "bolo-workspace-reviews-v1",
    active: "bolo-workspace-active-household-v1",
  };

  const DAY_OFFSETS = [3, 7, 14, 21, 28, 42];

  const DAY_LABELS = {
    3: "દિવસ 3 · પ્રથમ નવજાત મુલાકાત",
    7: "દિવસ 7 · નવજાત મુલાકાત",
    14: "દિવસ 14 · નવજાત મુલાકાત",
    21: "દિવસ 21 · નવજાત મુલાકાત",
    28: "દિવસ 28 · નવજાત મુલાકાત",
    42: "દિવસ 42 · નવજાત મુલાકાત"
  };

  const PROMPTS = [
    "મુલાકાતની તારીખ અને બાળકની ઉંમર જણાવો.",
    "આજે બાળક હાજર હતું? તમે શું જોયું?",
    "માતાનું દૂધ અને ખોરાક અંગે શું માહિતી મળી?",
    "તાપમાન અને વજન માપ્યું હોય તો માપ જણાવો.",
    "કઈ સલાહ આપી અને આગળની મુલાકાત ક્યારે છે?",
  ];

  const GLOSSARY = [
    ["Exclusive breastfeeding", "માત્ર માતાનું દૂધ", "બાળકને માત્ર માતાનું દૂધ આપવામાં આવે છે કે નહીં તેની નોંધ. માતા અથવા સંભાળ રાખનાર પાસેથી મળેલી માહિતી ચકાસો."],
    ["Birth weight", "જન્મ સમયે વજન", "મૂળ નોંધમાં જે કિંમત અને એકમ લખ્યો હોય તે જ દાખલ કરો."],
    ["Current weight", "હાલનું વજન", "ખરેખર માપેલું વજન અને તેનું એકમ જ દાખલ કરો."],
    ["Axillary temperature", "બગલનું તાપમાન", "બગલમાં માપેલું તાપમાન. સાધન પર દેખાતી કિંમત અને એકમ નોંધો."],
    ["Feeding cues", "ભૂખના સંકેતો", "માતા અથવા સંભાળ રાખનારને આપવાનું માર્ગદર્શન; આ નિદાન નથી."],
    ["Kangaroo mother care", "કાંગારૂ માતા સંભાળ", "સંભાળ અને માર્ગદર્શનનો વિષય. સમજાવ્યું હોય અથવા આપ્યું હોય ત્યારે જ નોંધો."],
    ["Follow-up visit", "આગામી મુલાકાત", "આગામી મુલાકાતની નક્કી કરેલી તારીખ. લાગુ પડતું સત્તાવાર સમયપત્રક ચકાસો."],
    ["Danger sign", "જોખમી લક્ષણ", "નવજાત શિશુની મંજૂર તપાસ પદ્ધતિમાં વપરાતો શબ્દ. આ એપ નિદાન કે જોખમની છટણી કરતી નથી."],
    ["Referral", "રેફરલ / આગળ મોકલવું", "હાલની મંજૂર પદ્ધતિ મુજબ કાર્યકરે લીધેલું પગલું નોંધો. આ નમૂનો કોઈ રેફરલ મોકલતો નથી."],
    ["નોંધાયેલ નથી", "નોંધાયેલ નથી", "માહિતી પૂછવામાં આવી ન હોય અથવા ઉપલબ્ધ ન હોય ત્યારે વાપરો. અંદાજ લગાવશો નહીં."],
  ];

  let data = {
    households: [],
    followups: [],
    drafts: [],
    reviews: []
  };

  let activeHouseholdId = (() => {
    try {
      return localStorage.getItem(KEYS.active) || "BO-DEMO-2048";
    } catch {
      return "BO-DEMO-2048";
    }
  })();

  function persistActiveHousehold() {
    try {
      localStorage.setItem(KEYS.active, activeHouseholdId);
    } catch {
      /* active selection remains in memory for this session */
    }
  }

  let guidedIndex = 0;

  const escape = (value) =>
    String(value ?? "").replace(/[&<>"']/g, (c) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    }[c]));

  const today = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
  };

  const dateOffset = (date, days) => {
    const d = new Date(`${date}T12:00:00`);
    d.setDate(d.getDate()+days);
    return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
  };

  const dateText = (v) =>
    v
      ? new Date(`${v}T12:00:00`).toLocaleDateString("gu-IN", {
          day: "numeric",
          month: "short",
          year: "numeric"
        })
      : "તારીખ પસંદ નથી";

  const daysSince = (v) =>
    Math.floor(
      (new Date(`${today()}T12:00:00`) -
       new Date(`${v}T12:00:00`)) / 86400000
    );

  const notify = (message) => {
    if (typeof window.showBoloToast === "function") {
      window.showBoloToast(message);
    } else {
      const t = $("toast");
      if (t) {
        t.textContent = message;
        t.classList.add("show");
        setTimeout(() => t.classList.remove("show"), 2500);
      }
    }
  };

  const read = (kind) => {
    try {
      return JSON.parse(localStorage.getItem(KEYS[kind]) || "[]");
    } catch {
      return [];
    }
  };

  const write = (kind) => {
    try {
      localStorage.setItem(KEYS[kind], JSON.stringify(data[kind]));
    } catch {
      notify("Browser storage is full or unavailable. Export or clear old demo data.");
    }
  };

  const api = async (method, path, body) => {
    const options = {
      method,
      headers: { "Content-Type": "application/json" }
    };

    if (body !== undefined) {
      options.body = JSON.stringify(body);
    }

    const response = await fetch(path, options);

    if (!response.ok) {
      throw new Error(`Workspace API ${response.status}`);
    }

    return response.status === 204 ? null : response.json();
  };

  async function saveItem(kind, item) {
    const at = data[kind].findIndex((x) => x.id === item.id);

    if (at >= 0) {
      data[kind][at] = item;
    } else {
      data[kind].unshift(item);
    }

    write(kind);

    if (navigator.onLine) {
      try {
        const saved = await api("POST", `/api/workspace/${kind}`, item);
        const i = data[kind].findIndex(x => x.id === item.id);

        if (i >= 0) {
          data[kind][i] = { ...data[kind][i], ...saved };
        }

        write(kind);
      } catch {
        /* local copy remains */
      }
    }

    renderAll();
    return item;
  }

  async function removeItem(kind, id) {
    data[kind] = data[kind].filter((x) => x.id !== id);
    write(kind);

    if (navigator.onLine) {
      try {
        await api("DELETE", `/api/workspace/${kind}/${encodeURIComponent(id)}`);
      } catch {
        /* local delete remains */
      }
    }

    renderAll();
  }

  async function loadCollections() {
    for (const kind of Object.keys(KEYS).filter(k => k !== "active")) {
      data[kind] = read(kind);
    }

    if (navigator.onLine) {
      for (const kind of Object.keys(data)) {
        try {
          const remote = await api("GET", `/api/workspace/${kind}`);
          const merged = new Map(data[kind].map(x => [x.id, x]));

          remote.forEach(x => {
            if (
              !merged.has(x.id) ||
              String(x.updated_at || "") >
              String(merged.get(x.id).updated_at || "")
            ) {
              merged.set(x.id, x);
            }
          });

          data[kind] = Array.from(merged.values());
          write(kind);
        } catch {
          /* use local data offline */
        }
      }
    }

    // Ten fictional Gujarati demo households.
    const demoHouseholds = [
      {
        id: "BO-DEMO-2048",
        household_code: "SYNTH-HH-001",
        mother_name: "રેખાબેન પટેલ",
        mother_name_gujarati: "રેખાબેન પટેલ",
        child_name: "કાવ્યા પટેલ",
        child_dob: dateOffset(today(), -14),
        village: "નમૂના ગામ ૧",
        block: "સાણંદ",
        notes: "ફક્ત તાલીમ માટેનો કલ્પિત નમૂનો",
        synthetic: true
      },
      {
        id: "BO-DEMO-2051",
        household_code: "SYNTH-HH-002",
        mother_name: "સેજલબેન શાહ",
        mother_name_gujarati: "સેજલબેન શાહ",
        child_name: "ઇરા શાહ",
        child_dob: dateOffset(today(), -6),
        village: "નમૂના ગામ ૨",
        block: "સાણંદ",
        notes: "ફક્ત તાલીમ માટેનો કલ્પિત નમૂનો",
        synthetic: true
      },
      {
        id: "BO-DEMO-2058",
        household_code: "SYNTH-HH-003",
        mother_name: "રીનાબેન દેસાઈ",
        mother_name_gujarati: "રીનાબેન દેસાઈ",
        child_name: "આરવ દેસાઈ",
        child_dob: dateOffset(today(), -22),
        village: "નમૂના ગામ ૩",
        block: "દસ્ક્રોઈ",
        notes: "ફક્ત તાલીમ માટેનો કલ્પિત નમૂનો",
        synthetic: true
      },
      {
        id: "BO-DEMO-2061",
        household_code: "SYNTH-HH-004",
        mother_name: "જિજ્ઞાબેન જોષી",
        mother_name_gujarati: "જિજ્ઞાબેન જોષી",
        child_name: "મિહિર જોષી",
        child_dob: dateOffset(today(), -3),
        village: "નમૂના ગામ ૪",
        block: "બાવળા",
        notes: "ફક્ત તાલીમ માટેનો કલ્પિત નમૂનો",
        synthetic: true
      },
      {
        id: "BO-DEMO-2064",
        household_code: "SYNTH-HH-005",
        mother_name: "હેતલબેન ત્રિવેદી",
        mother_name_gujarati: "હેતલબેન ત્રિવેદી",
        child_name: "અનાયા ત્રિવેદી",
        child_dob: dateOffset(today(), -7),
        village: "નમૂના ગામ ૫",
        block: "દસ્ક્રોઈ",
        notes: "ફક્ત તાલીમ માટેનો કલ્પિત નમૂનો",
        synthetic: true
      },
      {
        id: "BO-DEMO-2067",
        household_code: "SYNTH-HH-006",
        mother_name: "મનીષાબેન પરમાર",
        mother_name_gujarati: "મનીષાબેન પરમાર",
        child_name: "ધ્રુવ પરમાર",
        child_dob: dateOffset(today(), -12),
        village: "નમૂના ગામ ૬",
        block: "સાણંદ",
        notes: "ફક્ત તાલીમ માટેનો કલ્પિત નમૂનો",
        synthetic: true
      },
      {
        id: "BO-DEMO-2070",
        household_code: "SYNTH-HH-007",
        mother_name: "કિરણબેન રાઠોડ",
        mother_name_gujarati: "કિરણબેન રાઠોડ",
        child_name: "આરોહી રાઠોડ",
        child_dob: dateOffset(today(), -18),
        village: "નમૂના ગામ ૭",
        block: "બાવળા",
        notes: "ફક્ત તાલીમ માટેનો કલ્પિત નમૂનો",
        synthetic: true
      },
      {
        id: "BO-DEMO-2073",
        household_code: "SYNTH-HH-008",
        mother_name: "ભાવનાબેન પટેલ",
        mother_name_gujarati: "ભાવનાબેન પટેલ",
        child_name: "વિવાન પટેલ",
        child_dob: dateOffset(today(), -25),
        village: "નમૂના ગામ ૮",
        block: "દસ્ક્રોઈ",
        notes: "ફક્ત તાલીમ માટેનો કલ્પિત નમૂનો",
        synthetic: true
      },
      {
        id: "BO-DEMO-2076",
        household_code: "SYNTH-HH-009",
        mother_name: "નિશાબેન મકવાણા",
        mother_name_gujarati: "નિશાબેન મકવાણા",
        child_name: "કિયારા મકવાણા",
        child_dob: dateOffset(today(), -32),
        village: "નમૂના ગામ ૯",
        block: "સાણંદ",
        notes: "ફક્ત તાલીમ માટેનો કલ્પિત નમૂનો",
        synthetic: true
      },
      {
        id: "BO-DEMO-2079",
        household_code: "SYNTH-HH-010",
        mother_name: "પૂજાબેન ચૌધરી",
        mother_name_gujarati: "પૂજાબેન ચૌધરી",
        child_name: "રુદ્ર ચૌધરી",
        child_dob: dateOffset(today(), -40),
        village: "નમૂના ગામ ૧૦",
        block: "બાવળા",
        notes: "ફક્ત તાલીમ માટેનો કલ્પિત નમૂનો",
        synthetic: true
      },
    ];

    for (const demo of demoHouseholds) {
      const existing = data.households.find(h => h.id === demo.id);

      if (!existing) {
        data.households.push(demo);

        if (navigator.onLine) {
          try {
            await api("POST", "/api/workspace/households", demo);
          } catch {}
        }
      } else if (
        existing.synthetic ||
        String(existing.household_code || "").startsWith("SYNTH-HH-")
      ) {
        // Refresh built-in examples without touching user-created profiles.
        Object.assign(existing, {
          mother_name: demo.mother_name,
          mother_name_gujarati: demo.mother_name_gujarati,
          child_name: demo.child_name,
          village: demo.village,
          block: demo.block,
          notes: demo.notes,
          synthetic: true
        });

        if (!existing.child_dob) {
          existing.child_dob = demo.child_dob;
        }

        if (navigator.onLine) {
          try {
            await api("POST", "/api/workspace/households", existing);
          } catch {}
        }
      }
    }

    write("households");

    // Ensure every demo household has all six follow-up checkpoints.
    for (const h of data.households) {
      for (const day of DAY_OFFSETS) {
        const id = `${h.id}-D${day}`;
        const existingFollowup = data.followups.find(f => f.id === id);

        if (!existingFollowup) {
          const followup = {
            id,
            household_id: h.id,
            visit_day: day,
            label: DAY_LABELS[day],
            due_date: dateOffset(h.child_dob, day),
            status: "scheduled",
            notes: "",
            synthetic: true
          };

          data.followups.push(followup);

          if (navigator.onLine) {
            try {
              await api("POST", "/api/workspace/followups", followup);
            } catch {}
          }
        } else if (existingFollowup.synthetic) {
          existingFollowup.label = DAY_LABELS[day];

          if (navigator.onLine) {
            try {
              await api("POST", "/api/workspace/followups", existingFollowup);
            } catch {}
          }
        }
      }
    }

    write("followups");

    // Persist a real selected household.
    if (!data.households.some(h => h.id === activeHouseholdId)) {
      const preferred =
        data.households.find(h => h.id === "BO-DEMO-2048") ||
        data.households[0] ||
        null;

      activeHouseholdId = preferred ? preferred.id : "";
    }

    persistActiveHousehold();
  }

  function renderCaptureHouseholdSelect() {
    const select = $("household-select");
    if (!select) return;

    const selected =
      data.households.find(h => h.id === activeHouseholdId) || null;

    const placeholder = data.households.length
      ? '<option value="" disabled>કૃપા કરીને પરિવાર પસંદ કરો</option>'
      : '<option value="" disabled>પરિવારની માહિતી ઉપલબ્ધ નથી</option>';

    const options = data.households.map(h =>
      `<option value="${escape(h.id)}">${escape(h.mother_name)} · ${escape(h.child_name)} · ${escape(h.village || "")}</option>`
    ).join("");

    select.innerHTML = placeholder + options;
    select.value = selected ? selected.id : "";
    select.disabled = data.households.length === 0;
    select.setAttribute("aria-required", "true");
    select.setAttribute("aria-invalid", selected ? "false" : "true");
  }

  // Only return the explicitly active household.
  function activeHousehold() {
    return data.households.find(h => h.id === activeHouseholdId) || null;
  }

  function ageLabel(h) {
    const d = Math.max(0, daysSince(h.child_dob));
    return `${d} દિવસ`;
  }

  function dueState(item) {
    if (item.status === "completed") return "completed";
    if (item.due_date < today()) return "overdue";
    if (item.due_date === today()) return "today";
    return "upcoming";
  }

  function pill(status) {
    const labels = {
      completed: "પૂર્ણ થઈ",
      overdue: "સમય વીતી ગયો",
      today: "આજે કરવાની",
      upcoming: "આગામી",
      scheduled: "નિયત",
      pending: "તપાસ બાકી",
      reviewed: "તપાસ પૂર્ણ",
      changes_requested: "સુધારો જરૂરી"
    };

    return `<span class="feature-pill ${status}">${labels[status] || escape(status)}</span>`;
  }

  function showView(name, label) {
    document.querySelectorAll(".main-area > .view").forEach(v => {
      v.classList.remove("active");
    });

    const target = $(`view-${name}`);
    if (target) target.classList.add("active");

    document.querySelectorAll(".side-nav .nav-item").forEach(n => {
      n.classList.toggle("active", n.dataset.view === name);
    });

    const crumb = $("breadcrumb-current");
    if (crumb) crumb.textContent = label || name;

    if (name === "households") renderHouseholds();
    if (name === "schedule") renderSchedule();
    if (name === "drafts") renderDrafts();
    if (name === "vocabulary") renderVocabulary();
    if (name === "supervisor") renderSupervisor();
    if (name === "dashboard") renderDashboard();
  }

  function injectNavigation() {
    const nav = document.querySelector(".side-nav");

    const items = [
      ["dashboard", "⌂", "Today's dashboard"],
      ["households", "⌘", "Households"],
      ["schedule", "▦", "Visit schedule"],
      ["drafts", "✎", "Drafts & practice"],
      ["vocabulary", "અ", "Gujarati glossary"],
      ["supervisor", "✓", "Supervisor review"],
    ];

    const marker = document.createElement("div");
    marker.className = "sidebar-label feature-nav-label";
    marker.textContent = "VISIT MANAGEMENT";
    nav.after(marker);

    const extra = document.createElement("nav");
    extra.className = "side-nav feature-nav";
    extra.setAttribute("aria-label", "Visit management");

    extra.innerHTML = items.map(([id, icon, label]) =>
      `<button class="nav-item" data-view="${id}" type="button">
        <span class="nav-icon">${icon}</span>
        <span>${label}</span>
        ${id === "drafts" ? '<span class="nav-count" id="draft-count">0</span>' : ""}
      </button>`
    ).join("");

    marker.after(extra);

    extra.addEventListener("click", e => {
      const b = e.target.closest("[data-view]");
      if (b) showView(b.dataset.view, b.innerText.trim());
    });
  }

  function injectViews() {
    const host = document.querySelector(".main-area");

    host.insertAdjacentHTML("beforeend", `
      <section class="view feature-view" id="view-dashboard">
        <div class="page-heading">
          <div>
            <p class="eyebrow"><span class="eyebrow-dot"></span> FIELD WORK OVERVIEW</p>
            <h1>Today's <span>workboard.</span></h1>
            <p class="subheading">A simple view of the visits due, households to follow up and records waiting for review.</p>
          </div>
          <button class="button button-primary" data-action="new-visit">＋ Start a visit</button>
        </div>
        <div class="feature-stat-grid" id="dashboard-stats"></div>
        <div class="feature-columns">
          <div class="panel feature-panel">
            <div class="feature-panel-head">
              <div>
                <span class="small-label">TODAY & OVERDUE</span>
                <h2>Visit attention list</h2>
              </div>
              <button class="text-button" data-go="schedule">Full schedule ↗</button>
            </div>
            <div id="dashboard-visits" class="feature-list"></div>
          </div>
          <div class="panel feature-panel">
            <div class="feature-panel-head">
              <div>
                <span class="small-label">QUICK ACTIONS</span>
                <h2>Keep work moving</h2>
              </div>
            </div>
            <div class="quick-action-grid">
              <button data-go="households"><b>＋</b><strong>Add household</strong><span>Build a synthetic household profile</span></button>
              <button data-go="drafts"><b>▤</b><strong>Resume a draft</strong><span>Continue an unfinished visit</span></button>
              <button data-go="vocabulary"><b>અ</b><strong>Find a term</strong><span>Gujarati health vocabulary</span></button>
              <button data-go="supervisor"><b>✓</b><strong>Review records</strong><span>Demo supervisor workspace</span></button>
            </div>
          </div>
        </div>
        <div class="feature-note">
          <strong>Prototype notice</strong>
          <span>Use fictional records only. This workspace does not connect to a government database, and the visit schedule must be checked against the current approved local programme guidance.</span>
        </div>
      </section>

      <section class="view feature-view" id="view-households">
        <div class="page-heading">
          <div>
            <p class="eyebrow">HOUSEHOLD DIRECTORY</p>
            <h1>Household <span>profiles.</span></h1>
            <p class="subheading">Reuse a fictional household profile across visits instead of re-entering the same demonstration details.</p>
          </div>
          <button class="button button-primary" data-action="focus-household-form">＋ Add household</button>
        </div>
        <div class="feature-columns household-layout">
          <div class="panel feature-panel">
            <div class="feature-panel-head">
              <div>
                <span class="small-label">LOCAL DIRECTORY</span>
                <h2>Saved households</h2>
              </div>
              <span class="form-chip" id="household-count">0 profiles</span>
            </div>
            <div id="household-list" class="feature-list"></div>
          </div>

          <div class="panel feature-panel" id="household-form-panel">
            <div class="feature-panel-head">
              <div>
                <span class="small-label">NEW SYNTHETIC PROFILE</span>
                <h2>Add a household</h2>
              </div>
            </div>
            <form id="household-form" class="feature-form">
              <label>Mother / caregiver name
                <input name="mother_name" maxlength="80" required placeholder="e.g. Demo caregiver">
              </label>
              <label>Caregiver name as spoken (Gujarati, optional)
                <input name="mother_name_gujarati" maxlength="80" placeholder="e.g. રેખાબેન">
              </label>
              <label>Child name
                <input name="child_name" maxlength="80" required placeholder="e.g. Demo child">
              </label>
              <label>Child date of birth
                <input name="child_dob" type="date" required>
              </label>
              <label>Village / locality
                <input name="village" maxlength="80" required placeholder="Demo village">
              </label>
              <label>Block / area
                <input name="block" maxlength="80" required placeholder="Sanand">
              </label>
              <label>Training note (optional)
                <textarea name="notes" rows="2" maxlength="300" placeholder="Synthetic demo note only"></textarea>
              </label>
              <button class="button button-primary" type="submit">Save household profile</button>
              <p class="feature-help">Do not add phone numbers, addresses, ABHA IDs or real beneficiary details to this prototype.</p>
            </form>
          </div>
        </div>
      </section>

      <section class="view feature-view" id="view-schedule">
        <div class="page-heading">
          <div>
            <p class="eyebrow">HBNC FOLLOW-UP PLANNER</p>
            <h1>Visit <span>schedule.</span></h1>
            <p class="subheading">Illustrative newborn follow-up dates based on day 3, 7, 14, 21, 28 and 42. Confirm the applicable official schedule locally.</p>
          </div>
          <button class="button button-secondary" data-action="export-schedule">Export CSV</button>
        </div>
        <div class="panel feature-panel">
          <div class="feature-toolbar">
            <label>Show
              <select id="schedule-filter">
                <option value="all">All visits</option>
                <option value="today">Due today</option>
                <option value="overdue">Overdue</option>
                <option value="upcoming">Upcoming</option>
                <option value="completed">Completed</option>
              </select>
            </label>
            <label>Household
              <select id="schedule-household">
                <option value="all">All households</option>
              </select>
            </label>
          </div>
          <div id="schedule-list" class="feature-list"></div>
        </div>
      </section>

      <section class="view feature-view" id="view-drafts">
        <div class="page-heading">
          <div>
            <p class="eyebrow">INTERRUPTION-SAFE WORKFLOW</p>
            <h1>Drafts & <span>practice.</span></h1>
            <p class="subheading">Save a visit in progress, resume later, or rehearse with a fictional scenario before a field workflow.</p>
          </div>
          <button class="button button-primary" data-action="save-current-draft">＋ Save current draft</button>
        </div>
        <div class="feature-columns">
          <div class="panel feature-panel">
            <div class="feature-panel-head">
              <div>
                <span class="small-label">UNFINISHED VISITS</span>
                <h2>Saved drafts</h2>
              </div>
              <span class="form-chip" id="draft-total">0 drafts</span>
            </div>
            <div id="draft-list" class="feature-list"></div>
          </div>

          <div class="panel feature-panel practice-panel">
            <div class="feature-panel-head">
              <div>
                <span class="small-label">SAFE TRAINING MODE</span>
                <h2>Practice a guided visit</h2>
              </div>
              <span class="feature-pill upcoming">Fictional</span>
            </div>
            <p class="feature-copy">Use the sample narration to see how a Gujarati voice note becomes a reviewable draft. It is not a real beneficiary record.</p>
            <button class="button button-secondary" data-action="load-practice">Load fictional practice example</button>
            <div class="guided-box">
              <span class="small-label">GUIDED PROMPT</span>
              <p id="guided-prompt" lang="gu">મુલાકાતની તારીખ અને બાળકની ઉંમર જણાવો.</p>
              <div class="guided-actions">
                <button class="button button-secondary" data-action="prev-prompt">← Previous</button>
                <button class="button button-secondary" data-action="next-prompt">Next prompt →</button>
                <button class="button button-primary" data-action="speak-prompt">🔊 Read aloud</button>
              </div>
              <button class="text-button" data-action="record-prompt">Go to microphone controls ↗</button>
            </div>
            <div class="feature-note">
              <strong>Review first</strong>
              <span>Speech recognition may mishear numbers, negation, names and clinical terms. Correct all content before saving.</span>
            </div>
          </div>
        </div>
      </section>

      <section class="view feature-view" id="view-vocabulary">
        <div class="page-heading">
          <div>
            <p class="eyebrow">GUJARATI QUICK REFERENCE</p>
            <h1>Health <span>glossary.</span></h1>
            <p class="subheading">A small editable-language reference to help workers understand common documentation terms.</p>
          </div>
        </div>
        <div class="panel feature-panel">
          <div class="feature-toolbar">
            <label class="search-field">Search terms
              <input id="glossary-search" type="search" placeholder="Search Gujarati or English terms">
            </label>
            <span class="form-chip">${GLOSSARY.length} terms</span>
          </div>
          <div id="glossary-list" class="glossary-grid"></div>
        </div>
        <div class="feature-note">
          <strong>Terminology note</strong>
          <span>This glossary is a plain-language aid, not a clinical protocol or substitute for official training material.</span>
        </div>
      </section>

      <section class="view feature-view" id="view-supervisor">
        <div class="page-heading">
          <div>
            <p class="eyebrow">DEMO REVIEW WORKSPACE</p>
            <h1>Supervisor <span>review.</span></h1>
            <p class="subheading">A mock review queue for checking whether a worker-confirmed record needs correction. No accounts or real role security are provided.</p>
          </div>
          <span class="feature-pill pending">Training only · no authentication</span>
        </div>
        <div class="panel feature-panel">
          <div class="feature-panel-head">
            <div>
              <span class="small-label">RECORD QUALITY CHECK</span>
              <h2>Records awaiting review</h2>
            </div>
            <span class="form-chip" id="review-total">0 records</span>
          </div>
          <div id="supervisor-list" class="feature-list"></div>
        </div>
        <div class="feature-note">
          <strong>Important</strong>
          <span>Supervisor notes are local demo annotations. They do not authorize clinical decisions, replace an official review process or transmit referrals.</span>
        </div>
      </section>
    `);

    document.body.insertAdjacentHTML(
      "beforeend",
      '<div class="modal-backdrop" id="household-history-modal" hidden><div class="success-modal history-modal" role="dialog" aria-modal="true" aria-labelledby="history-title"><span class="small-label">HOUSEHOLD HISTORY</span><h2 id="history-title">Previous visit records</h2><div id="household-history-list" class="feature-list"></div><div class="modal-actions"><button class="button button-primary" data-action="close-history">Close</button></div></div></div>'
    );

    const recordActions = document.querySelector(".confirmation-actions");

    if (recordActions && !$("save-draft-inline")) {
      recordActions.insertAdjacentHTML(
        "afterbegin",
        '<button class="button button-secondary" id="save-draft-inline" type="button">Save draft</button>'
      );
    }
  }

  function renderDashboard() {
    const todayItems = data.followups
      .map(f => ({
        ...f,
        household: data.households.find(h => h.id === f.household_id)
      }))
      .filter(f => f.household);

    const due = todayItems.filter(f => dueState(f) === "today");
    const late = todayItems.filter(f => dueState(f) === "overdue");

    const stats = [
      ["HOUSEHOLDS", data.households.length, "Reusable demo profiles", "⌂"],
      ["DUE TODAY", due.length, "Scheduled for today", "◷"],
      ["OVERDUE", late.length, "Needs follow-up attention", "!"],
      ["DRAFTS", data.drafts.length, "Saved for later", "✎"]
    ];

    $("dashboard-stats").innerHTML = stats.map(([label, value, sub, icon]) =>
      `<div class="panel feature-stat">
        <span>${icon}</span>
        <small>${label}</small>
        <strong>${value}</strong>
        <em>${sub}</em>
      </div>`
    ).join("");

    const attention = todayItems
      .filter(f => ["today", "overdue"].includes(dueState(f)))
      .sort((a, b) => a.due_date.localeCompare(b.due_date));

    $("dashboard-visits").innerHTML = attention.length
      ? attention.slice(0, 10).map(f => visitRow(f)).join("")
      : '<div class="feature-empty"><b>All clear for today</b><p>No overdue or due-today demo visits. Review the full schedule for upcoming dates.</p></div>';
  }

  function visitRow(f) {
    const state = dueState(f);

    const actions = state === "completed"
      ? `<button class="mini-action" data-action="start-followup" data-id="${escape(f.id)}">Open</button>`
      : `<button class="mini-action" data-action="start-followup" data-id="${escape(f.id)}">Start</button>
         <button class="mini-action muted" data-action="complete-followup" data-id="${escape(f.id)}">Mark done</button>
         <button class="mini-action muted" data-action="reschedule-followup" data-id="${escape(f.id)}">Move date</button>`;

    return `<div class="feature-row">
      <div class="feature-date">
        <b>${new Date(`${f.due_date}T12:00:00`).getDate()}</b>
        <small>${new Date(`${f.due_date}T12:00:00`).toLocaleDateString("gu-IN",{month:"short"})}</small>
      </div>
      <div class="feature-row-main">
        <strong>${escape(f.household?.child_name || f.child_name || "Demo child")}</strong>
        <p>${escape(f.label)} · ${escape(f.household?.village || "Demo village")}</p>
      </div>
      ${pill(state)}
      <div class="feature-row-actions">${actions}</div>
    </div>`;
  }

  function renderHouseholds() {
    $("household-count").textContent = `${data.households.length} profiles`;

    $("household-list").innerHTML = data.households.length
      ? data.households.map(h => `
        <div class="household-card ${h.id === activeHouseholdId ? "selected" : ""}">
          <div class="household-avatar">${escape((h.child_name || "C").slice(0, 1))}</div>
          <div class="household-details">
            <strong>${escape(h.child_name)}</strong>
            <p>Caregiver: ${escape(h.mother_name)}${h.mother_name_gujarati ? ` · ${escape(h.mother_name_gujarati)}` : ""} · ${escape(h.village)}, ${escape(h.block)}</p>
            <small>${dateText(h.child_dob)} · ${ageLabel(h)} · ${escape(h.household_code)}</small>
          </div>
          ${h.id === activeHouseholdId ? '<span class="feature-pill completed">Selected</span>' : ""}
          <div class="household-actions">
            <button class="mini-action" data-action="select-household" data-id="${escape(h.id)}">Use profile</button>
            <button class="mini-action muted" data-action="household-visits" data-id="${escape(h.id)}">Schedule</button>
            <button class="mini-action muted" data-action="household-history" data-id="${escape(h.id)}">History</button>
          </div>
        </div>
      `).join("")
      : '<div class="feature-empty">No profiles yet. Add a fictional household to begin.</div>';
  }

  function renderSchedule() {
    const selector = $("schedule-household");
    const selected = selector.value || "all";

    selector.innerHTML =
      '<option value="all">All households</option>' +
      data.households.map(h =>
        `<option value="${escape(h.id)}">${escape(h.child_name)}</option>`
      ).join("");

    selector.value = data.households.some(h => h.id === selected) ? selected : "all";

    const filter = $("schedule-filter").value;

    const rows = data.followups
      .map(f => ({
        ...f,
        household: data.households.find(h => h.id === f.household_id)
      }))
      .filter(f => f.household)
      .filter(f => selector.value === "all" || f.household_id === selector.value)
      .filter(f => filter === "all" || dueState(f) === filter)
      .sort((a, b) => a.due_date.localeCompare(b.due_date));

    $("schedule-list").innerHTML = rows.length
      ? rows.map(f => visitRow(f)).join("")
      : '<div class="feature-empty">No visits match this filter.</div>';
  }

  function snapshotDraft() {
    const ids = [
      "visit-date",
      "visit-type",
      "transcript",
      "child-age-reported",
      "child-available",
      "temperature",
      "weight",
      "breastfed",
      "feed-2h",
      "feed-night",
      "urine",
      "weight-gain",
      "danger-status"
    ];

    const fields = {};
    ids.forEach(id => {
      const el = $(id);
      if (el) fields[id] = el.value;
    });

    fields.danger_signs = Array.from(
      document.querySelectorAll("#danger-options input:checked")
    ).map(x => x.value);

    fields.counselling = Array.from(
      document.querySelectorAll("#counselling-options input:checked")
    ).map(x => x.value);

    return {
      id: `DRAFT-${Date.now()}-${Math.random().toString(16).slice(2, 6)}`,
      household_id: activeHouseholdId,
      fields,
      updated_at: new Date().toISOString(),
      status: "draft",
      synthetic: true
    };
  }

  function saveCurrentDraft() {
    const transcript = $("transcript").value.trim();

    if (
      !transcript &&
      !$("temperature").value &&
      $("child-available").value === "not_recorded"
    ) {
      notify("મુસદ્દો સાચવતાં પહેલાં મુલાકાતની થોડી માહિતી ઉમેરો.");
      return;
    }

    saveItem("drafts", snapshotDraft());
    notify("મુસદ્દો સાચવ્યો. તમે તેને પછીથી ફરી શરૂ કરી શકો છો.");
  }

  function renderDrafts() {
    $("draft-total").textContent = `${data.drafts.length} drafts`;
    $("draft-count").textContent = String(data.drafts.length);

    $("draft-list").innerHTML = data.drafts.length
      ? data.drafts.slice()
        .sort((a, b) => String(b.updated_at).localeCompare(String(a.updated_at)))
        .map(d => {
          const h = data.households.find(x => x.id === d.household_id);

          return `<div class="feature-row draft-row">
            <div class="feature-date"><b>✎</b><small>Draft</small></div>
            <div class="feature-row-main">
              <strong>${escape(h?.child_name || "Unassigned household")}</strong>
              <p>${escape(d.fields?.["visit-type"] || "Home visit")} · Updated ${dateText((d.updated_at || "").slice(0, 10))}</p>
            </div>
            ${pill("pending")}
            <button class="mini-action" data-action="resume-draft" data-id="${escape(d.id)}">Resume</button>
            <button class="mini-action muted" data-action="delete-draft" data-id="${escape(d.id)}">Delete</button>
          </div>`;
        }).join("")
      : '<div class="feature-empty"><b>No saved drafts</b><p>Start a visit and save it before confirmation to continue later.</p></div>';
  }

  function resumeDraft(id) {
    const draft = data.drafts.find(x => x.id === id);
    if (!draft) return;

    if (draft.household_id) {
      selectHousehold(draft.household_id, false);
    }

    const f = draft.fields || {};

    Object.entries(f).forEach(([id, val]) => {
      const el = $(id);
      if (el) el.value = val;
    });

    document.querySelectorAll("#danger-options input").forEach(x => {
      x.checked = (f.danger_signs || []).includes(x.value);
    });

    document.querySelectorAll("#counselling-options input").forEach(x => {
      x.checked = (f.counselling || []).includes(x.value);
    });

    if ($("transcript-section")) {
      $("transcript-section").hidden = !$("transcript").value;
    }

    if ($("field-extraction")) {
      $("field-extraction").hidden = false;
    }

    showView("capture", "Visit workspace");
    notify("મુસદ્દો ફરી ખોલ્યો. સાચવતાં પહેલાં દરેક માહિતી તપાસો.");
  }

  function renderVocabulary() {
    const q = ($("glossary-search").value || "").toLowerCase();
    const rows = GLOSSARY.filter(x => x.join(" ").toLowerCase().includes(q));

    $("glossary-list").innerHTML = rows.map(([en, gu, desc]) => `
      <article class="glossary-card">
        <small>${escape(en)}</small>
        <strong lang="gu">${escape(gu)}</strong>
        <p>${escape(desc)}</p>
        <button class="text-button" data-action="speak-term" data-value="${escape(gu)}">🔊 Listen (if Gujarati voice available)</button>
      </article>
    `).join("") || '<div class="feature-empty">No matching terms. Try another search.</div>';
  }

  function getRecords() {
    try {
      return JSON.parse(localStorage.getItem("bolo-once-local-records-v1") || "[]");
    } catch {
      return [];
    }
  }

  async function getAllRecords() {
    const local = getRecords();

    if (!navigator.onLine) return local;

    try {
      const server = await api("GET", "/api/visits?limit=100");
      const map = new Map(local.map(r => [r.id, r]));

      server.forEach(r => map.set(r.id, r));

      return Array.from(map.values());
    } catch {
      return local;
    }
  }

  async function renderSupervisor() {
    const records = await getAllRecords();
    $("review-total").textContent = `${records.length} records`;

    if (!records.length) {
      $("supervisor-list").innerHTML =
        '<div class="feature-empty"><b>No confirmed records</b><p>Confirmed demo records will appear here for practice review.</p></div>';
      return;
    }

    const reviews = new Map(data.reviews.map(r => [r.visit_id, r]));

    $("supervisor-list").innerHTML = records.map(r => {
      const rec = r.record || {};
      const review = reviews.get(r.id) || {};
      const status = review.status || "pending";

      return `<div class="review-card">
        <div class="review-card-top">
          <div>
            <strong>${escape(rec.child_name || "Demo newborn")} · ${escape(r.id)}</strong>
            <p>${escape(rec.visit_label || "Home visit")} · ${escape(rec.visit_date || "")}</p>
          </div>
          ${pill(status)}
        </div>
        <div class="review-summary">
          <span>Transcript: ${rec.transcript ? "present" : "missing"}</span>
          <span>Worker confirmed: ${r.worker_confirmed ? "Yes" : "No"}</span>
          <span>Qualified-person review flag: ${r.requires_human_review ? "Yes" : "No"}</span>
        </div>
        <label>Review status
          <select data-review-status="${escape(r.id)}">
            <option value="pending" ${status === "pending" ? "selected" : ""}>Pending review</option>
            <option value="reviewed" ${status === "reviewed" ? "selected" : ""}>Reviewed</option>
            <option value="changes_requested" ${status === "changes_requested" ? "selected" : ""}>Changes requested</option>
          </select>
        </label>
        <label>Supervisor note
          <textarea data-review-note="${escape(r.id)}" rows="2" placeholder="Demo note; avoid clinical advice">${escape(review.note || "")}</textarea>
        </label>
        <div class="review-actions">
          <button class="button button-secondary" data-action="save-review" data-id="${escape(r.id)}">Save review</button>
          <button class="mini-action" data-action="print-record" data-id="${escape(r.id)}">Print report</button>
        </div>
      </div>`;
    }).join("");
  }

  function selectHousehold(id, goCapture = true) {
    const h = data.households.find(x => x.id === id);

    if (!h) {
      notify("કૃપા કરીને યાદીમાંથી ઉપલબ્ધ પરિવાર પસંદ કરો.");
      renderCaptureHouseholdSelect();
      updateCaptureBeneficiary(activeHousehold());
      return false;
    }

    activeHouseholdId = h.id;
    persistActiveHousehold();
    renderCaptureHouseholdSelect();
    updateCaptureBeneficiary(h);

    window.dispatchEvent(new CustomEvent("bolo:household-selected", {
      detail: { household: h }
    }));

    if (goCapture) {
      showView("capture", "મુલાકાત કાર્યસ્થળ");
    } else {
      renderHouseholds();
    }

    notify(`${h.child_name} પસંદ કર્યું. ઉપયોગ કરતાં પહેલાં માહિતી ચકાસો.`);
    return true;
  }

  function updateCaptureBeneficiary(h) {
    const info = document.querySelector(".beneficiary-info");
    const avatar = document.querySelector(".beneficiary-avatar");

    if (!h) {
      if (info) {
        info.innerHTML =
          '<span class="small-label">પરિવારની પસંદગી</span><strong>હજુ કોઈ પરિવાર પસંદ કર્યો નથી</strong><p>મુલાકાતનો રેકોર્ડ શરૂ કરતાં પહેલાં ઉપરની યાદીમાંથી યોગ્ય પરિવાર પસંદ કરો.</p>';
      }

      if (avatar) avatar.textContent = "?";

      renderCaptureHouseholdSelect();
      return;
    }

    if (info) {
      info.innerHTML = `
        <span class="small-label">પસંદ કરેલ લાભાર્થી · નમૂના માહિતી</span>
        <strong>${escape(h.child_name)} <span class="verified-dot">✓</span></strong>
        <p>માતા: ${escape(h.mother_name)}${h.mother_name_gujarati ? ` · ${escape(h.mother_name_gujarati)}` : ""}
        <span>·</span> નમૂના ઓળખ: ${escape(h.id)}</p>
        <div class="beneficiary-tags">
          <span>પ્રોફાઇલ મુજબ ઉંમર · ${escape(ageLabel(h))}</span>
          <span>${escape(h.block || "")} વિસ્તાર · ${escape(h.village || "")}</span>
        </div>`;
    }

    if (avatar) {
      avatar.textContent = (h.child_name || "ક").slice(0, 1);
    }

    renderCaptureHouseholdSelect();
  }

  function openHouseholds() {
    showView("households", "Households");
  }

  function matchHouseholdMention(mention) {
    const norm = value =>
      String(value || "")
        .normalize("NFC")
        .toLowerCase()
        .trim()
        .replace(/(?:ના|ની|નું|નો|ને|માં|થી)$/u, "")
        .replace(/(?:બહેન|બેન|ben|ભાઈ|ભાઇ|bhai)$/u, "")
        .replace(/[\s.,;:!?]/gu, "");

    const wanted = norm(mention);

    if (!wanted || wanted.length < 2) {
      return { matched: false, household: null };
    }

    const hits = data.households.filter(h => {
      const names = [
        h.mother_name_gujarati,
        h.mother_name,
        ...(h.aliases || [])
      ]
        .filter(Boolean)
        .map(norm)
        .filter(Boolean);

      return names.some(name =>
        name === wanted ||
        name.startsWith(wanted) ||
        wanted.startsWith(name)
      );
    });

    if (hits.length === 1) {
      selectHousehold(hits[0].id, false);
      return { matched: true, household: hits[0] };
    }

    return {
      matched: false,
      ambiguous: hits.length > 1,
      household: null
    };
  }

  function startFollowup(id) {
    const f = data.followups.find(x => x.id === id);
    if (!f) return;

    selectHousehold(f.household_id, false);

    const select = $("visit-type");

    if (select) {
      const option = Array.from(select.options).find(
        o => o.dataset.visitDay === String(f.visit_day)
      );

      if (option) select.value = option.value;
    }

    $("visit-date").value = today();
    showView("capture", "Visit workspace");
    notify(`Started ${f.label}. Confirm actual details before saving.`);
  }

  function addHousehold(form) {
    const fd = new FormData(form);

    const h = {
      id: `BO-DEMO-${Date.now().toString().slice(-6)}`,
      household_code: `SYNTH-${Math.random().toString(36).slice(2, 7).toUpperCase()}`,
      mother_name: fd.get("mother_name").trim(),
      mother_name_gujarati: (fd.get("mother_name_gujarati") || "").trim(),
      child_name: fd.get("child_name").trim(),
      child_dob: fd.get("child_dob"),
      village: fd.get("village").trim(),
      block: fd.get("block").trim(),
      notes: fd.get("notes").trim(),
      synthetic: true
    };

    if (h.child_dob > today()) {
      notify("બાળકની જન્મ તારીખ આવતીકાલની હોઈ શકતી નથી.");
      return;
    }

    saveItem("households", h).then(() => {
      DAY_OFFSETS.forEach(day => {
        saveItem("followups", {
          id: `${h.id}-D${day}`,
          household_id: h.id,
          visit_day: day,
          label: DAY_LABELS[day],
          due_date: dateOffset(h.child_dob, day),
          status: "scheduled",
          notes: "",
          synthetic: true
        });
      });

      form.reset();
      selectHousehold(h.id, false);
      notify("કલ્પિત પરિવાર બનાવ્યો અને આ મુલાકાત માટે પસંદ કર્યો.");
    });
  }

  function setFollowup(id, changes) {
    const f = data.followups.find(x => x.id === id);
    if (!f) return;

    saveItem("followups", {
      ...f,
      ...changes,
      updated_at: new Date().toISOString()
    });
  }

  function exportSchedule() {
    const rows = [
      ["પરિવાર ઓળખ", "બાળક", "મુલાકાત", "મુલાકાતની તારીખ", "સ્થિતિ"],
      ...data.followups.map(f => {
        const h = data.households.find(x => x.id === f.household_id) || {};
        return [
          f.household_id,
          h.child_name || "",
          f.label,
          f.due_date,
          dueState(f)
        ];
      })
    ];

    const csv = rows.map(row =>
      row.map(v => `"${String(v).replace(/"/g, '""')}"`).join(",")
    ).join("\n");

    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" })
    );
    a.download = "bolo-once-demo-schedule.csv";
    a.click();
    URL.revokeObjectURL(a.href);
  }

  async function showHouseholdHistory(id) {
    const household = data.households.find(h => h.id === id);
    if (!household) return;

    const records = await getAllRecords();

    const matching = records
      .filter(r => (r.record || {}).beneficiary_id === id)
      .sort((a, b) =>
        String(b.created_at || "").localeCompare(String(a.created_at || ""))
      );

    $("history-title").textContent =
      `${household.child_name} · મુલાકાતનો ઇતિહાસ`;

    $("household-history-list").innerHTML = matching.length
      ? matching.map(r => `
        <div class="feature-row">
          <div class="feature-date"><b>▤</b><small>Visit</small></div>
          <div class="feature-row-main">
            <strong>${escape(r.record?.visit_label || "Home visit")}</strong>
            <p>${escape(r.record?.visit_date || "")} · ${escape(r.id)}</p>
          </div>
          <button class="mini-action" data-action="print-record" data-id="${escape(r.id)}">છાપો</button>
        </div>
      `).join("")
      : '<div class="feature-empty">No confirmed visits for this household yet. Completed records will appear here.</div>';

    $("household-history-modal").hidden = false;
  }

  async function printRecord(id) {
    const record = await getAllRecords();
    const item = record.find(x => x.id === id);

    if (!item) {
      return notify("રેકોર્ડ મળ્યો નથી.");
    }

    const r = item.record || {};
    const w = window.open("", "_blank");

    if (!w) {
      return notify("અહેવાલ છાપવા માટે પોપ-અપની પરવાનગી આપો.");
    }

    const guValue = (value) => ({
      yes: "હા",
      no: "ના",
      not_recorded: "નોંધાયેલ નથી",
      not_assessed: "તપાસ કરી નથી / નોંધાયેલ નથી",
      none: "કોઈ જોખમી લક્ષણ જોવા મળ્યું નથી",
      observed: "જોખમી લક્ષણ જોવા મળ્યું / જણાવાયું"
    }[String(value)] || value || "નોંધાયેલ નથી");

    const dangerLabels = {
      "Not able to feed": "બાળક દૂધ પી શકતું નથી",
      "Difficulty in breathing": "શ્વાસ લેવામાં તકલીફ",
      "Fast breathing (>60/min)": "ઝડપી શ્વાસ (>60 પ્રતિ મિનિટ)",
      "Convulsion": "આંચકી આવવી",
      "Severe chest indrawing": "છાતી અંદર ખેંચાવવી",
      "Yellow discolouration of palms/feet": "હથેળી / પગના તળિયા પીળા પડવા",
      "Blood in stool": "મળમાં લોહી",
      "Axillary temperature >=37.5°C (feels hot)": "બગલનું તાપમાન ≥37.5°C (શરીર ગરમ લાગે)",
      "Axillary temperature <36°C (feels cold)": "બગલનું તાપમાન <36°C (શરીર ઠંડું લાગે)",
      "Movement only on stimulation / no movement": "માત્ર સ્પર્શ કરતાં હલનચલન / હલનચલન નથી"
    };

    const dangerText = (r.danger_signs || [])
      .map(x => dangerLabels[x] || x)
      .join(", ") || "કોઈ પસંદ કર્યાં નથી";

    w.document.write(`
      <!doctype html>
      <html lang="gu">
      <head>
        <meta charset="utf-8">
        <title>બોલો-વન્સ · મુલાકાતનો અહેવાલ</title>
        <style>
          body {
            font: 15px/1.7 system-ui,-apple-system,"Noto Sans Gujarati","Nirmala UI",sans-serif;
            max-width: 760px;
            margin: 32px auto;
            padding: 0 16px;
            color: #24372d;
          }
          h1 { font-size: 24px; }
          h2 {
            font-size: 17px;
            border-bottom: 1px solid #ddd;
            padding-bottom: 6px;
          }
          .muted { color: #68766d; }
          .field {
            padding: 8px 0;
            border-bottom: 1px solid #eee;
          }
          .warn {
            padding: 12px;
            background: #fff4e8;
          }
          button { padding: 10px; }
        </style>
      </head>
      <body>
        <h1>બોલો-વન્સ · મુલાકાતનો અહેવાલ</h1>
        <p class="muted">કલ્પિત નમૂના રેકોર્ડ · સત્તાવાર સરકારી ફોર્મ નથી</p>

        <h2>પરિવાર અને મુલાકાતની માહિતી</h2>

        ${[
          ["બાળકનું નામ", r.child_name],
          ["માતા / સંભાળ રાખનાર", r.mother_name],
          ["બોલ્યા મુજબ ઉંમર", r.child_age_reported],
          ["નમૂના ઓળખ", r.beneficiary_id],
          ["મુલાકાતની તારીખ", r.visit_date],
          ["મુલાકાતનો દિવસ", r.visit_label]
        ].map(([a, b]) =>
          `<div class="field"><b>${escape(a)}:</b> ${escape(b || "નોંધાયેલ નથી")}</div>`
        ).join("")}

        <h2>સુધારી શકાય એવું બોલાણનું લખાણ</h2>
        <p lang="gu">${escape(r.transcript || "નોંધાયેલ નથી")}</p>

        <h2>તપાસેલી માહિતી</h2>

        ${[
          ["બાળક હાજર હતું?", guValue(r.child_available)],
          ["તાપમાન", r.temperature_f == null ? "નોંધાયેલ નથી" : `${r.temperature_f} °F`],
          ["વજન (ગ્રામ)", r.weight_g == null ? "નોંધાયેલ નથી" : `${r.weight_g} ગ્રામ`],
          ["માત્ર માતાનું દૂધ", guValue(r.exclusively_breastfed)],
          ["રાત્રે દૂધ પીવડાવ્યું?", guValue(r.feeding_at_night)],
          ["જોખમી લક્ષણોની તપાસ", guValue(r.danger_status)],
          ["જોખમી લક્ષણો", dangerText]
        ].map(([a, b]) =>
          `<div class="field"><b>${escape(a)}:</b> ${escape(b)}</div>`
        ).join("")}

        <p class="warn">
          આ સ્થાનિક નમૂનાનો અહેવાલ છે. આ નિદાન, રેફરલ કે સરકારી રજૂઆત નથી.
          મંજૂર ફોર્મ સામે દરેક માહિતી ચકાસો.
        </p>

        <button onclick="window.print()">છાપો</button>
      </body>
      </html>
    `);

    w.document.close();
  }

  function renderAll() {
    renderCaptureHouseholdSelect();
    renderDashboard();
    renderHouseholds();

    if ($("view-schedule")) renderSchedule();
    if ($("view-drafts")) renderDrafts();
    if ($("view-vocabulary")) renderVocabulary();
  }

  async function syncWorkspace() {
    if (!navigator.onLine) return;

    for (const kind of Object.keys(data)) {
      for (const item of data[kind]) {
        try {
          await api("POST", `/api/workspace/${kind}`, item);
        } catch {
          return;
        }
      }
    }
  }

  function markVisitCompleted(householdId, visitLabel) {
    const match = String(visitLabel || "")
      .match(/day\s*(3|7|14|21|28|42)/i);

    if (!match) return;

    const item = data.followups.find(
      f =>
        f.household_id === householdId &&
        f.visit_day === Number(match[1])
    );

    if (item) {
      setFollowup(item.id, {
        status: "completed",
        completed_at: new Date().toISOString(),
        completed_by: "worker-confirmed visit record"
      });
    }
  }

  document.addEventListener("click", async (event) => {
    const nav = event.target.closest("[data-go]");

    if (nav) {
      showView(nav.dataset.go, nav.textContent.trim());
      return;
    }

    const action = event.target.closest("[data-action]");
    if (!action) return;

    const id = action.dataset.id;
    const type = action.dataset.action;

    if (type === "new-visit") {
      showView("capture", "Visit workspace");
    }

    if (type === "focus-household-form") {
      openHouseholds();
      $("household-form-panel").scrollIntoView({
        behavior: "smooth",
        block: "start"
      });
    }

    if (type === "select-household") {
      selectHousehold(id);
    }

    if (type === "household-visits") {
      showView("schedule", "Visit schedule");
      $("schedule-household").value = id;
      renderSchedule();
    }

    if (type === "household-history") {
      await showHouseholdHistory(id);
    }

    if (type === "close-history") {
      $("household-history-modal").hidden = true;
    }

    if (type === "start-followup") {
      startFollowup(id);
    }

    if (
      type === "complete-followup" &&
      confirm("શું આ નમૂનાની મુલાકાત ખરેખર પૂર્ણ થઈ છે તેની ખાતરી આપો? આ ફેરફાર માત્ર સ્થાનિક નમૂના સમયપત્રકમાં થશે.")
    ) {
      setFollowup(id, {
        status: "completed",
        completed_at: new Date().toISOString()
      });

      notify("નમૂના સમયપત્રકમાં મુલાકાત પૂર્ણ તરીકે નોંધાઈ.");
    }

    if (type === "reschedule-followup") {
      const d = prompt(
        "નવી મુલાકાતની તારીખ લખો (YYYY-MM-DD):",
        today()
      );

      if (d && /^\d{4}-\d{2}-\d{2}$/.test(d)) {
        setFollowup(id, {
          due_date: d,
          status: "scheduled"
        });
      }
    }

    if (type === "save-current-draft") {
      saveCurrentDraft();
    }

    if (type === "resume-draft") {
      resumeDraft(id);
    }

    if (
      type === "delete-draft" &&
      confirm("આ સાચવેલો મુસદ્દો કાઢી નાખવો છે?")
    ) {
      removeItem("drafts", id);
    }

    if (type === "load-practice") {
      selectHousehold("BO-DEMO-2048", false);
      showView("capture", "Visit workspace");

      const sample =
        "આજે બાળક હાજર હતું. માતાએ જણાવ્યું કે બાળકને માતાનું દૂધ પીવડાવે છે. વજન ૨૭૦૦ ગ્રામ નોંધ્યું. હાથ ધોવા અને સ્તનપાન અંગે સમજાવ્યું.";

      $("transcript").value = sample;
      $("transcript-section").hidden = false;
      $("field-extraction").hidden = false;

      $("transcript").dispatchEvent(
        new Event("input", { bubbles: true })
      );

      notify("કલ્પિત અભ્યાસનું બોલાણ ખોલ્યું. કૃપા કરીને લખાણ સુધારીને તપાસો.");
    }

    if (type === "prev-prompt") {
      guidedIndex = (guidedIndex + PROMPTS.length - 1) % PROMPTS.length;
      $("guided-prompt").textContent = PROMPTS[guidedIndex];
    }

    if (type === "next-prompt") {
      guidedIndex = (guidedIndex + 1) % PROMPTS.length;
      $("guided-prompt").textContent = PROMPTS[guidedIndex];
    }

    if (type === "speak-prompt") {
      speakGujarati($("guided-prompt").textContent);
    }

    if (type === "record-prompt") {
      showView("capture", "Visit workspace");
      $("followup-prompt").textContent = $("guided-prompt").textContent;
      $("followup-prompt").hidden = false;

      $("record-button").scrollIntoView({
        behavior: "smooth",
        block: "center"
      });
    }

    if (type === "speak-term") {
      speakGujarati(action.dataset.value || "");
    }

    if (type === "save-review") {
      const status =
        document.querySelector(`[data-review-status="${CSS.escape(id)}"]`)?.value || "pending";

      const note =
        document.querySelector(`[data-review-note="${CSS.escape(id)}"]`)?.value || "";

      await saveItem("reviews", {
        id: `REVIEW-${id}`,
        visit_id: id,
        status,
        note,
        updated_at: new Date().toISOString(),
        reviewer_label: "Demo supervisor",
        synthetic: true
      });

      await renderSupervisor();
      notify("Demo review annotation saved.");
    }

    if (type === "print-record") {
      printRecord(id);
    }

    if (type === "export-schedule") {
      exportSchedule();
    }
  });

  function speakGujarati(text) {
    if (!("speechSynthesis" in window)) {
      notify("Speech output is not available in this browser.");
      return;
    }

    const voice = speechSynthesis
      .getVoices()
      .find(v => v.lang.toLowerCase().startsWith("gu"));

    if (!voice) {
      notify("No Gujarati text-to-speech voice is installed. Please read the text on screen.");
      return;
    }

    speechSynthesis.cancel();

    const u = new SpeechSynthesisUtterance(text);
    u.voice = voice;
    u.lang = voice.lang;
    u.rate = 0.88;

    speechSynthesis.speak(u);
  }

  $("household-form").addEventListener("submit", e => {
    e.preventDefault();
    addHousehold(e.currentTarget);
  });

  $("schedule-filter").addEventListener("change", renderSchedule);
  $("schedule-household").addEventListener("change", renderSchedule);
  $("glossary-search").addEventListener("input", renderVocabulary);

  // The inline draft button is optional: some page layouts do not render the confirmation-actions container.
  // Do not let a missing optional button abort the entire workspace initialisation.
  $("save-draft-inline")?.addEventListener("click", saveCurrentDraft);

  document.querySelector("[data-view='records']")?.addEventListener(
    "click",
    () => setTimeout(() => {
      document.querySelectorAll(".record-row").forEach(row => {
        const txt = row.textContent;
        const idMatch = txt.match(/BOLO-[A-Z0-9]+/);

        if (!idMatch || row.querySelector("[data-action='print-record']")) {
          return;
        }

        const button = document.createElement("button");
        button.className = "mini-action";
        button.textContent = "Print";
        button.dataset.action = "print-record";
        button.dataset.id = idMatch[0];

        row.append(button);
      });
    }, 100)
  );

  window.BoloFeatures = {
    getActiveHousehold: activeHousehold,
    getAgeLabel: ageLabel,
    matchHouseholdMention,
    openHouseholds,
    showView,
    getData: () => data,
    markVisitCompleted
  };

  async function init() {
    injectNavigation();
    injectViews();

    await loadCollections();

    // Keep household picker and beneficiary card in sync.
    renderCaptureHouseholdSelect();
    updateCaptureBeneficiary(activeHousehold());
    renderAll();

    document.querySelector(".change-beneficiary")?.addEventListener(
      "click",
      openHouseholds
    );

    $("household-select")?.addEventListener("change", event => {
      const selectedId = event.target.value;

      if (!selectedId || !selectHousehold(selectedId, false)) {
        event.target.value = activeHouseholdId || "";
      }
    });

    $("add-household-quick")?.addEventListener("click", () => {
      openHouseholds();

      const mention =
        window.BoloNarrationExtractor?.extract(
          $("transcript")?.value || ""
        )?.householdMention;

      const alias = $("household-form")
        ?.elements.namedItem("mother_name_gujarati");

      if (alias && mention) {
        alias.value = mention;
      }

      $("household-form-panel")?.scrollIntoView({
        behavior: "smooth",
        block: "start"
      });
    });

    window.addEventListener("online", syncWorkspace);
    syncWorkspace();

    showView("dashboard", "Today's dashboard");
  }

  init().catch(err => {
    console.error("Bolo workspace features failed", err);
    notify("કાર્યસ્થળના કેટલાક વિકલ્પો ખૂલ્યા નથી. મુલાકાત નોંધવાનું પેજ ઉપલબ્ધ છે.");
  });
})();