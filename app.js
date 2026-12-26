let appData = {
  rateCny: 0.48,
  rateUsd: 3.25,
  feePct: 0.10,
  minFee: 5.0,
  tariff: 5.5,
  orders: [],
  archivedOrders: [],
  clientRequests: [],
  notifications: [],
  profile: {
    footCm: '',
    heightCm: '',
    weightKg: '',
    addrFio: '',
    addrPhone: '',
    addrCity: '',
    addrBranch: '',
    wishlist: [],
    avatarUrl: ''
  },
  isOwner: false,
  isManager: false,
  isStaff: false,
  admin: null
};

let cart = [];
let detectedPlatform = 'Другое';
let currentBatchFilter = null;
let lastActiveTabBeforeProfile = 'calc';
let lastOrdersHash = '';
let lastNotifsHash = '';
let lastAdminHash = '';
let selectedReviewRating = 5;
let activeGasApiUrl = '';

const HEADER_ANIM_ICONS = [
  '<svg class="anim-box" viewBox="0 0 36 36" width="26" height="26" fill="none">' +
    '<rect x="7" y="13" width="22" height="16" rx="3.5" fill="#d97706" stroke="#92400e" stroke-width="1.5"/>' +
    '<path d="M7 16L18 21L29 16" stroke="#fef3c7" stroke-width="1.6" stroke-linecap="round"/>' +
    '<path d="M18 21V29" stroke="#92400e" stroke-width="1.5"/>' +
    '<rect x="14" y="12" width="8" height="4" rx="1" fill="#fde68a"/>' +
  '</svg>',
  '<svg class="anim-runner" viewBox="0 0 42 36" width="28" height="26" fill="none">' +
    '<circle cx="14" cy="7.5" r="3" fill="#00a878"/>' +
    '<path d="M13 11.5L11 19.5L6.5 26M11 19.5L16.5 23.5L15 30M13 13.5L20.5 15.5" stroke="#00a878" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>' +
    '<rect x="20" y="10.5" width="13" height="10" rx="2.5" fill="#f59e0b" stroke="#b45309" stroke-width="1.4"/>' +
    '<path d="M20 14.5H33" stroke="#fef3c7" stroke-width="1.3"/>' +
  '</svg>',
  '<svg class="anim-plane" viewBox="0 0 36 36" width="26" height="26" fill="none">' +
    '<path d="M6 26C12 27 21 24 28 16" stroke="#00a878" stroke-width="1.8" stroke-dasharray="2.5 2.5" stroke-linecap="round"/>' +
    '<path d="M29 9L13 16.5L18.5 19L21 24.5L29 9Z" fill="#00a878" stroke="#047857" stroke-width="1.3" stroke-linejoin="round"/>' +
  '</svg>',
  '<svg class="anim-bag" viewBox="0 0 36 36" width="26" height="26" fill="none">' +
    '<path d="M13 13V10.5C13 7.7 15.2 5.5 18 5.5C20.8 5.5 23 7.7 23 10.5V13" stroke="#00a878" stroke-width="2.2" stroke-linecap="round"/>' +
    '<path d="M8.5 13H27.5L29 28.5C29.1 29.6 28.2 30.5 27.1 30.5H8.9C7.8 30.5 6.9 29.6 7 28.5L8.5 13Z" fill="#00a878"/>' +
    '<circle cx="14" cy="17.5" r="1.4" fill="#ffffff"/>' +
    '<circle cx="22" cy="17.5" r="1.4" fill="#ffffff"/>' +
  '</svg>'
];

let headerIconIdx = 0;

function getDeliveryRunnerSceneHtml() {
  return '<div class="delivery-scene">' +
    '<svg viewBox="0 0 180 96" width="180" height="96" fill="none">' +
      '<ellipse cx="90" cy="85" rx="46" ry="5" fill="#00a878" opacity="0.16"/>' +
      '<line class="speed-line" x1="12" y1="30" x2="36" y2="30" stroke="#00a878" stroke-width="2.2" stroke-linecap="round"/>' +
      '<line class="speed-line" x1="6" y1="46" x2="30" y2="46" stroke="#00a878" stroke-width="2.2" stroke-linecap="round" style="animation-delay:0.25s;"/>' +
      '<line class="speed-line" x1="16" y1="62" x2="40" y2="62" stroke="#00a878" stroke-width="2.2" stroke-linecap="round" style="animation-delay:0.5s;"/>' +
      '<g class="runner-body">' +
        '<path class="runner-leg-back" d="M74 52L62 68L52 75" stroke="#0f766e" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/>' +
        '<path d="M72 31L75 53" stroke="#00a878" stroke-width="7.5" stroke-linecap="round"/>' +
        '<circle cx="74" cy="19" r="7" fill="#00a878"/>' +
        '<path d="M68 16.5C68 13.5 71 11.5 75 11.5C78.5 11.5 81 13.5 81 16.5H85.5" stroke="#047857" stroke-width="2.6" stroke-linecap="round"/>' +
        '<path class="runner-leg-front" d="M75 53L89 65L95 79" stroke="#00a878" stroke-width="5.8" stroke-linecap="round" stroke-linejoin="round"/>' +
        '<path d="M74 35L90 42L99 39" stroke="#047857" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>' +
        '<g class="runner-boxes">' +
          '<rect x="94" y="29" width="28" height="21" rx="3.5" fill="#d97706" stroke="#92400e" stroke-width="1.6"/>' +
          '<path d="M94 36H122" stroke="#fef3c7" stroke-width="1.6"/>' +
          '<rect x="97" y="13" width="23" height="16" rx="3" fill="#f59e0b" stroke="#b45309" stroke-width="1.5"/>' +
          '<path d="M108.5 13V29" stroke="#fef3c7" stroke-width="1.5"/>' +
        '</g>' +
      '</g>' +
    '</svg>' +
  '</div>';
}

function hideInitialLoader() {
  const ov = document.getElementById('initialLoadingOverlay');
  if (!ov) return;
  ov.style.opacity = '0';
  ov.style.pointerEvents = 'none';
  setTimeout(function() { ov.style.display = 'none'; }, 300);
}

function cycleHeaderIcon(withHaptic) {
  const slot = document.getElementById('brandAnimIcon');
  if (!slot) return;
  slot.innerHTML = HEADER_ANIM_ICONS[headerIconIdx % HEADER_ANIM_ICONS.length];
  headerIconIdx++;
  if (withHaptic) haptic('light');
}

function sanitizeExecUrl(raw) {
  let u = String(raw || '').replace(/[\s\u200B-\u200D\uFEFF]/g, '');
  if (!u) return '';
  if (u.indexOf('google.com') === 0) u = 'https://' + u;
  else if (u.indexOf('http://') === 0) u = 'https://' + u.slice(7);
  return u;
}

function resolveGasApiUrl() {
  const qs = new URLSearchParams(window.location.search);
  let fromQuery = sanitizeExecUrl(qs.get('api') || qs.get('exec') || '');

  const tg = window.Telegram && window.Telegram.WebApp;
  if (!fromQuery && tg && tg.initDataUnsafe && tg.initDataUnsafe.start_param) {
    try {
      const sp = String(tg.initDataUnsafe.start_param);
      if (sp.indexOf('api_') === 0) {
        fromQuery = sanitizeExecUrl(decodeURIComponent(sp.slice(4)));
      }
    } catch (e) {}
  }

  if (fromQuery && fromQuery.indexOf('/exec') !== -1) {
    try { localStorage.setItem('buyer_gas_api_url', fromQuery); } catch (e) {}
    return fromQuery;
  }

  try {
    const saved = sanitizeExecUrl(localStorage.getItem('buyer_gas_api_url') || '');
    if (saved && saved.indexOf('/exec') !== -1) return saved;
  } catch (e) {}

  return '';
}

function showSetupScreen() {
  document.getElementById('mainContent').style.display = 'none';
  document.getElementById('bottomNav').style.display = 'none';
  document.getElementById('lockScreen').style.display = 'none';
  document.getElementById('setupScreen').style.display = 'block';
  hideInitialLoader();
}

function saveManualApiUrl() {
  const raw = document.getElementById('setupApiUrlInput').value;
  const clean = sanitizeExecUrl(raw);
  if (clean.indexOf('https://') !== 0 || clean.indexOf('/exec') === -1) {
    showNotice('⚠️ Вставьте корректный URL веб-приложения Google Apps Script (заканчивается на /exec)');
    return;
  }
  try { localStorage.setItem('buyer_gas_api_url', clean); } catch (e) {}
  activeGasApiUrl = clean;
  document.getElementById('setupScreen').style.display = 'none';
  document.getElementById('mainContent').style.display = 'block';
  document.getElementById('bottomNav').style.display = 'block';
  syncData(false);
}

function getRawInitData() {
  const tg = window.Telegram && window.Telegram.WebApp;
  return (tg && tg.initData) ? tg.initData : '';
}

function applyTheme(mode) {
  const btn = document.getElementById('themeToggleBtn');
  const ov = document.getElementById('initialLoadingOverlay');
  if (mode === 'dark') {
    document.body.classList.add('dark');
    if (btn) btn.innerText = '☀️';
    if (ov) ov.style.background = 'rgba(9,12,18,0.82)';
  } else {
    document.body.classList.remove('dark');
    if (btn) btn.innerText = '🌙';
    if (ov) ov.style.background = 'rgba(238,242,247,0.78)';
  }
}

window.toggleThemeManual = function() {
  haptic('light');
  const isDarkNow = document.body.classList.contains('dark');
  const next = isDarkNow ? 'light' : 'dark';
  try { localStorage.setItem('buyer_theme', next); } catch (e) {}
  applyTheme(next);
};

function initTheme() {
  let saved = '';
  try { saved = localStorage.getItem('buyer_theme') || ''; } catch (e) {}
  if (saved === 'dark' || saved === 'light') {
    applyTheme(saved);
    return;
  }
  const tg = window.Telegram && window.Telegram.WebApp;
  const sysDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  const initialMode = (tg && tg.colorScheme === 'dark') || (!tg && sysDark) ? 'dark' : 'light';
  applyTheme(initialMode);

  if (tg && tg.onEvent) {
    tg.onEvent('themeChanged', function() {
      let userOverride = '';
      try { userOverride = localStorage.getItem('buyer_theme') || ''; } catch (e) {}
      if (!userOverride) {
        applyTheme(tg.colorScheme === 'dark' ? 'dark' : 'light');
      }
    });
  }
}

function haptic(type) {
  const tg = window.Telegram && window.Telegram.WebApp;
  if (!tg || !tg.HapticFeedback) return;
  if (type === 'success' || type === 'error') tg.HapticFeedback.notificationOccurred(type);
  else tg.HapticFeedback.impactOccurred(type || 'light');
}

let noticeToastTimer = null;

function hideNoticeToast() {
  const toast = document.getElementById('appNoticeToast');
  if (toast) toast.classList.remove('show');
  if (noticeToastTimer) {
    clearTimeout(noticeToastTimer);
    noticeToastTimer = null;
  }
}

function showNotice(msg) {
  const text = String(msg || '').trim();
  if (!text) return;

  let wrap = document.getElementById('appNoticeToastWrap');
  if (!wrap) {
    wrap = document.createElement('div');
    wrap.id = 'appNoticeToastWrap';
    wrap.className = 'notice-toast-wrap';
    wrap.innerHTML =
      '<div id="appNoticeToast" class="notice-toast" onclick="hideNoticeToast()">' +
        '<div id="appNoticeToastText" class="notice-toast-text"></div>' +
        '<div id="appNoticeToastBar" class="notice-toast-bar"></div>' +
      '</div>';
    document.body.appendChild(wrap);
  }

  const toast = document.getElementById('appNoticeToast');
  const textEl = document.getElementById('appNoticeToastText');
  const barEl = document.getElementById('appNoticeToastBar');

  toast.classList.remove('toast-success', 'toast-error', 'toast-warn', 'show');

  if (text.indexOf('❌') !== -1 || text.indexOf('⛔') !== -1 || text.indexOf('Ошибка') !== -1) {
    toast.classList.add('toast-error');
  } else if (text.indexOf('⚠️') !== -1 || text.indexOf('Укажите') !== -1 || text.indexOf('Сначала') !== -1) {
    toast.classList.add('toast-warn');
  } else {
    toast.classList.add('toast-success');
  }

  textEl.innerText = text;

  const durationMs = text.length > 75 ? 4200 : 3000;
  if (barEl) {
    barEl.style.animation = 'none';
    void barEl.offsetWidth;
    barEl.style.animation = 'toastProgress ' + (durationMs / 1000) + 's linear forwards';
  }

  if (noticeToastTimer) clearTimeout(noticeToastTimer);
  void toast.offsetWidth;
  toast.classList.add('show');

  noticeToastTimer = setTimeout(function() {
    hideNoticeToast();
  }, durationMs);
}

function openBotChat() {
  const tg = window.Telegram && window.Telegram.WebApp;
  const botUser = String(appData.botUsername || '').replace(/^@/, '').trim();
  const url = botUser ? ['https:', '', 't.me', botUser].join('/') : '';
  if (url && tg && tg.openTelegramLink) tg.openTelegramLink(url);
  else if (url) window.open(url, '_blank');
  else if (tg && tg.close) tg.close();
}

function callGasJsonp(paramsObj) {
  return new Promise(function(resolve, reject) {
    if (!activeGasApiUrl) {
      reject(new Error('NO_API_URL'));
      return;
    }
    const cbName = 'gasCb_' + Date.now() + '_' + Math.floor(Math.random() * 100000);
    const qs = new URLSearchParams(paramsObj || {});
    qs.set('callback', cbName);
    qs.set('rawInitData', getRawInitData());
    qs.set('_t', String(Date.now()));

    const script = document.createElement('script');
    const timer = setTimeout(function() {
      cleanup();
      reject(new Error('Timeout'));
    }, 18000);

    function cleanup() {
      clearTimeout(timer);
      delete window[cbName];
      if (script.parentNode) script.parentNode.removeChild(script);
    }

    window[cbName] = function(data) {
      cleanup();
      resolve(data);
    };

    script.onerror = function() {
      cleanup();
      reject(new Error('Script load error'));
    };

    const sep = activeGasApiUrl.indexOf('?') === -1 ? '?' : '&';
    script.src = activeGasApiUrl + sep + qs.toString();
    document.body.appendChild(script);
  });
}

window.onload = function() {
  initTheme();
  const loaderSlot = document.getElementById('initialLoaderAnimSlot');
  if (loaderSlot) loaderSlot.innerHTML = getDeliveryRunnerSceneHtml();

  cycleHeaderIcon(false);
  setInterval(function() { cycleHeaderIcon(false); }, 5500);

  const tg = window.Telegram && window.Telegram.WebApp;
  if (tg) {
    tg.ready();
    tg.expand();
  }

  activeGasApiUrl = resolveGasApiUrl();
  if (!activeGasApiUrl) {
    showSetupScreen();
    return;
  }

  try {
    const savedCart = localStorage.getItem('buyer_cart_v1');
    if (savedCart) cart = JSON.parse(savedCart);
  } catch (e) {}
  renderCart();

  syncData(false);
  setInterval(function() { syncData(true); }, 25000);
};

function manualRefresh(btn) {
  haptic('light');
  if (btn) btn.innerText = '...';
  syncData(false).finally(function() {
    if (btn) btn.innerText = '↻ Обновить';
  });
}

function showLockScreen(reason) {
  document.getElementById('mainContent').style.display = 'none';
  document.getElementById('bottomNav').style.display = 'none';
  document.getElementById('setupScreen').style.display = 'none';
  const lock = document.getElementById('lockScreen');
  lock.style.display = 'block';

  const emoji = document.getElementById('lockEmoji');
  const title = document.getElementById('lockTitle');
  const desc = document.getElementById('lockDesc');
  const btnBot = document.getElementById('btnOpenBotFromLock');

  if (reason === 'GLOBAL_BLOCK') {
    emoji.innerText = '🛠';
    title.innerText = 'Технический перерыв';
    desc.innerText = 'Приём и просмотр заказов временно приостановлены администратором. Попробуйте зайти позже.';
    btnBot.style.display = 'none';
  } else if (reason === 'USER_BLOCKED') {
    emoji.innerText = '⛔';
    title.innerText = 'Доступ ограничен';
    desc.innerText = 'Ваш аккаунт заблокирован администратором. Для уточнения деталей свяжитесь с байером.';
    btnBot.style.display = 'none';
  } else if (reason === 'PENDING_APPROVAL') {
    emoji.innerText = '⏳';
    title.innerText = 'Заявка на рассмотрении';
    desc.innerText = 'Ваша заявка уже получена байером! Как только доступ будет одобрен, вам придёт уведомление в Telegram.';
    btnBot.style.display = 'flex';
  } else if (reason === 'NOT_TELEGRAM') {
    emoji.innerText = '📱';
    title.innerText = 'Откройте через Telegram';
    desc.innerText = 'В целях безопасности приложение работает только внутри Telegram. Нажмите кнопку ниже, чтобы открыть бота:';
    btnBot.style.display = 'flex';
  } else {
    emoji.innerText = '🔐';
    title.innerText = 'Требуется одобрение';
    desc.innerText = 'Вы ещё не зарегистрированы в базе клиентов. Перейдите в чат с ботом, нажмите /start и дождитесь одобрения.';
    btnBot.style.display = 'flex';
  }
}

function applyBrandIdentity(res) {
  const bTitle = res.brandTitle || 'Карманный байер';
  const bSub = res.brandSub || 'Китай → Минск';
  document.title = bTitle;
  const hTitle = document.getElementById('headerBrandTitle');
  const hSub = document.getElementById('headerBrandSub');
  const wLabel = document.getElementById('walletBrandLabel');
  if (hTitle) hTitle.innerText = bTitle;
  if (hSub) hSub.innerText = bSub;
  if (wLabel) wLabel.innerText = bTitle.toUpperCase() + ' • PAY';
}
function getClientTierBadgeText(issuedTotal) {
  const sum = Number(issuedTotal) || 0;
  if (sum >= 1500) return '👑 VIP-клиент';
  if (sum >= 500) return '🥈 Постоянный';
  return '🥉 Старт';
}

function applyWalletCardTierTheme(issuedTotal) {
  const wCard = document.getElementById('clientWalletCard') || document.querySelector('#tab-finance .wallet-card');
  const tierTag = document.getElementById('walletCardTierLabel');
  if (!wCard) return;

  const sum = Number(issuedTotal) || 0;
  wCard.classList.remove('tier-platinum', 'tier-gold');

  if (sum >= 1500) {
    wCard.classList.add('tier-gold');
    if (tierTag) tierTag.innerText = '👑 VIP GOLD';
  } else if (sum >= 500) {
    wCard.classList.add('tier-platinum');
    if (tierTag) tierTag.innerText = '🥈 PLATINUM';
  } else {
    if (tierTag) tierTag.innerText = '🥉 START';
  }
}

function openChatIdModal(e) {
  if (e && e.stopPropagation) e.stopPropagation();
  haptic('medium');
  const fullId = String(appData.resolvedChatId || '').trim();
  const dispEl = document.getElementById('fullChatIdDisplay');
  if (dispEl) {
    dispEl.innerText = fullId || 'Не определён';
  }
  const modal = document.getElementById('chatIdModal');
  if (modal) modal.classList.add('show');
}

function closeChatIdModal() {
  const modal = document.getElementById('chatIdModal');
  if (modal) modal.classList.remove('show');
}

function copyFullChatId() {
  haptic('light');
  const fullId = String(appData.resolvedChatId || '').trim();
  if (!fullId) {
    showNotice('Chat ID не найден');
    return;
  }
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(fullId).then(function() {
      haptic('success');
      showNotice('📋 Chat ID скопирован: ' + fullId);
      closeChatIdModal();
    });
  } else {
    showNotice('Ваш Chat ID: ' + fullId);
  }
}

function syncData(isBackgroundSync) {
  return callGasJsonp({ action: 'getData' })
    .then(function(res) {
      if (!res) return;
      appData.botUsername = res.botUsername || '';
      appData.brandTitle = res.brandTitle || 'Карманный байер';
      appData.brandSub = res.brandSub || 'Китай → Минск';
      applyBrandIdentity(res);

      if (res.accessDenied) {
        showLockScreen(res.denyReason);
        return;
      }

      document.getElementById('lockScreen').style.display = 'none';
      document.getElementById('setupScreen').style.display = 'none';
      document.getElementById('mainContent').style.display = 'block';
      document.getElementById('bottomNav').style.display = 'block';

      appData = Object.assign({}, appData, res);
      if (res.profile) {
        appData.profile = Object.assign({}, appData.profile, res.profile);
      }

      document.getElementById('rateBadge').innerText = '1¥ = ' + res.rateCny.toFixed(3) + ' BYN';

      const cliBadge = document.getElementById('headerClientBadge');
      const greetingName = String(res.clientFullName || res.resolvedUsername || '').trim();
      if (cliBadge && greetingName) {
        const tierLabel = getClientTierBadgeText(res.issuedTotalByn);
        cliBadge.style.display = 'flex';
        cliBadge.innerHTML =
          '<span>Привет, ' + greetingName + '!</span>' +
          '<span class="header-status-pill">' + tierLabel + '</span>';
      }

      applyWalletCardTierTheme(res.issuedTotalByn);

      const cardNumEl = document.getElementById('walletCardNumber');
      if (cardNumEl) {
        const cleanId = String(res.resolvedChatId || '').replace(/\D/g, '');
        if (cleanId) {
          const tail = cleanId.slice(-4).padStart(4, '0');
          cardNumEl.innerText = 'ID •••• ' + tail + ' ↗';
        } else {
          cardNumEl.innerText = 'ID •••• —';
        }
      }

      document.getElementById('finDebt').innerText = res.fin.debt.toFixed(2) + ' BYN';
      document.getElementById('finTotal').innerText = res.fin.total.toFixed(2) + ' BYN';
      document.getElementById('finPaid').innerText = res.fin.paid.toFixed(2) + ' BYN';
      document.getElementById('finReq').innerText = res.requisites || 'Реквизиты не заданы';

      const ordersHash = JSON.stringify(res.orders || []);
      if (ordersHash !== lastOrdersHash) {
        lastOrdersHash = ordersHash;
        renderOrdersSection(res.orders || []);
      }

      renderClientRequests(res.clientRequests || []);

      const notifsHash = JSON.stringify(res.notifications || []) + '_' + (res.unreadCount || 0);
      if (notifsHash !== lastNotifsHash) {
        lastNotifsHash = notifsHash;
        renderNotifsSection(res.notifications || [], res.unreadCount || 0);
      }

      if (typeof renderProfileSection === 'function') {
        renderProfileSection(res, isBackgroundSync);
      }

      const adminHash = JSON.stringify(res.admin || {}) + '_' + (res.isOwner ? '1' : '0') + '_' + (res.isManager ? '1' : '0');
      if (adminHash !== lastAdminHash) {
        lastAdminHash = adminHash;
        if (typeof renderAdminSection === 'function') {
          renderAdminSection(res, isBackgroundSync);
        }
      }

      recalc();
      if (typeof recalcMargin === 'function') recalcMargin();
    })
    .catch(function(err) {
      if (!isBackgroundSync) {
        document.getElementById('rateBadge').innerText = '1¥ = 0.480';
      }
    })
    .finally(function() {
      hideInitialLoader();
    });
}

function getStatusPillClass(st) {
  if (st === 'Ожидает выкупа') return 'pill-wait';
  if (st === 'Выкуплен') return 'pill-bought';
  if (st === 'На складе КНР') return 'pill-cn';
  if (st === 'Едет в РБ') return 'pill-transit';
  if (st === 'В Минске') return 'pill-minsk';
  return 'pill-status';
}

function getOrderProgressPercent(st) {
  const map = {
    'Ожидает выкупа': 18,
    'Выкуплен': 38,
    'На складе КНР': 58,
    'Едет в РБ': 80,
    'В Минске': 100
  };
  return map[st] || 20;
}

function renderOrdersSection(orders) {
  const batchesBox = document.getElementById('batchesContainer');
  const batchOrdersBox = document.getElementById('batchOrdersContainer');
  const hint = document.getElementById('ordersHint');

  if (!orders || orders.length === 0) {
    currentBatchFilter = null;
    hint.innerText = 'Здесь будут отображаться ваши заказы по партиям';
    batchesBox.innerHTML = '<div class="card" style="text-align:center; color:var(--text-sec); padding:36px 16px;">' +
      '<div style="font-size:32px; margin-bottom:8px;">📦</div>' +
      '<div style="font-weight:700; color:var(--text); margin-bottom:4px;">Активных заказов пока нет</div>' +
      '<div style="font-size:12.5px;">Оформите первый заказ во вкладке «Заказать»</div>' +
    '</div>';
    if (batchOrdersBox) batchOrdersBox.innerHTML = '';
    return;
  }

  const groups = {};
  orders.forEach(function(o) {
    const bName = o.batchId || 'Текущий сбор';
    if (!groups[bName]) groups[bName] = [];
    groups[bName].push(o);
  });

  const batchNames = Object.keys(groups);
  if (currentBatchFilter && !groups[currentBatchFilter]) {
    currentBatchFilter = null;
  }

  hint.innerText = 'Выберите поставку (партию), чтобы открыть список товаров и статусы';
  batchesBox.innerHTML = batchNames.map(function(bName) {
    const list = groups[bName];
    let bDebt = 0;
    let bTotal = 0;
    let bPaid = 0;
    let inMinskCount = 0;
    const statusMap = {};

    list.forEach(function(item) {
      bTotal += item.totalByn;
      bPaid += item.paidByn;
      bDebt += item.debtByn;
      if (item.status === 'В Минске') inMinskCount++;
      statusMap[item.status] = (statusMap[item.status] || 0) + 1;
    });

    const stSummary = Object.keys(statusMap).map(function(s) {
      return s + (statusMap[s] > 1 ? (' (' + statusMap[s] + ')') : '');
    }).join(' • ');

    const isAllMinsk = inMinskCount === list.length;
    const isSomeMinsk = inMinskCount > 0;
    const badgeCls = isAllMinsk ? 'pill-minsk' : (isSomeMinsk ? 'pill-transit' : 'pill-status');
    const badgeText = isAllMinsk ? '🇧🇾 Вся поставка в Минске' : (isSomeMinsk ? ('🇧🇾 В Минске: ' + inMinskCount + ' из ' + list.length) : '📦 Поставка в пути');

    return '<div class="batch-card" onclick="openBatchDetail(\'' + bName.replace(/'/g, "\\'") + '\')">' +
      '<div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px; margin-bottom:10px;">' +
        '<div>' +
          '<div style="font-size:17px; font-weight:800; letter-spacing:-0.3px;">📦 ' + bName + '</div>' +
          '<div style="font-size:12px; color:var(--text-sec); margin-top:2px;">Позиций в поставке: <b>' + list.length + ' шт.</b></div>' +
        '</div>' +
        '<span class="pill ' + badgeCls + '">' + badgeText + '</span>' +
      '</div>' +
      '<div style="font-size:12px; color:var(--text-sec); margin-bottom:10px; line-height:1.4;">' + stSummary + '</div>' +
      '<div class="batch-stats">' +
        '<div>' +
          '<div style="font-size:10.5px; color:var(--text-sec);">Сумма партии</div>' +
          '<div style="font-size:13.5px; font-weight:700;">' + bTotal.toFixed(2) + ' BYN</div>' +
        '</div>' +
        '<div>' +
          '<div style="font-size:10.5px; color:var(--text-sec);">Оплачено</div>' +
          '<div style="font-size:13.5px; font-weight:700; color:var(--brand);">' + bPaid.toFixed(2) + ' BYN</div>' +
        '</div>' +
        '<div>' +
          '<div style="font-size:10.5px; color:var(--text-sec);">Доплата</div>' +
          '<div style="font-size:13.5px; font-weight:800; color:' + (bDebt > 0.01 ? 'var(--danger)' : 'var(--brand)') + ';">' + bDebt.toFixed(2) + ' BYN</div>' +
        '</div>' +
      '</div>' +
      '<div style="margin-top:10px; text-align:right; font-size:12px; font-weight:700; color:var(--brand);">Открыть посылки партии →</div>' +
    '</div>';
  }).join('');

  if (currentBatchFilter && groups[currentBatchFilter]) {
    renderBatchOrdersDetailView(currentBatchFilter, groups[currentBatchFilter]);
  }
}

function renderBatchOrdersDetailView(batchName, activeList) {
  const titleEl = document.getElementById('batchDetailTitle');
  const subEl = document.getElementById('batchDetailSub');
  const box = document.getElementById('batchOrdersContainer');
  if (!box) return;

  if (titleEl) titleEl.innerText = '📦 ' + batchName;
  if (subEl) subEl.innerText = 'Позиций в поставке: ' + activeList.length + ' шт. Нажмите на кнопку посылки для открытия чека';

  box.innerHTML = activeList.map(function(o) {
    const isDebt = o.debtByn > 0.01;
    const isMinsk = o.status === 'В Минске';
    const pct = getOrderProgressPercent(o.status);
    const delivText = o.weight > 0
      ? (o.deliveryByn.toFixed(2) + ' BYN (' + o.weight.toFixed(3) + ' кг)')
      : 'ожидает взвешивания';

    return '<div class="order-card" role="button" tabindex="0" onclick="this.classList.toggle(\'open\'); haptic(\'light\');">' +
      '<div class="order-top">' +
        '<div class="order-name">' + o.name + '</div>' +
        '<div class="order-chevron">▾</div>' +
      '</div>' +
      (o.link ? ('<a class="cart-link" href="' + o.link + '" target="_blank" onclick="event.stopPropagation()">🔗 Ссылка на товар</a>') : '') +
      '<div class="badges-row" style="margin-top:8px;">' +
        '<span class="pill ' + getStatusPillClass(o.status) + '">' + o.status + '</span>' +
        (isDebt
          ? '<span class="pill pill-debt">Доплата: ' + o.debtByn.toFixed(2) + ' BYN</span>'
          : '<span class="pill pill-paid">Оплачено ✓</span>') +
      '</div>' +
      '<div class="progress-track"><div class="progress-fill" style="width:' + pct + '%;"></div></div>' +
      '<div class="order-tap-hint">' +
        '<span>Итого: <b style="color:var(--text);">' + o.totalByn.toFixed(2) + ' BYN</b></span>' +
        '<span style="color:var(--brand); font-weight:700;">Детализация чека →</span>' +
      '</div>' +
      '<div class="order-details">' +
        '<div class="det-line"><span>Цена в Китае:</span><b>' + (o.cny > 0 ? o.cny + ' ¥' : '—') + '</b></div>' +
        '<div class="det-line"><span>Выкуп (с комиссией):</span><b>' + o.buyoutByn.toFixed(2) + ' BYN</b></div>' +
        '<div class="det-line"><span>Доставка:</span><b>' + delivText + '</b></div>' +
        '<div class="det-line"><span>Итого по позиции:</span><b>' + o.totalByn.toFixed(2) + ' BYN</b></div>' +
        '<div class="det-line"><span>Оплачено вами:</span><b style="color:var(--brand);">' + o.paidByn.toFixed(2) + ' BYN</b></div>' +
        (isMinsk ? '<div style="margin-top:8px; padding:8px 10px; border-radius:8px; background:var(--brand-soft); color:var(--brand); font-size:12px; font-weight:700;">✅ Посылка в Минске! Можно согласовать выдачу или отправку почтой во вкладке «Оплата».</div>' : '') +
      '</div>' +
    '</div>';
  }).join('');
}

function openBatchDetail(batchName) {
  haptic('light');
  currentBatchFilter = batchName;
  const list = (appData.orders || []).filter(function(o) {
    return (o.batchId || 'Текущий сбор') === batchName;
  });
  renderBatchOrdersDetailView(batchName, list);
  switchTab('batch-orders', null);
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function backToBatchesList() {
  haptic('light');
  currentBatchFilter = null;
  switchTab('orders', null);
  window.scrollTo({ top: 0, behavior: 'smooth' });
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

function renderClientRequests(reqs) {
  const listEl = document.getElementById('clientRequestsList');
  const finBadge = document.getElementById('finApprovalsBadge');
  const tileBadge = document.getElementById('clientApprovalsBadge');
  const tileDesc = document.getElementById('clientApprovalsDesc');

  const count = Array.isArray(reqs) ? reqs.length : 0;
  const needApprovalCount = Array.isArray(reqs)
    ? reqs.filter(function(r) { return r.status === 'Обработан'; }).length
    : 0;

  if (finBadge) {
    finBadge.style.display = needApprovalCount > 0 ? 'inline-block' : 'none';
    finBadge.innerText = needApprovalCount;
  }
  if (tileBadge) {
    tileBadge.innerText = needApprovalCount > 0 ? ('Требуют ответа: ' + needApprovalCount) : (count + ' шт.');
    tileBadge.className = 'pill ' + (needApprovalCount > 0 ? 'pill-wait' : 'pill-status');
  }
  if (tileDesc) {
    tileDesc.innerText = needApprovalCount > 0
      ? 'Есть позиции на подтверждение фактической цены!'
      : 'Согласование фактической цены выкупа';
  }

  if (!listEl) return;

  if (count === 0) {
    listEl.innerHTML = '<div class="card" style="text-align:center; color:var(--text-sec); padding:32px 16px;">' +
      '<div style="font-size:28px; margin-bottom:8px;">📝</div>' +
      '<div style="font-weight:700; color:var(--text); margin-bottom:4px;">Нет заявок на одобрение</div>' +
      '<div style="font-size:12.5px;">Когда вы оформите корзину, позиции появятся здесь для проверки цены байером</div>' +
    '</div>';
    return;
  }

  listEl.innerHTML = reqs.map(function(r) {
    const isNeedConfirm = r.status === 'Обработан';
    const isApproved = r.status === 'Одобрена';
    const badgeCls = isNeedConfirm ? 'pill-wait' : (isApproved ? 'pill-paid' : 'pill-status');
    const statusText = isNeedConfirm ? '💬 Требует вашего одобрения' : (isApproved ? '✅ Одобрено вами (перенос в работу)' : '⏳ На проверке у байера');

    const estTotalCny = r.estCny > 0 ? (r.estCny * (r.qty || 1)) : 0;
    const sizeChanged = Boolean(r.actualSize && r.actualSize !== r.size);

    const sizeHtml = sizeChanged
      ? '<span style="color:var(--text-sec); text-decoration:line-through;">' + r.size + '</span> → <b style="color:var(--warn);">' + r.actualSize + '</b>'
      : '<b>' + r.size + '</b>';

    let priceHtml = '<b>' + (estTotalCny > 0 ? (estTotalCny + ' ¥') : 'уточняется') + '</b>';
    if (r.actualCny > 0) {
      if (estTotalCny > 0 && Math.abs(r.actualCny - estTotalCny) > 0.01) {
        priceHtml = '<span style="color:var(--text-sec); text-decoration:line-through;">' + estTotalCny + ' ¥</span> → <b style="color:var(--brand);">' + r.actualCny + ' ¥</b>';
      } else {
        priceHtml = '<b style="color:var(--brand);">' + r.actualCny + ' ¥</b>';
      }
    }

    return '<div class="req-card" style="' + (isNeedConfirm ? 'border-color: var(--warn);' : (isApproved ? 'border-color: var(--brand);' : '')) + '">' +
      '<div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px; margin-bottom:6px;">' +
        '<div style="font-size:14.5px; font-weight:700;">' + r.title + '</div>' +
        '<span class="pill ' + badgeCls + '">' + statusText + '</span>' +
      '</div>' +
      (r.link ? ('<a class="cart-link" href="' + r.link + '" target="_blank">🔗 Открыть ссылку на товар</a>') : '') +
      '<div class="det-line" style="margin-top:6px;"><span>Размер / мод. (' + (r.qty || 1) + ' шт.):</span><span>' + sizeHtml + '</span></div>' +
      '<div class="det-line"><span>Цена в КНР (¥):</span><span>' + priceHtml + '</span></div>' +
      (r.actualByn > 0 ? ('<div class="det-line"><span>Выкуп с комиссией (без доставки):</span><b style="color:var(--brand); font-size:14px;">' + r.actualByn.toFixed(2) + ' BYN</b></div>') : '') +
      (r.buyerComment ? ('<div style="margin-top:8px; padding:8px 10px; border-radius:8px; background:var(--warn-soft); color:var(--text); font-size:12.5px; line-height:1.4;">💬 <b>Комментарий байера:</b> ' + r.buyerComment + '</div>') : '') +
      (isNeedConfirm ? (
        '<div style="display:flex; gap:8px; margin-top:10px;">' +
          '<button type="button" class="btn-approve" onclick="respondClientRequest(' + r.rowIdx + ', \'APPROVE\', this)">✅ Одобрить</button>' +
          '<button type="button" class="btn-reject" onclick="respondClientRequest(' + r.rowIdx + ', \'REJECT\', this)">❌ Отказаться</button>' +
        '</div>'
      ) : '') +
    '</div>';
  }).join('');
}

function respondClientRequest(rowIdx, decision, btn) {
  haptic('medium');
  if (decision === 'REJECT' && !confirm('Вы уверены, что хотите отказаться от этой позиции?')) return;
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
        ? '✅ Заказ одобрен! Байер получил уведомление и скоро переведёт его в работу.'
        : '❌ Позиция отменена и удалена.');
      syncData(true);
    } else {
      btn.disabled = false;
      showNotice('❌ Ошибка: ' + (res ? res.error : 'попробуйте позже'));
    }
  })
  .catch(function() { btn.disabled = false; });
}

function renderNotifsSection(notifs, unread) {
  const badge = document.getElementById('notifBadge');
  if (unread > 0) {
    badge.style.display = 'inline-block';
    badge.innerText = unread;
  } else {
    badge.style.display = 'none';
  }

  const clearAllBtn = document.getElementById('btnClearAllNotifs');
  if (clearAllBtn) {
    clearAllBtn.style.display = (notifs && notifs.length > 0) ? 'inline-flex' : 'none';
  }

  const box = document.getElementById('notifsContainer');
  if (!notifs || notifs.length === 0) {
    box.innerHTML = '<div class="card" style="text-align:center; color:var(--text-sec); padding:36px 16px;">' +
      '<div style="font-size:32px; margin-bottom:8px;">🔔</div>' +
      '<div style="font-weight:700; color:var(--text); margin-bottom:4px;">Уведомлений пока нет</div>' +
      '<div style="font-size:12.5px;">Здесь будет сохраняться вся история изменений по вашим заказам</div>' +
    '</div>';
    return;
  }

  box.innerHTML = notifs.map(function(n) {
    const delBtn = n.rowIdx
      ? '<button type="button" class="notif-del-btn" onclick="deleteSingleNotification(' + n.rowIdx + ', this)" title="Удалить событие">✕</button>'
      : '';
    return '<div class="notif-card ' + (n.isNew ? 'unread' : '') + '">' +
      '<div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px; margin-bottom:5px;">' +
        '<span style="font-size:13.5px; font-weight:700; flex:1;">' + n.title + '</span>' +
        '<div style="display:flex; align-items:center; gap:6px; flex-shrink:0;">' +
          '<span style="font-size:10.5px; color:var(--text-sec);">' + n.date + '</span>' +
          delBtn +
        '</div>' +
      '</div>' +
      '<div style="font-size:12.5px; color:var(--text-sec); line-height:1.45; white-space:pre-line;">' + n.body + '</div>' +
    '</div>';
  }).join('');
}

function deleteSingleNotification(rowIdx, btn) {
  haptic('light');
  if (btn) btn.disabled = true;
  appData.notifications = (appData.notifications || []).filter(function(n) { return n.rowIdx !== rowIdx; });
  lastNotifsHash = JSON.stringify(appData.notifications) + '_0';
  renderNotifsSection(appData.notifications, 0);

  callGasJsonp({
    action: 'deleteNotification',
    mode: 'ONE',
    rowIdx: rowIdx
  })
  .then(function() {
    syncData(true);
  })
  .catch(function() {});
}

function clearAllNotifications() {
  if (!appData.notifications || appData.notifications.length === 0) return;
  haptic('medium');
  if (!confirm('Очистить все события из истории?')) return;

  appData.notifications = [];
  lastNotifsHash = '[]_0';
  renderNotifsSection([], 0);

  callGasJsonp({
    action: 'deleteNotification',
    mode: 'ALL'
  })
  .then(function(res) {
    if (res && res.ok) {
      haptic('success');
      showNotice('🗑 История событий очищена');
      syncData(true);
    }
  })
  .catch(function() {});
}

function openNotificationsTab(navEl) {
  switchTab('notifs', navEl);
  const badge = document.getElementById('notifBadge');
  if (badge.style.display !== 'none') {
    badge.style.display = 'none';
    callGasJsonp({ action: 'markRead' }).catch(function() {});
  }
}

function switchTab(tabName, navEl) {
  haptic('light');
  document.querySelectorAll('.tab').forEach(function(t) { t.classList.remove('active'); });
  const target = document.getElementById('tab-' + tabName);
  if (target) target.classList.add('active');

  if (tabName === 'finance') {
    const wCard = document.getElementById('clientWalletCard') || document.querySelector('#tab-finance .wallet-card');
    if (wCard) {
      wCard.classList.remove('card-shimmer');
      void wCard.offsetWidth;
      wCard.classList.add('card-shimmer');
    }
  }

  if (navEl) {
    document.querySelectorAll('.dock-item').forEach(function(n) { n.classList.remove('active'); });
    navEl.classList.add('active');
  }
  const profBtn = document.getElementById('profileToggleBtn');
  if (profBtn) {
    if (tabName === 'profile' || tabName === 'wishlist' || tabName === 'archive' || tabName === 'archive-batch') {
      profBtn.classList.add('active');
    } else {
      profBtn.classList.remove('active');
    }
  }
}

function onLinkInput() {
  const val = document.getElementById('itemLinkInput').value.toLowerCase();
  const badge = document.getElementById('detectedPlatformBadge');

  if (val.includes('dewu.com') || val.includes('poizon')) {
    detectedPlatform = 'Poizon';
    badge.innerHTML = '<span class="platform-tag">💎 Poizon</span>';
  } else if (val.includes('1688.com')) {
    detectedPlatform = '1688';
    badge.innerHTML = '<span class="platform-tag">🏭 1688</span>';
  } else if (val.includes('taobao.com') || val.includes('tmall.com')) {
    detectedPlatform = 'Taobao';
    badge.innerHTML = '<span class="platform-tag">🛍 Taobao</span>';
  } else if (val.includes('pinduoduo.com') || val.includes('yangkeduo.com')) {
    detectedPlatform = 'Pinduoduo';
    badge.innerHTML = '<span class="platform-tag">🍊 Pinduoduo</span>';
  } else if (val.trim().length > 5) {
    detectedPlatform = 'Другое';
    badge.innerHTML = '<span class="platform-tag">🇨🇳 Китай</span>';
  } else {
    detectedPlatform = 'Другое';
    badge.innerHTML = '';
  }
}

function setQuickWeight(w) {
  haptic('light');
  document.getElementById('weightInput').value = w;
  recalc();
}

function calculateItemCost(cny, w, qty) {
  const q = Math.max(1, parseInt(qty, 10) || 1);
  let buyoutOne = 0;
  let delivOne = 0;

  if (cny > 0) {
    const baseByn = Math.ceil((cny * appData.rateCny) * 10) / 10;
    const feeByn = Math.max(baseByn * appData.feePct, appData.minFee);
    buyoutOne = baseByn + feeByn;
  }
  if (w > 0) {
    delivOne = Math.ceil((w * appData.tariff * appData.rateUsd) * 10) / 10;
  }

  return {
    qty: q,
    buyoutOne: buyoutOne,
    delivOne: delivOne,
    totalAll: (buyoutOne + delivOne) * q,
    hasWeight: w > 0
  };
}

function recalc() {
  const cny = parseFloat(document.getElementById('cnyInput').value) || 0;
  const w = parseFloat(document.getElementById('weightInput').value) || 0;
  const qty = parseInt(document.getElementById('itemQtyInput').value, 10) || 1;
  const calc = calculateItemCost(cny, w, qty);

  document.getElementById('resBuyout').innerText = calc.buyoutOne.toFixed(2) + ' BYN';
  document.getElementById('resDelivery').innerText = calc.hasWeight
    ? (calc.delivOne.toFixed(2) + ' BYN')
    : 'по взвешиванию';
  document.getElementById('resQtyLabel').innerText = calc.qty;
  document.getElementById('resTotal').innerText = calc.totalAll.toFixed(2) + ' BYN';

  const noteEl = document.getElementById('resTotalNote');
  if (cny > 0 && !calc.hasWeight) {
    noteEl.style.display = 'block';
    noteEl.innerHTML = '⚖️ <b>Без учёта доставки в РБ:</b> вес не указан — стоимость доставки рассчитается после взвешивания посылки на складе (<b>' + appData.tariff.toFixed(1) + ' $/кг</b>).';
  } else if (cny > 0 && calc.hasWeight) {
    noteEl.style.display = 'block';
    noteEl.innerHTML = 'ℹ️ <b>Ориентировочно с доставкой:</b> итоговая стоимость доставки уточнится после фактического взвешивания на складе.';
  } else {
    noteEl.style.display = 'none';
  }

  const box = document.getElementById('calcSummaryBox');
  if (calc.totalAll > 0) box.classList.add('has-value');
  else box.classList.remove('has-value');
}

function copyCalcResult() {
  haptic('light');
  const cny = parseFloat(document.getElementById('cnyInput').value) || 0;
  if (cny <= 0) { showNotice('Сначала введите цену товара в юанях (¥)'); return; }
  const title = document.getElementById('itemTitleInput').value.trim() || 'Товар из Китая';
  const total = document.getElementById('resTotal').innerText;
  const deliv = document.getElementById('resDelivery').innerText;
  const txt = '🇨🇳 Расчёт «' + (appData.brandTitle || 'Карманный байер') + '»:\n• ' + title + '\n• Цена в КНР: ' + cny + ' ¥\n• Доставка: ' + deliv + '\n• Итого: ' + total;
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(txt).then(function() { showNotice('📋 Расчёт скопирован в буфер обмена!'); });
  } else {
    showNotice(txt);
  }
}

function openPoizonGuide() {
  haptic('light');
  document.getElementById('guideModal').classList.add('show');
}

function closePoizonGuide() {
  document.getElementById('guideModal').classList.remove('show');
}

function addToCart() {
  const title = document.getElementById('itemTitleInput').value.trim();
  const link = document.getElementById('itemLinkInput').value.trim();
  const size = document.getElementById('itemSizeInput').value.trim();
  const qty = Math.max(1, parseInt(document.getElementById('itemQtyInput').value, 10) || 1);
  const cny = parseFloat(document.getElementById('cnyInput').value) || 0;
  const w = parseFloat(document.getElementById('weightInput').value) || 0;
  const rawComment = document.getElementById('itemCommentInput').value.trim();

  if (!title && !link) { showNotice('Укажите название товара или вставьте ссылку'); return; }
  if (cny <= 0) { showNotice('Укажите цену товара в юанях (¥)'); return; }

  const p = appData.profile || {};
  const sizeParts = [];
  if (p.footCm) sizeParts.push('стопа ' + p.footCm + ' см');
  if (p.heightCm) sizeParts.push('рост ' + p.heightCm + ' см');
  if (p.weightKg) sizeParts.push('вес ' + p.weightKg + ' кг');
  const autoSizesStr = sizeParts.length > 0 ? ('Мерки профиля: ' + sizeParts.join(', ')) : '';

  const finalComment = [rawComment, autoSizesStr].filter(Boolean).join(' | ');

  haptic('medium');
  const calc = calculateItemCost(cny, w, qty);

  cart.push({
    platform: detectedPlatform,
    title: title || 'Товар (' + detectedPlatform + ')',
    link: link,
    size: size || 'Не указан',
    qty: qty,
    cny: cny,
    weight: w,
    comment: finalComment,
    totalByn: calc.totalAll
  });

  saveCart();
  renderCart();

  document.getElementById('itemTitleInput').value = '';
  document.getElementById('itemLinkInput').value = '';
  document.getElementById('itemSizeInput').value = '';
  document.getElementById('itemQtyInput').value = '1';
  document.getElementById('cnyInput').value = '';
  document.getElementById('weightInput').value = '';
  document.getElementById('itemCommentInput').value = '';
  document.getElementById('detectedPlatformBadge').innerHTML = '';
  detectedPlatform = 'Другое';
  recalc();

  showNotice('✅ Позиция добавлена в корзину!');
}

function removeCartItem(idx) {
  haptic('light');
  cart.splice(idx, 1);
  saveCart();
  renderCart();
}

function clearCart() {
  haptic('medium');
  cart = [];
  saveCart();
  renderCart();
}

function saveCart() {
  try { localStorage.setItem('buyer_cart_v1', JSON.stringify(cart)); } catch (e) {}
}

function renderCart() {
  const card = document.getElementById('cartCard');
  const list = document.getElementById('cartItemsContainer');
  document.getElementById('cartCount').innerText = cart.length;

  if (cart.length === 0) {
    card.style.display = 'none';
    return;
  }
  card.style.display = 'block';

  let sumCny = 0;
  let sumByn = 0;
  let itemsWithoutWeight = 0;

  list.innerHTML = cart.map(function(it, idx) {
    const lineCny = it.cny * it.qty;
    const lineCalc = calculateItemCost(it.cny, it.weight, it.qty);
    sumCny += lineCny;
    sumByn += lineCalc.totalAll;
    if (!it.weight || Number(it.weight) <= 0) itemsWithoutWeight++;

    const wNote = (!it.weight || Number(it.weight) <= 0) ? ' • без доставки' : (' • ~' + it.weight + ' кг');

    return '<div class="cart-item">' +
      '<div style="min-width:0; padding-right:8px;">' +
        '<div style="font-size:13.5px; font-weight:700;">' + (idx + 1) + '. ' + it.title + '</div>' +
        '<div style="font-size:11.5px; color:var(--text-sec); margin-top:2px;">' + it.platform + ' • ' + it.size + ' • ' + it.qty + ' шт. (' + lineCny + ' ¥' + wNote + ')</div>' +
        (it.comment ? ('<div style="font-size:11px; color:var(--brand); margin-top:2px;">📝 ' + it.comment + '</div>') : '') +
        (it.link ? ('<a class="cart-link" href="' + it.link + '" target="_blank">🔗 Открыть ссылку</a>') : '') +
      '</div>' +
      '<div style="text-align:right; flex-shrink:0;">' +
        '<div style="font-size:13.5px; font-weight:800; color:var(--brand);">' + lineCalc.totalAll.toFixed(2) + ' BYN</div>' +
        '<button type="button" class="btn-secondary" style="padding:3px 7px; font-size:11px; margin-top:4px; color:var(--danger);" onclick="removeCartItem(' + idx + ')">✕</button>' +
      '</div>' +
    '</div>';
  }).join('');

  document.getElementById('cartTotalCny').innerText = sumCny + ' ¥';
  document.getElementById('cartTotalByn').innerText = sumByn.toFixed(2) + ' BYN';

  const cartNoteEl = document.getElementById('cartTotalNote');
  if (cartNoteEl) {
    if (itemsWithoutWeight === cart.length) {
      cartNoteEl.innerHTML = '⚖️ <b>Без учёта доставки в РБ:</b> вес товаров не указан — доставка рассчитается после взвешивания посылки на складе (<b>' + appData.tariff.toFixed(1) + ' $/кг</b>).';
    } else if (itemsWithoutWeight > 0) {
      cartNoteEl.innerHTML = '⚖️ <b>Частично без доставки:</b> для ' + itemsWithoutWeight + ' из ' + cart.length + ' поз. вес не указан — доставка по ним добавится после взвешивания.';
    } else {
      cartNoteEl.innerHTML = 'ℹ️ <b>Ориентировочно с доставкой:</b> точная стоимость доставки пересчитается по фактическому весу на складе.';
    }
  }
}

function sendCartToBuyer() {
  if (cart.length === 0) return;
  haptic('medium');

  const btn = document.getElementById('btnSendCart');
  btn.disabled = true;
  btn.innerHTML = '<span>Отправка заказа...</span>';

  const lines = cart.map(function(it, i) {
    return (i + 1) + '. [' + it.platform + '] ' + it.title +
      '\n   • Размер: ' + it.size + ' | Кол-во: ' + it.qty + ' шт.' +
      '\n   • Цена: ' + it.cny + ' ¥ | Ориент.: ' + it.totalByn.toFixed(2) + ' BYN' +
      (it.comment ? ('\n   • Коммент: ' + it.comment) : '') +
      (it.link ? ('\n   • Ссылка: ' + it.link) : '');
  });

  const details = 'Позиций в заказе: ' + cart.length + ' шт.\n\n' + lines.join('\n\n');

  callGasJsonp({
    action: 'submitForm',
    formType: 'ORDER',
    details: details,
    items: JSON.stringify(cart)
  })
  .then(function(res) {
    btn.disabled = false;
    btn.innerHTML = '<span>Отправить заказ байеру</span><span>→</span>';
    if (res && res.ok) {
      haptic('success');
      cart = [];
      saveCart();
      renderCart();
      showNotice('✅ Заказ отправлен! Ожидайте проверки фактической цены байером во вкладке «Оплата → Заказы на одобрение».');
      syncData(true);
    } else {
      showNotice('❌ Ошибка: ' + (res ? res.error : 'попробуйте позже'));
    }
  })
  .catch(function() {
    btn.disabled = false;
    btn.innerHTML = '<span>Отправить заказ байеру</span><span>→</span>';
    showNotice('❌ Ошибка сети при отправке заказа.');
  });
}

function copyCardOrPhone() {
  haptic('light');
  const txt = document.getElementById('finReq').innerText;
  const match = txt.match(/(\d{4}[\s-]?\d{4}[\s-]?\d{4}[\s-]?\d{4}|\+375[\s-]?\(?\d{2}\)?[\s-]?\d{3}[\s-]?\d{2}[\s-]?\d{2})/);
  const toCopy = match ? match[0].replace(/[\s()-]/g, '') : txt;
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(toCopy).then(function() {
      showNotice(match ? ('💳 Скопировано: ' + toCopy) : '📋 Реквизиты скопированы!');
    });
  }
}

function copyRequisites() {
  haptic('light');
  const txt = document.getElementById('finReq').innerText;
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(txt).then(function() { showNotice('📋 Реквизиты скопированы!'); });
  }
}

function sendDeliveryRequest() {
  const addr = document.getElementById('delivAddress').value.trim();
  if (!addr) { showNotice('Укажите ФИО, телефон, город и № отделения / адрес доставки'); return; }

  haptic('medium');
  const btn = document.getElementById('btnDeliv');
  btn.disabled = true;
  btn.innerHTML = '<span>Отправка адреса...</span>';

  callGasJsonp({
    action: 'submitForm',
    formType: 'DELIVERY',
    details: 'Адрес отправки посылки:\n' + addr
  })
  .then(function(res) {
    btn.disabled = false;
    btn.innerHTML = '<span>Отправить адрес для посылки</span><span>→</span>';
    if (res && res.ok) {
      haptic('success');
      document.getElementById('delivAddress').value = '';
      showNotice('✅ Адрес доставки передан байеру!');
      syncData(true);
    } else {
      showNotice('❌ Ошибка: ' + (res ? res.error : 'попробуйте позже'));
    }
  })
  .catch(function() {
    btn.disabled = false;
    btn.innerHTML = '<span>Отправить адрес для посылки</span><span>→</span>';
  });
}
