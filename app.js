'use strict';

// Pure conversion engine (shared by browser UI and Node tests).
const OVEN_LIMITS = Object.freeze({
  c: { min: 40, max: 300, airCap: 200, step: 5 },
  f: { min: 100, max: 575, airCap: 400, step: 5 },
  minTime: 1,
  maxTime: 600
});

const OVEN_MODES = Object.freeze(['conventional', 'convection', 'airfryer']);

const OVEN_RULES = Object.freeze({
  standard: {
    c: {
      conventional: { dT: 0, timeFactor: 1 },
      convection: { dT: -15, timeFactor: 0.85 },
      airfryer: { dT: -20, timeFactor: 0.80 }
    },
    f: {
      conventional: { dT: 0, timeFactor: 1 },
      convection: { dT: -25, timeFactor: 0.85 },
      airfryer: { dT: -25, timeFactor: 0.80 }
    }
  },
  bake: {
    c: {
      conventional: { dT: 0, timeFactor: 1 },
      convection: { dT: -20, timeFactor: 0.85 },
      airfryer: { dT: -25, timeFactor: 0.78 }
    },
    f: {
      conventional: { dT: 0, timeFactor: 1 },
      convection: { dT: -30, timeFactor: 0.85 },
      airfryer: { dT: -35, timeFactor: 0.78 }
    }
  }
});

const OVEN_PRESETS = Object.freeze([
  { id: 'fries', key: 'presetFries', tempC: 200, time: 20, rule: 'standard' },
  { id: 'chicken', key: 'presetChicken', tempC: 200, time: 25, rule: 'standard' },
  { id: 'salmon', key: 'presetSalmon', tempC: 200, time: 15, rule: 'standard' },
  { id: 'cake', key: 'presetCake', tempC: 175, time: 30, rule: 'bake' },
  { id: 'cookies', key: 'presetCookies', tempC: 180, time: 12, rule: 'bake' }
]);

const DEFAULT_STATE = Object.freeze({
  mode: 'conventional',
  unit: 'c',
  temp: 200,
  time: 20,
  rule: 'standard'
});

function cToF(c) { return c * 9 / 5 + 32; }
function fToC(f) { return (f - 32) * 5 / 9; }
function roundTo5(n) { return Math.round(n / 5) * 5; }
function clampNum(n, min, max) { return n < min ? min : n > max ? max : n; }

function convertTempValue(val, fromUnit, toUnit) {
  if (fromUnit === toUnit) return val;
  return fromUnit === 'c' ? cToF(val) : fToC(val);
}

function sanitizeState(raw) {
  const mode = OVEN_MODES.includes(raw?.mode) ? raw.mode : DEFAULT_STATE.mode;
  const unit = raw?.unit === 'f' ? 'f' : 'c';
  const rule = raw?.rule === 'bake' ? 'bake' : 'standard';
  const lim = OVEN_LIMITS[unit];
  const rawTemp = Number(raw?.temp);
  const rawTime = Number(raw?.time);
  const temp = Number.isFinite(rawTemp) ? clampNum(Math.round(rawTemp), lim.min, lim.max) : (unit === 'c' ? 200 : 400);
  const time = Number.isFinite(rawTime) ? clampNum(Math.round(rawTime), OVEN_LIMITS.minTime, OVEN_LIMITS.maxTime) : DEFAULT_STATE.time;
  return { mode, unit, temp, time, rule };
}

function computeConversions(inputState) {
  const st = sanitizeState(inputState);
  const table = OVEN_RULES[st.rule][st.unit];
  const lim = OVEN_LIMITS[st.unit];
  const srcRule = table[st.mode];
  // Anchor back to conventional oven so every direction is consistent.
  const baseTemp = st.temp - srcRule.dT;
  const baseTime = st.time / srcRule.timeFactor;

  const cards = {};
  for (const mode of OVEN_MODES) {
    const r = table[mode];
    const isSource = mode === st.mode;
    const rawTargetTemp = isSource ? st.temp : baseTemp + r.dT;
    const temp = isSource ? st.temp : clampNum(roundTo5(rawTargetTemp), lim.min, lim.max);
    const otherUnit = st.unit === 'c' ? 'f' : 'c';
    const otherTemp = Math.round(convertTempValue(temp, st.unit, otherUnit));
    const time = isSource ? st.time : clampNum(Math.round(baseTime * r.timeFactor), OVEN_LIMITS.minTime, OVEN_LIMITS.maxTime);
    const tempDelta = temp - st.temp;
    const pctDelta = isSource ? 0 : Math.round(((time / st.time) - 1) * 100);
    const overAirCap = mode === 'airfryer' && temp > lim.airCap;
    const half = Math.max(1, Math.round(time * 0.5));
    const early = Math.max(1, Math.min(time - 1 > 0 ? time - 1 : 1, Math.round(time * 0.8)));
    cards[mode] = {
      mode,
      isSource,
      temp,
      otherTemp,
      otherUnit,
      time,
      tempDelta,
      pctDelta,
      overAirCap,
      half,
      early
    };
  }
  return { state: st, cards };
}

function fmt(templateStr, vars) {
  return String(templateStr || '').replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ''));
}

function tempSymbol(u) { return u === 'f' ? '°F' : '°C'; }

// Browser UI bootstrap (skipped when imported by Node unit tests).
if (typeof document !== 'undefined') {
  const el = id => document.getElementById(id);
  const langKey = 'oven-convert.language';
  const stateKey = 'oven-convert.state';
  const savedKey = 'oven-convert.saved';
  const language = el('language');
  const dialog = document.querySelector('dialog');
  const toast = el('toast');
  let toastTimer = 0;

  function showToast(message, durationMs = 1800) {
    if (!toast) return;
    clearTimeout(toastTimer);
    toast.textContent = String(message ?? '');
    if (typeof toast.showPopover === 'function') {
      try { if (toast.matches(':popover-open')) toast.hidePopover(); } catch {}
      try { toast.showPopover(); } catch {}
    }
    toast.classList.add('show');
    toastTimer = setTimeout(() => {
      toast.classList.remove('show');
      if (typeof toast.hidePopover === 'function') {
        try { if (toast.matches(':popover-open')) toast.hidePopover(); } catch {}
      }
    }, durationMs);
  }

  function safeReadJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      return parsed ?? fallback;
    } catch {
      return fallback;
    }
  }

  function safeWriteStorage(key, value) {
    try {
      if (value === null || value === undefined) localStorage.removeItem(key);
      else localStorage.setItem(key, value);
    } catch { /* ignore private-mode or quota errors */ }
  }

  let choice = matchLanguage(new URLSearchParams(location.search).get('lang'));
  try { choice ||= matchLanguage(localStorage.getItem(langKey)); } catch {}

  el('version').textContent = RELEASE + ' · Beta';
  language.add(new Option('', 'auto'));
  for (const [code, text] of Object.entries(messages)) language.add(new Option(text.name, code));

  function currentLang() {
    return choice || detectLanguage(navigator.languages, navigator.language);
  }
  function dict() {
    return messages[currentLang()] || messages.en;
  }

  // Load initial state: URL params > saved browser state > DEFAULT_STATE.
  function readInitialState() {
    const params = new URLSearchParams(location.search);
    if (params.has('t') || params.has('min') || params.has('m')) {
      return sanitizeState({
        mode: params.get('m') || DEFAULT_STATE.mode,
        unit: params.get('u') || DEFAULT_STATE.unit,
        temp: params.has('t') ? Number(params.get('t')) : DEFAULT_STATE.temp,
        time: params.has('min') ? Number(params.get('min')) : DEFAULT_STATE.time,
        rule: params.get('r') || DEFAULT_STATE.rule
      });
    }
    const stored = safeReadJson(stateKey, null);
    if (stored && typeof stored === 'object') return sanitizeState(stored);
    return { ...DEFAULT_STATE };
  }

  function normalizeSavedList(list) {
    if (!Array.isArray(list)) return [];
    const out = [];
    for (const item of list.slice(0, 100)) {
      if (!item || typeof item !== 'object') continue;
      const st = sanitizeState(item);
      const name = String(item.name || '').trim().slice(0, 40);
      out.push({
        id: typeof item.id === 'string' && item.id ? item.id.slice(0, 48) : 's_' + Math.random().toString(36).slice(2, 10),
        name,
        ...st
      });
    }
    return out;
  }

  let state = readInitialState();
  let savedItems = normalizeSavedList(safeReadJson(savedKey, []));
  let activePresetId = '';

  function persistState() {
    safeWriteStorage(stateKey, JSON.stringify(state));
  }
  function persistSaved() {
    safeWriteStorage(savedKey, JSON.stringify(savedItems));
  }

  const MODE_ICONS = {
    conventional: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2.5"></rect><path d="M3 9h18M7 13h10M7 16.5h10"></path></svg>',
    convection: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5"></circle><path d="M12 12c0-2.5 1.8-4 3.5-3.2 1.2.6 1 2.6-1 3.2M12 12c2.5 0 4 1.8 3.2 3.5-.6 1.2-2.6 1-3.2-1M12 12c0 2.5-1.8 4-3.5 3.2-1.2-.6-1-2.6 1-3.2M12 12c-2.5 0-4-1.8-3.2-3.5.6-1.2 2.6-1 3.2 1"></path></svg>',
    airfryer: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 10h12l-1 8.5a2 2 0 0 1-2 1.5H9a2 2 0 0 1-2-1.5L6 10z"></path><path d="M9 10V7.5a3 3 0 0 1 6 0V10"></path><path d="M10 14h4M12 12.5v3"></path></svg>'
  };
  const CLOCK_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"></circle><path d="M12 7v5l3 2"></path></svg>';

  function modeLabel(mode, t) {
    if (mode === 'convection') return t.modeConvection;
    if (mode === 'airfryer') return t.modeAirfryer;
    return t.modeConventional;
  }

  function showClampNotice(msg) {
    const node = el('clampNotice');
    if (!msg) {
      node.hidden = true;
      node.textContent = '';
      return;
    }
    node.textContent = msg;
    node.hidden = false;
  }

  function renderPresets() {
    const t = dict();
    const list = el('presetsList');
    list.replaceChildren();
    for (const p of OVEN_PRESETS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'preset-chip';
      btn.dataset.preset = p.id;
      const val = state.unit === 'f' ? roundTo5(cToF(p.tempC)) : p.tempC;
      btn.textContent = `${t[p.key]} · ${val}${tempSymbol(state.unit)}`;
      btn.setAttribute('aria-pressed', activePresetId === p.id ? 'true' : 'false');
      btn.onclick = () => {
        activePresetId = p.id;
        state = sanitizeState({
          mode: 'conventional',
          unit: state.unit,
          temp: state.unit === 'f' ? roundTo5(cToF(p.tempC)) : p.tempC,
          time: p.time,
          rule: p.rule
        });
        showClampNotice('');
        persistState();
        syncInputs();
        renderAll();
      };
      list.append(btn);
    }
  }

  function renderRefTable() {
    const tbody = el('refTableBody');
    tbody.replaceChildren();
    const sampleC = [150, 160, 175, 180, 190, 200, 220, 230];
    for (const c of sampleC) {
      const res = computeConversions({ mode: 'conventional', unit: 'c', temp: c, time: 20, rule: state.rule });
      const tr = document.createElement('tr');
      for (const m of OVEN_MODES) {
        const td = document.createElement('td');
        td.dir = 'ltr';
        td.textContent = `${res.cards[m].temp}°C / ${res.cards[m].otherTemp}°F`;
        tr.append(td);
      }
      tbody.append(tr);
    }
  }

  function renderSaved() {
    const t = dict();
    el('savedCount').textContent = String(savedItems.length);
    el('savedEmpty').hidden = savedItems.length > 0;
    el('clearSavedBtn').hidden = savedItems.length === 0;
    const ul = el('savedList');
    ul.replaceChildren();
    for (const item of savedItems) {
      const li = document.createElement('li');
      li.className = 'saved-item';
      const info = document.createElement('div');
      info.className = 'saved-info';
      const title = document.createElement('strong');
      title.textContent = item.name || `${t.defaultSavedPrefix} · ${item.temp}${tempSymbol(item.unit)}`;
      const meta = document.createElement('span');
      meta.dir = 'ltr';
      meta.textContent = `${modeLabel(item.mode, t)} · ${item.temp}${tempSymbol(item.unit)} · ${item.time} ${t.minUnit} · ${item.rule === 'bake' ? t.ruleBake : t.ruleStandard}`;
      info.append(title, meta);

      const actions = document.createElement('div');
      actions.className = 'saved-actions';
      const loadBtn = document.createElement('button');
      loadBtn.type = 'button';
      loadBtn.className = 'small-btn';
      loadBtn.textContent = t.loadBtn;
      loadBtn.onclick = () => {
        activePresetId = '';
        state = sanitizeState(item);
        showClampNotice('');
        persistState();
        syncInputs();
        renderAll();
        showToast(t.loadedToast);
      };
      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'small-btn danger-btn';
      delBtn.textContent = t.deleteBtn;
      delBtn.onclick = () => {
        savedItems = savedItems.filter(s => s.id !== item.id);
        persistSaved();
        renderSaved();
        showToast(t.deletedToast);
      };
      actions.append(loadBtn, delBtn);
      li.append(info, actions);
      ul.append(li);
    }
  }

  function buildSummaryText() {
    const t = dict();
    const { state: st, cards } = computeConversions(state);
    const uSym = tempSymbol(st.unit);
    const oSym = tempSymbol(st.unit === 'c' ? 'f' : 'c');
    const ruleName = st.rule === 'bake' ? t.ruleBake : t.ruleStandard;
    const lines = [
      `${t.appTitle} (${ruleName})`,
      `${modeLabel(st.mode, t)} [${t.sourceBadge}]: ${cards[st.mode].temp}${uSym} (${cards[st.mode].otherTemp}${oSym}) · ${cards[st.mode].time} ${t.minUnit}`
    ];
    for (const m of OVEN_MODES) {
      if (m === st.mode) continue;
      const c = cards[m];
      lines.push(`→ ${modeLabel(m, t)}: ${c.temp}${uSym} (${c.otherTemp}${oSym}) · ${c.time} ${t.minUnit}`);
    }
    return lines.join('\n');
  }

  function buildShareUrl() {
    if (location.protocol === 'file:') return '';
    const u = new URL(location.href);
    u.search = '';
    u.hash = '';
    u.searchParams.set('m', state.mode);
    u.searchParams.set('u', state.unit);
    u.searchParams.set('t', String(state.temp));
    u.searchParams.set('min', String(state.time));
    u.searchParams.set('r', state.rule);
    return u.href;
  }

  function syncInputs() {
    const lim = OVEN_LIMITS[state.unit];
    const ti = el('tempInput');
    ti.min = String(lim.min);
    ti.max = String(lim.max);
    if (document.activeElement !== ti) ti.value = String(state.temp);
    el('tempUnit').textContent = tempSymbol(state.unit);
    const mi = el('timeInput');
    if (document.activeElement !== mi) mi.value = String(state.time);
  }

  function renderAll() {
    const t = dict();
    const { state: st, cards } = computeConversions(state);
    const uSym = tempSymbol(st.unit);
    const oSym = tempSymbol(st.unit === 'c' ? 'f' : 'c');

    // Sync unit, rule, and mode toggle states
    el('unitC').setAttribute('aria-pressed', st.unit === 'c' ? 'true' : 'false');
    el('unitF').setAttribute('aria-pressed', st.unit === 'f' ? 'true' : 'false');
    el('ruleStandard').setAttribute('aria-pressed', st.rule === 'standard' ? 'true' : 'false');
    el('ruleBake').setAttribute('aria-pressed', st.rule === 'bake' ? 'true' : 'false');

    const modeMap = {
      conventional: el('modeConventional'),
      convection: el('modeConvection'),
      airfryer: el('modeAirfryer')
    };
    for (const [m, btn] of Object.entries(modeMap)) {
      btn.setAttribute('aria-selected', st.mode === m ? 'true' : 'false');
    }

    // Live exact twin-unit badge
    const exactOther = Math.round(convertTempValue(st.temp, st.unit, st.unit === 'c' ? 'f' : 'c'));
    el('tempEquiv').textContent = `${st.temp}${uSym} = ${exactOther}${oSym}`;
    el('timeMeta').textContent = `${st.time} ${t.minUnit}`;

    // Render result cards (targets first? No, keep consistent 1-2-3 order so positions never jump!)
    const grid = el('resultsGrid');
    grid.replaceChildren();
    for (const m of OVEN_MODES) {
      const c = cards[m];
      const card = document.createElement('article');
      card.className = 'result-card';
      card.dataset.mode = m;
      if (c.isSource) card.classList.add('is-source');
      else if (m === 'airfryer') card.classList.add('is-target-airfryer');
      else if (m === 'convection') card.classList.add('is-target-convection');

      const head = document.createElement('div');
      head.className = 'result-head';
      const title = document.createElement('div');
      title.className = 'result-title';
      title.innerHTML = MODE_ICONS[m];
      const titleText = document.createElement('span');
      titleText.textContent = modeLabel(m, t);
      title.append(titleText);

      const pill = document.createElement('span');
      pill.className = 'delta-pill';
      if (c.isSource) {
        pill.textContent = t.sourceBadge;
      } else {
        pill.dir = 'ltr';
        const dTStr = (c.tempDelta >= 0 ? '+' : '−') + Math.abs(c.tempDelta) + uSym;
        const pctStr = (c.pctDelta >= 0 ? '+' : '−') + Math.abs(c.pctDelta) + '%';
        pill.textContent = `${dTStr} · ${pctStr}`;
      }
      head.append(title, pill);

      const metrics = document.createElement('div');
      metrics.className = 'result-metrics';
      const prim = document.createElement('div');
      prim.className = 'metric-primary';
      prim.dir = 'ltr';
      prim.textContent = `${c.temp}${uSym}`;
      const sub = document.createElement('div');
      sub.className = 'metric-sub';
      sub.dir = 'ltr';
      sub.textContent = `≈ ${c.otherTemp}${oSym}`;
      const timeDiv = document.createElement('div');
      timeDiv.className = 'metric-time';
      timeDiv.dir = 'ltr';
      timeDiv.innerHTML = CLOCK_ICON;
      const timeTxt = document.createElement('span');
      timeTxt.textContent = `${c.time} ${t.minUnit}`;
      timeDiv.append(timeTxt);
      metrics.append(prim, sub, timeDiv);

      const tip = document.createElement('p');
      tip.className = 'result-tip';
      if (m === 'airfryer') tip.textContent = fmt(t.tipAirfryer, { half: c.half, early: c.early });
      else if (m === 'convection') tip.textContent = t.tipConvection;
      else tip.textContent = t.tipConventional;

      card.append(head, metrics, tip);

      if (c.overAirCap) {
        const warn = document.createElement('p');
        warn.className = 'cap-warning';
        warn.textContent = st.unit === 'c' ? t.capWarningC : t.capWarningF;
        card.append(warn);
      }

      grid.append(card);
    }

    renderPresets();
    renderRefTable();
    renderSaved();
  }

  function translate() {
    const code = currentLang();
    const t = messages[code] || messages.en;
    document.documentElement.lang = code;
    document.documentElement.dir = code === 'ar' ? 'rtl' : 'ltr';
    document.title = t.appTitle;
    el('appTitle').textContent = t.appTitle;
    language.options[0].textContent = t.auto;
    language.value = choice || 'auto';
    for (const id of ['language', 'help', 'close']) el(id).setAttribute('aria-label', t[id]);
    el('tempDown').setAttribute('aria-label', t.decreaseTemp);
    el('tempUp').setAttribute('aria-label', t.increaseTemp);
    el('timeDown').setAttribute('aria-label', t.decreaseTime);
    el('timeUp').setAttribute('aria-label', t.increaseTime);
    el('saveNameInput').placeholder = t.savePlaceholder;
    for (const node of document.querySelectorAll('[data-text]')) {
      const key = node.dataset.text;
      if (t[key]) node.textContent = t[key];
    }
    const fb = el('feedback');
    if (fb) {
      const ver = typeof RELEASE === 'string' ? RELEASE : '';
      const params = new URLSearchParams({ app: 'oven-convert', v: ver, lang: code });
      fb.setAttribute('href', 'https://peterkuo.github.io/webApps/feedback/?' + params.toString());
    }
    renderAll();
  }

  async function copyText(text) {
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch { /* fallback below */ }
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.append(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch {
      return false;
    }
  }

  function setUnit(nextUnit) {
    if (nextUnit === state.unit) return;
    const converted = Math.round(convertTempValue(state.temp, state.unit, nextUnit));
    state = sanitizeState({ ...state, unit: nextUnit, temp: converted });
    showClampNotice('');
    persistState();
    syncInputs();
    renderAll();
  }

  function setMode(nextMode) {
    if (!OVEN_MODES.includes(nextMode) || nextMode === state.mode) return;
    activePresetId = '';
    state = sanitizeState({ ...state, mode: nextMode });
    persistState();
    renderAll();
  }

  function setRule(nextRule) {
    if (nextRule === state.rule) return;
    state = sanitizeState({ ...state, rule: nextRule });
    persistState();
    renderAll();
  }

  function adjustTemp(delta) {
    activePresetId = '';
    const lim = OVEN_LIMITS[state.unit];
    const next = state.temp + delta;
    const clamped = clampNum(next, lim.min, lim.max);
    state = { ...state, temp: clamped };
    showClampNotice(next !== clamped ? fmt(dict().clampTempMsg, { min: lim.min + tempSymbol(state.unit), max: lim.max + tempSymbol(state.unit) }) : '');
    persistState();
    syncInputs();
    renderAll();
  }

  function adjustTime(delta) {
    activePresetId = '';
    const next = state.time + delta;
    const clamped = clampNum(next, OVEN_LIMITS.minTime, OVEN_LIMITS.maxTime);
    state = { ...state, time: clamped };
    showClampNotice(next !== clamped ? fmt(dict().clampTimeMsg, { min: OVEN_LIMITS.minTime, max: OVEN_LIMITS.maxTime }) : '');
    persistState();
    syncInputs();
    renderAll();
  }

  function saveCurrent(customName) {
    const t = dict();
    const label = String(customName || '').trim().slice(0, 40);
    const presetObj = OVEN_PRESETS.find(p => p.id === activePresetId);
    const fallbackName = presetObj ? t[presetObj.key] : `${t.defaultSavedPrefix} · ${state.temp}${tempSymbol(state.unit)}`;
    const entry = {
      id: 's_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6),
      name: label || fallbackName,
      ...state
    };
    savedItems = [entry, ...savedItems].slice(0, 100);
    persistSaved();
    renderSaved();
    el('saveNameInput').value = '';
    showToast(t.savedToast);
  }

  // Event bindings
  language.onchange = () => {
    choice = matchLanguage(language.value);
    safeWriteStorage(langKey, choice || null);
    if (location.protocol !== 'file:') {
      const url = new URL(location.href);
      url.searchParams.delete('lang');
      history.replaceState(null, '', url);
    }
    translate();
  };
  window.addEventListener('languagechange', () => { if (!choice) translate(); });
  el('help').onclick = () => dialog.showModal();

  el('unitC').onclick = () => setUnit('c');
  el('unitF').onclick = () => setUnit('f');
  el('modeConventional').onclick = () => setMode('conventional');
  el('modeConvection').onclick = () => setMode('convection');
  el('modeAirfryer').onclick = () => setMode('airfryer');
  el('ruleStandard').onclick = () => setRule('standard');
  el('ruleBake').onclick = () => setRule('bake');

  el('tempDown').onclick = () => adjustTemp(-5);
  el('tempUp').onclick = () => adjustTemp(5);
  el('timeDown').onclick = () => adjustTime(-1);
  el('timeUp').onclick = () => adjustTime(1);

  el('tempInput').oninput = () => {
    activePresetId = '';
    const raw = el('tempInput').value.trim();
    if (!raw) return;
    const n = Number(raw);
    if (!Number.isFinite(n)) return;
    const lim = OVEN_LIMITS[state.unit];
    const clamped = clampNum(Math.round(n), lim.min, lim.max);
    state = { ...state, temp: clamped };
    showClampNotice(n < lim.min || n > lim.max ? fmt(dict().clampTempMsg, { min: lim.min + tempSymbol(state.unit), max: lim.max + tempSymbol(state.unit) }) : '');
    persistState();
    renderAll();
  };
  el('tempInput').onblur = () => syncInputs();

  el('timeInput').oninput = () => {
    activePresetId = '';
    const raw = el('timeInput').value.trim();
    if (!raw) return;
    const n = Number(raw);
    if (!Number.isFinite(n)) return;
    const clamped = clampNum(Math.round(n), OVEN_LIMITS.minTime, OVEN_LIMITS.maxTime);
    state = { ...state, time: clamped };
    showClampNotice(n < OVEN_LIMITS.minTime || n > OVEN_LIMITS.maxTime ? fmt(dict().clampTimeMsg, { min: OVEN_LIMITS.minTime, max: OVEN_LIMITS.maxTime }) : '');
    persistState();
    renderAll();
  };
  el('timeInput').onblur = () => syncInputs();

  el('copyBtn').onclick = async () => {
    const t = dict();
    const ok = await copyText(buildSummaryText());
    showToast(ok ? t.copiedToast : t.copyFailedToast);
  };

  el('shareBtn').onclick = async () => {
    const t = dict();
    const text = buildSummaryText();
    const url = buildShareUrl();
    if (navigator.share) {
      try {
        await navigator.share(url ? { title: t.appTitle, text, url } : { title: t.appTitle, text });
        showToast(t.sharedToast);
        return;
      } catch (err) {
        if (err && err.name === 'AbortError') return;
      }
    }
    const ok = await copyText(url ? `${text}\n${url}` : text);
    showToast(ok ? t.copiedToast : t.copyFailedToast);
  };

  el('saveBtn').onclick = () => {
    saveCurrent('');
    el('savedPanel').open = true;
  };
  el('saveNamedBtn').onclick = () => saveCurrent(el('saveNameInput').value);
  el('saveNameInput').onkeydown = e => {
    if (e.key === 'Enter') {
      e.preventDefault();
      saveCurrent(el('saveNameInput').value);
    }
  };

  el('resetBtn').onclick = () => {
    activePresetId = '';
    state = { ...DEFAULT_STATE };
    showClampNotice('');
    persistState();
    syncInputs();
    renderAll();
    showToast(dict().resetToast);
  };

  el('exportJsonBtn').onclick = () => {
    const payload = JSON.stringify({ app: 'oven-convert', version: 1, items: savedItems }, null, 2);
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.setAttribute('href', url);
    a.download = 'oven-convert-recipes.json';
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  el('importJsonBtn').onclick = () => el('importJsonFile').click();
  el('importJsonFile').onchange = async e => {
    const t = dict();
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const rawList = Array.isArray(parsed) ? parsed : (Array.isArray(parsed?.items) ? parsed.items : null);
      if (!rawList) throw Error('Invalid structure');
      const incoming = normalizeSavedList(rawList);
      const seen = new Set(savedItems.map(x => `${x.name}|${x.mode}|${x.unit}|${x.temp}|${x.time}|${x.rule}`));
      let added = 0;
      for (const item of incoming) {
        const sig = `${item.name}|${item.mode}|${item.unit}|${item.temp}|${item.time}|${item.rule}`;
        if (!seen.has(sig)) {
          savedItems.push(item);
          seen.add(sig);
          added++;
        }
      }
      savedItems = savedItems.slice(0, 100);
      persistSaved();
      renderSaved();
      showToast(fmt(t.importedToast, { n: added }));
    } catch {
      showToast(t.importErrorToast);
    }
  };

  el('clearSavedBtn').onclick = () => {
    savedItems = [];
    persistSaved();
    renderSaved();
    showToast(dict().clearedToast);
  };

  syncInputs();
  translate();
}

if (typeof module !== 'undefined') {
  module.exports = {
    OVEN_LIMITS, OVEN_MODES, OVEN_RULES, OVEN_PRESETS, DEFAULT_STATE,
    cToF, fToC, roundTo5, clampNum, convertTempValue, sanitizeState, computeConversions
  };
}

;(() => {
  const b = typeof document !== 'undefined' && document.getElementById('helpShareApp');
  if (!b || b.dataset.boundShareApp) return;
  b.dataset.boundShareApp = '1';
  b.addEventListener('click', async () => {
    const u = (location.protocol === 'http:' || location.protocol === 'https:') ? (location.origin + location.pathname) : location.href;
    const title = document.title || '';
    try {
      if (navigator.share) { await navigator.share({ title, url: u }); return; }
    } catch (e) { if (e && e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(u); } catch { window.prompt('URL', u); }
  });
})();
