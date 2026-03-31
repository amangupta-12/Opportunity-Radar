/* ============================================================
   OPPORTUNITY RADAR – Company Dashboard Logic
   ============================================================ */

const API = '/api';

// ── Auth Guard ──
const token = localStorage.getItem('or_token');
const user = (() => { try { return JSON.parse(localStorage.getItem('or_user')); } catch { return null; } })();

if (!token || !user || user.role !== 'company') {
    window.location.href = '/login.html';
}

// ── Dark Mode ──
(function initDark() {
    if (localStorage.getItem('darkMode') === 'true') document.body.classList.add('dark');
})();
document.getElementById('darkToggle').addEventListener('click', () => {
    document.body.classList.toggle('dark');
    localStorage.setItem('darkMode', document.body.classList.contains('dark'));
});

// ── Logout ──
document.getElementById('logoutBtn').addEventListener('click', () => {
    if (confirm('Sign out of your company account?')) {
        localStorage.removeItem('or_token');
        localStorage.removeItem('or_user');
        window.location.href = '/login.html';
    }
});

// ── Page Init ──
const companyName = user.companyName || user.name;
const initials = companyName.split(' ').slice(0, 2).map(w => w[0]).join('').toUpperCase();

document.getElementById('userAvatar').textContent = initials;
document.getElementById('userDisplayName').textContent = companyName;
document.getElementById('welcomeTitle').textContent = `Welcome, ${companyName}! 🏢`;
document.getElementById('welcomeSub').textContent = `You are logged in as a company recruiter. Post and manage your internship listings below.`;
document.getElementById('sessionDate').textContent = new Date().toLocaleDateString('en-IN', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
});

// Pre-fill company field in form (readonly)
document.getElementById('pCompany').value = companyName;

// ── Load Listings ──
let listings = [];

async function loadListings() {
    showLoading();
    try {
        const res = await authFetch('/opportunities/mine');
        const data = await res.json();
        if (!data.success) throw new Error(data.message);
        listings = data.data;
        renderListings();
        updateStats();
    } catch (err) {
        showEmpty(`Failed to load: ${err.message}`);
    }
}

function updateStats() {
    const total = listings.length;
    const active = listings.filter(l => !l.expired).length;
    const interest = listings.reduce((s, l) => s + l.interest, 0);
    animateCount(document.getElementById('coStatTotal'), total);
    animateCount(document.getElementById('coStatActive'), active);
    animateCount(document.getElementById('coStatInterest'), interest);
}

function animateCount(el, target) {
    let cur = 0;
    const step = Math.max(1, Math.ceil(target / 20));
    const t = setInterval(() => {
        cur = Math.min(cur + step, target);
        el.textContent = cur;
        if (cur >= target) clearInterval(t);
    }, 35);
}

// ── Render ──
function renderListings() {
    const count = document.getElementById('listingsCount');
    count.textContent = `${listings.length} listing${listings.length !== 1 ? 's' : ''}`;

    if (listings.length === 0) {
        showEmpty('No listings yet. Post your first opportunity above!');
        return;
    }

    document.getElementById('listingsGrid').innerHTML = listings
        .map((l, i) => buildCard(l, i))
        .join('');

    document.querySelectorAll('[data-action="delete"]').forEach(btn => {
        btn.addEventListener('click', () => deleteListing(btn.dataset.id));
    });
}

function buildCard(l, index) {
    const deadline = new Date(l.deadline);
    const formatted = deadline.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
    const daysLeft = l.daysLeft;
    const isExpired = l.expired;
    const isClosing = l.closingSoon && !isExpired;
    const isTrending = l.trending;

    let daysBadge;
    if (isExpired) daysBadge = `<span class="days-badge expired-txt">Expired</span>`;
    else if (daysLeft === 0) daysBadge = `<span class="days-badge urgent">Last Day!</span>`;
    else if (daysLeft <= 2) daysBadge = `<span class="days-badge urgent">${daysLeft}d left</span>`;
    else if (daysLeft <= 7) daysBadge = `<span class="days-badge soon">${daysLeft}d left</span>`;
    else daysBadge = `<span class="days-badge normal">${daysLeft}d left</span>`;

    const badges = [];
    if (isExpired) badges.push(`<span class="badge badge-expired">❌ Expired</span>`);
    else badges.push(`<span class="badge badge-active">✅ Active</span>`);
    if (isTrending) badges.push(`<span class="badge badge-trending">🔥 Trending</span>`);
    if (isClosing) badges.push(`<span class="badge badge-closing">⏳ Closing Soon</span>`);

    const avatarInitials = l.company.split(' ').slice(0, 2).map(w => w[0]).join('').toUpperCase();

    return `
  <article class="listing-card${isExpired ? ' expired' : ''}"
           style="animation-delay:${index * 0.05}s"
           id="lc-${l._id}">
    <div class="lc-header">
      <div>
        <div class="lc-title">${escHtml(l.title)}</div>
        <div class="lc-company">🏢 ${escHtml(l.company)}</div>
      </div>
      <div class="lc-avatar">${avatarInitials}</div>
    </div>

    <div class="lc-badges">${badges.join('')}</div>

    <div class="lc-meta">
      <div class="lc-meta-item">
        <div class="lc-meta-label">📅 Deadline</div>
        <div class="lc-meta-val">${formatted}</div>
      </div>
      <div class="lc-meta-item">
        <div class="lc-meta-label">⏱ Time Left</div>
        <div class="lc-meta-val">${daysBadge}</div>
      </div>
    </div>

    <div class="lc-elig">
      <span class="elig-tag">🎓 ${escHtml(l.branch)}</span>
      <span class="elig-tag">📘 ${escHtml(l.year)} Year</span>
    </div>

    <div class="lc-interest">
      <div class="interest-count">👥 <strong>${l.interest}</strong> student${l.interest !== 1 ? 's' : ''} interested</div>
      <button class="btn btn-danger"
              data-action="delete"
              data-id="${l._id}">
        🗑 Delete
      </button>
    </div>
  </article>`;
}

// ── Post Opportunity ──
document.getElementById('postForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const title = document.getElementById('pTitle').value.trim();
    const company = document.getElementById('pCompany').value.trim();
    const deadline = document.getElementById('pDeadline').value;
    const branch = document.getElementById('pBranch').value;
    const year = document.getElementById('pYear').value;
    const msgEl = document.getElementById('postMsg');

    if (!title || !company || !deadline || !branch || !year) {
        showFormMsg(msgEl, 'Please fill in all required fields.', 'error');
        return;
    }

    const btn = document.getElementById('postBtn');
    setLoading(btn, true, 'Posting…');
    try {
        const res = await authFetch('/opportunities', {
            method: 'POST',
            body: JSON.stringify({ title, company, deadline, branch, year })
        });
        const data = await res.json();
        if (!data.success) throw new Error(data.message);

        listings.unshift(data.data);
        renderListings();
        updateStats();
        document.getElementById('postForm').reset();
        document.getElementById('pCompany').value = companyName;
        showFormMsg(msgEl, `✅ "${title}" posted successfully! Students can now see it.`, 'success');
        showToast('🎉 Opportunity posted!', 'success');
        setTimeout(() => msgEl.classList.add('hidden'), 4000);
    } catch (err) {
        showFormMsg(msgEl, '❌ ' + err.message, 'error');
        showToast('Failed to post opportunity', 'error');
    } finally {
        setLoading(btn, false);
    }
});

// ── Delete Listing ──
async function deleteListing(id) {
    if (!confirm('Delete this listing? This cannot be undone.')) return;
    try {
        const res = await authFetch(`/opportunities/${id}`, { method: 'DELETE' });
        const data = await res.json();
        if (!data.success) throw new Error(data.message);

        listings = listings.filter(l => l._id !== id);
        const card = document.getElementById(`lc-${id}`);
        if (card) {
            card.style.transition = 'all 0.3s ease';
            card.style.opacity = '0';
            card.style.transform = 'scale(0.9)';
            setTimeout(() => { renderListings(); updateStats(); }, 320);
        } else {
            renderListings();
            updateStats();
        }
        showToast('🗑 Listing deleted', 'default');
    } catch (err) {
        showToast('Delete failed: ' + err.message, 'error');
    }
}

// ── Helpers ──
function authFetch(endpoint, options = {}) {
    return fetch(`${API}${endpoint}`, {
        ...options,
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`,
            ...(options.headers || {})
        }
    });
}

function escHtml(str) {
    return String(str)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;')
        .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function showLoading() {
    document.getElementById('listingsGrid').innerHTML = `
    <div class="loading-state">
      <div class="spinner"></div>
      <p>Loading your listings…</p>
    </div>`;
}

function showEmpty(msg) {
    document.getElementById('listingsCount').textContent = '0 listings';
    document.getElementById('listingsGrid').innerHTML = `
    <div class="empty-state">
      <div class="empty-icon">📭</div>
      <p>${msg}</p>
    </div>`;
}

function showFormMsg(el, msg, type) {
    el.textContent = msg;
    el.className = `form-msg ${type}`;
    el.classList.remove('hidden');
}

function setLoading(btn, isLoading, text = '') {
    const textEl = btn.querySelector('.btn-text');
    const loaderEl = btn.querySelector('.btn-loader');
    btn.disabled = isLoading;
    if (isLoading) { textEl.classList.add('hidden'); loaderEl.textContent = text; loaderEl.classList.remove('hidden'); }
    else { textEl.classList.remove('hidden'); loaderEl.classList.add('hidden'); }
}

let toastTimer;
function showToast(message, type = 'default') {
    clearTimeout(toastTimer);
    const toast = document.getElementById('toast');
    toast.textContent = message;
    toast.className = `toast ${type}`;
    toast.classList.remove('hidden');
    toastTimer = setTimeout(() => toast.classList.add('hidden'), 3000);
}

// ── Boot ──
loadListings();
