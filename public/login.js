/* ============================================================
   OPPORTUNITY RADAR – Login Page Logic
   ============================================================ */

const API = '/api/auth';

// ── State ──
let currentRole = 'student';
let currentTab = 'login';

// ── DOM refs ──
const roleStudentBtn = document.getElementById('roleStudent');
const roleCompanyBtn = document.getElementById('roleCompany');
const tabLoginBtn = document.getElementById('tabLogin');
const tabRegisterBtn = document.getElementById('tabRegister');
const loginForm = document.getElementById('loginForm');
const registerForm = document.getElementById('registerForm');
const roleLabelIcon = document.getElementById('roleLabelIcon');
const roleLabelText = document.getElementById('roleLabelText');
const companyNameGrp = document.getElementById('companyNameGroup');
const regNameLabel = document.getElementById('regNameLabel');
const loginMsg = document.getElementById('loginMsg');
const registerMsg = document.getElementById('registerMsg');

// ── If already logged in, redirect ──
(function checkAuth() {
    const user = getUser();
    if (user) {
        redirectByRole(user.role);
    }
})();

// ── Role switch ──
roleStudentBtn.addEventListener('click', () => setRole('student'));
roleCompanyBtn.addEventListener('click', () => setRole('company'));

function setRole(role) {
    currentRole = role;
    roleStudentBtn.classList.toggle('active', role === 'student');
    roleCompanyBtn.classList.toggle('active', role === 'company');

    if (role === 'student') {
        roleLabelIcon.textContent = '🎓';
        roleLabelText.textContent = 'Student Portal';
        companyNameGrp.style.display = 'none';
        regNameLabel.textContent = 'Full Name';
    } else {
        roleLabelIcon.textContent = '🏢';
        roleLabelText.textContent = 'Company Portal';
        companyNameGrp.style.display = 'flex';
        regNameLabel.textContent = 'Contact Person Name';
    }
    clearMessages();
}

// ── Tab switch ──
tabLoginBtn.addEventListener('click', () => setTab('login'));
tabRegisterBtn.addEventListener('click', () => setTab('register'));

function setTab(tab) {
    currentTab = tab;
    tabLoginBtn.classList.toggle('active', tab === 'login');
    tabRegisterBtn.classList.toggle('active', tab === 'register');
    loginForm.classList.toggle('active-form', tab === 'login');
    registerForm.classList.toggle('active-form', tab === 'register');
    clearMessages();
}

// ── Password visibility ──
document.getElementById('toggleLoginPw').addEventListener('click', function () {
    const inp = document.getElementById('loginPassword');
    inp.type = inp.type === 'password' ? 'text' : 'password';
    this.textContent = inp.type === 'password' ? '👁️' : '🙈';
});
document.getElementById('toggleRegPw').addEventListener('click', function () {
    const inp = document.getElementById('regPassword');
    inp.type = inp.type === 'password' ? 'text' : 'password';
    this.textContent = inp.type === 'password' ? '👁️' : '🙈';
});

// ── LOGIN ──
loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = document.getElementById('loginEmail').value.trim();
    const password = document.getElementById('loginPassword').value;

    if (!email || !password) {
        return showMsg(loginMsg, 'Please enter your email and password.', 'error');
    }

    setLoading('loginBtn', true, 'Signing in…');
    try {
        const data = await apiPost('/login', { email, password });
        // Check role matches selected role
        if (data.user.role !== currentRole) {
            showMsg(loginMsg, `This account is registered as a ${data.user.role}. Please switch the role tab.`, 'error');
            return;
        }
        saveAuth(data.token, data.user);
        showMsg(loginMsg, `✅ ${data.message} Redirecting…`, 'success');
        setTimeout(() => redirectByRole(data.user.role), 800);
    } catch (err) {
        showMsg(loginMsg, '❌ ' + err.message, 'error');
    } finally {
        setLoading('loginBtn', false);
    }
});

// ── REGISTER ──
registerForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = document.getElementById('regName').value.trim();
    const companyName = document.getElementById('regCompanyName').value.trim();
    const email = document.getElementById('regEmail').value.trim();
    const password = document.getElementById('regPassword').value;

    if (!name || !email || !password) {
        return showMsg(registerMsg, 'Please fill all required fields.', 'error');
    }
    if (currentRole === 'company' && !companyName) {
        return showMsg(registerMsg, 'Company name is required.', 'error');
    }
    if (password.length < 6) {
        return showMsg(registerMsg, 'Password must be at least 6 characters.', 'error');
    }

    setLoading('registerBtn', true, 'Creating…');
    try {
        const payload = { name, email, password, role: currentRole };
        if (currentRole === 'company') payload.companyName = companyName;

        const data = await apiPost('/register', payload);
        saveAuth(data.token, data.user);
        showMsg(registerMsg, `🎉 ${data.message} Redirecting…`, 'success');
        setTimeout(() => redirectByRole(data.user.role), 800);
    } catch (err) {
        showMsg(registerMsg, '❌ ' + err.message, 'error');
    } finally {
        setLoading('registerBtn', false);
    }
});

// ── Helpers ──
async function apiPost(endpoint, body) {
    const res = await fetch(API + endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
    });
    const data = await res.json();
    if (!data.success) throw new Error(data.message || 'Request failed');
    return data;
}

function saveAuth(token, user) {
    localStorage.setItem('or_token', token);
    localStorage.setItem('or_user', JSON.stringify(user));
}

function getUser() {
    try { return JSON.parse(localStorage.getItem('or_user')); }
    catch { return null; }
}

function redirectByRole(role) {
    window.location.href = role === 'company' ? '/company.html' : '/index.html';
}

function showMsg(el, msg, type) {
    el.textContent = msg;
    el.className = `auth-msg ${type}`;
    el.classList.remove('hidden');
}

function clearMessages() {
    [loginMsg, registerMsg].forEach(el => {
        el.classList.add('hidden');
        el.textContent = '';
    });
}

function setLoading(btnId, loading, text = '') {
    const btn = document.getElementById(btnId);
    if (!btn) return;
    const textEl = btn.querySelector('.btn-text');
    const loaderEl = btn.querySelector('.btn-loader');
    btn.disabled = loading;
    if (loading) {
        textEl.classList.add('hidden');
        loaderEl.textContent = text;
        loaderEl.classList.remove('hidden');
    } else {
        textEl.classList.remove('hidden');
        loaderEl.classList.add('hidden');
    }
}
