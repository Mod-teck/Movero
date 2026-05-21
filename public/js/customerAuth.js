/**
 * VERO — Customer Authentication JavaScript
 * Handles login, register, forgot password, and reset password forms.
 */

'use strict';

// ── Utilities ─────────────────────────────────────────────

function showAlert(message, type = 'error') {
  const alertBox = document.getElementById('alertBox');
  if (!alertBox) return;
  alertBox.textContent = message;
  alertBox.className = `alert alert-${type}`;
  alertBox.style.display = 'block';
  alertBox.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function hideAlert() {
  const alertBox = document.getElementById('alertBox');
  if (alertBox) alertBox.style.display = 'none';
}

function setLoading(isLoading) {
  const btn = document.getElementById('submitBtn');
  if (!btn) return;
  const text = btn.querySelector('.btn-text');
  const loader = btn.querySelector('.btn-loader');
  if (isLoading) {
    btn.disabled = true;
    if (text) text.style.display = 'none';
    if (loader) loader.style.display = 'inline-flex';
  } else {
    btn.disabled = false;
    if (text) text.style.display = 'inline';
    if (loader) loader.style.display = 'none';
  }
}

async function postJSON(url, data) {
  const csrfToken = document.querySelector('meta[name="csrf-token"]')?.content || '';
  const res = await fetch(url, {
    method: 'POST',
    headers: { 
      'Content-Type': 'application/json',
      'x-csrf-token': csrfToken
    },
    credentials: 'same-origin',
    body: JSON.stringify(data),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.message || 'حدث خطأ غير متوقع');
  return json;
}

async function putJSON(url, data) {
  const csrfToken = document.querySelector('meta[name="csrf-token"]')?.content || '';
  const res = await fetch(url, {
    method: 'PUT',
    headers: { 
      'Content-Type': 'application/json',
      'x-csrf-token': csrfToken
    },
    credentials: 'same-origin',
    body: JSON.stringify(data),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.message || 'حدث خطأ غير متوقع');
  return json;
}

// ── Password Visibility Toggle ────────────────────────────

document.querySelectorAll('.toggle-password').forEach(btn => {
  btn.addEventListener('click', () => {
    const input = btn.parentElement.querySelector('input[type="password"], input[type="text"]');
    if (!input) return;
    input.type = input.type === 'password' ? 'text' : 'password';
  });
});

// ── Password Strength Indicator ───────────────────────────

const passwordInput = document.getElementById('password');
const strengthBar = document.getElementById('passwordStrength');

if (passwordInput && strengthBar) {
  passwordInput.addEventListener('input', () => {
    const val = passwordInput.value;
    strengthBar.className = 'password-strength';
    if (val.length === 0) return;
    let score = 0;
    if (val.length >= 8) score++;
    if (/[A-Z]/.test(val) && /[a-z]/.test(val)) score++;
    if (/\d/.test(val)) score++;
    if (/[^A-Za-z0-9]/.test(val)) score++;
    if (score <= 1) strengthBar.classList.add('weak');
    else if (score <= 2) strengthBar.classList.add('medium');
    else strengthBar.classList.add('strong');
  });
}

// ── Login Form ────────────────────────────────────────────

const loginForm = document.getElementById('loginForm');
if (loginForm) {
  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    hideAlert();
    setLoading(true);

    try {
      const email = document.getElementById('email').value.trim();
      const password = document.getElementById('password').value;

      if (!email || !password) {
        showAlert('يرجى ملء جميع الحقول');
        setLoading(false);
        return;
      }

      const result = await postJSON('/auth/login', { email, password });

      // Store JWT token
      if (result.data && result.data.token) {
        localStorage.setItem('vero_token', result.data.token);
        localStorage.setItem('vero_customer', JSON.stringify(result.data.customer));
      }

      showAlert('تم تسجيل الدخول بنجاح! جاري التحويل...', 'success');
      setTimeout(() => { window.location.href = '/'; }, 1000);
    } catch (err) {
      showAlert(err.message);
      setLoading(false);
    }
  });
}

// ── Register Form ─────────────────────────────────────────

const registerForm = document.getElementById('registerForm');
if (registerForm) {
  registerForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    hideAlert();
    setLoading(true);

    try {
      const fName = document.getElementById('firstName').value.trim();
      const lName = document.getElementById('lastName').value.trim();
      const phoneNum = document.getElementById('phoneNumber').value.trim();

      const data = {
        fullName: fName + ' ' + lName,
        email: document.getElementById('email').value.trim(),
        phones: [{ number: phoneNum, type: 'mobile', isPrimary: true }],
        password: document.getElementById('password').value,
        confirmPassword: document.getElementById('confirmPassword').value,
      };

      // Client-side validation
      if (!fName || !lName || !data.email || !phoneNum || !data.password) {
        showAlert('يرجى ملء جميع الحقول');
        setLoading(false);
        return;
      }

      if (data.password !== data.confirmPassword) {
        showAlert('كلمات المرور غير متطابقة');
        setLoading(false);
        return;
      }

      if (data.password.length < 8) {
        showAlert('كلمة المرور يجب أن تكون 8 أحرف على الأقل');
        setLoading(false);
        return;
      }

      await postJSON('/auth/register', data);

      showAlert('تم إنشاء الحساب بنجاح! يرجى التحقق من بريدك الإلكتروني لتفعيل حسابك.', 'success');
      setTimeout(() => { window.location.href = '/auth/login'; }, 3000);
    } catch (err) {
      showAlert(err.message);
      setLoading(false);
    }
  });
}

// ── Forgot Password Form ──────────────────────────────────

const forgotForm = document.getElementById('forgotPasswordForm');
if (forgotForm) {
  forgotForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    hideAlert();
    setLoading(true);

    try {
      const email = document.getElementById('email').value.trim();
      if (!email) {
        showAlert('يرجى إدخال البريد الإلكتروني');
        setLoading(false);
        return;
      }

      await postJSON('/auth/forgot-password', { email });
      showAlert('إذا كان البريد مسجلاً، ستصلك رسالة لإعادة تعيين كلمة المرور.', 'success');
      setLoading(false);
    } catch (err) {
      showAlert(err.message);
      setLoading(false);
    }
  });
}

// ── Reset Password Form ───────────────────────────────────

const resetForm = document.getElementById('resetPasswordForm');
if (resetForm) {
  resetForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    hideAlert();
    setLoading(true);

    try {
      const token = resetForm.dataset.token;
      const password = document.getElementById('password').value;
      const confirmPassword = document.getElementById('confirmPassword').value;

      if (password !== confirmPassword) {
        showAlert('كلمات المرور غير متطابقة');
        setLoading(false);
        return;
      }

      await postJSON(`/auth/reset-password/${token}`, { password, confirmPassword });

      showAlert('تم تغيير كلمة المرور بنجاح! جاري التحويل...', 'success');
      setTimeout(() => { window.location.href = '/auth/login'; }, 2000);
    } catch (err) {
      showAlert(err.message);
      setLoading(false);
    }
  });
}
