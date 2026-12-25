// ВСТАВЬТЕ СЮДА ВАШУ ССЫЛКУ ВЕБ-ПРИЛОЖЕНИЯ GOOGLE APPS SCRIPT (которая заканчивается на /exec):
const GAS_API_URL = 'https://script.google.com/macros/s/AKfycbzGBBPWZ1JsWlCFHo2EJE9ojANoxGzwDJeYodAVfJt3aHdCOyE7qB5-JAuyjO40WlI_/exec';

let appData = { rateCny: 0.48, rateUsd: 3.25, feePct: 0.1, minFee: 5, tariff: 5.5, unreadCount: 0 };
let chatId = localStorage.getItem('kb_chatId') || '';
let username = localStorage.getItem('kb_username') || '';
let firstName = 'Клиент';
let rawInitData = '';
let isSyncing = false;
let expandedCards = {};
let autoRefreshTimer = null;
let cartItems = [];
let lastAnimatedTotal = 0;

function applyTheme(mode) {
  const isDark = (mode === 'dark');
  document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light');
  const btn = document.getElementById('themeToggleBtn');
  if (btn) btn.innerText = isDark ? '🌙' : '☀️';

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
  document.getElementById('resQtyLabel').innerText = Math.max(1, qty);

  if (cny <= 0) {
    document.getElementById('resBuyout').innerText = '0.00 BYN';
    document.getElementById('resDelivery').innerText = 'по взвешиванию';
    animateTotalValue(0);
    return;
  }
  const calc = calculateItemCost(cny, w, qty);
  document.getElementById('resBuyout').innerText = calc.buyoutOne.toFixed(2) + ' BYN';
  document.getElementById('resDelivery').innerText = w > 0 ? ('~' + calc.delivOne.toFixed(2) + ' BYN') : 'по взвешиванию';
  animateTotalValue(calc.totalAll);
}

function copyCalcResult() {
  haptic('medium');
  const cny = parseFloat(document.getElementById('cnyInput').value) || 0;
  if (cny <= 0 && cartItems.length === 0) {
    showNotice('Введите цену в юанях для расчёта!');
    return;
  }
  let text = '';
  if (cartItems.length > 0) {
    let sumByn = 0, sumCny = 0;
    const lines = cartItems.map(function(it, i) {
      sumByn += it.totalByn;
      sumCny += it.cny * it.qty;
      return (i + 1) + '. [' + it.platform + '] ' + it.title + '\n   Ссылка: ' + it.link + '\n   Размер: ' + it.size + ' | Кол-во: ' + it.qty + ' шт. | ' + it.cny + '¥ → ' + it.totalByn.toFixed(2) + ' BYN';
    });
    text = '🧮 Расчёт заказа «Карманный байер»:\n' + lines.join('\n') + '\nИтого: ' + sumCny + '¥ (~' + sumByn.toFixed(2) + ' BYN)';
  } else {
    const title = document.getElementById('itemTitleInput').value.trim() || 'Товар из Китая';
    const w = parseFloat(document.getElementById('weightInput').value) || 0;
    const qty = parseInt(document.getElementById('itemQtyInput').value, 10) || 1;
    const calc = calculateItemCost(cny, w, qty);
    text = '🧮 Расчёт: ' + title + ' («Карманный байер»)\nЦена: ' + cny + '¥ × ' + calc.qty + ' шт.\nВыкуп с комиссией: ' + calc.buyoutOne.toFixed(2) + ' BYN/шт.\nДоставка: ' + (w > 0 ? ('~' + calc.delivOne.toFixed(2) + ' BYN/шт.') : 'по взвешиванию') + '\nИтого: ' + calc.totalAll.toFixed(2) + ' BYN';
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
  const comment = document.getElementById('itemCommentInput').value.trim();
  const cny = parseFloat(document.getElementById('cnyInput').value) || 0;
  const w = parseFloat(document.getElementById('weightInput').value) || 0;

  if (!title && !link) {
    showNotice('Укажите название товара или ссылку!');
    return;
  }

  const platObj = detectPlatform(link) || { name: 'Другое', cls: 'plat-other' };
  const calc = calculateItemCost(cny, w, qty);

  cartItems.push({
    platform: platObj.name,
    platCls: platObj.cls,
    title: title || 'Товар из Китая',
    link: link,
    size: size,
    qty: qty,
    comment: comment,
    cny: cny,
    weight: w,
    totalByn: Number(calc.totalAll.toFixed(2))
  });

  document.getElementById('itemTitleInput').value = '';
  document.getElementById('itemLinkInput').value = '';
  document.getElementById('itemSizeInput').value = '';
  document.getElementById('itemQtyInput').value = '1';
  document.getElementById('itemCommentInput').value = '';
  document.getElementById('detectedPlatformBadge').innerHTML = '';
  recalc();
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

  document.getElementById('cartItemsContainer').innerHTML = cartItems.map(function(it, idx) {
    totalCny += it.cny * it.qty;
    totalByn += it.totalByn;
    return '<div class="cart-item">' +
      '<div class="cart-item-top">' +
        '<div><span class="plat-badge ' + it.platCls + '">' + it.platform + '</span> <b style="font-size:13px; margin-left:4px;">' + it.title + '</b></div>' +
        '<button class="cart-del" onclick="removeFromCart(' + idx + ')">✕</button>' +
      '</div>' +
      (it.link ? ('<a class="cart-link" href="' + it.link + '" target="_blank">' + it.link + '</a>') : '') +
      '<div class="cart-meta">' +
        'Размер / мод.: <b>' + it.size + '</b> • Кол-во: <b>' + it.qty + ' шт.</b><br>' +
        'Расчёт: <b>' + (it.cny > 0 ? (it.cny + '¥/шт. → ' + it.totalByn.toFixed(2) + ' BYN') : 'цена уточняется') + '</b>' +
        (it.comment ? ('<br>Комментарий: <i>' + it.comment + '</i>') : '') +
      '</div>' +
    '</div>';
  }).join('');

  document.getElementById('cartTotalCny').innerText = totalCny.toFixed(0) + ' ¥';
  document.getElementById('cartTotalByn').innerText = totalByn.toFixed(2) + ' BYN';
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
    chatId: chatId,
    clientLabel: username || firstName,
    details: detailsText,
    items: JSON.stringify(cartItems)
  })
  .then(function() {
    haptic('success');
    showNotice('✅ Заказ (' + cartItems.length + ' поз.) отправлен байеру! Статус проверки можно отслеживать во вкладке «Оплата».');
    cartItems = [];
    renderCart();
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
    chatId: chatId,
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
  return new Promise(function(resolve, reject) {
    if (!GAS_API_URL || GAS_API_URL.indexOf('http') !== 0) {
      reject(new Error('Не настроен GAS_API_URL'));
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

    const query = Object.keys(paramsObj).map(function(k) {
      return encodeURIComponent(k) + '=' + encodeURIComponent(paramsObj[k] == null ? '' : String(paramsObj[k]));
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

function toggleOrderCard(idx, el) {
  haptic('light');
  expandedCards[idx] = !expandedCards[idx];
  el.classList.toggle('expanded', Boolean(expandedCards[idx]));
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

function renderAppState(res, isBackgroundSync) {
  if (!res) return;
  appData = res;
  if (res.resolvedChatId) {
    chatId = res.resolvedChatId;
    localStorage.setItem('kb_chatId', chatId);
  }
  if (res.resolvedUsername) {
    username = res.resolvedUsername;
    localStorage.setItem('kb_username', username);
  }

  if (res.accessDenied) {
    document.getElementById('mainContent').style.display = 'none';
    document.getElementById('bottomNav').style.display = 'none';
    document.getElementById('lockScreen').style.display = 'block';
    document.getElementById('rateBadge').innerText = 'Доступ закрыт';

    if (res.denyReason === 'GLOBAL_BLOCK') {
      document.getElementById('lockTitle').innerText = 'Технический перерыв';
      document.getElementById('lockDesc').innerText = 'Сервис временно приостановлен администратором. Попробуйте зайти позже.';
      document.getElementById('lockLoginBox').style.display = 'none';
    } else if (res.denyReason === 'USER_BLOCKED') {
      document.getElementById('lockTitle').innerText = 'Доступ ограничен';
      document.getElementById('lockDesc').innerText = 'Ваш аккаунт заблокирован администратором.';
      document.getElementById('lockLoginBox').style.display = 'none';
    } else {
      document.getElementById('lockTitle').innerText = 'Закрытый клуб';
      document.getElementById('lockDesc').innerText = 'Отправьте /start в диалоге с ботом, чтобы подать заявку на доступ. Если вас уже одобрили — введите ваш Chat ID ниже:';
      document.getElementById('lockLoginBox').style.display = 'block';
    }
    return;
  }

  document.getElementById('lockScreen').style.display = 'none';
  document.getElementById('mainContent').style.display = 'block';
  document.getElementById('bottomNav').style.display = 'flex';
  document.getElementById('rateBadge').innerText = '1¥ = ' + appData.rateCny.toFixed(3) + ' BYN';

  const hasIdentity = Boolean(chatId || username);
  document.getElementById('loginCard').style.display = hasIdentity ? 'none' : 'block';
  document.getElementById('btnLogout').style.display = hasIdentity ? 'block' : 'none';

  const ordBox = document.getElementById('ordersContainer');
  const hintEl = document.getElementById('ordersHint');
  if (res.orders && res.orders.length > 0) {
    hintEl.style.display = 'block';
    ordBox.innerHTML = res.orders.map(function(o, idx) {
      const hasDebt = o.debtByn > 0.01;
      const stClass = getStatusPillClass(o.status);
      const isExp = Boolean(expandedCards[idx]);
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

      return '<div class="order-card ' + (hasDebt ? 'has-debt' : '') + (isExp ? ' expanded' : '') + '" onclick="toggleOrderCard(' + idx + ', this)">' +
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
          '<span>Выкуп</span><span>Склад КНР</span><span>В пути</span><span>Минск</span>' +
        '</div>' +
        '<div class="order-details">' +
          '<div class="det-line"><span>Выкуп товара (' + o.cny.toFixed(0) + ' ¥):</span><b>' + o.buyoutByn.toFixed(2) + ' BYN</b></div>' +
          '<div class="det-line"><span>Вес посылки:</span><b>' + weightText + '</b></div>' +
          '<div class="det-line"><span>Доставка в Минск:</span><b>' + delivText + '</b></div>' +
          '<div class="det-line" style="margin-top:6px; padding-top:6px; border-top:1px solid var(--border);"><span>Итого по позиции:</span><b>' + o.totalByn.toFixed(2) + ' BYN</b></div>' +
          '<div class="det-line"><span>Внесено предоплаты:</span><b style="color:var(--brand);">' + o.paidByn.toFixed(2) + ' BYN</b></div>' +
          '<div class="det-line"><span>Остаток к доплате:</span><b style="color:' + (hasDebt ? 'var(--danger)' : 'var(--brand)') + ';">' + o.debtByn.toFixed(2) + ' BYN</b></div>' +
        '</div>' +
      '</div>';
    }).join('');
  } else {
    hintEl.style.display = 'none';
    ordBox.innerHTML = '<div class="card" style="text-align:center; color:var(--text-sec); padding:32px 16px;">' +
      '<div style="font-size:28px; margin-bottom:8px;">📦</div>' +
      (hasIdentity ? 'Активных посылок в пути сейчас нет' : 'Введите ваш Chat ID выше, чтобы загрузить заказы') +
    '</div>';
  }

  const reqBox = document.getElementById('clientRequestsBox');
  const reqList = document.getElementById('clientRequestsList');
  if (res.clientRequests && res.clientRequests.length > 0) {
    reqBox.style.display = 'block';
    reqList.innerHTML = res.clientRequests.map(function(r) {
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
        '<div class="det-line"><span>Доставка в Минск:</span><b>по взвешиванию</b></div>' +
        actionBtns +
      '</div>';
    }).join('');
  } else {
    reqBox.style.display = 'none';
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

  if (typeof renderAdminSection === 'function') {
    renderAdminSection(res, isBackgroundSync);
  }
}

function syncData(isBackground) {
  if (isSyncing) return Promise.resolve();
  isSyncing = true;

  return callGasJsonp({
    action: 'getData',
    chatId: chatId,
    username: username,
    rawInitData: rawInitData
  })
  .then(function(res) {
    isSyncing = false;
    renderAppState(res, Boolean(isBackground));
  })
  .catch(function() {
    isSyncing = false;
    if (!isBackground) {
      document.getElementById('rateBadge').innerText = '1¥ = ' + appData.rateCny.toFixed(3) + ' BYN';
      document.getElementById('loginCard').style.display = 'block';
      document.getElementById('ordersContainer').innerHTML = '<div class="card" style="text-align:center; color:var(--text-sec); padding:24px 16px;">Введите ваш Chat ID выше, чтобы загрузить заказы</div>';
    }
  });
}

function initApp() {
  initTheme();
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
    if (tg.initData) rawInitData = tg.initData;
    const user = (tg.initDataUnsafe && tg.initDataUnsafe.user) ? tg.initDataUnsafe.user : {};
    if (user.id) {
      chatId = String(user.id);
      localStorage.setItem('kb_chatId', chatId);
    }
    if (user.username) {
      username = '@' + user.username;
      localStorage.setItem('kb_username', username);
    }
    if (user.first_name) firstName = user.first_name;
  }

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
    callGasJsonp({ action: 'markRead', chatId: chatId, username: username }).catch(function() {});
  }
}

function loginFromLock() {
  haptic('medium');
  const val = document.getElementById('lockIdInput').value.trim();
  if (!val) { showNotice('Введите ваш числовой Chat ID!'); return; }
  chatId = val;
  localStorage.setItem('kb_chatId', val);
  syncData(false);
}

function manualLogin() {
  haptic('medium');
  const val = document.getElementById('manualLoginInput').value.trim();
  if (!val) { showNotice('Введите ваш логин (Chat ID)!'); return; }
  if (/^\d+$/.test(val)) {
    chatId = val;
    username = '';
    localStorage.setItem('kb_chatId', val);
    localStorage.removeItem('kb_username');
  } else {
    username = val.startsWith('@') ? val : '@' + val;
    chatId = '';
    localStorage.setItem('kb_username', username);
    localStorage.removeItem('kb_chatId');
  }
  syncData(false);
}

function logoutProfile() {
  haptic('light');
  localStorage.removeItem('kb_chatId');
  localStorage.removeItem('kb_username');
  chatId = '';
  username = '';
  expandedCards = {};
  document.getElementById('manualLoginInput').value = '';
  document.getElementById('navAdmin').style.display = 'none';
  syncData(false);
}

function switchTab(name, el) {
  haptic('light');
  document.querySelectorAll('.tab').forEach(function(t) { t.classList.remove('active'); });
  document.querySelectorAll('.dock-item').forEach(function(b) { b.classList.remove('active'); });
  const targetTab = document.getElementById('tab-' + name);
  if (targetTab) targetTab.classList.add('active');
  const adminSubTabs = ['adm-requests', 'adm-clients', 'adm-debtors', 'adm-settings', 'reports', 'broadcast'];
  if (el) {
    el.classList.add('active');
  } else if (adminSubTabs.indexOf(name) !== -1) {
    const admBtn = document.getElementById('navAdmin');
    if (admBtn) admBtn.classList.add('active');
  }
  if (name === 'orders' || name === 'finance' || name === 'reports') syncData(true);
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
    chatId: chatId,
    clientLabel: username || firstName,
    details: addr
  })
  .then(function() {
    haptic('success');
    showNotice('✅ Данные для отправки по РБ переданы байеру!');
    document.getElementById('delivAddress').value = '';
    btn.disabled = false; btn.innerHTML = '<span>Отправить адрес для посылки</span><span>→</span>';
  })
  .catch(function() {
    btn.disabled = false; btn.innerHTML = '<span>Отправить адрес для посылки</span><span>→</span>';
    showNotice('❌ Ошибка отправки, попробуйте еще раз.');
  });
}
