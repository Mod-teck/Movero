'use strict';

function animateHero() {
  const title    = document.getElementById('hero-title');
  const subtitle = document.getElementById('hero-subtitle');
  if (!title) return;

  // Initial: مخفية
  [title, subtitle].forEach(el => {
    el.style.opacity   = '0';
    el.style.transform = 'translateY(28px)';
  });

  // Frame 1: title يظهر
  requestAnimationFrame(() => {
    setTimeout(() => {
      title.style.transition =
        'opacity 0.75s cubic-bezier(0.22,1,0.36,1), transform 0.75s cubic-bezier(0.22,1,0.36,1)';
      title.style.opacity   = '1';
      title.style.transform = 'translateY(0)';

      // Frame 2: subtitle بعد 200ms
      setTimeout(() => {
        subtitle.style.transition =
          'opacity 0.6s ease, transform 0.6s ease';
        subtitle.style.opacity   = '1';
        subtitle.style.transform = 'translateY(0)';
      }, 200);
    }, 100);
  });
}

document.addEventListener('DOMContentLoaded', () => {
  animateHero();

  // Feedback Toggle
  const toggleBtns = document.querySelectorAll('.toggle-btn');
  const typeInput = document.getElementById('feedback-type');
  
  toggleBtns.forEach(btn => {
    btn.addEventListener('click', function() {
      toggleBtns.forEach(b => b.classList.remove('active'));
      this.classList.add('active');
      typeInput.value = this.dataset.type;
    });
  });

  // Feedback Char Count
  const msgInput = document.getElementById('feedback-msg');
  const charCount = document.getElementById('char-count');
  if (msgInput && charCount) {
    msgInput.addEventListener('input', function() {
      charCount.textContent = `${this.value.length} / 1000`;
    });
  }

  // Feedback Submit
  const submitBtn = document.getElementById('btn-send-feedback');
  const statusDiv = document.getElementById('feedback-status');
  if (submitBtn) {
    submitBtn.addEventListener('click', async function() {
      const msg = msgInput.value.trim();
      if (!msg || msg.length < 5) {
        statusDiv.textContent = 'يرجى كتابة رسالة صحيحة (5 أحرف على الأقل).';
        statusDiv.className = 'feedback-status error';
        statusDiv.hidden = false;
        return;
      }

      // Collect optional guest contact fields (only visible to guests)
      const guestEmail = document.getElementById('feedback-email')?.value.trim() || '';
      const guestPhone = document.getElementById('feedback-phone')?.value.trim() || '';

      const payload = {
        type:    typeInput.value,
        message: msg,
      };
      if (guestEmail) payload.guestEmail = guestEmail;
      if (guestPhone) payload.guestPhone = guestPhone;

      submitBtn.disabled = true;
      submitBtn.textContent = '...';

      try {
        const response = await fetch('/api/customer/feedback', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-csrf-token': document.querySelector('meta[name="csrf-token"]')?.content || ''
          },
          credentials: 'same-origin',
          body: JSON.stringify(payload),
        });

        const data = await response.json();
        if (data.success) {
          statusDiv.textContent = 'تم إرسال رسالتك بنجاح! شكراً لك.';
          statusDiv.className = 'feedback-status success';
          statusDiv.hidden = false;
          msgInput.value = '';
          charCount.textContent = '0 / 1000';
          // Clear guest fields if present
          const emailEl = document.getElementById('feedback-email');
          const phoneEl = document.getElementById('feedback-phone');
          if (emailEl) emailEl.value = '';
          if (phoneEl) phoneEl.value = '';
        } else {
          statusDiv.textContent = data.message || 'حدث خطأ.';
          statusDiv.className = 'feedback-status error';
          statusDiv.hidden = false;
        }
      } catch (err) {
        statusDiv.textContent = 'حدث خطأ في الاتصال.';
        statusDiv.className = 'feedback-status error';
        statusDiv.hidden = false;
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = 'إرسال';
      }
    });
  }

  // Card click navigation
  const clickableCards = document.querySelectorAll('.landing-card[data-href]');
  clickableCards.forEach(card => {
    card.addEventListener('click', function() {
      window.location.href = this.dataset.href;
    });
    card.style.cursor = 'pointer';
  });
});
