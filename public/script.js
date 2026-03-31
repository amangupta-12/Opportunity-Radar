/* ============================================================
   OPPORTUNITY RADAR – Student Dashboard Logic (Auth-aware)
   ============================================================ */

const API_BASE = '/api';

// ── Auth Guard ──
const token = localStorage.getItem('or_token');
const user = (() => { try { return JSON.parse(localStorage.getItem('or_user')); } catch { return null; } })();

if (!token || !user) {
    window.location.href = '/login.html';
}
// If a company accidentally lands here, redirect them
if (user && user.role === 'company') {
    window.location.href = '/company.html';
}

// ── State ──
const state = {
    opportunities: [],
    preferences: { branch: '', year: '' },
    filters: { branch: '', year: '', onlyActive: false },
    sortBy: 'recommended',
    likedIds: new Set()
};

// ── DOM refs ──
const els = {
    grid: document.getElementById('opportunitiesGrid'),
    resultsCount: document.getElementById('resultsCount'),
    statTotal: document.getElementById('statTotalVal'),
    statActive: document.getElementById('statActiveVal'),
    statExpiring: document.getElementById('statExpiringVal'),
    statInterest: document.getElementById('statInterestVal'),
    prefBranch: document.getElementById('prefBranch'),
    prefYear: document.getElementById('prefYear'),
    applyPref: document.getElementById('applyPreferences'),
    prefBadge: document.getElementById('prefBadge'),
    filterBranch: document.getElementById('filterBranch'),
    filterYear: document.getElementById('filterYear'),
    filterActive: document.getElementById('filterActive'),
    sortBy: document.getElementById('sortBy'),
    refreshBtn: document.getElementById('refreshBtn'),
    darkToggle: document.getElementById('darkModeToggle'),
    toast: document.getElementById('toast'),
    logoutBtn: document.getElementById('logoutBtn'),
    studentBadge: document.getElementById('studentBadge'),
    studentAvatar: document.getElementById('studentAvatar'),
    studentName: document.getElementById('studentName')
};

// ── Init user display ──
if (user) {
    const initials = user.name.split(' ').slice(0, 2).map(w => w[0]).join('').toUpperCase();
    els.studentAvatar.textContent = initials;
    els.studentName.textContent = user.name;
}

// ── Logout ──
els.logoutBtn.addEventListener('click', () => {
    localStorage.removeItem('or_token');
    localStorage.removeItem('or_user');
    window.location.href = '/login.html';
});

// ── Dark Mode ──
(function initDarkMode() {
    if (localStorage.getItem('darkMode') === 'true') document.body.classList.add('dark');
})();
els.darkToggle.addEventListener('click', () => {
    document.body.classList.toggle('dark');
    localStorage.setItem('darkMode', document.body.classList.contains('dark'));
});

// ── Toast ──
let toastTimer;
function showToast(message, type = 'default') {
    clearTimeout(toastTimer);
    els.toast.textContent = message;
    els.toast.className = `toast ${type}`;
    els.toast.classList.remove('hidden');
    toastTimer = setTimeout(() => els.toast.classList.add('hidden'), 3200);
}

// ── API Helpers ──
async function apiFetch(endpoint, options = {}) {
    const res = await fetch(`${API_BASE}${endpoint}`, {
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        ...options
    });
    const data = await res.json();
    if (!res.ok || !data.success) throw new Error(data.message || 'Request failed');
    return data;
}

// ── Stats ──
async function loadStats() {
    try {
        const data = await apiFetch('/stats');
        const { total, active, expiringSoon, totalInterest } = data.data;
        animateCount(els.statTotal, total);
        animateCount(els.statActive, active);
        animateCount(els.statExpiring, expiringSoon);
        animateCount(els.statInterest, totalInterest);
    } catch {
        [els.statTotal, els.statActive, els.statExpiring, els.statInterest].forEach(e => e.textContent = '–');
    }
}

function animateCount(el, target) {
    const step = Math.max(1, Math.ceil(target / 20));
    let cur = 0;
    const t = setInterval(() => {
        cur = Math.min(cur + step, target);
        el.textContent = cur;
        if (cur >= target) clearInterval(t);
    }, 35);
}

// ── Opportunities ──
async function loadOpportunities() {
    els.grid.innerHTML = `<div class="loading-state"><div class="spinner"></div><p>Loading opportunities…</p></div>`;
    try {
        const data = await apiFetch('/opportunities');
        state.opportunities = data.data;
        renderCards();
        await loadStats();
    } catch (err) {
        els.grid.innerHTML = `<div class="empty-state"><div class="empty-icon">⚠️</div><p>${err.message}</p></div>`;
    }
}

// ── Filter & Sort ──
function getFilteredSorted() {
    let list = [...state.opportunities];
    if (state.filters.branch) list = list.filter(o => o.branch === 'All' || o.branch === state.filters.branch);
    if (state.filters.year) list = list.filter(o => o.year === 'All' || o.year === state.filters.year);
    if (state.filters.onlyActive) list = list.filter(o => !o.expired);

    list = list.map(o => {
        let score = 0;
        if (state.preferences.branch && (o.branch === 'All' || o.branch === state.preferences.branch)) score += 2;
        if (state.preferences.year && (o.year === 'All' || o.year === state.preferences.year)) score += 1;
        return { ...o, _score: score };
    });

    if (state.sortBy === 'recommended') list.sort((a, b) => b._score - a._score || new Date(a.deadline) - new Date(b.deadline));
    else if (state.sortBy === 'deadline') list.sort((a, b) => new Date(a.deadline) - new Date(b.deadline));
    else if (state.sortBy === 'popularity') list.sort((a, b) => b.interest - a.interest);
    return list;
}

// ── Render Cards ──
function renderCards() {
    const list = getFilteredSorted();
    els.resultsCount.textContent = `${list.length} result${list.length !== 1 ? 's' : ''}`;
    if (!list.length) {
        els.grid.innerHTML = `<div class="empty-state"><div class="empty-icon">🔍</div><p><strong>No matching opportunities.</strong></p><p>Adjust your filters or preferences.</p></div>`;
        return;
    }
    els.grid.innerHTML = list.map((o, i) => buildCard(o, i)).join('');
    els.grid.querySelectorAll('[data-action="interest"]').forEach(btn =>
        btn.addEventListener('click', () => handleInterest(btn.dataset.id))
    );
}

// ── Card Builder ──
function buildCard(opp, index) {
    const dl = new Date(opp.deadline);
    const formatted = dl.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
    const daysLeft = opp.daysLeft;
    const isExpired = opp.expired;
    const isClosing = opp.closingSoon && !isExpired;
    const isTrending = opp.trending;
    const isRecommended = opp._score >= 2 && (state.preferences.branch || state.preferences.year);
    const isLiked = state.likedIds.has(opp._id);

    let daysBadge;
    if (isExpired) daysBadge = `<span class="days-badge expired-txt">Expired</span>`;
    else if (daysLeft === 0) daysBadge = `<span class="days-badge urgent">Last Day!</span>`;
    else if (daysLeft <= 2) daysBadge = `<span class="days-badge urgent">${daysLeft}d left</span>`;
    else if (daysLeft <= 7) daysBadge = `<span class="days-badge soon">${daysLeft}d left</span>`;
    else daysBadge = `<span class="days-badge normal">${daysLeft}d left</span>`;

    const badges = [];
    if (isExpired) badges.push(`<span class="badge badge-expired">❌ Expired</span>`);
    if (isRecommended) badges.push(`<span class="badge badge-recommended">🎯 Recommended</span>`);
    if (isTrending) badges.push(`<span class="badge badge-trending">🔥 Trending</span>`);
    if (isClosing) badges.push(`<span class="badge badge-closing">⏳ Closing Soon</span>`);

    const initials = opp.company.split(' ').slice(0, 2).map(w => w[0]).join('').toUpperCase();
    const postedBy = opp.postedBy || 'Platform';

    return `
  <article class="opp-card${isExpired ? ' expired' : ''}" style="animation-delay:${index * 0.04}s" id="card-${opp._id}">
    <div class="card-header">
      <div class="card-title-wrap">
        <h3 class="card-title">${escHtml(opp.title)}</h3>
        <div class="card-company">🏢 ${escHtml(opp.company)}</div>
        <div style="font-size:0.68rem;color:var(--text-muted);margin-top:2px;">Posted by ${escHtml(postedBy)}</div>
      </div>
      <div class="company-avatar">${initials}</div>
    </div>
    ${badges.length ? `<div class="card-badges">${badges.join('')}</div>` : ''}
    <div class="card-meta">
      <div class="meta-item"><span class="meta-label">📅 Deadline</span><span class="meta-value">${formatted}</span></div>
      <div class="meta-item"><span class="meta-label">⏱ Time Left</span><span class="meta-value">${daysBadge}</span></div>
    </div>
    <div class="eligibility-row">
      <span class="elig-tag">🎓 ${escHtml(opp.branch)}</span>
      <span class="elig-tag">📘 ${escHtml(opp.year)} Year</span>
    </div>
    <div class="interest-row">
      <div class="interest-count">
        <span>👥</span><span class="count-num" id="interest-${opp._id}">${opp.interest}</span><span>interested</span>
      </div>
    </div>
    <div class="card-actions">
      <button class="btn btn-interest${isLiked ? ' liked' : ''}"
              data-action="interest" data-id="${opp._id}"
              ${isExpired ? 'disabled title="Expired"' : ''}>
        ${isLiked ? '❤️ Interested' : '🤍 I\'m Interested'}
      </button>
    </div>
  </article>`;
}

function escHtml(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// ── Interest ──
async function handleInterest(id) {
    const btn = els.grid.querySelector(`[data-action="interest"][data-id="${id}"]`);
    if (!btn || btn.disabled) return;
    btn.disabled = true;
    try {
        const data = await apiFetch(`/opportunities/${id}/interest`, { method: 'PUT' });
        const updated = data.data;
        const idx = state.opportunities.findIndex(o => o._id === id);
        if (idx !== -1) state.opportunities[idx] = updated;
        const countEl = document.getElementById(`interest-${id}`);
        if (countEl) countEl.textContent = updated.interest;
        state.likedIds.add(id);
        btn.textContent = '❤️ Interested';
        btn.classList.add('liked');
        showToast('💙 Marked as interested!', 'success');
        await loadStats();
    } catch (err) {
        showToast('Failed: ' + err.message, 'error');
        btn.disabled = false;
    }
}

// ── Events ──
els.applyPref.addEventListener('click', () => {
    state.preferences.branch = els.prefBranch.value;
    state.preferences.year = els.prefYear.value;
    const parts = [];
    if (state.preferences.branch) parts.push(`Branch: ${state.preferences.branch}`);
    if (state.preferences.year) parts.push(`Year: ${state.preferences.year}`);
    if (parts.length) { els.prefBadge.textContent = `✅ ${parts.join(' · ')}`; els.prefBadge.classList.remove('hidden'); }
    else { els.prefBadge.classList.add('hidden'); }
    renderCards();
    showToast('🎯 Preferences applied!', 'success');
});

els.filterBranch.addEventListener('change', () => { state.filters.branch = els.filterBranch.value; renderCards(); });
els.filterYear.addEventListener('change', () => { state.filters.year = els.filterYear.value; renderCards(); });
els.filterActive.addEventListener('change', () => { state.filters.onlyActive = els.filterActive.checked; renderCards(); });
els.sortBy.addEventListener('change', () => { state.sortBy = els.sortBy.value; renderCards(); });
els.refreshBtn.addEventListener('click', () => { loadOpportunities(); showToast('🔄 Refreshing…'); });

// ── Boot ──
loadOpportunities();
