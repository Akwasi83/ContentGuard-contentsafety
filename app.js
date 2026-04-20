// ===== STATE =====
const state = {
  endpoint: '',
  apiKey: '',
  apiVersion: '2024-02-15-preview',
  connected: false,
  history: []
};

// ===== INIT =====
document.addEventListener('DOMContentLoaded', () => {
  loadFromStorage();
  setupNav();
  renderHistory();
});

function loadFromStorage() {
  const saved = sessionStorage.getItem('azure_cs_config');
  if (saved) {
    const cfg = JSON.parse(saved);
    state.endpoint = cfg.endpoint || '';
    state.apiKey = cfg.apiKey || '';
    state.apiVersion = cfg.apiVersion || '2024-02-15-preview';
    if (state.endpoint && state.apiKey) {
      setConnected(true);
      syncSettingsFields();
    }
  }
  const hist = sessionStorage.getItem('azure_cs_history');
  if (hist) {
    state.history = JSON.parse(hist);
  }
}

function syncSettingsFields() {
  setVal('settings-endpoint', state.endpoint);
  setVal('settings-key', state.apiKey);
  setVal('settings-version', state.apiVersion);
}

// ===== NAVIGATION =====
function setupNav() {
  document.querySelectorAll('.nav-item').forEach(item => {
    item.addEventListener('click', (e) => {
      e.preventDefault();
      const page = item.dataset.page;
      navigateTo(page);
    });
  });
}

function navigateTo(page) {
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));

  const navEl = document.querySelector(`.nav-item[data-page="${page}"]`);
  const pageEl = document.getElementById(`page-${page}`);
  if (navEl) navEl.classList.add('active');
  if (pageEl) pageEl.classList.add('active');

  const titles = {
    dashboard: ['Dashboard', 'Azure Content Safety overview'],
    analyze: ['Analyze Text', 'Check text content for safety issues'],
    image: ['Analyze Image', 'Check images for content safety'],
    history: ['History', 'Previous analysis results'],
    settings: ['Settings', 'API configuration & preferences']
  };

  const [title, subtitle] = titles[page] || ['Dashboard', ''];
  document.getElementById('page-title').textContent = title;
  document.getElementById('page-subtitle').textContent = subtitle;

  if (page === 'settings') syncSettingsFields();
  if (page === 'history') renderHistory();
}

// ===== CONNECTION =====
function setConnected(val) {
  state.connected = val;
  const dot = document.querySelector('.conn-dot');
  const label = document.querySelector('.sidebar-connection span');
  const btn = document.getElementById('btn-connect');

  if (val) {
    dot.className = 'conn-dot connected';
    label.textContent = 'Connected';
    btn.innerHTML = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 6L9 17l-5-5"/></svg> Connected`;
    btn.style.background = 'linear-gradient(135deg, #3ce8a0, #1bb87a)';
  } else {
    dot.className = 'conn-dot disconnected';
    label.textContent = 'Not connected';
    btn.innerHTML = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10 13a5 5 0 007.54.54l3-3a5 5 0 00-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 00-7.54-.54l-3 3a5 5 0 007.07 7.07l1.71-1.71"/></svg> Connect API`;
    btn.style.background = '';
  }
}

// ===== MODAL =====
function showConfigModal() {
  const overlay = document.getElementById('modal-overlay');
  overlay.classList.add('open');
  if (state.endpoint) setVal('modal-endpoint', state.endpoint);
  if (state.apiKey) setVal('modal-key', state.apiKey);
}

function closeConfigModal() {
  document.getElementById('modal-overlay').classList.remove('open');
}

function closeModal(e) {
  if (e.target === document.getElementById('modal-overlay')) closeModal_inner();
}
function closeModal_inner() {
  document.getElementById('modal-overlay').classList.remove('open');
}

function saveFromModal() {
  const endpoint = getVal('modal-endpoint').trim().replace(/\/$/, '');
  const key = getVal('modal-key').trim();

  if (!endpoint || !key) {
    setStatus('modal-status', 'Please fill in both endpoint and API key.', 'err');
    return;
  }

  state.endpoint = endpoint;
  state.apiKey = key;
  saveToStorage();
  setConnected(true);
  setStatus('modal-status', 'Connected successfully!', 'ok');
  setTimeout(() => closeConfigModal(), 900);
}

// ===== SETTINGS =====
function saveSettings() {
  const endpoint = getVal('settings-endpoint').trim().replace(/\/$/, '');
  const key = getVal('settings-key').trim();
  const version = getVal('settings-version').trim();

  if (!endpoint || !key) {
    setStatus('settings-status', 'Please fill in endpoint and API key.', 'err');
    return;
  }

  state.endpoint = endpoint;
  state.apiKey = key;
  state.apiVersion = version || '2024-02-15-preview';
  saveToStorage();
  setConnected(true);
  setStatus('settings-status', 'Configuration saved!', 'ok');
}

async function testConnection() {
  if (!state.endpoint || !state.apiKey) {
    setStatus('settings-status', 'Save your credentials first.', 'err');
    return;
  }
  setStatus('settings-status', 'Testing connection...', 'info');
  try {
    const result = await callContentSafety('text', { text: 'Hello world', categories: ['Hate'] });
    setStatus('settings-status', 'Connection successful! API is responding.', 'ok');
    setConnected(true);
  } catch (err) {
    setStatus('settings-status', `Connection failed: ${err.message}`, 'err');
    setConnected(false);
  }
}

function toggleKeyVis() {
  const input = document.getElementById('settings-key');
  const btn = document.querySelector('.toggle-vis');
  if (input.type === 'password') {
    input.type = 'text';
    btn.textContent = 'Hide';
  } else {
    input.type = 'password';
    btn.textContent = 'Show';
  }
}

function saveToStorage() {
  sessionStorage.setItem('azure_cs_config', JSON.stringify({
    endpoint: state.endpoint,
    apiKey: state.apiKey,
    apiVersion: state.apiVersion
  }));
}

// ===== AZURE API CALL =====
async function callContentSafety(type, body) {
  if (!state.endpoint || !state.apiKey) {
    throw new Error('API not configured. Please connect first.');
  }

  const url = type === 'text'
    ? `${state.endpoint}/contentsafety/text:analyze?api-version=${state.apiVersion}`
    : `${state.endpoint}/contentsafety/image:analyze?api-version=${state.apiVersion}`;

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Ocp-Apim-Subscription-Key': state.apiKey
    },
    body: JSON.stringify(body)
  });

  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err?.error?.message || `HTTP ${response.status}: ${response.statusText}`);
  }

  return response.json();
}

// ===== QUICK ANALYZE (Dashboard) =====
async function quickAnalyze() {
  const text = getVal('quick-text').trim();
  if (!text) return setQuickStatus('Enter some text to analyze.', 'info');
  if (!state.connected) return setQuickStatus('Connect your API first.', 'err');

  setQuickStatus('Analyzing', 'loading');

  try {
    const result = await callContentSafety('text', {
      text,
      categories: ['Hate', 'Violence', 'Sexual', 'SelfHarm'],
      outputType: 'FourSeverityLevels'
    });

    updateStatCards(result);
    showDashboardResult(result, text);
    setQuickStatus('Analysis complete.', 'ok');
    addToHistory(text, result, 'text');
  } catch (err) {
    setQuickStatus(err.message, 'err');
  }
}

function setQuickStatus(msg, type) {
  const el = document.getElementById('quick-status');
  el.className = 'quick-status';
  if (type === 'loading') {
    el.innerHTML = `<span class="loading-dots">Analyzing</span>`;
  } else if (type === 'ok') {
    el.style.color = 'var(--selfharm)';
    el.textContent = msg;
  } else if (type === 'err') {
    el.style.color = 'var(--hate)';
    el.textContent = msg;
  } else {
    el.style.color = 'var(--accent)';
    el.textContent = msg;
  }
}

function updateStatCards(result) {
  const cats = result.categoriesAnalysis || [];
  const map = { Hate: 'hate', Violence: 'violence', Sexual: 'sexual', SelfHarm: 'selfharm' };
  cats.forEach(c => {
    const key = map[c.category];
    if (!key) return;
    const severity = c.severity ?? 0;
    const pct = Math.round((severity / 6) * 100);
    const valEl = document.getElementById(`stat-${key}`);
    const barEl = document.getElementById(`bar-${key}`);
    if (valEl) valEl.textContent = severity;
    if (barEl) barEl.style.width = pct + '%';
  });
}

function showDashboardResult(result, text) {
  const panel = document.getElementById('result-panel');
  panel.innerHTML = buildResultHTML(result, text);
}

// ===== ANALYZE TEXT PAGE =====
async function analyzeText() {
  const text = getVal('analyze-text').trim();
  if (!text) return;
  if (!state.connected) {
    showAnalyzeResult('analyze-result', null, 'Connect your API first.');
    return;
  }

  const categories = [];
  if (document.getElementById('opt-hate').checked) categories.push('Hate');
  if (document.getElementById('opt-violence').checked) categories.push('Violence');
  if (document.getElementById('opt-sexual').checked) categories.push('Sexual');
  if (document.getElementById('opt-selfharm').checked) categories.push('SelfHarm');

  showAnalyzeResult('analyze-result', null, 'Analyzing...');

  try {
    const result = await callContentSafety('text', {
      text,
      categories,
      outputType: 'FourSeverityLevels'
    });
    showAnalyzeResult('analyze-result', result, null);
    updateStatCards(result);
    addToHistory(text, result, 'text');
  } catch (err) {
    showAnalyzeResult('analyze-result', null, err.message);
  }
}

function showAnalyzeResult(containerId, result, msg) {
  const el = document.getElementById(containerId);
  const inner = el.querySelector('.result-placeholder') || el;

  if (msg) {
    el.innerHTML = `<h3 class="card-title">Analysis Result</h3><div class="result-placeholder">${msg}</div>`;
    return;
  }

  el.innerHTML = `<h3 class="card-title">Analysis Result</h3>${buildResultHTML(result, '')}`;
}

// ===== ANALYZE IMAGE PAGE =====
async function analyzeImage() {
  const url = getVal('image-url').trim();
  if (!url) return;
  if (!state.connected) {
    document.getElementById('image-result').innerHTML = `<h3 class="card-title">Image Result</h3><div class="result-placeholder" style="color:var(--hate)">Connect your API first.</div>`;
    return;
  }

  document.getElementById('image-result').innerHTML = `<h3 class="card-title">Image Result</h3><div class="result-placeholder">Analyzing image...</div>`;

  try {
    const result = await callContentSafety('image', {
      image: { url },
      categories: ['Hate', 'Violence', 'Sexual', 'SelfHarm'],
      outputType: 'FourSeverityLevels'
    });
    document.getElementById('image-result').innerHTML = `<h3 class="card-title">Image Result</h3>${buildResultHTML(result, url)}`;
    updateStatCards(result);
    addToHistory(url, result, 'image');
  } catch (err) {
    document.getElementById('image-result').innerHTML = `<h3 class="card-title">Image Result</h3><div class="result-placeholder" style="color:var(--hate)">${err.message}</div>`;
  }
}

// ===== RESULT HTML BUILDER =====
function buildResultHTML(result, input) {
  const cats = result.categoriesAnalysis || [];
  const colorMap = {
    Hate: { color: 'var(--hate)', label: 'Hate Speech' },
    Violence: { color: 'var(--violence)', label: 'Violence' },
    Sexual: { color: 'var(--sexual)', label: 'Sexual' },
    SelfHarm: { color: 'var(--selfharm)', label: 'Self-Harm' }
  };

  const maxSeverity = Math.max(...cats.map(c => c.severity ?? 0));
  const isSafe = maxSeverity === 0;

  const catHTML = cats.map(c => {
    const severity = c.severity ?? 0;
    const pct = Math.round((severity / 6) * 100);
    const { color, label } = colorMap[c.category] || { color: 'var(--accent)', label: c.category };
    return `
      <div class="result-category">
        <div class="result-row">
          <span class="result-cat-name">${label}</span>
          <span class="result-severity" style="color:${color}">${severity} / 6</span>
        </div>
        <div class="severity-bar-wrap">
          <div class="severity-bar" style="width:${pct}%;background:${color}"></div>
        </div>
      </div>`;
  }).join('');

  const badgeClass = isSafe ? 'badge-safe' : 'badge-unsafe';
  const badgeText = isSafe ? '✓ Safe Content' : `✕ Unsafe — Severity ${maxSeverity}`;

  return `
    <div class="result-block">
      ${input ? `<div style="font-size:12px;font-family:var(--mono);color:var(--text3);padding:8px 12px;background:var(--bg3);border-radius:6px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:100%;">${truncate(input, 80)}</div>` : ''}
      ${catHTML}
      <div>
        <span class="result-badge ${badgeClass}">${badgeText}</span>
      </div>
    </div>`;
}

// ===== HISTORY =====
function addToHistory(input, result, type) {
  const cats = result.categoriesAnalysis || [];
  const colorMap = { Hate: '#ff5f6d', Violence: '#ff9a3c', Sexual: '#c97dfc', SelfHarm: '#3ce8a0' };

  state.history.unshift({
    id: Date.now(),
    type,
    input: truncate(input, 60),
    time: new Date().toLocaleTimeString(),
    cats: cats.map(c => ({ name: c.category, severity: c.severity ?? 0, color: colorMap[c.category] }))
  });

  if (state.history.length > 50) state.history.pop();
  sessionStorage.setItem('azure_cs_history', JSON.stringify(state.history));
  renderHistory();
}

function renderHistory() {
  const container = document.getElementById('history-list');
  if (!container) return;

  if (state.history.length === 0) {
    container.innerHTML = `<div class="result-placeholder">No history yet.</div>`;
    return;
  }

  container.innerHTML = state.history.map(item => {
    const badges = item.cats
      .filter(c => c.severity > 0)
      .map(c => `<span class="mini-badge" style="background:${c.color}22;color:${c.color};border:1px solid ${c.color}44">${c.name} ${c.severity}</span>`)
      .join('');

    const typeIcon = item.type === 'image' ? '🖼' : '📝';

    return `
      <div class="history-item">
        <span style="font-size:16px;margin-top:2px;">${typeIcon}</span>
        <div class="history-meta">
          <div class="history-text">${item.input}</div>
          <div class="history-time">${item.time}</div>
          <div class="history-badges" style="margin-top:6px;">${badges || '<span class="mini-badge" style="background:rgba(60,232,160,0.1);color:#3ce8a0;border:1px solid rgba(60,232,160,0.2)">Safe</span>'}</div>
        </div>
      </div>`;
  }).join('');
}

function clearHistory() {
  state.history = [];
  sessionStorage.removeItem('azure_cs_history');
  renderHistory();
}

// ===== SETTINGS STATUS =====
function setStatus(id, msg, type) {
  const el = document.getElementById(id);
  if (!el) return;
  el.className = 'settings-status status-' + type;
  el.textContent = msg;
}

// ===== UTILS =====
function getVal(id) {
  const el = document.getElementById(id);
  return el ? el.value : '';
}

function setVal(id, val) {
  const el = document.getElementById(id);
  if (el) el.value = val;
}

function truncate(str, max) {
  return str.length > max ? str.slice(0, max) + '…' : str;
}
