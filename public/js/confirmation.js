'use strict';
document.addEventListener('DOMContentLoaded', function () {
  try {
    const result = JSON.parse(
      sessionStorage.getItem('vero_order_result') || '{}'
    );

    if (!result.orderCode) {
      window.location.href = '/';
      return;
    }

    // ── رقم الطلب ──────────────────────────────────────────
    const codeEl = document.getElementById('order-code');
    if (codeEl) codeEl.textContent = result.orderCode;

    // ── زر النسخ ───────────────────────────────────────────
    const copyBtn   = document.getElementById('btn-copy-code');
    const copyLabel = document.getElementById('copy-label');

    if (copyBtn) {
      copyBtn.addEventListener('click', async function () {
        try {
          await navigator.clipboard.writeText(result.orderCode);
          copyLabel.textContent = 'تم النسخ ✓';
          copyBtn.style.color   = 'var(--success)';
          setTimeout(() => {
            copyLabel.textContent = 'نسخ';
            copyBtn.style.color   = '';
          }, 2000);
        } catch (_) {
          const range = document.createRange();
          range.selectNodeContents(codeEl);
          window.getSelection().removeAllRanges();
          window.getSelection().addRange(range);
        }
      });
    }

    // ── الإجمالي ────────────────────────────────────────────
    const totalEl = document.getElementById('order-total');
    if (totalEl) {
      totalEl.textContent =
        (result.finalTotal || 0).toLocaleString('en-US') + ' ج.م';
    }

    // ── معلومات الدفع حسب الطريقة ─────────────────────────
    const paymentLabel = document.getElementById('payment-info-label');
    const paymentValue = document.getElementById('payment-info-value');
    const depositRow   = document.getElementById('deposit-row');
    const depositEl    = document.getElementById('order-deposit');

    const methodLabels = {
      instapay:        'تم الدفع بـ InstaPay',
      mobile_wallet:   'تم الدفع بالمحفظة الإلكترونية',
      cash_on_delivery: 'الدفع عند الاستلام',
    };

    if (paymentLabel && paymentValue) {
      paymentLabel.textContent = 'طريقة الدفع';
      paymentValue.textContent =
        methodLabels[result.paymentMethod] || 'غير محدد';
    }

    // العربون (COD)
    if (result.depositRequired && result.depositRequired > 0) {
      depositRow.hidden = false;
      if (depositEl) {
        depositEl.textContent =
          result.depositRequired.toLocaleString('en-US') + ' ج.م';
      }
    }

    // ── تنظيف sessionStorage ──────────────────────────────
    sessionStorage.removeItem('vero_order_result');
    sessionStorage.removeItem('vero_session_id');
    sessionStorage.removeItem('vero_csrf_token');

  } catch (_) {
    window.location.href = '/';
  }
});
