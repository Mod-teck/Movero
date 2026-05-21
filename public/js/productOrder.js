'use strict';

/**
 * productOrder.js
 *
 * Handles Step 2: Product selection + cart
 *   - Fetches products from /api/public/products
 *   - Renders product cards with size/qty selectors
 *   - Cart management (add/remove/update)
 *   - Promo code AJAX validation
 *   - Saves cart to server-side session
 */

(function () {
  let cart = []; // { productId, productName, selectedSize, quantity, priceBeforeDiscount, priceAfterDiscount, product }
  
  // ── Filter & Search ──────────────────────────────────────
  let allProducts  = [];   // كل المنتجات (يُحفظ مرة واحدة)
  let activeFilter = '';   // '' = الكل
  let searchQuery  = '';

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

  function esc(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }

  function applyFiltersAndSearch() {
    let filtered = allProducts;

    // Filter by category
    if (activeFilter) {
      filtered = filtered.filter(p => p.category === activeFilter);
    }

    // Search by name (case-insensitive, Arabic-safe)
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      filtered = filtered.filter(p => p.name.toLowerCase().includes(q));
    }

    const grid  = document.getElementById('products-grid');
    const empty = document.getElementById('products-empty');

    if (filtered.length === 0) {
      grid.innerHTML = '';
      empty.hidden   = false;
    } else {
      empty.hidden = true;
      renderProducts(filtered);
    }
  }

  function initFilters() {
    // Category chips
    document.querySelectorAll('.filter-chip').forEach(btn => {
      btn.addEventListener('click', function () {
        document.querySelectorAll('.filter-chip').forEach(b => {
          b.classList.remove('active');
          b.setAttribute('aria-pressed', 'false');
        });
        this.classList.add('active');
        this.setAttribute('aria-pressed', 'true');
        activeFilter = this.dataset.cat || '';
        applyFiltersAndSearch();
      });
    });

    // Search input — debounced 300ms
    const searchInput = document.getElementById('search-input');
    const clearBtn    = document.getElementById('search-clear');
    let debounceTimer;

    if (searchInput && clearBtn) {
      searchInput.addEventListener('input', function () {
        searchQuery = this.value;
        clearBtn.hidden = !searchQuery;

        clearTimeout(debounceTimer);
        debounceTimer = setTimeout(applyFiltersAndSearch, 300);
      });

      clearBtn.addEventListener('click', function () {
        searchInput.value = '';
        searchQuery = '';
        clearBtn.hidden = true;
        searchInput.focus();
        applyFiltersAndSearch();
      });
    }
  }

  // ── Fetch Products ──────────────────────────────────
  async function loadProducts() {
    const loading = document.getElementById('products-loading');
    const grid    = document.getElementById('products-grid');

    try {
      const data = await api('GET', '/products');
      loading.style.display = 'none';

      const fetchedProducts = data.products || data.data || [];
      if (!data.success || !fetchedProducts.length) {
        document.getElementById('products-empty').hidden = false;
        return;
      }

      allProducts = fetchedProducts;

      const urlParams = new URLSearchParams(window.location.search);
      const refId     = urlParams.get('ref');

      applyFiltersAndSearch();

      if (refId) {
        setTimeout(() => {
          const el = document.querySelector(`[data-product-id="${CSS.escape(refId)}"]`);
          if (el) {
            el.scrollIntoView({ behavior: 'smooth', block: 'center' });
            el.classList.add('highlight-ref');
            setTimeout(() => el.classList.remove('highlight-ref'), 2000);
          }
        }, 400);
      }

      if (window.VeroHeader) window.VeroHeader.syncCartBadge(cart.length);

    } catch (err) {
      loading.innerHTML = '<p class="text-error">فشل تحميل المنتجات. حاول مرة أخرى.</p>';
    }
  }

  // ── Render Product Cards ────────────────────────────
  function renderProducts(productsList) {
    const grid = document.getElementById('products-grid');
    grid.innerHTML = '';

    productsList.forEach(function (p) {
      const priceAfter = p.price - (p.discount || 0);
      const hasDiscount = p.discount > 0;
      const imgSrc = p.images && p.images.length > 0 ? p.images[0] : '';
      
      const imgTag = imgSrc
        ? '<img src="' + esc(imgSrc) + '" alt="' + esc(p.name) + '" class="product-card-img" data-fallback />' +
          '<div class="product-card-img" style="display:none;align-items:center;justify-content:center;background:var(--surface-light);color:var(--text-muted);font-size:12px;">لا توجد صورة</div>'
        : '<div class="product-card-img" style="display:flex;align-items:center;justify-content:center;background:var(--surface-light);color:var(--text-muted);font-size:12px;">لا توجد صورة</div>';

      const sizeBtns = p.sizes
        .filter(function (s) { return s.quantity > 0; })   // فقط المتاحة
        .map(function (s) {
          const isLow = s.quantity <= 3;
          const cls = 'size-btn' + (isLow ? ' size-btn--low' : '');
          return '<button type="button" class="' + cls + '" data-size="' + esc(s.size) + '" data-qty="' + s.quantity + '">' + esc(s.size) + '</button>';
        }).join('');

      // رسالة نفاد المخزون الكلي
      const allOut = p.sizes.every(function (s) { return s.quantity === 0; });
      const card = document.createElement('div');
      card.className = 'product-card';
      card.setAttribute('data-product-id', p._id);
      card.innerHTML =
        imgTag +
        '<div class="product-card-body">' +
          '<h3 class="product-card-name">' + esc(p.name) + '</h3>' +
          '<div class="product-card-price">' +
            (hasDiscount ? '<span class="price-original">' + p.price + ' ج.م</span>' : '') +
            '<span class="price-discounted">' + priceAfter + ' ج.م</span>' +
          '</div>' +
          (allOut
            ? '<p style="font-size:0.8rem;color:var(--error);margin-bottom:8px;">نفذت الكميات</p>'
            : '<div class="product-card-sizes">' + sizeBtns + '</div>') +
          '<div class="qty-controls">' +
            '<button type="button" class="qty-btn qty-minus">−</button>' +
            '<span class="qty-value">1</span>' +
            '<button type="button" class="qty-btn qty-plus">+</button>' +
          '</div>' +
          '<button type="button" class="btn-add-cart" disabled>أضف للسلة</button>' +
        '</div>';

      grid.appendChild(card);

      // Size selection
      const sizeBtnEls = card.querySelectorAll('.size-btn');
      let selectedSize = null;

      sizeBtnEls.forEach(function (btn) {
        btn.addEventListener('click', function () {
          sizeBtnEls.forEach(function (b) { b.classList.remove('selected'); });
          btn.classList.add('selected');
          selectedSize = btn.getAttribute('data-size');
          const availQty = parseInt(btn.getAttribute('data-qty'), 10) || 0;
          card.querySelector('.btn-add-cart').disabled = availQty === 0;
          if (qty > availQty) {
            qty = Math.max(1, availQty);
            qtyEl.textContent = qty;
          }
        });
      });

      // Quantity controls
      const qtyEl = card.querySelector('.qty-value');
      let qty = 1;

      card.querySelector('.qty-minus').addEventListener('click', function () {
        if (qty > 1) { qty--; qtyEl.textContent = qty; }
      });

      card.querySelector('.qty-plus').addEventListener('click', function () {
        const selBtn = card.querySelector('.size-btn.selected');
        const maxQty = selBtn ? parseInt(selBtn.getAttribute('data-qty'), 10) || 99 : 99;
        if (qty < maxQty) { qty++; qtyEl.textContent = qty; }
      });

      // Add to cart
      card.querySelector('.btn-add-cart').addEventListener('click', function () {
        if (!selectedSize) return;

        const existIdx = cart.findIndex(function (ci) {
          return ci.productId === p._id && ci.selectedSize === selectedSize;
        });

        const priceB = p.price * qty;
        const priceA = (p.price - (p.discount || 0)) * qty;

        if (existIdx !== -1) {
          cart[existIdx].quantity += qty;
          cart[existIdx].priceBeforeDiscount = p.price * cart[existIdx].quantity;
          cart[existIdx].priceAfterDiscount = (p.price - (p.discount || 0)) * cart[existIdx].quantity;
        } else {
          cart.push({
            productId: p._id,
            productName: p.name,
            selectedSize: selectedSize,
            quantity: qty,
            priceBeforeDiscount: priceB,
            priceAfterDiscount: priceA,
            product: p,
          });
        }

        renderCart();
        
        // Visual feedback
        if (typeof VeroToast !== 'undefined') {
          VeroToast.show('success', 'تمت الإضافة للسلة بنجاح');
        }
        const btnAdd = card.querySelector('.btn-add-cart');
        const origText = btnAdd.textContent;
        btnAdd.textContent = '✓ أضيفت';
        btnAdd.style.background = 'var(--success)';
        btnAdd.style.color = 'white';
        setTimeout(function() {
          btnAdd.textContent = origText;
          btnAdd.style.background = '';
          btnAdd.style.color = '';
        }, 1500);
      });
    });
  }


  // ── Render Cart ─────────────────────────────────────
  function renderCart() {
    const emptyEl = document.getElementById('cart-empty');
    const tableWrap = document.getElementById('cart-table-wrap');
    const tbody = document.getElementById('cart-body');
    const btnPayment = document.getElementById('btn-to-payment');

    if (cart.length === 0) {
      emptyEl.style.display = 'block';
      tableWrap.style.display = 'none';
      btnPayment.disabled = true;
      updateSummary();
      if (window.VeroHeader) window.VeroHeader.syncCartBadge(0);
      return;
    }

    emptyEl.style.display = 'none';
    tableWrap.style.display = 'block';
    btnPayment.disabled = false;

    tbody.innerHTML = '';
    cart.forEach(function (item, idx) {
      const tr = document.createElement('tr');
      tr.innerHTML =
        '<td>' + esc(item.productName) + '</td>' +
        '<td>' + esc(item.selectedSize) + '</td>' +
        '<td>' + item.quantity + '</td>' +
        '<td>' + item.priceBeforeDiscount + ' ج.م</td>' +
        '<td style="color:var(--accent);font-weight:600;">' + item.priceAfterDiscount + ' ج.م</td>' +
        '<td><button class="cart-remove-btn" data-idx="' + idx + '">✕</button></td>';
      tbody.appendChild(tr);
    });

    // Remove buttons
    tbody.querySelectorAll('.cart-remove-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const idx = parseInt(btn.getAttribute('data-idx'));
        cart.splice(idx, 1);
        renderCart();
      });
    });

    updateSummary();

    if (window.VeroHeader) {
      const total = cart.reduce((acc, item) => acc + item.quantity, 0);
      window.VeroHeader.syncCartBadge(total);
    }
  }

  // ── Update Summary ──────────────────────────────────
  function updateSummary() {
    let totalBefore = 0;
    let totalAfter = 0;

    cart.forEach(function (item) {
      totalBefore += item.priceBeforeDiscount;
      totalAfter += item.priceAfterDiscount;
    });

    const discount = totalBefore - totalAfter;

    document.getElementById('total-before').textContent = totalBefore.toLocaleString('en-US') + ' ج.م';

    const rowDiscount = document.getElementById('row-discount');
    if (discount > 0) {
      rowDiscount.hidden = false;
      document.getElementById('total-discount').textContent = '- ' + discount.toLocaleString('en-US') + ' ج.م';
    } else {
      rowDiscount.hidden = true;
    }

    document.getElementById('total-after').textContent = totalAfter.toLocaleString('en-US') + ' ج.م';
    document.getElementById('final-total').textContent = totalAfter.toLocaleString('en-US') + ' ج.م';

    // Enable promo code input if cart has items
    const promoInput = document.getElementById('promo-code');
    const promoBtn = document.getElementById('btn-apply-promo');
    if (cart.length > 0) {
      promoInput.addEventListener('input', function () {
        promoBtn.disabled = promoInput.value.trim().length === 0;
      });
    }
  }

  // ── Promo Code ──────────────────────────────────────
  function initPromo() {
    const promoBtn = document.getElementById('btn-apply-promo');
    const promoInput = document.getElementById('promo-code');
    const promoMsg = document.getElementById('promo-message');

    promoBtn.addEventListener('click', async function () {
      const code = promoInput.value.trim();
      if (!code) return;

      promoBtn.disabled = true;
      promoBtn.textContent = '...';

      try {
        await saveCartToSession();

        const result = await api('POST', '/promo/validate', {
          sessionId: getSessionId(),
          code: code,
        });

        if (result.success) {
          promoMsg.textContent = result.message;
          promoMsg.className = 'promo-message success';

          const rowPromo = document.getElementById('row-promo');
          rowPromo.hidden = false;
          document.getElementById('promo-discount-val').textContent =
            '- ' + result.promo.promoDiscount.toLocaleString('en-US') + ' ج.م';

          document.getElementById('final-total').textContent =
            result.promo.finalTotal.toLocaleString('en-US') + ' ج.م';
        } else {
          promoMsg.textContent = result.message;
          promoMsg.className = 'promo-message error';
        }
      } catch (e) {
        promoMsg.textContent = 'خطأ في الاتصال.';
        promoMsg.className = 'promo-message error';
      }

      promoBtn.disabled = false;
      promoBtn.textContent = 'تطبيق';
    });
  }

  // ── Save Cart to Server ─────────────────────────────
  async function saveCartToSession() {
    const items = cart.map(function (c) {
      return {
        productId: c.productId,
        selectedSize: c.selectedSize,
        quantity: c.quantity,
      };
    });

    const body = {
      sessionId: getSessionId(),
      items: items,
    };

    const addressSelect = document.getElementById('selected-address');
    if (addressSelect) {
      body.addressId = addressSelect.value;
    }

    return api('PUT', '/session/cart', body);
  }

  // ── Proceed to Payment ──────────────────────────────
  function initPaymentButton() {
    const btn = document.getElementById('btn-to-payment');

    btn.addEventListener('click', async function () {
      if (cart.length === 0) return;

      const addressSection = document.querySelector('.address-selection-section');
      const addressSelect = document.getElementById('selected-address');
      
      if (addressSection && !addressSelect) {
        VeroToast.show('error', 'يرجى إضافة عنوان للتوصيل أولاً من صفحة حسابك.');
        return;
      }

      btn.disabled = true;
      btn.querySelector('.btn-text').textContent = 'جاري الحفظ...';

      try {
        const result = await saveCartToSession();

        if (result.success) {
          window.location.href = '/order/payment';
        } else {
          VeroToast.show('error', result.message || 'حدث خطأ أثناء حفظ السلة.');
          btn.disabled = false;
          btn.querySelector('.btn-text').textContent = 'متابعة للدفع';
        }
      } catch (e) {
        VeroToast.show('error', 'خطأ في الاتصال، حاول مرة أخرى.');
        btn.disabled = false;
        btn.querySelector('.btn-text').textContent = 'متابعة للدفع';
      }
    });
  }

  // ── Init ────────────────────────────────────────────
  document.addEventListener('DOMContentLoaded', function () {
    document.addEventListener('error', function (e) {
      if (e.target.tagName === 'IMG' && e.target.hasAttribute('data-fallback')) {
        e.target.style.display = 'none';
        if (e.target.nextElementSibling) {
          e.target.nextElementSibling.style.display = 'flex';
        }
      }
    }, true);

    initFilters();
    loadProducts();
    initPromo();
    initPaymentButton();
  });
})();
