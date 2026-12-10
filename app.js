const instagramProfile = 'https://www.instagram.com/mercannhediyelik?fqnt=MTNiaW5nMWJ1NDV3bg==';
const instagramChat = 'https://ig.me/m/mercannhediyelik';

let products = [];
let productImageCache = new Map();
const PAGE_TRANSITION_KEY = 'mercan-page-transition-start';

function isSiteMediaEvent(event) {
  return event.composedPath().some(node => node instanceof Element && node.matches('img, video'));
}

// Capture before the browser or nested components can handle the media menu.
window.addEventListener('contextmenu', event => {
  if (isSiteMediaEvent(event)) event.preventDefault();
}, true);
window.addEventListener('dragstart', event => {
  if (isSiteMediaEvent(event)) event.preventDefault();
}, true);

function preloadProductImages() {
  products.forEach(product => {
    const image = new Image();
    image.src = product.image;
    productImageCache.set(product.id, image);
  });
}

function createLightbox() {
  if (document.getElementById('product-lightbox')) return;
  const dialog = document.createElement('dialog');
  dialog.id = 'product-lightbox';
  dialog.className = 'lightbox-dialog';
  dialog.setAttribute('aria-modal', 'true');
  dialog.setAttribute('aria-labelledby', 'lightbox-title');
  dialog.innerHTML = `<div class="lightbox-frame">
    <div class="lightbox-toolbar"><span class="lightbox-count" aria-live="polite"></span><button class="lightbox-close" type="button" aria-label="Görseli kapat">×</button></div>
    <div class="lightbox-controls"><button class="lightbox-arrow lightbox-prev" type="button" aria-label="Önceki ürün">‹</button>
    <button class="lightbox-arrow lightbox-next" type="button" aria-label="Sonraki ürün">›</button></div>
    <figure class="lightbox-figure"><img class="lightbox-image" alt=""><figcaption><h2 id="lightbox-title"></h2><p class="lightbox-description"></p><button class="lightbox-buy" type="button" data-order-id="">Satın al • Instagram’dan yazın ↗</button></figcaption></figure>
  </div>`;
  document.body.append(dialog);

  const image = dialog.querySelector('.lightbox-image');
  const title = dialog.querySelector('#lightbox-title');
  const description = dialog.querySelector('.lightbox-description');
  const orderButton = dialog.querySelector('.lightbox-buy');
  const count = dialog.querySelector('.lightbox-count');
  const frame = dialog.querySelector('.lightbox-frame');
  const positionArrows = () => {
    const frameRect = frame.getBoundingClientRect();
    const imageRect = image.getBoundingClientRect();
    if (imageRect.width && imageRect.height) {
      frame.style.setProperty('--lightbox-controls-y', `${imageRect.top + imageRect.height / 2 - frameRect.top}px`);
    }
  };
  image.addEventListener('load', () => requestAnimationFrame(positionArrows));
  window.addEventListener('resize', positionArrows, { passive: true });
  let activeIndex = 0;
  let lastTrigger = null;
  let closeTimer = 0;
  let displayVersion = 0;
  let isOpening = false;
  let touchStartX = null;

  const displayProduct = async index => {
    const version = ++displayVersion;
    activeIndex = (index + products.length) % products.length;
    const product = products[activeIndex];
    const cached = productImageCache.get(product.id);
    try {
      if (cached && typeof cached.decode === 'function') await cached.decode();
      else if (cached && !cached.complete) await new Promise(resolve => { cached.onload = resolve; cached.onerror = resolve; });
    } catch (error) { /* Keep the gallery usable if image decoding is unsupported. */ }
    if (version !== displayVersion) return;
    image.src = product.image;
    image.alt = product.name;
    title.textContent = product.name;
    description.textContent = product.short;
    orderButton.dataset.orderId = product.id;
    orderButton.setAttribute('aria-label', `${product.name} için Instagram’dan satın al`);
    count.textContent = `${String(activeIndex + 1).padStart(2, '0')} / ${String(products.length).padStart(2, '0')}`;
    requestAnimationFrame(positionArrows);
  };

  const closeLightbox = () => {
    if (!dialog.open || closeTimer) return;
    dialog.classList.remove('is-open');
    closeTimer = window.setTimeout(() => {
      if (dialog.open) dialog.close();
      closeTimer = 0;
    }, 240);
  };

  const openLightbox = async (index, trigger) => {
    if (dialog.open || isOpening) return;
    isOpening = true;
    lastTrigger = trigger;
    await displayProduct(index);
    dialog.showModal();
    requestAnimationFrame(() => {
      positionArrows();
      dialog.classList.add('is-open');
    });
    isOpening = false;
  };

  dialog.querySelector('.lightbox-close').addEventListener('click', closeLightbox);
  dialog.querySelector('.lightbox-prev').addEventListener('click', () => displayProduct(activeIndex - 1));
  dialog.querySelector('.lightbox-next').addEventListener('click', () => displayProduct(activeIndex + 1));
  dialog.addEventListener('click', event => { if (event.target === dialog) closeLightbox(); });
  dialog.addEventListener('cancel', event => { event.preventDefault(); closeLightbox(); });
  dialog.addEventListener('close', () => {
    dialog.classList.remove('is-open');
    window.clearTimeout(closeTimer);
    closeTimer = 0;
    requestAnimationFrame(() => lastTrigger?.focus({ preventScroll: true }));
  });
  dialog.addEventListener('keydown', event => {
    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
      event.preventDefault();
      event.stopPropagation();
      displayProduct(activeIndex + (event.key === 'ArrowRight' ? 1 : -1));
    }
  });
  image.addEventListener('touchstart', event => { touchStartX = event.changedTouches[0]?.clientX ?? null; }, { passive: true });
  image.addEventListener('touchend', event => {
    if (touchStartX === null) return;
    const delta = event.changedTouches[0].clientX - touchStartX;
    if (Math.abs(delta) > 45) displayProduct(activeIndex + (delta < 0 ? 1 : -1));
    touchStartX = null;
  }, { passive: true });

  document.addEventListener('click', event => {
    const trigger = event.target.closest('[data-lightbox-id]');
    if (!trigger) return;
    const index = products.findIndex(product => product.id === trigger.dataset.lightboxId);
    if (index < 0) return;
    event.preventDefault();
    openLightbox(index, trigger);
  });
  document.addEventListener('keydown', event => {
    const trigger = event.target.closest?.('.detail-image[data-lightbox-id]');
    if (!trigger || (event.key !== 'Enter' && event.key !== ' ')) return;
    event.preventDefault();
    const index = products.findIndex(product => product.id === trigger.dataset.lightboxId);
    if (index >= 0) openLightbox(index, trigger);
  });
}

function productCard(product) {
  return `<article class="product-card reveal" data-category="${product.category}">
    <a class="product-photo" data-lightbox-id="${product.id}" href="urun.html?id=${encodeURIComponent(product.id)}"><img loading="lazy" src="${product.image}" alt="${product.name}"></a><span class="product-tag">${product.tag}</span>
    <div class="product-info"><div><h3><a href="urun.html?id=${encodeURIComponent(product.id)}">${product.name}</a></h3><p>${product.short}</p></div><span class="product-price">Fiyat için<br>DM</span></div>
    <div class="product-bottom"><a class="product-details-link" href="urun.html?id=${encodeURIComponent(product.id)}">Detayları gör ↗</a><button class="product-buy" type="button" data-order-id="${product.id}">Satın al ↗</button></div>
  </article>`;
}

function observeReveals() {
  const items = document.querySelectorAll('.reveal');
  if (!('IntersectionObserver' in window)) { items.forEach(item => item.classList.add('is-visible')); return; }
  const observer = new IntersectionObserver(entries => entries.forEach(entry => {
    if (entry.isIntersecting) { entry.target.classList.add('is-visible'); observer.unobserve(entry.target); }
  }), { threshold: 0.08 });
  items.forEach(item => observer.observe(item));
}

function showToast(message, title = 'Mercan’dan küçük bir not') {
  const toast = document.createElement('div');
  toast.className = 'instagram-toast';
  toast.innerHTML = `<strong>${title}</strong>${message}`;
  document.body.append(toast);
  setTimeout(() => toast.remove(), 5000);
}

function bindInstagramButtons() {
  document.querySelectorAll('[data-order-id]').forEach(button => button.addEventListener('click', async () => {
    const product = products.find(item => item.id === button.dataset.orderId);
    if (!product) return;
    const chat = window.open(instagramChat, '_blank', 'noopener');
    const message = `Merhaba Mercan, “${product.name}” ürününüzle ilgileniyorum.\nFiyat ve sipariş detayları hakkında bilgi verebilir misiniz? Şimdiden teşekkür ederim.`;
    try {
      await navigator.clipboard.writeText(message);
      showToast('Kibar sipariş mesajı kopyalandı. Instagram sohbetinde yapıştırıp gönderebilirsiniz.', 'Instagram mesajı hazır');
    } catch (error) {
      showToast('Instagram sohbeti açıldı. Mesajı otomatik kopyalamak için siteyi HTTPS üzerinden açın.', 'Instagram’a geçiliyor');
    }
    if (!chat) showToast('Tarayıcı yeni sekmeyi engelledi. Instagram bağlantısını açmak için düğmeye yeniden basın.', 'Instagram açılamadı');
  }));
}

function renderCatalog() {
  const grid = document.getElementById('catalog-products');
  if (!grid) return;
  grid.innerHTML = products.map(productCard).join('');
  grid.setAttribute('aria-busy', 'false');
  document.querySelectorAll('[data-filter]').forEach(button => button.addEventListener('click', () => {
    document.querySelectorAll('[data-filter]').forEach(item => item.classList.remove('active'));
    button.classList.add('active');
    document.querySelectorAll('#catalog-products .product-card').forEach(card => {
      card.hidden = button.dataset.filter !== 'Tümü' && card.dataset.category !== button.dataset.filter;
    });
  }));
  observeReveals();
}

function renderFeatured(exceptId = '') {
  const grid = document.getElementById('featured-products');
  if (!grid) return;
  grid.innerHTML = products.filter(product => product.id !== exceptId).slice(0, 4).map(productCard).join('');
  grid.setAttribute('aria-busy', 'false');
  observeReveals();
}

function renderProduct() {
  const holder = document.getElementById('product-detail');
  if (!holder) return;
  const product = products.find(item => item.id === new URLSearchParams(location.search).get('id'));
  if (!product) {
    holder.innerHTML = `<div class="detail-copy"><span class="eyebrow">✳ MERCAN KOLEKSİYONU</span><h1>Bu hediye artık<br><em>burada değil.</em></h1><p>Aradığınız güzel düşünce koleksiyonumuzun başka bir köşesinde olabilir.</p><a class="button button-dark" href="koleksiyonlar.html">Tüm hediyelere göz at ↗</a></div>`;
    holder.setAttribute('aria-busy', 'false');
    return;
  }
  document.title = `${product.name} — Mercan`;
  const description = `${product.name} — ${product.short}. Mercan koleksiyonunu keşfedin.`;
  document.querySelector('meta[name="description"]')?.setAttribute('content', description);
  document.querySelector('meta[property="og:title"]')?.setAttribute('content', document.title);
  document.querySelector('meta[property="og:description"]')?.setAttribute('content', description);
  document.querySelector('meta[property="og:image"]')?.setAttribute('content', new URL(product.image, location.href).href);
  document.querySelector('meta[name="twitter:title"]')?.setAttribute('content', document.title);
  document.querySelector('meta[name="twitter:description"]')?.setAttribute('content', description);
  document.querySelector('meta[name="twitter:image"]')?.setAttribute('content', new URL(product.image, location.href).href);
  holder.innerHTML = `<div class="detail-image" data-lightbox-id="${product.id}" tabindex="0" role="button" aria-label="${product.name} görselini büyüt"><img src="${product.image}" alt="${product.name}"><span class="product-tag">${product.tag}</span></div>
    <div class="detail-copy"><h1>${product.name}</h1><div class="detail-price">Fiyat bilgisi için Instagram’dan yazın</div><p>${product.description}</p>
    <div class="detail-meta">${product.short}. Kişiselleştirme, stok ve sipariş ayrıntıları için bize Instagram’dan ulaşın.</div>
    <button class="button button-dark" type="button" data-order-id="${product.id}">Satın al • Instagram’dan yazın <span>↗</span></button>
    <small class="detail-small">Ürün adı ve bağlantısı kopyalanır; Instagram sohbetinde yapıştırıp gönderebilirsiniz.</small><a class="detail-back" href="koleksiyonlar.html">← Koleksiyona dön</a></div>`;
  holder.setAttribute('aria-busy', 'false');
  renderFeatured(product.id);
}

function bindProductSearch() {
  const input = document.getElementById('product-search-input');
  const listbox = document.getElementById('product-suggestions');
  const emptyState = document.getElementById('product-search-empty');
  const clearButton = document.querySelector('.search-clear');
  const searchButton = document.querySelector('.search-submit');
  if (!input || !listbox || !emptyState) return;
  let matches = [];
  let activeIndex = -1;

  const close = () => {
    activeIndex = -1;
    input.setAttribute('aria-expanded', 'false');
    input.removeAttribute('aria-activedescendant');
    listbox.hidden = true;
    emptyState.hidden = true;
  };

  const choose = product => {
    if (!product) return;
    input.value = product.name;
    close();
    navigateSoftly(new URL(`urun.html?id=${encodeURIComponent(product.id)}`, location.href).href);
  };

  const setActive = index => {
    if (!matches.length) return;
    activeIndex = (index + matches.length) % matches.length;
    const options = [...listbox.querySelectorAll('[role="option"]')];
    options.forEach((option, optionIndex) => {
      const selected = optionIndex === activeIndex;
      option.setAttribute('aria-selected', String(selected));
      option.classList.toggle('is-active', selected);
      if (selected) {
        input.setAttribute('aria-activedescendant', option.id);
        option.scrollIntoView({ block: 'nearest' });
      }
    });
  };

  const update = () => {
    const query = input.value.trim().toLocaleLowerCase('tr');
    activeIndex = -1;
    input.removeAttribute('aria-activedescendant');
    clearButton.hidden = !input.value;
    if (!query) { matches = []; close(); return; }
    matches = products.filter(product => `${product.name} ${product.category} ${product.short}`.toLocaleLowerCase('tr').includes(query));
    if (!matches.length) {
      listbox.hidden = true;
      emptyState.hidden = false;
      emptyState.textContent = 'Bu aramayla eşleşen hediye bulunamadı.';
      input.setAttribute('aria-expanded', 'false');
      return;
    }
    listbox.innerHTML = matches.map(product => `<div class="search-option" id="search-option-${product.id}" role="option" aria-selected="false" data-product-id="${product.id}"><span><strong>${product.name}</strong><small>${product.category}</small></span><span class="search-check" aria-hidden="true">✓</span></div>`).join('');
    listbox.hidden = false;
    emptyState.hidden = true;
    input.setAttribute('aria-expanded', 'true');
    setActive(0);
  };

  input.addEventListener('input', update);
  input.addEventListener('keydown', event => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      if (!matches.length) update();
      if (matches.length) {
        event.preventDefault();
        setActive(activeIndex + (event.key === 'ArrowDown' ? 1 : -1));
      }
    } else if (event.key === 'Enter') {
      event.preventDefault();
      if (matches.length) choose(matches[activeIndex < 0 ? 0 : activeIndex]);
    } else if (event.key === 'Escape') {
      if (input.getAttribute('aria-expanded') === 'true' || !emptyState.hidden) {
        event.preventDefault();
        close();
      }
    }
  });
  listbox.addEventListener('pointermove', event => {
    const option = event.target.closest('[role="option"]');
    if (option) setActive(matches.findIndex(product => product.id === option.dataset.productId));
  });
  listbox.addEventListener('pointerdown', event => {
    const option = event.target.closest('[role="option"]');
    if (!option) return;
    event.preventDefault();
    choose(matches.find(product => product.id === option.dataset.productId));
  });
  clearButton.addEventListener('click', () => { input.value = ''; update(); input.focus(); });
  searchButton.addEventListener('click', () => choose(matches[activeIndex < 0 ? 0 : activeIndex]));
  document.addEventListener('pointerdown', event => {
    if (!event.target.closest('.site-search')) close();
  });
}

function bindContactForm() {
  const form = document.getElementById('contact-form');
  if (!form) return;
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const data = new FormData(form);
    const chat = window.open(instagramChat, '_blank', 'noopener');
    const message = `Merhaba Mercan!\n\n${data.get('message')}\n\n${data.get('name')} · ${data.get('email')}`;
    try {
      await navigator.clipboard.writeText(message);
      showToast('Mesajınız kopyalandı. Instagram sohbetinde yapıştırıp gönderebilirsiniz.', 'Instagram mesajı hazır');
    } catch (error) {
      showToast('Mesajı kopyalamak için siteyi HTTPS üzerinden açın.', 'Instagram’a geçiliyor');
    }
    if (!chat) showToast('Tarayıcı yeni sekmeyi engelledi. Instagram bağlantısını açmak için yeniden gönderin.', 'Instagram açılamadı');
  });
}

function bindCatalogScrollFade() {
  const list = document.getElementById('catalog-scroll');
  if (!list) return;
  const update = () => {
    const maxScroll = list.scrollHeight - list.clientHeight;
    if (maxScroll <= 2) {
      list.classList.remove('has-overflow');
      list.style.removeProperty('--mask-top');
      list.style.removeProperty('--mask-bottom');
      return;
    }
    list.classList.add('has-overflow');
    list.style.setProperty('--mask-top', list.scrollTop <= 1 ? '#000' : 'transparent');
    list.style.setProperty('--mask-bottom', maxScroll - list.scrollTop <= 1 ? '#000' : 'transparent');
  };
  list.addEventListener('scroll', update, { passive: true });
  window.addEventListener('resize', update, { passive: true });
  requestAnimationFrame(update);
}

function initThemeToggle() {
  const header = document.querySelector('.site-header');
  if (!header || document.getElementById('theme-toggle')) return;
  const control = document.createElement('label');
  control.className = 'theme-switch';
  control.id = 'theme-toggle';
  control.innerHTML = `<input type="checkbox" role="switch" aria-label="Koyu görünüm"><span class="theme-track" aria-hidden="true"><span class="theme-side theme-light"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"/></svg></span><span class="theme-side theme-dark"><svg viewBox="0 0 24 24"><path d="M20.2 15.6A8.5 8.5 0 0 1 8.4 3.8 8.5 8.5 0 1 0 20.2 15.6Z"/></svg></span><span class="theme-thumb"><svg class="theme-sun" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"/></svg><svg class="theme-moon" viewBox="0 0 24 24"><path d="M20.2 15.6A8.5 8.5 0 0 1 8.4 3.8 8.5 8.5 0 1 0 20.2 15.6Z"/></svg></span></span>`;
  header.append(control);
  const input = control.querySelector('input');
  let saved = null;
  try { saved = localStorage.getItem('mercan-theme'); } catch (error) { /* Private browsing may block storage. */ }
  const dark = saved ? saved === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches;
  const apply = value => {
    document.body.classList.toggle('dark-mode', value);
    input.checked = value;
    input.setAttribute('aria-checked', String(value));
    try { localStorage.setItem('mercan-theme', value ? 'dark' : 'light'); } catch (error) { /* Theme still works for this page view. */ }
  };
  apply(dark);
  input.addEventListener('change', () => apply(input.checked));
}

function bindHideOnScrollHeader() {
  const header = document.querySelector('.site-header');
  if (!header) return;
  let pending = false;
  const update = () => {
    const threshold = 48;
    const hiddenBy = header.classList.contains('menu-open') ? 0 : Math.max(0, Math.min(header.offsetHeight, window.scrollY - threshold));
    header.style.setProperty('--header-hide-offset', `${hiddenBy}px`);
  };
  update();
  window.addEventListener('pageshow', update);
  window.addEventListener('scroll', () => {
    if (pending) return;
    pending = true;
    requestAnimationFrame(() => {
      update();
      pending = false;
    });
  }, { passive: true });
}

function navigateSoftly(href) {
  try { sessionStorage.setItem(PAGE_TRANSITION_KEY, String(Date.now())); } catch {}
  document.documentElement.classList.add('merc-page-leaving');
  const delay = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 240;
  window.setTimeout(() => { location.href = href; }, delay);
}

function bindPageTransitions() {
  const finishPageTransition = () => {
    const root = document.documentElement;
    root.classList.remove('merc-page-leaving');
    let startedAt = 0;
    try {
      startedAt = Number(sessionStorage.getItem(PAGE_TRANSITION_KEY));
      sessionStorage.removeItem(PAGE_TRANSITION_KEY);
    } catch {}
    if (!startedAt || Date.now() - startedAt > 2000 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    root.classList.add('merc-page-entering');
    requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove('merc-page-entering')));
  };
  window.addEventListener('pageshow', finishPageTransition);
  if (document.readyState === 'complete') finishPageTransition();
  document.addEventListener('click', event => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest('a[href]');
    if (!link || link.target === '_blank' || link.hasAttribute('download')) return;
    const destination = new URL(link.href, location.href);
    if (destination.origin !== location.origin) return;
    if (destination.pathname === location.pathname && destination.search === location.search) return;
    event.preventDefault();
    navigateSoftly(destination.href);
  });
}

function bindStackingCards() {
  const cards = [...document.querySelectorAll('.stacked-values .value-card')];
  if (!cards.length || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const baseTop = 112;
  const step = 15;
  cards.forEach((card, index) => {
    card.style.setProperty('--stack-index', index);
    card.style.setProperty('--stack-top', `${baseTop + index * step}px`);
    card.style.zIndex = String(10 + index);
  });
  let pending = false;
  const update = () => {
    cards.slice(0, -1).forEach((card, index) => {
      const nextCard = cards[index + 1];
      const nextTop = baseTop + (index + 1) * step;
      const distance = nextCard.getBoundingClientRect().top;
      const progress = Math.max(0, Math.min(1, (nextTop + 120 - distance) / 120));
      card.style.setProperty('--stack-scale', String(1 - progress * 0.035));
    });
    pending = false;
  };
  const onScroll = () => {
    if (pending) return;
    pending = true;
    requestAnimationFrame(update);
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll, { passive: true });
  update();
}

function init() {
  initThemeToggle();
  bindPageTransitions();
  const toggle = document.querySelector('.menu-toggle');
  const nav = document.querySelector('.nav');
  const header = document.querySelector('.site-header');
  toggle?.addEventListener('click', () => {
    const isOpen = nav.classList.toggle('open');
    header.classList.toggle('menu-open', isOpen);
    toggle.setAttribute('aria-expanded', String(isOpen));
    toggle.setAttribute('aria-label', isOpen ? 'Menüyü kapat' : 'Menüyü aç');
  });
  fetch('./products.json', { cache: 'no-cache' })
    .then(response => { if (!response.ok) throw new Error('Ürün kataloğu yüklenemedi'); return response.json(); })
    .then(catalog => {
      products = catalog;
      renderFeatured();
      renderCatalog();
      renderProduct();
      preloadProductImages();
      createLightbox();
      bindProductSearch();
      bindContactForm();
      bindInstagramButtons();
      bindCatalogScrollFade();
      bindHideOnScrollHeader();
      bindStackingCards();
      if ('IntersectionObserver' in window && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) document.body.classList.add('reveal-enabled');
      observeReveals();
    })
    .catch(() => document.querySelectorAll('[data-skeleton-region][aria-busy="true"]').forEach(region => {
      region.setAttribute('aria-busy', 'false');
      region.innerHTML = '<p class="loading-error" role="status">Hediyeler şu an yüklenemedi. Lütfen sayfayı yenileyin.</p>';
    }));
}

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).catch(() => {}), { once: true });
}

document.addEventListener('DOMContentLoaded', init);
