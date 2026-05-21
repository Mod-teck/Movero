'use strict';

/**
 * payment.js
 *
 * Handles Step 3: Payment method selection + order submission
 */

(function () {
  let selectedMethod = null;
  let fileUploaded = false;

  // ── Payment Number Config ───────────────────────────────
  const PAYMENT_NUMBERS = {
    instapay: '01012345678',
    mobile_wallet: '01012345678',
  };

  // ── Helpers ─────────────────────────────────────────
  function getCsrf() {
    return document.querySelector('meta[name="csrf-token"]')?.content || '';
  }
  function getSessionId() {
    return document.querySelector('meta[name="session-id"]')?.content || '';
  }

  async function api(method, path, body) {
    const opts = {
      method,
      headers: {
        'Content-Type': 'application/json',
        'x-csrf-token': getCsrf(),
      },
      credentials: 'same-origin',
    };
    if (body) opts.body = JSON.stringify(body);
    const res = await fetch('/api/public' + path, opts);
    return res.json();
  }

  function generateUUID() {
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
      var r = Math.random() * 16 | 0;
      var v = c === 'x' ? r : (r & 0x3 | 0x8);
      return v.toString(16);
    });
  }

  // ── Reveal Animation ────────────────────────────────────
  function revealPaymentNumber(method) {
    document.querySelectorAll('.payment-number-reveal').forEach(el => {
      el.hidden = true;
      el.classList.remove('reveal-anim');
    });

    const revealEl = document.getElementById('reveal-' + method);
    if (!revealEl) return;

    revealEl.hidden = false;
    void revealEl.offsetWidth;
    revealEl.classList.add('reveal-anim');

    const uploadSection = document.getElementById('upload-section');
    if (['instapay', 'mobile_wallet', 'cash_on_delivery'].includes(method)) {
      uploadSection.hidden = false;
      uploadSection.classList.add('reveal-anim');
    } else {
      uploadSection.hidden = true;
    }

    if (method === 'cash_on_delivery') {
      const finalText = document.getElementById('payment-final').textContent;
      const total = parseFloat(finalText.replace(/[^\d.]/g, '')) || 0;
      const deposit = Math.ceil(total * 0.5);
      const depositEl = document.getElementById('deposit-amount');
      if (depositEl) depositEl.textContent = deposit.toLocaleString('en-US') + ' ج.م';
    }
  }

  // ── Copy Button ─────────────────────────────────────────
  function initCopyButtons() {
    document.querySelectorAll('.btn-copy').forEach(btn => {
      btn.addEventListener('click', async function () {
        const targetId = this.dataset.target;
        const text = document.getElementById(targetId)?.textContent?.trim();
        if (!text) return;

        try {
          await navigator.clipboard.writeText(text);
          const originalHTML = this.innerHTML;
          this.innerHTML = `
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none"
                 stroke="#34d399" stroke-width="2.5">
              <path d="M20 6L9 17l-5-5"/>
            </svg>`;
          this.style.color = 'var(--success)';
          setTimeout(() => {
            this.innerHTML = originalHTML;
            this.style.color = '';
          }, 1500);
        } catch (_) {
          const el = document.getElementById(targetId);
          if (el) {
            const range = document.createRange();
            range.selectNodeContents(el);
            window.getSelection().removeAllRanges();
            window.getSelection().addRange(range);
          }
        }
      });
    });
  }

  // ── Load Session Data ───────────────────────────────
  async function loadSessionData() {
    try {
      const data = await api('GET', '/session/' + getSessionId());
      if (!data.success) {
        window.location.href = '/order/info';
        return;
      }

      const pricing = data.session.pricing || {};

      document.getElementById('payment-total').textContent =
        (pricing.totalAfterDiscount || 0).toLocaleString('en-US') + ' ج.م';

      if (pricing.promoCode && pricing.promoDiscount > 0) {
        const promoRow = document.getElementById('promo-row');
        if (promoRow) promoRow.hidden = false;

        const promoCodeEl = document.getElementById('payment-promo-code');
        if (promoCodeEl) promoCodeEl.textContent = pricing.promoCode;

        const discountRow = document.getElementById('promo-discount-row');
        if (discountRow) discountRow.hidden = false;

        const promoDiscountEl = document.getElementById('payment-promo-discount');
        if (promoDiscountEl) promoDiscountEl.textContent = '- ' + pricing.promoDiscount.toLocaleString('en-US') + ' ج.م';
      }

      document.getElementById('payment-final').textContent =
        (pricing.finalTotal || pricing.totalAfterDiscount || 0).toLocaleString('en-US') + ' ج.م';
    } catch (e) {
      console.error('Failed to load session:', e);
      if (window.VeroToast) window.VeroToast.show('error', 'فشل تحميل بيانات الطلب.');
    }
  }

  // ── Payment Method Selection ────────────────────────
  function initPaymentMethods() {
    const numInsta = document.getElementById('num-instapay');
    if (numInsta) numInsta.textContent = PAYMENT_NUMBERS.instapay;

    const numWallet = document.getElementById('num-wallet');
    if (numWallet) numWallet.textContent = PAYMENT_NUMBERS.mobile_wallet;

    const numCodInsta = document.getElementById('num-cod-instapay');
    if (numCodInsta) numCodInsta.textContent = PAYMENT_NUMBERS.instapay;

    const numCodWallet = document.getElementById('num-cod-wallet');
    if (numCodWallet) numCodWallet.textContent = PAYMENT_NUMBERS.mobile_wallet;

    document.querySelectorAll('.payment-radio').forEach(radio => {
      radio.addEventListener('change', function () {
        selectedMethod = this.value;

        document.querySelectorAll('.payment-card').forEach(card => {
          card.classList.remove('selected');
        });
        this.closest('.payment-card').classList.add('selected');

        revealPaymentNumber(selectedMethod);

        const btnSubmit = document.getElementById('btn-submit-order');
        if (btnSubmit) btnSubmit.disabled = false;

        const badge = document.getElementById('proof-required-badge');
        if (badge) {
          badge.hidden = !['instapay', 'mobile_wallet', 'cash_on_delivery'].includes(selectedMethod);
        }
      });
    });
  }

  // ── File Upload ─────────────────────────────────────
  function initUpload() {
    const uploadArea = document.getElementById('upload-area');
    const fileInput = document.getElementById('payment-proof-file');
    const placeholder = document.getElementById('upload-placeholder');
    const preview = document.getElementById('upload-preview');
    const previewImg = document.getElementById('preview-img');
    const removeBtn = document.getElementById('btn-remove-upload');
    const errorEl = document.getElementById('upload-error');

    if (!uploadArea || !fileInput) return;

    uploadArea.addEventListener('click', function () {
      fileInput.click();
    });

    uploadArea.addEventListener('dragover', function (e) {
      e.preventDefault();
      uploadArea.classList.add('drag-over');
    });

    uploadArea.addEventListener('dragleave', function () {
      uploadArea.classList.remove('drag-over');
    });

    uploadArea.addEventListener('drop', function (e) {
      e.preventDefault();
      uploadArea.classList.remove('drag-over');
      var file = e.dataTransfer.files[0];
      if (!file) return;
      var dt = new DataTransfer();
      dt.items.add(file);
      fileInput.files = dt.files;
      fileInput.dispatchEvent(new Event('change'));
    });

    fileInput.addEventListener('change', async function () {
      const file = fileInput.files[0];
      if (!file) return;

      const allowed = ['image/jpeg', 'image/png', 'image/webp'];
      if (!allowed.includes(file.type)) {
        errorEl.textContent = 'نوع الملف غير مسموح. يُسمح فقط بـ JPEG, PNG, WebP.';
        return;
      }

      if (file.size > 2 * 1024 * 1024) {
        errorEl.textContent = 'حجم الملف يتجاوز الحد الأقصى (2 ميجا).';
        return;
      }

      errorEl.textContent = '';

      const formData = new FormData();
      formData.append('paymentProof', file);
      formData.append('sessionId', getSessionId());

      try {
        const res = await fetch('/api/public/upload/payment-proof', {
          method: 'POST',
          headers: {
            'x-csrf-token': getCsrf(),
          },
          credentials: 'same-origin',
          body: formData,
        });

        const data = await res.json();

        if (data.success) {
          const reader = new FileReader();
          reader.onload = function (e) {
            previewImg.src = e.target.result;
            placeholder.style.display = 'none';
            preview.style.display = 'block';
          };
          reader.readAsDataURL(file);
          fileUploaded = true;
        } else {
          errorEl.textContent = data.message || 'فشل رفع الملف.';
        }
      } catch (e) {
        errorEl.textContent = 'خطأ في رفع الملف.';
      }
    });

    removeBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      fileInput.value = '';
      preview.style.display = 'none';
      placeholder.style.display = 'block';
      fileUploaded = false;
    });
  }

  // ── Order Submission ────────────────────────────────
  function initSubmit() {
    const btn = document.getElementById('btn-submit-order');
    if (!btn) return;

    btn.addEventListener('click', async function () {
      if (!selectedMethod) {
        if (window.VeroToast) window.VeroToast.show('error', 'اختر طريقة الدفع أولاً.');
        return;
      }

      const PROOF_REQUIRED = ['instapay', 'mobile_wallet'];
      if (['instapay', 'mobile_wallet', 'cash_on_delivery'].includes(selectedMethod) && !fileUploaded) {
        if (window.VeroToast) window.VeroToast.show('error', 'يجب إرفاق إيصال الدفع/العربون أولاً.');
        return;
      }

      btn.disabled = true;
      btn.querySelector('.btn-text').textContent = 'جاري الإرسال...';

      try {
        const idempotencyKey = generateUUID();

        const res = await fetch('/api/public/orders', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-csrf-token': getCsrf(),
            'x-idempotency-key': idempotencyKey,
          },
          credentials: 'same-origin',
          body: JSON.stringify({
            sessionId: getSessionId(),
            paymentMethod: selectedMethod,
          }),
        });

        const data = await res.json();

        if (data.success) {
          sessionStorage.setItem('vero_order_result', JSON.stringify({
            orderCode: data.order.orderCode,
            trackingToken: data.order.trackingToken,
            finalTotal: data.order.finalTotal,
            depositRequired: data.order.depositRequired,
            paymentMethod: selectedMethod,
          }));

          window.location.href = '/order/confirm';
        } else {
          if (window.VeroToast) window.VeroToast.show('error', data.message || 'حدث خطأ. حاول مرة أخرى.');
          btn.disabled = false;
          btn.querySelector('.btn-text').textContent = 'إتمام الطلب';
        }
      } catch (e) {
        if (window.VeroToast) window.VeroToast.show('error', 'خطأ في الاتصال. حاول مرة أخرى.');
        btn.disabled = false;
        btn.querySelector('.btn-text').textContent = 'إتمام الطلب';
      }
    });
  }

  // ── Init ────────────────────────────────────────────
  document.addEventListener('DOMContentLoaded', function () {
    loadSessionData();
    initPaymentMethods();
    initCopyButtons();
    initUpload();
    initSubmit();
  });
})();
