function resolveGasApiUrl() {
  try {
    const params = new URLSearchParams(window.location.search);
    const apiParam = (params.get('api') || '').trim();
    if (apiParam && apiParam.indexOf('/exec') !== -1 && apiParam.indexOf('https://') === 0) {
      localStorage.setItem('kb_custom_api_url', apiParam);
      return apiParam;
    }
    const tg = window.Telegram && window.Telegram.WebApp;
    const startParam = tg && tg.initDataUnsafe && tg.initDataUnsafe.start_param ? String(tg.initDataUnsafe.start_param).trim() : '';
    if (startParam && startParam.indexOf('api_') === 0) {
      const decoded = atob(startParam.slice(4));
      if (decoded && decoded.indexOf('/exec') !== -1) {
        localStorage.setItem('kb_custom_api_url', decoded);
        return decoded;
      }
    }
  } catch (e) {}
  return localStorage.getItem('kb_custom_api_url') || '';
}

let GAS_API_URL = resolveGasApiUrl();
let appData = {
  rateCny: 0.48, rateUsd: 3.25, feePct: 0.1, minFee: 5, tariff: 5.5,
  unreadCount: 0, brandTitle: 'Карманный байер', brandSub: 'Китай → Минск',
  profile: { footCm: '', heightCm: '', weightKg: '', addrFio: '', addrPhone: '', addrCity: '', addrBranch: '', wishlist: [], avatarUrl: '' },
  archivedOrders: [], issuedTotalByn: 0
};
let chatId = '';
let username = '';
let firstName = 'Клиент';
let rawInitData = '';
let isSyncing = false;
let expandedCards = {};
let autoRefreshTimer = null;
let headerAnimTimer = null;
let headerAnimIdx = 0;
let cartItems = [];
let lastAnimatedTotal = 0;
let activeBatchFilter = null;
let initDataRetryCount = 0;

function hideInitialLoader() {
  const overlay = document.getElementById('initialLoadingOverlay');
  if (!overlay || overlay.dataset.hidden === '1') return;
  overlay.dataset.hidden = '1';
  overlay.style.opacity = '0';
  overlay.style.pointerEvents = 'none';
  setTimeout(function() {
    if (overlay && overlay.parentNode) {
      overlay.style.display = 'none';
    }
  }, 300);
}

function refreshTelegramIdentity() {
  try {
    const tg = (window.Telegram && window.Telegram.WebApp) ? window.Telegram.WebApp : null;
    if (!tg) return;
    if (tg.initData) rawInitData = tg.initData;
    const user = (tg.initDataUnsafe && tg.initDataUnsafe.user) ? tg.initDataUnsafe.user : {};
    if (user.id) chatId = String(user.id);
    if (user.username) username = '@' + user.username;
    if (user.first_name) firstName = user.first_name;
  } catch (e) {}
}

function getClientTierShortLabel(issuedByn) {
  const issued = Number(issuedByn) || 0;
  if (issued >= 1500) return '👑 VIP';
  if (issued >= 500) return '🥈 Постоянный';
  return '🥉 Старт';
}

function applyBranding(title, sub, fullName, issuedByn) {
  const cleanTitle = String(title || '').trim() || 'Карманный байер';
  const cleanSub = String(sub || '').trim() || 'Китай → Минск';
  document.title = cleanTitle;
  const tEl = document.getElementById('headerBrandTitle');
  const sEl = document.getElementById('headerBrandSub');
  const cEl = document.getElementById('headerClientBadge');
  const wEl = document.getElementById('walletBrandLabel');
  if (tEl) tEl.innerText = cleanTitle;
  if (sEl) sEl.innerText = cleanSub;

  const clientName = String(fullName || '').trim();
  if (cEl) {
    if (clientName) {
      const tierLbl = getClientTierShortLabel(issuedByn);
      cEl.innerText = clientName + ' • ' + tierLbl;
      cEl.style.display = 'block';
    } else {
      cEl.style.display = 'none';
    }
  }
  if (wEl) wEl.innerText = cleanTitle.toUpperCase() + ' • PAY';
}

function resetOrderFormFields() {
  const ids = ['itemTitleInput', 'itemLinkInput', 'itemSizeInput', 'itemCommentInput', 'cnyInput', 'weightInput'];
  ids.forEach(function(id) {
    const el = document.getElementById(id);
    if (el) el.value = '';
  });
  const qtyEl = document.getElementById('itemQtyInput');
  if (qtyEl) qtyEl.value = '1';
  const badgeEl = document.getElementById('detectedPlatformBadge');
  if (badgeEl) badgeEl.innerHTML = '';

  lastAnimatedTotal = 0;
  const sumBox = document.getElementById('calcSummaryBox');
  if (sumBox) sumBox.classList.remove('has-value');
  const resBuy = document.getElementById('resBuyout');
  if (resBuy) resBuy.innerText = '0.00 BYN';
  const resDel = document.getElementById('resDelivery');
  if (resDel) resDel.innerText = 'по взвешиванию';
  const resTot = document.getElementById('resTotal');
  if (resTot) resTot.innerText = '0.00 BYN';
  const resQty = document.getElementById('resQtyLabel');
  if (resQty) resQty.innerText = '1';
  const noteEl = document.getElementById('resTotalNote');
  if (noteEl) {
    noteEl.style.display = 'none';
    noteEl.innerHTML = '';
  }
}

function saveManualApiUrl() {
  haptic('medium');
  const inp = document.getElementById('setupApiUrlInput');
  const val = inp ? inp.value.trim() : '';
  if (!val || val.indexOf('https://') !== 0 || val.indexOf('/exec') === -1) {
    showNotice('Введите корректную ссылку развертывания Google Apps Script (начинается с https:// и заканчивается на /exec).');
    return;
  }
  localStorage.setItem('kb_custom_api_url', val);
  GAS_API_URL = val;
  document.getElementById('setupScreen').style.display = 'none';
  syncData(false);
}

function openBotChat() {
  haptic('light');
  const botU = appData && appData.botUsername ? String(appData.botUsername).replace(/^@/, '') : '';
  const url = botU ? ['https:', '', 't.me', botU].join('/') : ['https:', '', 't.me'].join('/');
  const tg = window.Telegram && window.Telegram.WebApp;
  if (tg && tg.openTelegramLink) {
    tg.openTelegramLink(url);
  } else {
    window.open(url, '_blank');
  }
}

function getAnimatedSvgHtml(sceneIndex, isHeaderSmall) {
  const cls = isHeaderSmall ? 'width="38" height="32"' : 'class="loader-svg"';
  const idx = sceneIndex % 4;

  if (idx === 0) {
    return '<svg ' + cls + ' viewBox="0 0 160 100" fill="none">' +
      '<line class="ground-dash" x1="16" y1="88" x2="144" y2="88" stroke="var(--brand)" stroke-width="3" stroke-linecap="round"/>' +
      '<line class="speed-line-1" x1="14" y1="34" x2="34" y2="34" stroke="var(--brand)" stroke-width="2.5" stroke-linecap="round"/>' +
      '<line class="speed-line-2" x1="10" y1="50" x2="28" y2="50" stroke="var(--text-sec)" stroke-width="2.5" stroke-linecap="round"/>' +
      '<path class="leg-back" d="M52 58 L38 72 L28 70" stroke="var(--text)" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<path class="leg-front" d="M52 58 L66 74 L58 86" stroke="var(--text)" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<g class="runner-body">' +
        '<path d="M52 58 L56 36" stroke="var(--text)" stroke-width="6.5" stroke-linecap="round"/>' +
        '<circle cx="58" cy="23" r="8.5" fill="var(--text)"/>' +
        '<path d="M51 18 Q59 12 67 18 L73 19" stroke="var(--brand)" stroke-width="3.5" stroke-linecap="round"/>' +
        '<path d="M55 41 L68 48 L76 45" stroke="var(--text)" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>' +
      '</g>' +
      '<g class="boxes-stack">' +
        '<rect x="68" y="42" width="28" height="19" rx="3" fill="#e69500" stroke="var(--text)" stroke-width="2"/>' +
        '<line x1="82" y1="42" x2="82" y2="61" stroke="#ffffff" stroke-width="2.5" opacity="0.8"/>' +
        '<rect x="70" y="25" width="24" height="17" rx="3" fill="var(--brand)" stroke="var(--text)" stroke-width="2"/>' +
        '<line x1="82" y1="25" x2="82" y2="42" stroke="#ffffff" stroke-width="2.5" opacity="0.8"/>' +
        '<g class="box-top-shake">' +
          '<rect x="73" y="11" width="19" height="14" rx="2.5" fill="#ff7a45" stroke="var(--text)" stroke-width="2"/>' +
        '</g>' +
      '</g>' +
    '</svg>';
  }

  if (idx === 1) {
    return '<svg ' + cls + ' viewBox="0 0 160 100" fill="none">' +
      '<path class="cloud-drift-1" d="M26 30 H52 M32 24 H46" stroke="var(--text-sec)" stroke-width="3.5" stroke-linecap="round" opacity="0.5"/>' +
      '<path class="cloud-drift-2" d="M104 72 H136 M112 66 H128" stroke="var(--brand)" stroke-width="3.5" stroke-linecap="round" opacity="0.6"/>' +
      '<g class="plane-float">' +
        '<path d="M32 52 L116 42 C128 41 136 46 136 52 C136 58 126 62 112 62 L44 62 L32 52 Z" fill="var(--text)"/>' +
        '<path d="M34 54 L24 36 L38 36 L48 52 Z" fill="var(--brand)"/>' +
        '<path d="M72 52 L56 76 L72 76 L92 52 Z" fill="var(--brand)"/>' +
        '<circle cx="114" cy="50" r="3" fill="var(--bg)"/>' +
        '<circle cx="102" cy="50" r="3" fill="var(--bg)"/>' +
        '<circle cx="90" cy="50" r="3" fill="var(--bg)"/>' +
      '</g>' +
    '</svg>';
  }

  if (idx === 2) {
    return '<svg ' + cls + ' viewBox="0 0 160 100" fill="none">' +
      '<circle class="radar-ring" cx="80" cy="50" r="28" stroke="var(--brand)" stroke-width="3"/>' +
      '<g class="coin-bounce">' +
        '<circle cx="80" cy="50" r="26" fill="var(--brand)" stroke="var(--text)" stroke-width="3"/>' +
        '<circle cx="80" cy="50" r="20" stroke="#ffffff" stroke-width="1.8" stroke-dasharray="4 3" opacity="0.8"/>' +
        '<path d="M71 38 L80 50 L89 38 M80 50 V64 M72 53 H88 M72 59 H88" stroke="#ffffff" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>' +
      '</g>' +
    '</svg>';
  }

  return '<svg ' + cls + ' viewBox="0 0 160 100" fill="none">' +
    '<g class="bag-sway">' +
      '<path d="M64 34 C64 20 96 20 96 34" stroke="var(--text)" stroke-width="4" stroke-linecap="round"/>' +
      '<rect x="50" y="34" width="60" height="48" rx="10" fill="var(--brand)" stroke="var(--text)" stroke-width="3"/>' +
      '<path d="M68 58 L77 67 L94 49" stroke="#ffffff" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>' +
    '</g>' +
  '</svg>';
}

function cycleHeaderIcon(isManualClick) {
  const el = document.getElementById('brandAnimIcon');
  if (!el) return;
  if (isManualClick) haptic('light');
  el.classList.add('switching');
  setTimeout(function() {
    el.innerHTML = getAnimatedSvgHtml(headerAnimIdx, true);
    headerAnimIdx = (headerAnimIdx + 1) % 4;
    el.classList.remove('switching');
  }, 180);
}

function renderTransparentLoaderHtml(title, sub) {
  const rnd = Math.floor(Math.random() * 4);
  return '<div class="transparent-loader">' +
    getAnimatedSvgHtml(rnd, false) +
    '<div class="loader-title">' + (title || 'Загружаем данные...') + '</div>' +
    '<div class="loader-sub">' + (sub || 'Синхронизация с таблицей байера') + '</div>' +
  '</div>';
}

function applyTheme(mode) {
  const isDark = (mode === 'dark');
  document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light');
  const btn = document.getElementById('themeToggleBtn');
  if (btn) btn.innerText = isDark ? '🌙' : '☀️';

  const initOverlay = document.getElementById('initialLoadingOverlay');
  if (initOverlay) {
    initOverlay.style.background = isDark ? 'rgba(13,15,18,0.80)' : 'rgba(246,247,249,0.78)';
  }

  try {
    const tg = window.Telegram && window.Telegram.WebApp;
    if (tg) {
      const bgHex = isDark ? '#0d0f12' : '#f6f7f9';
      if (tg.setHeaderColor) tg.setHeaderColor(bgHex);
      if (tg.setBackgroundColor) tg.setBackgroundColor(bgHex);
    }
  } catch (e) {}
}

function initTheme() {
  const saved = localStorage.getItem('kb_theme_override');
  if (saved === 'dark' || saved === 'light') {
    applyTheme(saved);
    return;
  }
  const tg = window.Telegram && window.Telegram.WebApp;
  if (tg && tg.colorScheme) {
    applyTheme(tg.colorScheme);
  } else if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
    applyTheme('dark');
  } else {
    applyTheme('light');
  }
}

function toggleThemeManual() {
  haptic('light');
  const cur = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
  const next = cur === 'dark' ? 'light' : 'dark';
  localStorage.setItem('kb_theme_override', next);
  applyTheme(next);
}

function haptic(type) {
  try {
    const hf = window.Telegram && window.Telegram.WebApp && window.Telegram.WebApp.HapticFeedback;
    if (!hf) return;
    if (type === 'light') hf.impactOccurred('light');
    else if (type === 'medium') hf.impactOccurred('medium');
    else if (type === 'success') hf.notificationOccurred('success');
  } catch (e) {}
}

function animateTotalValue(targetVal) {
  const el = document.getElementById('resTotal');
  if (!el) return;
  const startVal = lastAnimatedTotal;
  lastAnimatedTotal = targetVal;
  if (Math.abs(targetVal - startVal) < 0.05) {
    el.innerText = targetVal.toFixed(2) + ' BYN';
    return;
  }
  const duration = 220;
  const startTime = performance.now();
  function step(now) {
    const p = Math.min(1, (now - startTime) / duration);
    const cur = startVal + (targetVal - startVal) * (1 - Math.pow(1 - p, 3));
    el.innerText = cur.toFixed(2) + ' BYN';
    if (p < 1) requestAnimationFrame(step);
  }
  requestAnimationFrame(step);
}

function openPoizonGuide() {
  haptic('light');
  document.getElementById('guideModal').classList.add('open');
}

function closePoizonGuide() {
  document.getElementById('guideModal').classList.remove('open');
}

function detectPlatform(urlStr) {
  const s = String(urlStr || '').toLowerCase();
  if (!s) return null;
  if (s.includes('dewu') || s.includes('poizon') || s.includes('dw4.co')) return { name: 'Poizon', cls: 'plat-poizon' };
  if (s.includes('1688.com') || s.includes('qr.1688')) return { name: '1688', cls: 'plat-1688' };
  if (s.includes('taobao') || s.includes('tmall') || s.includes('tb.cn')) return { name: 'Taobao', cls: 'plat-taobao' };
  if (s.includes('pinduoduo') || s.includes('yangkeduo')) return { name: 'Pinduoduo', cls: 'plat-pdd' };
  return { name: 'Другое', cls: 'plat-other' };
}

function onLinkInput() {
  const val = document.getElementById('itemLinkInput').value.trim();
  const badgeBox = document.getElementById('detectedPlatformBadge');
  const plat = detectPlatform(val);
  badgeBox.innerHTML = plat ? ('<span class="plat-badge ' + plat.cls + '">' + plat.name + '</span>') : '';
}

function calculateItemCost(cny, weight, qty) {
  const q = Math.max(1, parseInt(qty, 10) || 1);
  if (cny <= 0) return { buyoutOne: 0, delivOne: 0, totalAll: 0, qty: q };
  const clientPrice = Math.ceil((cny * appData.rateCny) * 10) / 10;
  const fee = Math.max(clientPrice * appData.feePct, appData.minFee);
  const buyoutOne = clientPrice + fee;
  const delivOne = weight > 0 ? (Math.ceil((weight * appData.tariff * appData.rateUsd) * 10) / 10) : 0;
  const totalAll = (buyoutOne + delivOne) * q;
  return { buyoutOne: buyoutOne, delivOne: delivOne, totalAll: totalAll, qty: q };
}

function recalc() {
  const cny = parseFloat(document.getElementById('cnyInput').value) || 0;
  const w = parseFloat(document.getElementById('weightInput').value) || 0;
  const qty = parseInt(document.getElementById('itemQtyInput').value, 10) || 1;
  const sumBox = document.getElementById('calcSummaryBox');
  const noteEl = document.getElementById('resTotalNote');
  document.getElementById('resQtyLabel').innerText = Math.max(1, qty);

  if (cny <= 0) {
    if (sumBox) sumBox.classList.remove('has-value');
    document.getElementById('resBuyout').innerText = '0.00 BYN';
    document.getElementById('resDelivery').innerText = 'по взвешиванию';
    if (noteEl) {
      noteEl.style.display = 'none';
      noteEl.innerHTML = '';
    }
    animateTotalValue(0);
    return;
  }

  if (sumBox) sumBox.classList.add('has-value');
  const calc = calculateItemCost(cny, w, qty);
  document.getElementById('resBuyout').innerText = calc.buyoutOne.toFixed(2) + ' BYN';
  document.getElementById('resDelivery').innerText = w > 0 ? ('~' + calc.delivOne.toFixed(2) + ' BYN') : 'по взвешиванию';
  animateTotalValue(calc.totalAll);

  if (noteEl) {
    noteEl.style.display = 'block';
    if (w <= 0) {
      noteEl.innerHTML = '<span style="color:var(--warn); font-weight:600;">⚠️ Цена указана только за выкуп товара без доставки</span> — доставка оплачивается отдельно после взвешивания и увеличит итоговую стоимость.';
    } else {
      noteEl.innerHTML = '<span style="color:var(--brand); font-weight:600;">ℹ️ Стоимость доставки ориентировочная</span> — рассчитана по указанному весу (' + w.toFixed(2) + ' кг) и будет уточнена после взвешивания посылки на складе.';
    }
  }
}

function copyCalcResult() {
  haptic('medium');
  const cny = parseFloat(document.getElementById('cnyInput').value) || 0;
  if (cny <= 0 && cartItems.length === 0) {
    showNotice('Введите цену в юанях для расчёта!');
    return;
  }
  const brand = appData.brandTitle || 'Карманный байер';
  let text = '';
  if (cartItems.length > 0) {
    let sumByn = 0, sumCny = 0;
    const lines = cartItems.map(function(it, i) {
      sumByn += it.totalByn;
      sumCny += it.cny * it.qty;
      return (i + 1) + '. [' + it.platform + '] ' + it.title + '\n   Ссылка: ' + it.link + '\n   Размер: ' + it.size + ' | Кол-во: ' + it.qty + ' шт. | ' + it.cny + '¥ → ' + it.totalByn.toFixed(2) + ' BYN';
    });
    text = '🧮 Расчёт заказа «' + brand + '»:\n' + lines.join('\n') + '\nИтого: ' + sumCny + '¥ (~' + sumByn.toFixed(2) + ' BYN)';
  } else {
    const title = document.getElementById('itemTitleInput').value.trim() || 'Товар из Китая';
    const w = parseFloat(document.getElementById('weightInput').value) || 0;
    const qty = parseInt(document.getElementById('itemQtyInput').value, 10) || 1;
    const calc = calculateItemCost(cny, w, qty);
    const noteLine = w > 0
      ? 'Доставка: ~' + calc.delivOne.toFixed(2) + ' BYN/шт. (ориентировочно, точнее после взвешивания)'
      : 'Доставка: не включена (увеличит итоговую цену после взвешивания)';
    text = '🧮 Расчёт: ' + title + ' («' + brand + '»)\nЦена: ' + cny + '¥ × ' + calc.qty + ' шт.\nВыкуп с комиссией: ' + calc.buyoutOne.toFixed(2) + ' BYN/шт.\n' + noteLine + '\nИтого: ' + calc.totalAll.toFixed(2) + ' BYN';
  }
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(function() { showNotice('✅ Расчёт скопирован!'); });
  }
}

function addToCart() {
  haptic('medium');
  const title = document.getElementById('itemTitleInput').value.trim();
  const link = document.getElementById('itemLinkInput').value.trim();
  const size = document.getElementById('itemSizeInput').value.trim() || 'Не указан';
  const qty = Math.max(1, parseInt(document.getElementById('itemQtyInput').value, 10) || 1);
  const rawComment = document.getElementById('itemCommentInput').value.trim();
  const cny = parseFloat(document.getElementById('cnyInput').value) || 0;
  const w = parseFloat(document.getElementById('weightInput').value) || 0;

  if (!title && !link) {
    showNotice('Укажите название товара или ссылку!');
    return;
  }

  const autoMetrics = (!rawComment && typeof getClientMetricsSummaryForOrder === 'function')
    ? getClientMetricsSummaryForOrder()
    : '';
  const finalComment = rawComment || autoMetrics;

  const platObj = detectPlatform(link) || { name: 'Другое', cls: 'plat-other' };
  const calc = calculateItemCost(cny, w, qty);

  cartItems.push({
    platform: platObj.name,
    platCls: platObj.cls,
    title: title || 'Товар из Китая',
    link: link,
    size: size,
    qty: qty,
    comment: finalComment,
    cny: cny,
    weight: w,
    totalByn: Number(calc.totalAll.toFixed(2))
  });

  resetOrderFormFields();
  renderCart();
  haptic('success');
}

function removeFromCart(idx) {
  haptic('light');
  cartItems.splice(idx, 1);
  renderCart();
}

function clearCart() {
  haptic('light');
  cartItems = [];
  renderCart();
}

function renderCart() {
  const card = document.getElementById('cartCard');
  if (cartItems.length === 0) {
    card.style.display = 'none';
    return;
  }
  card.style.display = 'block';
  document.getElementById('cartCount').innerText = cartItems.length;

  let totalCny = 0;
  let totalByn = 0;
  let hasAnyWithoutWeight = false;

  document.getElementById('cartItemsContainer').innerHTML = cartItems.map(function(it, idx) {
    totalCny += it.cny * it.qty;
    totalByn += it.totalByn;
    if (!it.weight || it.weight <= 0) hasAnyWithoutWeight = true;
    const wInfo = it.weight > 0 ? ('вес ~' + it.weight + ' кг') : 'без учёта доставки';
    return '<div class="cart-item">' +
      '<div class="cart-item-top">' +
        '<div><span class="plat-badge ' + it.platCls + '">' + it.platform + '</span> <b style="font-size:13px; margin-left:4px;">' + it.title + '</b></div>' +
        '<button class="cart-del" onclick="removeFromCart(' + idx + ')">✕</button>' +
      '</div>' +
      (it.link ? ('<a class="cart-link" href="' + it.link + '" target="_blank">' + it.link + '</a>') : '') +
      '<div class="cart-meta">' +
        'Размер / мод.: <b>' + it.size + '</b> • Кол-во: <b>' + it.qty + ' шт.</b> (' + wInfo + ')<br>' +
        'Расчёт: <b>' + (it.cny > 0 ? (it.cny + '¥/шт. → ' + it.totalByn.toFixed(2) + ' BYN') : 'цена уточняется') + '</b>' +
        (it.comment ? ('<br>Комментарий: <i>' + it.comment + '</i>') : '') +
      '</div>' +
    '</div>';
  }).join('');

  document.getElementById('cartTotalCny').innerText = totalCny.toFixed(0) + ' ¥';
  document.getElementById('cartTotalByn').innerText = totalByn.toFixed(2) + ' BYN';

  const cartNoteEl = document.getElementById('cartTotalNote');
  if (cartNoteEl) {
    cartNoteEl.innerHTML = hasAnyWithoutWeight
      ? '<span style="color:var(--warn); font-weight:600;">⚠️ По позициям без веса учтён только выкуп</span> — доставка увеличит итоговую стоимость после взвешивания.'
      : '<span style="color:var(--brand); font-weight:600;">ℹ️ Доставка рассчитана ориентировочно</span> и будет уточнена после взвешивания посылок.';
  }
}

function sendCartToBuyer() {
  if (cartItems.length === 0) return;
  haptic('medium');
  const btn = document.getElementById('btnSendCart');
  btn.disabled = true;
  btn.innerHTML = '<span>Отправка корзины...</span>';

  let sumByn = 0;
  const lines = cartItems.map(function(it, idx) {
    sumByn += it.totalByn;
    return (idx + 1) + '. [' + it.platform + '] ' + it.title +
      (it.link ? ('\n   • Ссылка: ' + it.link) : '') +
      '\n   • Размер/мод.: ' + it.size + ' | Кол-во: ' + it.qty + ' шт.' +
      (it.cny > 0 ? ('\n   • Расчёт: ' + it.cny + '¥/шт. → ' + it.totalByn.toFixed(2) + ' BYN') : '') +
      (it.comment ? ('\n   • Комментарий: ' + it.comment) : '');
  });

  const detailsText = 'Позиций в корзине: ' + cartItems.length + ' шт. (Итого: ~' + sumByn.toFixed(2) + ' BYN)\n\n' + lines.join('\n\n');

  callGasJsonp({
    action: 'submitForm',
    formType: 'ORDER',
    details: detailsText,
    items: JSON.stringify(cartItems)
  })
  .then(function(res) {
    if (res && res.ok === false) {
      btn.disabled = false;
      btn.innerHTML = '<span>Отправить заказ байеру</span><span>→</span>';
      showNotice('❌ ' + (res.error || 'Ошибка отправки'));
      return;
    }
    haptic('success');
    showNotice('✅ Заказ (' + cartItems.length + ' поз.) отправлен байеру! Согласовать цену можно во вкладке «Оплата → Заказы на одобрение».');
    cartItems = [];
    renderCart();
    resetOrderFormFields();
    btn.disabled = false;
    btn.innerHTML = '<span>Отправить заказ байеру</span><span>→</span>';
    syncData(true);
  })
  .catch(function() {
    btn.disabled = false;
    btn.innerHTML = '<span>Отправить заказ байеру</span><span>→</span>';
    showNotice('❌ Ошибка отправки, попробуйте ещё раз.');
  });
}

function respondRequest(rowIdx, decision, btn) {
  haptic('medium');
  btn.disabled = true;
  callGasJsonp({
    action: 'respondRequest',
    rowIdx: rowIdx,
    decision: decision
  })
  .then(function(res) {
    if (res && res.ok) {
      haptic('success');
      showNotice(decision === 'APPROVE'
        ? '✅ Вы одобрили фактическую цену! Байер получил уведомление.'
        : '❌ Позиция удалена из ваших заявок.');
      syncData(true);
    } else {
      btn.disabled = false;
      showNotice('❌ Ошибка: ' + (res ? res.error : 'попробуйте позже'));
    }
  })
  .catch(function() { btn.disabled = false; });
}

function callGasJsonp(paramsObj) {
  refreshTelegramIdentity();
  return new Promise(function(resolve, reject) {
    if (!GAS_API_URL || GAS_API_URL.indexOf('https://') !== 0) {
      reject(new Error('NO_API_URL'));
      return;
    }
    const cbName = 'gasCb_' + Date.now() + '_' + Math.floor(Math.random() * 100000);
    const script = document.createElement('script');
    let timer = setTimeout(function() {
      cleanup();
      reject(new Error('Timeout'));
    }, 12000);

    function cleanup() {
      clearTimeout(timer);
      if (window[cbName]) delete window[cbName];
      if (script && script.parentNode) script.parentNode.removeChild(script);
    }

    window[cbName] = function(data) {
      cleanup();
      resolve(data);
    };

    const payload = Object.assign({}, paramsObj, { rawInitData: rawInitData });
    const query = Object.keys(payload).map(function(k) {
      return encodeURIComponent(k) + '=' + encodeURIComponent(payload[k] == null ? '' : String(payload[k]));
    }).join('&');

    script.src = GAS_API_URL + (GAS_API_URL.indexOf('?') === -1 ? '?' : '&') + query + '&callback=' + cbName;
    script.onerror = function() {
      cleanup();
      reject(new Error('Script load error'));
    };
    document.body.appendChild(script);
  });
}

function getRouteStep(status) {
  if (status === 'Ожидает выкупа') return 0;
  if (status === 'Выкуплен') return 1;
  if (status === 'На складе КНР') return 2;
  if (status === 'Едет в РБ') return 3;
  if (status === 'В Минске') return 4;
  return 1;
}

function getStatusPillClass(status) {
  if (status === 'В Минске') return 'pill-minsk';
  if (status === 'Ожидает выкупа') return 'pill-wait';
  return 'pill-status';
}

function toggleOrderCard(key, el) {
  haptic('light');
  expandedCards[key] = !expandedCards[key];
  el.classList.toggle('expanded', Boolean(expandedCards[key]));
}

function setQuickWeight(w) {
  haptic('light');
  document.getElementById('weightInput').value = w;
  recalc();
}

function copyRequisites() {
  haptic('medium');
  const text = document.getElementById('finReq').innerText.trim();
  if (!text) return;
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(function() {
      showNotice('✅ Все реквизиты скопированы!');
    });
  }
}

function copyCardOrPhone() {
  haptic('medium');
  const text = document.getElementById('finReq').innerText.trim();
  const cardMatch = text.match(/(?:\d{4}[\s-]*){3}\d{4}/);
  const phoneMatch = text.match(/\+375[\s()-]*\d{2}[\s()-]*\d{3}[\s-]*\d{2}[\s-]*\d{2}/);
  const extracted = cardMatch ? cardMatch[0].replace(/\s+/g, '') : (phoneMatch ? phoneMatch[0].replace(/[\s()-]/g, '') : text);
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(extracted).then(function() {
      showNotice('✅ Скопировано: ' + extracted);
    });
  }
}

function renderSingleOrderCardHtml(o, cardKey) {
  const hasDebt = o.debtByn > 0.01;
  const stClass = getStatusPillClass(o.status);
  const isExp = Boolean(expandedCards[cardKey]);
  const step = getRouteStep(o.status);

  const payBadge = hasDebt
    ? '<span class="pill pill-debt">Доплата ' + o.debtByn.toFixed(2) + ' BYN</span>'
    : '<span class="pill pill-paid">Оплачено</span>';

  const weightText = o.weight > 0 ? (o.weight.toFixed(3) + ' кг') : 'по взвешиванию';
  const delivText = o.weight > 0 ? (o.deliveryByn.toFixed(2) + ' BYN') : 'по взвешиванию';

  let segs = '';
  for (let s = 1; s <= 4; s++) {
    let cls = '';
    if (s < step) cls = 'done';
    else if (s === step) cls = (step === 4 ? 'done' : 'active');
    segs += '<div class="route-seg ' + cls + '"></div>';
  }

  const linkHtml = o.link
    ? '<a class="cart-link" href="' + o.link + '" target="_blank" onclick="event.stopPropagation()" style="margin-bottom:8px;">🔗 Открыть карточку товара</a>'
    : '';

  return '<div class="order-card ' + (hasDebt ? 'has-debt' : '') + (isExp ? ' expanded' : '') + '" onclick="toggleOrderCard(\'' + cardKey + '\', this)">' +
    '<div class="order-head">' +
      '<div class="order-title">' + o.name + '</div>' +
      '<div class="order-price-tag">' + o.totalByn.toFixed(2) + ' BYN</div>' +
    '</div>' +
    '<div class="badges-row">' +
      '<span class="pill ' + stClass + '">' + o.status + '</span>' +
      payBadge +
    '</div>' +
    '<div class="route-track">' + segs + '</div>' +
    '<div class="route-labels">' +
      '<span>Выкуп</span><span>Склад КНР</span><span>В пути</span><span>Прибыл</span>' +
    '</div>' +
    '<div class="order-details">' +
      linkHtml +
      '<div class="det-line"><span>Выкуп товара (' + o.cny.toFixed(0) + ' ¥):</span><b>' + o.buyoutByn.toFixed(2) + ' BYN</b></div>' +
      '<div class="det-line"><span>Вес посылки:</span><b>' + weightText + '</b></div>' +
      '<div class="det-line"><span>Доставка:</span><b>' + delivText + '</b></div>' +
      '<div class="det-line" style="margin-top:6px; padding-top:6px; border-top:1px solid var(--border);"><span>Итого по позиции:</span><b>' + o.totalByn.toFixed(2) + ' BYN</b></div>' +
      '<div class="det-line"><span>Внесено предоплаты:</span><b style="color:var(--brand);">' + o.paidByn.toFixed(2) + ' BYN</b></div>' +
      '<div class="det-line"><span>Остаток к доплате:</span><b style="color:' + (hasDebt ? 'var(--danger)' : 'var(--brand)') + ';">' + o.debtByn.toFixed(2) + ' BYN</b></div>' +
    '</div>' +
  '</div>';
}

function groupOrdersByBatch(ordersArr) {
  const map = {};
  const list = [];
  (ordersArr || []).forEach(function(o, idx) {
    const bId = String(o.batchId || 'Текущий сбор').trim() || 'Текущий сбор';
    if (!map[bId]) {
      map[bId] = { batchId: bId, items: [], totalByn: 0, paidByn: 0, debtByn: 0 };
      list.push(map[bId]);
    }
    map[bId].items.push({ order: o, idx: idx });
    map[bId].totalByn += Number(o.totalByn) || 0;
    map[bId].paidByn += Number(o.paidByn) || 0;
    map[bId].debtByn += Number(o.debtByn) || 0;
  });
  return list;
}

function openBatchOrders(batchId) {
  haptic('light');
  activeBatchFilter = batchId;
  renderSelectedBatchOrders();
  switchTab('batch-orders', null);
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function backToBatchesList() {
  haptic('light');
  activeBatchFilter = null;
  switchTab('orders', null);
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function renderSelectedBatchOrders() {
  const container = document.getElementById('batchOrdersContainer');
  const titleEl = document.getElementById('batchDetailTitle');
  if (!container || !appData) return;

  const batches = groupOrdersByBatch(appData.orders || []);
  const found = batches.find(function(b) { return b.batchId === activeBatchFilter; });
  if (!found) {
    if (titleEl) titleEl.innerText = activeBatchFilter || 'Партия';
    container.innerHTML = '<div class="card" style="text-align:center; color:var(--text-sec); padding:28px 16px;">В этой поставке нет активных позиций</div>';
    return;
  }

  if (titleEl) titleEl.innerText = '📦 Поставка ' + found.batchId + ' (' + found.items.length + ' поз.)';
  container.innerHTML = found.items.map(function(entry) {
    return renderSingleOrderCardHtml(entry.order, found.batchId + '_' + entry.idx);
  }).join('');
}

function openClientApprovalsTab() {
  haptic('light');
  switchTab('client-approvals', null);
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function backToFinanceTab() {
  haptic('light');
  switchTab('finance', null);
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function renderAppState(res, isBackgroundSync) {
  if (!res) return;
  appData = res;
  applyBranding(res.brandTitle, res.brandSub, res.clientFullName, res.issuedTotalByn);

  if (res.resolvedChatId) chatId = res.resolvedChatId;
  if (res.resolvedUsername) username = res.resolvedUsername;

  document.getElementById('setupScreen').style.display = 'none';

  if (res.accessDenied) {
    document.getElementById('mainContent').style.display = 'none';
    document.getElementById('bottomNav').style.display = 'none';
    document.getElementById('lockScreen').style.display = 'block';
    document.getElementById('rateBadge').innerText = 'Закрыто';
    const openBotBtn = document.getElementById('btnOpenBotFromLock');

    if (res.denyReason === 'NOT_TELEGRAM') {
      document.getElementById('lockEmoji').innerText = '🛡️';
      document.getElementById('lockTitle').innerText = 'Защита Telegram';
      document.getElementById('lockDesc').innerText = 'В целях безопасности ваших заказов приложение открывается только внутри Telegram с цифровой подписью аккаунта. Нажмите кнопку ниже, чтобы перейти в бота:';
      if (openBotBtn) openBotBtn.style.display = 'flex';
    } else if (res.denyReason === 'GLOBAL_BLOCK') {
      document.getElementById('lockEmoji').innerText = '⛔';
      document.getElementById('lockTitle').innerText = 'Технический перерыв';
      document.getElementById('lockDesc').innerText = 'Сервис временно приостановлен администратором. Попробуйте зайти позже.';
      if (openBotBtn) openBotBtn.style.display = 'none';
    } else if (res.denyReason === 'USER_BLOCKED') {
      document.getElementById('lockEmoji').innerText = '🚫';
      document.getElementById('lockTitle').innerText = 'Доступ ограничен';
      document.getElementById('lockDesc').innerText = 'Ваш аккаунт заблокирован администратором.';
      if (openBotBtn) openBotBtn.style.display = 'none';
    } else {
      document.getElementById('lockEmoji').innerText = '🔐';
      document.getElementById('lockTitle').innerText = 'Закрытый клуб';
      document.getElementById('lockDesc').innerText = 'Отправьте /start в диалоге с ботом, чтобы подать заявку на доступ. После одобрения администратором приложение откроется автоматически.';
      if (openBotBtn) openBotBtn.style.display = 'flex';
    }
    hideInitialLoader();
    return;
  }

  document.getElementById('lockScreen').style.display = 'none';
  document.getElementById('mainContent').style.display = 'block';
  document.getElementById('bottomNav').style.display = 'flex';
  document.getElementById('rateBadge').innerText = '1¥ = ' + appData.rateCny.toFixed(3);

  const batchesBox = document.getElementById('batchesContainer');
  const hintEl = document.getElementById('ordersHint');
  const batches = groupOrdersByBatch(res.orders || []);

  if (batches.length > 0) {
    hintEl.style.display = 'block';
    batchesBox.innerHTML = batches.map(function(b) {
      const hasDebt = b.debtByn > 0.01;
      const statusBadge = hasDebt
        ? '<span class="pill pill-debt">Доплата ' + b.debtByn.toFixed(2) + ' BYN</span>'
        : '<span class="pill pill-paid">Оплачено</span>';

      return '<button class="batch-tile ' + (hasDebt ? 'has-debt' : '') + '" onclick="openBatchOrders(\'' + b.batchId.replace(/'/g, "\\'") + '\')">' +
        '<div class="batch-tile-head">' +
          '<div>' +
            '<div class="batch-tile-title">📦 ' + b.batchId + ' →</div>' +
            '<div style="font-size:11.5px; color:var(--text-sec); margin-top:2px;">Позиций в поставке: <b>' + b.items.length + ' шт.</b></div>' +
          '</div>' +
          statusBadge +
        '</div>' +
        '<div class="batch-tile-grid">' +
          '<div>' +
            '<div class="batch-stat-lbl">Сумма заказа</div>' +
            '<div class="batch-stat-val">' + b.totalByn.toFixed(2) + ' BYN</div>' +
          '</div>' +
          '<div>' +
            '<div class="batch-stat-lbl">Предоплата</div>' +
            '<div class="batch-stat-val" style="color:var(--brand);">' + b.paidByn.toFixed(2) + ' BYN</div>' +
          '</div>' +
          '<div>' +
            '<div class="batch-stat-lbl">Долг по партии</div>' +
            '<div class="batch-stat-val" style="color:' + (hasDebt ? 'var(--danger)' : 'var(--text)') + ';">' + b.debtByn.toFixed(2) + ' BYN</div>' +
          '</div>' +
        '</div>' +
      '</button>';
    }).join('');
  } else {
    hintEl.style.display = 'none';
    batchesBox.innerHTML = '<div class="card" style="text-align:center; color:var(--text-sec); padding:32px 16px;">' +
      '<div style="font-size:28px; margin-bottom:8px;">📦</div>Активных поставок в пути сейчас нет' +
    '</div>';
  }

  if (activeBatchFilter) {
    renderSelectedBatchOrders();
  }

  const reqs = Array.isArray(res.clientRequests) ? res.clientRequests : [];
  const needApprovalCount = reqs.filter(function(r) { return r.status === 'Обработан'; }).length;
  const appBadge = document.getElementById('clientApprovalsBadge');
  const finDockBadge = document.getElementById('finApprovalsBadge');
  const appDesc = document.getElementById('clientApprovalsDesc');

  if (appBadge) {
    appBadge.innerText = reqs.length;
    appBadge.className = 'pill ' + (needApprovalCount > 0 ? 'pill-wait' : 'pill-status');
  }
  if (finDockBadge) {
    if (needApprovalCount > 0) {
      finDockBadge.innerText = needApprovalCount;
      finDockBadge.style.display = 'inline-block';
    } else {
      finDockBadge.style.display = 'none';
    }
  }
  if (appDesc) {
    appDesc.innerText = needApprovalCount > 0
      ? ('Ожидают вашего подтверждения цены: ' + needApprovalCount + ' поз.')
      : (reqs.length > 0 ? 'Заявки на проверке у байера' : 'Нет активных заявок на согласование');
  }

  const reqList = document.getElementById('clientRequestsList');
  if (reqList) {
    if (reqs.length > 0) {
      reqList.innerHTML = reqs.map(function(r) {
        const isProc = (r.status === 'Обработан');
        const isAppr = (r.status === 'Одобрена');
        const cardCls = isProc ? 'is-processed' : (isAppr ? 'is-approved' : '');
        const pillCls = isAppr ? 'pill-paid' : (isProc ? 'pill-wait' : 'pill-status');
        const showPriceByn = r.actualByn > 0 ? r.actualByn.toFixed(2) + ' BYN' : 'уточняется';
        const showCny = r.actualCny > 0 ? (r.actualCny.toFixed(2) + ' ¥') : (r.estCny > 0 ? (r.estCny + ' ¥/шт.') : '—');

        const actionBtns = isProc
          ? '<div style="display:flex; gap:8px; margin-top:12px;">' +
              '<button class="btn-approve" onclick="respondRequest(' + r.rowIdx + ', \'APPROVE\', this)">✅ Одобрить</button>' +
              '<button class="btn-reject" onclick="respondRequest(' + r.rowIdx + ', \'REJECT\', this)">❌ Отказ</button>' +
            '</div>'
          : '';

        return '<div class="req-card ' + cardCls + '">' +
          '<div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px;">' +
            '<div style="font-size:14.5px; font-weight:700;">' + r.title + '</div>' +
            '<span class="pill ' + pillCls + '">' + r.status + '</span>' +
          '</div>' +
          (r.link ? ('<a class="cart-link" href="' + r.link + '" target="_blank">🔗 Открыть ссылку (' + r.platform + ')</a>') : '') +
          '<div class="det-line" style="margin-top:6px;"><span>Размер / модификация:</span><b>' + r.size + '</b></div>' +
          '<div class="det-line"><span>Количество:</span><b>' + r.qty + ' шт.</b></div>' +
          '<div class="det-line"><span>' + (isProc || isAppr ? 'Фактическая цена:' : 'Расчётная цена:') + '</span><b>' + showCny + ' → ' + showPriceByn + '</b></div>' +
          '<div class="det-line"><span>Доставка:</span><b>по взвешиванию</b></div>' +
          actionBtns +
        '</div>';
      }).join('');
    } else {
      reqList.innerHTML = '<div class="card" style="text-align:center; color:var(--text-sec); padding:32px 16px;">' +
        '<div style="font-size:28px; margin-bottom:8px;">📝</div>Активных заказов на одобрение сейчас нет' +
      '</div>';
    }
  }

  const badgeEl = document.getElementById('notifBadge');
  const isNotifsTabOpen = document.getElementById('tab-notifs').classList.contains('active');
  if (res.unreadCount && res.unreadCount > 0 && !isNotifsTabOpen) {
    badgeEl.innerText = res.unreadCount;
    badgeEl.style.display = 'inline-block';
  } else {
    badgeEl.style.display = 'none';
  }

  const notifsBox = document.getElementById('notifsContainer');
  if (res.notifications && res.notifications.length > 0) {
    notifsBox.innerHTML = res.notifications.map(function(n) {
      return '<div class="notif-card ' + (n.isNew ? 'is-new' : '') + '">' +
        '<div class="notif-top">' +
          '<div class="notif-title">' + n.title + '</div>' +
          '<div class="notif-date">' + n.date + '</div>' +
        '</div>' +
        '<div class="notif-body">' + n.body + '</div>' +
      '</div>';
    }).join('');
  } else {
    notifsBox.innerHTML = '<div class="card" style="text-align:center; color:var(--text-sec); padding:32px 16px;">' +
      '<div style="font-size:28px; margin-bottom:8px;">🔔</div>Новых событий пока нет' +
    '</div>';
  }

  if (res.fin) {
    document.getElementById('finTotal').innerText = res.fin.total.toFixed(2) + ' BYN';
    document.getElementById('finPaid').innerText = res.fin.paid.toFixed(2) + ' BYN';
    document.getElementById('finDebt').innerText = Math.max(0, res.fin.debt).toFixed(2) + ' BYN';
  }
  document.getElementById('finReq').innerText = res.requisites || 'Реквизиты не указаны';

  if (typeof renderProfileSection === 'function') {
    renderProfileSection(res, isBackgroundSync);
  }

  if (typeof renderAdminSection === 'function') {
    renderAdminSection(res, isBackgroundSync);
  }

  hideInitialLoader();
}

function syncData(isBackground) {
  if (!GAS_API_URL || GAS_API_URL.indexOf('https://') !== 0) {
    document.getElementById('mainContent').style.display = 'none';
    document.getElementById('bottomNav').style.display = 'none';
    document.getElementById('lockScreen').style.display = 'none';
    document.getElementById('setupScreen').style.display = 'block';
    document.getElementById('rateBadge').innerText = 'Не подключено';
    hideInitialLoader();
    return Promise.resolve();
  }

  refreshTelegramIdentity();
  if (!rawInitData && initDataRetryCount < 5) {
    initDataRetryCount++;
    setTimeout(function() { syncData(isBackground); }, 350);
    return Promise.resolve();
  }

  if (isSyncing) return Promise.resolve();
  isSyncing = true;

  if (!isBackground) {
    const batchesBox = document.getElementById('batchesContainer');
    const notifsBox = document.getElementById('notifsContainer');
    if (batchesBox) batchesBox.innerHTML = renderTransparentLoaderHtml('Загружаем ваши поставки...', 'Сверяем статусы и предоплаты');
    if (notifsBox) notifsBox.innerHTML = renderTransparentLoaderHtml('Загружаем события...', 'Проверяем историю уведомлений');
  }

  return callGasJsonp({
    action: 'getData',
    chatId: chatId,
    username: username
  })
  .then(function(res) {
    isSyncing = false;
    renderAppState(res, Boolean(isBackground));
  })
  .catch(function() {
    isSyncing = false;
    hideInitialLoader();
    if (!isBackground) {
      document.getElementById('rateBadge').innerText = '1¥ = ' + appData.rateCny.toFixed(3);
      document.getElementById('batchesContainer').innerHTML = '<div class="card" style="text-align:center; color:var(--text-sec); padding:24px 16px;">Не удалось загрузить данные. Нажмите «↻ Обновить».</div>';
    }
  });
}

function initApp() {
  initTheme();
  const initAnimSlot = document.getElementById('initialLoaderAnimSlot');
  if (initAnimSlot) {
    initAnimSlot.innerHTML = getAnimatedSvgHtml(0, false);
  }
  if (typeof renderLiveSizeTables === 'function') renderLiveSizeTables();
  const iconEl = document.getElementById('brandAnimIcon');
  if (iconEl) {
    iconEl.innerHTML = getAnimatedSvgHtml(0, true);
    headerAnimIdx = 1;
  }
  if (headerAnimTimer) clearInterval(headerAnimTimer);
  headerAnimTimer = setInterval(function() {
    if (document.visibilityState === 'visible') cycleHeaderIcon(false);
  }, 5500);

  const tg = (window.Telegram && window.Telegram.WebApp) ? window.Telegram.WebApp : null;
  if (tg) {
    tg.ready();
    tg.expand();
    if (tg.onEvent) {
      tg.onEvent('themeChanged', function() {
        if (!localStorage.getItem('kb_theme_override') && tg.colorScheme) {
          applyTheme(tg.colorScheme);
        }
      });
    }
  }

  refreshTelegramIdentity();
  GAS_API_URL = resolveGasApiUrl();
  syncData(false);

  if (autoRefreshTimer) clearInterval(autoRefreshTimer);
  autoRefreshTimer = setInterval(function() {
    if (document.visibilityState === 'visible') syncData(true);
  }, 15000);
}

document.addEventListener('visibilitychange', function() {
  if (document.visibilityState === 'visible') syncData(true);
});

window.addEventListener('DOMContentLoaded', initApp);

function manualRefresh(btn) {
  haptic('light');
  btn.disabled = true;
  btn.innerText = '↻ ...';
  syncData(true).then(function() {
    btn.disabled = false;
    btn.innerText = '↻ Обновить';
  });
}

function openNotificationsTab(el) {
  switchTab('notifs', el);
  const badgeEl = document.getElementById('notifBadge');
  if (badgeEl.style.display !== 'none') {
    badgeEl.style.display = 'none';
    callGasJsonp({ action: 'markRead' }).catch(function() {});
  }
}

function switchTab(name, el) {
  haptic('light');
  if (name !== 'calc') {
    resetOrderFormFields();
  }

  document.querySelectorAll('.tab').forEach(function(t) { t.classList.remove('active'); });
  document.querySelectorAll('.dock-item').forEach(function(b) { b.classList.remove('active'); });
  const profBtn = document.getElementById('profileToggleBtn');
  if (profBtn) {
    const isProfGroup = (name === 'profile' || name === 'wishlist' || name === 'archive' || name === 'archive-batch');
    profBtn.classList.toggle('active-profile', isProfGroup);
  }

  const targetTab = document.getElementById('tab-' + name);
  if (targetTab) targetTab.classList.add('active');

  const adminSubTabs = ['adm-requests', 'adm-clients', 'adm-client-detail', 'adm-debtors', 'adm-settings', 'reports', 'broadcast'];
  if (el) {
    el.classList.add('active');
  } else if (adminSubTabs.indexOf(name) !== -1) {
    const admBtn = document.getElementById('navAdmin');
    if (admBtn) admBtn.classList.add('active');
  } else if (name === 'orders' || name === 'batch-orders') {
    const ordBtn = document.getElementById('navOrders');
    if (ordBtn) ordBtn.classList.add('active');
  } else if (name === 'finance' || name === 'client-approvals') {
    const finBtn = document.getElementById('navFinance');
    if (finBtn) finBtn.classList.add('active');
  }

  if (name === 'orders' || name === 'batch-orders' || name === 'finance' || name === 'client-approvals' || name === 'reports' || name === 'profile' || name === 'wishlist' || name === 'archive' || name === 'archive-batch') {
    syncData(true);
  }
}

function showNotice(msg) {
  if (window.Telegram && window.Telegram.WebApp && window.Telegram.WebApp.showAlert) {
    window.Telegram.WebApp.showAlert(msg);
  } else {
    alert(msg);
  }
}

function sendDeliveryRequest() {
  haptic('medium');
  const addr = document.getElementById('delivAddress').value.trim();
  if (!addr) { showNotice('Заполните данные для доставки!'); return; }
  const btn = document.getElementById('btnDeliv');
  btn.disabled = true; btn.innerHTML = '<span>Отправка...</span>';

  callGasJsonp({
    action: 'submitForm',
    formType: 'DELIVERY',
    details: addr
  })
  .then(function(res) {
    if (res && res.ok === false) {
      btn.disabled = false; btn.innerHTML = '<span>Отправить адрес для посылки</span><span>→</span>';
      showNotice('❌ ' + (res.error || 'Ошибка отправки'));
      return;
    }
    haptic('success');
    showNotice('✅ Данные для отправки переданы байеру!');
    document.getElementById('delivAddress').value = '';
    btn.disabled = false; btn.innerHTML = '<span>Отправить адрес для посылки</span><span>→</span>';
  })
  .catch(function() {
    btn.disabled = false; btn.innerHTML = '<span>Отправить адрес для посылки</span><span>→</span>';
    showNotice('❌ Ошибка отправки, попробуйте еще раз.');
  });
}
