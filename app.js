window.onerror = function(msg, url, line) {
  const sub = document.querySelector('.boot-loader-sub');
  if (sub) {
    sub.style.color = '#fb7185';
    sub.innerText = 'JS ERR: ' + msg + ' (стр. ' + line + ')';
  }
};
//отрисовка ошибки
let appData = {
  rateCny: 0.48,
  rateUsd: 3.25,
  feePct: 0.10,
  minFee: 5.0,
  tariff: 5.5,
  balance: 0,
  requisites: '',
  brandTitle: 'Карманный байер',
  brandSub: 'Китай → Минск',
  botUsername: '',
  resolvedChatId: '',
  resolvedUsername: '',
  clientFullName: '',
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
  archivedOrders: [],
  issuedTotalByn: 0,
  orders: [],
  clientRequests: [],
  notifications: [],
  unreadCount: 0,
  fin: { total: 0, paid: 0, debt: 0 },
  isOwner: false,
  isManager: false,
  isStaff: false,
  admin: null
};

let cart = [];
let selectedBatchFilter = null;
let lastAdminHash = '';
let detectedPlatform = '';
let lastActiveTabBeforeProfile = 'calc';
let selectedReviewRating = 5;

const STORAGE_CART_KEY = 'buyer_cart_v2';
const STORAGE_URL_KEY = 'buyer_gas_url_v1';
const STORAGE_THEME_KEY = 'buyer_theme_v1';

// === ГЛОБАЛЬНЫЙ ДИСПЕТЧЕР OPTIMISTIC UI И ЗАЩИТЫ ОТ СБРОСА ДАННЫХ ===
let activeMutationsCount = 0;
let postMutationCooldownUntil = 0;
const globalDirtyInputs = {};

function beginOptimisticMutation() {
  activeMutationsCount++;
  postMutationCooldownUntil = Date.now() + 5000;
}

function endOptimisticMutation(shouldFinalSync) {
  activeMutationsCount = Math.max(0, activeMutationsCount - 1);
  postMutationCooldownUntil = Date.now() + 3500;
  // Запускаем контрольную синхронизацию ТОЛЬКО когда завершились ВСЕ параллельные операции
  if (activeMutationsCount === 0 && shouldFinalSync && typeof syncData === 'function') {
    setTimeout(function() {
      if (activeMutationsCount === 0) {
        syncData(true);
      }
    }, 800);
  }
}

function isUiBusyWithEdits() {
  if (activeMutationsCount > 0 || Date.now() < postMutationCooldownUntil) return true;
  if (Object.keys(globalDirtyInputs).length > 0) return true;

  const active = document.activeElement;
  if (active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA' || active.tagName === 'SELECT')) {
    return true;
  }
  return false;
}

// Автоматически запоминаем любые несохранённые вводы в формах админки и профиля
document.addEventListener('input', function(e) {
  const el = e.target;
  if (!el || !el.id) return;
    if (
    el.id.indexOf('admPayBuy_') === 0 ||
    el.id.indexOf('admPayDel_') === 0 ||
    el.id.indexOf('admPrice_') === 0 ||
    el.id.indexOf('admSize_') === 0 ||
    el.id.indexOf('admBComment_') === 0 ||
    el.id.indexOf('rcptFactInp_') === 0 ||
    el.id.indexOf('batFactW_') === 0 ||
    el.id.indexOf('batRate_') === 0 ||
    el.id.indexOf('batExtra_') === 0 ||
    el.id === 'bcMessageInput'
  ) {
    globalDirtyInputs[el.id] = el.value;
  }
});

function restoreGlobalDirtyInputs() {
  Object.keys(globalDirtyInputs).forEach(function(id) {
    const el = document.getElementById(id);
    if (el) {
      el.value = globalDirtyInputs[id];
      const payMatch = id.match(/^admPay(?:Buy|Del)_(\d+)$/);
      if (payMatch) {
        const b = document.getElementById('btnSavePay_' + payMatch[1]);
        const p = document.getElementById('paidBadge_' + payMatch[1]);
        if (b) b.style.display = 'flex';
        if (p) p.style.display = 'none';
      }
    }
  });
}

function clearDirtyByPrefix(prefix) {
  Object.keys(globalDirtyInputs).forEach(function(k) {
    if (k.indexOf(prefix) === 0) delete globalDirtyInputs[k];
  });
}

function escapeHtmlApp(str) {
  return String(str == null ? '' : str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
function saveManualGasUrl() {
  const inp = document.getElementById('manualGasUrlInput');
  const val = inp ? inp.value.trim() : '';
  if (!val || val.indexOf('https://') !== 0 || val.indexOf('/exec') === -1) {
    showNotice('⚠️ Вставьте корректный URL веб-приложения Google Apps Script (заканчивается на /exec)');
    return;
  }
  try { localStorage.setItem(STORAGE_URL_KEY, val); } catch (e) {}
  location.reload();
}

function getGasUrl() {
  try {
    const params = new URLSearchParams(window.location.search);
    const fromQuery = (params.get('gas') || params.get('api') || params.get('url') || '').trim();
    if (fromQuery && fromQuery.indexOf('https://') === 0 && fromQuery.indexOf('/exec') !== -1) {
      localStorage.setItem(STORAGE_URL_KEY, fromQuery);
      return fromQuery;
    }
  } catch (e) {}

  try {
    const saved = (localStorage.getItem(STORAGE_URL_KEY) || '').trim();
    if (saved && saved.indexOf('https://') === 0 && saved.indexOf('/exec') !== -1) {
      return saved;
    }
  } catch (e) {}

  return '';
}

function initTheme() {
  const tg = window.Telegram && window.Telegram.WebApp;
  let savedTheme = '';
  try { savedTheme = localStorage.getItem(STORAGE_THEME_KEY) || ''; } catch (e) {}
  const isDark = savedTheme ? (savedTheme === 'dark') : Boolean(tg && tg.colorScheme === 'dark');
  document.body.classList.toggle('dark', isDark);
  updateThemeButtonIcon(isDark);
  if (tg && tg.setHeaderColor) {
    try { tg.setHeaderColor(isDark ? '#131a26' : '#ffffff'); } catch (e) {}
  }
}

function toggleTheme() {
  haptic('light');
  const isDark = !document.body.classList.contains('dark');
  document.body.classList.toggle('dark', isDark);
  try { localStorage.setItem(STORAGE_THEME_KEY, isDark ? 'dark' : 'light'); } catch (e) {}
  updateThemeButtonIcon(isDark);
  const tg = window.Telegram && window.Telegram.WebApp;
  if (tg && tg.setHeaderColor) {
    try { tg.setHeaderColor(isDark ? '#131a26' : '#ffffff'); } catch (e) {}
  }
}

function updateThemeButtonIcon(isDark) {
  const btn = document.getElementById('themeToggleBtn');
  if (!btn) return;
  if (isDark) {
    btn.innerHTML =
      '<svg class="theme-anim-icon sun" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
        '<circle cx="12" cy="12" r="4.2"/>' +
        '<line x1="12" y1="2" x2="12" y2="4.2"/>' +
        '<line x1="12" y1="19.8" x2="12" y2="22"/>' +
        '<line x1="4.93" y1="4.93" x2="6.49" y2="6.49"/>' +
        '<line x1="17.51" y1="17.51" x2="19.07" y2="19.07"/>' +
        '<line x1="2" y1="12" x2="4.2" y2="12"/>' +
        '<line x1="19.8" y1="12" x2="22" y2="12"/>' +
        '<line x1="4.93" y1="19.07" x2="6.49" y2="17.51"/>' +
        '<line x1="17.51" y1="6.49" x2="19.07" y2="4.93"/>' +
      '</svg>';
  } else {
    btn.innerHTML =
      '<svg class="theme-anim-icon moon" viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
        '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>' +
      '</svg>';
  }
}

function haptic(type) {
  const tg = window.Telegram && window.Telegram.WebApp;
  if (!tg || !tg.HapticFeedback) return;
  try {
    if (type === 'success' || type === 'error' || type === 'warning') {
      tg.HapticFeedback.notificationOccurred(type);
    } else {
      tg.HapticFeedback.impactOccurred(type || 'light');
    }
  } catch (e) {}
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

  const durationMs = text.length > 75 ? 1500 : 1000;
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

function callGasJsonp(paramsObj) {
  return new Promise(function(resolve, reject) {
    const baseUrl = getGasUrl();
    if (!baseUrl) {
      reject(new Error('NO_GAS_URL'));
      return;
    }
    const tg = window.Telegram && window.Telegram.WebApp;
    const rawInitData = (tg && tg.initData) ? tg.initData : '';
    const cbName = 'gasCb_' + Date.now() + '_' + Math.floor(Math.random() * 100000);

    const queryParts = ['callback=' + encodeURIComponent(cbName), 'rawInitData=' + encodeURIComponent(rawInitData)];
    Object.keys(paramsObj || {}).forEach(function(k) {
      if (paramsObj[k] !== undefined && paramsObj[k] !== null) {
        queryParts.push(encodeURIComponent(k) + '=' + encodeURIComponent(String(paramsObj[k])));
      }
    });

    const sep = baseUrl.indexOf('?') === -1 ? '?' : '&';
    const script = document.createElement('script');
    script.src = baseUrl + sep + queryParts.join('&');

    let done = false;
    const timer = setTimeout(function() {
      if (done) return;
      done = true;
      cleanup();
      reject(new Error('TIMEOUT'));
    }, 18000);

    function cleanup() {
      clearTimeout(timer);
      try { delete window[cbName]; } catch (e) { window[cbName] = undefined; }
      if (script.parentNode) script.parentNode.removeChild(script);
    }

    window[cbName] = function(data) {
      if (done) return;
      done = true;
      cleanup();
      resolve(data);
    };

    script.onerror = function() {
      if (done) return;
      done = true;
      cleanup();
      reject(new Error('NETWORK_ERROR'));
    };

    document.body.appendChild(script);
  });
}

function switchTab(tabName, dockEl) {
  if (tabName !== 'adm-client-detail' && typeof selectedAdminClientLogin !== 'undefined') {
    selectedAdminClientLogin = null;
  }
  document.querySelectorAll('.tab').forEach(function(t) { t.classList.remove('active'); });
  const target = document.getElementById('tab-' + tabName);
  if (target) target.classList.add('active');

  if (dockEl) {
    haptic('light');
    document.querySelectorAll('.dock-item').forEach(function(d) { d.classList.remove('active'); });
    dockEl.classList.add('active');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  if (tabName === 'notifs' && appData.unreadCount > 0) {
    appData.unreadCount = 0;
    const badge = document.getElementById('notifBadge');
    if (badge) badge.style.display = 'none';
    callGasJsonp({ action: 'markRead' }).catch(function() {});
  }
}

function switchPaySubTab(subName, btnEl) {
  haptic('light');
  document.querySelectorAll('#paySubTabs .sub-tab-btn').forEach(function(b) { b.classList.remove('active'); });
  if (btnEl) btnEl.classList.add('active');

  document.getElementById('paySub-requisites').style.display = subName === 'requisites' ? 'block' : 'none';
  document.getElementById('paySub-approvals').style.display = subName === 'approvals' ? 'block' : 'none';
}

function calculateItemCost(cny, weightKg, qty) {
  const q = Math.max(1, parseInt(qty, 10) || 1);
  const totalCny = (parseFloat(cny) || 0) * q;
  const totalWeight = (parseFloat(weightKg) || 0) * q;

  const baseByn = totalCny > 0 ? Math.ceil((totalCny * appData.rateCny) * 10) / 10 : 0;
  const feeByn = baseByn > 0 ? Math.max(baseByn * appData.feePct, appData.minFee) : 0;
  const delivByn = totalWeight > 0 ? Math.ceil((totalWeight * appData.tariff * appData.rateUsd) * 10) / 10 : 0;

  return {
    qty: q,
    totalCny: totalCny,
    totalWeight: totalWeight,
    baseByn: baseByn,
    feeByn: feeByn,
    delivByn: delivByn,
    totalAll: baseByn + feeByn + delivByn
  };
}

function detectPlatformFromLink() {
  const linkInp = document.getElementById('itemLinkInput');
  const titleInp = document.getElementById('itemTitleInput');
  const badge = document.getElementById('detectedPlatformBadge');
  if (!linkInp) return;

  const rawText = String(linkInp.value || '').trim();
  let cleanUrl = rawText;

  // 1. Вырезаем чистую ссылку https://...
  const urlMatch = rawText.match(/https?:\/\/[^\s"'<>]+/i);
  if (urlMatch) {
    cleanUrl = urlMatch[0].replace(/[),.!?;:]+$/, '');
    if (cleanUrl !== rawText) {
      linkInp.value = cleanUrl;

      if (titleInp && !titleInp.value.trim()) {
        let extractedTitle = '';

        // Приоритет 1: для 1688 и Taobao название товара лежит в ПЕРВЫХ скобках 【...】
        const bracketMatches = rawText.match(/【([^】]{4,})】/g);
        if (bracketMatches && bracketMatches.length > 0) {
          const firstInside = bracketMatches[0].replace(/^【|】$/g, '').trim();
          if (!/^(?:手机阿里|得物|淘宝|天猫|拼多多|支付宝)$/i.test(firstInside)) {
            extractedTitle = firstInside;
          }
        }

        // Приоритет 2: если скобок 【...】 не было (например, ссылка из Poizon / Pinduoduo)
        if (!extractedTitle) {
          extractedTitle = rawText
            .replace(urlMatch[0], '')
            .replace(/【[^】]*】/g, '')
            .replace(/\[[^\]]*\]/g, '')
            .replace(/￥[^￥]*￥/g, '')
            .replace(/\$[^$]*\$/g, '')
            .replace(/\b[A-Za-z0-9]{4,8}\b\s*$/g, '')
            .replace(/(?:复制|打开|或|进行搜索|查看|分享给你|快来看看).*$/gi, '')
            .replace(/[，,：:]+/g, ' ')
            .replace(/\s+/g, ' ')
            .trim();
        }

        // Интуитивно обрезаем до 140 символов по последнему пробелу (по словам)
        if (extractedTitle.length >= 3) {
          if (extractedTitle.length > 140) {
            const cut = extractedTitle.slice(0, 140);
            const lastSpace = cut.lastIndexOf(' ');
            titleInp.value = (lastSpace > 40 ? cut.slice(0, lastSpace) : cut).trim();
          } else {
            titleInp.value = extractedTitle;
          }
        }
      }
      showNotice('✨ Ссылка и название распознаны из текста!');
    }
  }

  const lower = cleanUrl.toLowerCase();
  let label = '';
  detectedPlatform = '';

  if (lower.indexOf('poizon') !== -1 || lower.indexOf('dewu') !== -1 || lower.indexOf('dw4.co') !== -1) {
    detectedPlatform = 'Poizon';
    label = '<span class="platform-chip">👟 Poizon (Dewu)</span>';
  } else if (lower.indexOf('1688.com') !== -1) {
    detectedPlatform = '1688';
    label = '<span class="platform-chip">🏭 1688.com</span>';
  } else if (lower.indexOf('taobao.com') !== -1 || lower.indexOf('tmall.com') !== -1 || lower.indexOf('tb.cn') !== -1) {
    detectedPlatform = 'Taobao';
    label = '<span class="platform-chip">🛍 Taobao / Tmall</span>';
  } else if (lower.indexOf('pinduoduo') !== -1 || lower.indexOf('yangkeduo') !== -1) {
    detectedPlatform = 'Pinduoduo';
    label = '<span class="platform-chip">🍊 Pinduoduo</span>';
  } else if (lower.indexOf('http') === 0) {
    detectedPlatform = 'Другое';
    label = '<span class="platform-chip">🌐 Ссылка распознана</span>';
  }

  if (badge) badge.innerHTML = label;
}

function applyWeightPreset(kg) {
  haptic('light');
  const wInp = document.getElementById('weightInput');
  if (wInp) {
    wInp.value = Number(kg).toFixed(1);
    recalc();
    showNotice('⚖️ Подставлен примерный вес: ' + Number(kg).toFixed(1) + ' кг');
  }
}

function filterGuideSection(cat, btnEl) {
  haptic('light');
  document.querySelectorAll('#guideFilterTabs .sub-tab-btn').forEach(function(b) {
    b.classList.remove('active');
  });
  if (btnEl) btnEl.classList.add('active');

  document.querySelectorAll('.guide-block').forEach(function(card) {
    if (cat === 'ALL' || card.getAttribute('data-gcat') === cat) {
      card.style.display = 'block';
    } else {
      card.style.display = 'none';
    }
  });
}

function openBuyerSupportChat() {
  haptic('light');
  const botUser = String(appData.botUsername || '').replace(/^@/, '').trim();
  const url = botUser ? ['https:', '', 't.me', botUser].join('/') : '';
  const tg = window.Telegram && window.Telegram.WebApp;
  if (url && tg && tg.openTelegramLink) {
    tg.openTelegramLink(url);
  } else if (url) {
    window.open(url, '_blank');
  } else {
    showNotice('Напишите в чат бота, из которого открыто приложение');
  }
}

function adjustCalcQty(delta) {
  haptic('light');
  const inp = document.getElementById('itemQtyInput');
  const cur = Math.max(1, parseInt(inp.value, 10) || 1);
  inp.value = Math.max(1, Math.min(99, cur + delta));
  recalc();
}

function recalc() {
  const cny = parseFloat(document.getElementById('cnyInput').value) || 0;
  const w = parseFloat(document.getElementById('weightInput').value) || 0;
  const qty = parseInt(document.getElementById('itemQtyInput').value, 10) || 1;
  const calc = calculateItemCost(cny, w, qty);

  document.getElementById('resBase').innerText = calc.baseByn.toFixed(2) + ' BYN';
  document.getElementById('resFee').innerText = calc.feeByn.toFixed(2) + ' BYN';
  document.getElementById('resDeliv').innerText = calc.delivByn.toFixed(2) + ' BYN';
  document.getElementById('resTotal').innerText = calc.totalAll.toFixed(2) + ' BYN';

  const delivHint = document.getElementById('resDelivHint');
  if (delivHint) {
    delivHint.style.display = (cny > 0 && w <= 0) ? 'block' : 'none';
  }
}

function copyCalc() {
  const cny = parseFloat(document.getElementById('cnyInput').value) || 0;
  const w = parseFloat(document.getElementById('weightInput').value) || 0;
  const qty = parseInt(document.getElementById('itemQtyInput').value, 10) || 1;
  if (cny <= 0) {
    showNotice('Сначала введите цену товара в юанях (¥)');
    return;
  }
  haptic('light');
  const calc = calculateItemCost(cny, w, qty);
  const title = document.getElementById('itemTitleInput').value.trim();
  const txt = '🧮 Расчёт «' + appData.brandTitle + '»:\n' +
    (title ? ('• Товар: ' + title + '\n') : '') +
    '• Цена: ' + calc.totalCny + ' ¥ (' + qty + ' шт.) по курсу ' + appData.rateCny.toFixed(3) + '\n' +
    '• Выкуп + комиссия: ' + (calc.baseByn + calc.feeByn).toFixed(2) + ' BYN\n' +
    '• Доставка (' + (w > 0 ? (calc.totalWeight.toFixed(2) + ' кг') : 'по факту взвешивания') + '): ' + calc.delivByn.toFixed(2) + ' BYN\n' +
    '💰 Итого: ' + calc.totalAll.toFixed(2) + ' BYN';

  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(txt).then(function() {
      showNotice('📋 Расчёт скопирован в буфер обмена!');
    });
  }
}

function loadCart() {
  try {
    const raw = localStorage.getItem(STORAGE_CART_KEY);
    cart = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(cart)) cart = [];
  } catch (e) {
    cart = [];
  }
}

function saveCart() {
  try { localStorage.setItem(STORAGE_CART_KEY, JSON.stringify(cart)); } catch (e) {}
}

function addToCart() {
  const title = document.getElementById('itemTitleInput').value.trim();
  const link = document.getElementById('itemLinkInput').value.trim();
  const size = document.getElementById('itemSizeInput').value.trim();
  const qty = Math.max(1, parseInt(document.getElementById('itemQtyInput').value, 10) || 1);
  const comment = document.getElementById('itemCommentInput').value.trim();
  const cny = parseFloat(document.getElementById('cnyInput').value) || 0;
  const w = parseFloat(document.getElementById('weightInput').value) || 0;

  if (!title && !link) {
    showNotice('Укажите название товара или вставьте ссылку');
    return;
  }
  if (cny <= 0) {
    showNotice('Укажите цену товара в юанях (¥)');
    return;
  }

  haptic('medium');
  const calc = calculateItemCost(cny, w, qty);
  cart.push({
    platform: detectedPlatform || 'Китай',
    title: title || ('Товар (' + (detectedPlatform || 'Китай') + ')'),
    link: link,
    size: size || 'Не указан',
    qty: qty,
    cny: cny,
    weight: w,
    comment: comment,
    totalByn: calc.totalAll
  });

  saveCart();
  renderCart();

  document.getElementById('itemTitleInput').value = '';
  document.getElementById('itemLinkInput').value = '';
  document.getElementById('itemSizeInput').value = '';
  document.getElementById('itemQtyInput').value = '1';
  document.getElementById('itemCommentInput').value = '';
  document.getElementById('cnyInput').value = '';
  document.getElementById('weightInput').value = '';
  document.getElementById('detectedPlatformBadge').innerHTML = '';
  detectedPlatform = '';
  recalc();

  showNotice('✅ Позиция добавлена в корзину!');
}

function removeFromCart(idx) {
  haptic('light');
  cart.splice(idx, 1);
  saveCart();
  renderCart();
}

function renderCart() {
  const card = document.getElementById('cartCard');
  const box = document.getElementById('cartItemsList');
  const cntEl = document.getElementById('cartCount');
  const sumEl = document.getElementById('cartTotalSum');
  if (!card || !box) return;

  if (cart.length === 0) {
    card.style.display = 'none';
    return;
  }

  card.style.display = 'block';
  cntEl.innerText = cart.length;
  let totalSum = 0;

  box.innerHTML = cart.map(function(it, idx) {
    const calc = calculateItemCost(it.cny, it.weight, it.qty);
    totalSum += calc.totalAll;
    const meta = [
      escapeHtmlApp(it.platform),
      escapeHtmlApp(it.size),
      it.qty + ' шт.',
      calc.totalCny + ' ¥',
      it.weight > 0 ? (calc.totalWeight.toFixed(2) + ' кг') : ''
    ].filter(Boolean).join(' • ');

    return '<div class="cart-item">' +
      '<div class="cart-item-info">' +
        '<div class="cart-item-title">' + (idx + 1) + '. ' + escapeHtmlApp(it.title) + '</div>' +
        '<div class="cart-item-meta">' + meta + '</div>' +
        (it.comment ? ('<div class="cart-item-meta">💬 ' + escapeHtmlApp(it.comment) + '</div>') : '') +
        (it.link ? ('<a class="cart-link" href="' + escapeHtmlApp(it.link) + '" target="_blank">🔗 Открыть ссылку</a>') : '') +
        '<div style="font-size:12.5px; font-weight:700; color:var(--brand); margin-top:3px;">≈ ' + calc.totalAll.toFixed(2) + ' BYN</div>' +
      '</div>' +
      '<button type="button" class="btn-del" onclick="removeFromCart(' + idx + ')" title="Удалить">✕</button>' +
    '</div>';
  }).join('');

  sumEl.innerText = totalSum.toFixed(2) + ' BYN';
}

function submitCartOrder() {
  if (cart.length === 0) return;
  haptic('medium');
  const btn = document.getElementById('btnSendCart');
  btn.disabled = true;
  btn.innerHTML = '<span>Отправка заказа...</span>';

  const summaryLines = cart.map(function(it, idx) {
    const calc = calculateItemCost(it.cny, it.weight, it.qty);
    return (idx + 1) + '. [' + it.platform + '] ' + it.title + ' (' + it.size + ', ' + it.qty + ' шт.) — ' + calc.totalCny + ' ¥ (~' + calc.totalAll.toFixed(2) + ' BYN)';
  });

  callGasJsonp({
    action: 'submitForm',
    formType: 'ORDER',
    items: JSON.stringify(cart),
    details: summaryLines.join('\n')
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
      showNotice('❌ Ошибка отправки: ' + (res ? res.error : 'попробуйте позже'));
    }
  })
  .catch(function() {
    btn.disabled = false;
    btn.innerHTML = '<span>Отправить заказ байеру</span><span>→</span>';
    showNotice('❌ Ошибка сети. Проверьте подключение.');
  });
}
function toggleOrderDetails(el) {
  haptic('light');
  el.classList.toggle('open');
}

function getBatchProgress(statuses) {
  const weights = {
    'Ожидает выкупа': 10,
    'Выкуплен': 30,
    'На складе КНР': 55,
    'Едет в РБ': 80,
    'В Минске': 100
  };
  if (!statuses || statuses.length === 0) return 0;
  let sum = 0;
  statuses.forEach(function(s) { sum += (weights[s] || 15); });
  return Math.round(sum / statuses.length);
}

function getStatusPillClass(st) {
  if (st === 'Ожидает выкупа') return 'pill-wait';
  if (st === 'Выкуплен') return 'pill-bought';
  if (st === 'На складе КНР') return 'pill-cn';
  if (st === 'Едет в РБ') return 'pill-transit';
  if (st === 'В Минске') return 'pill-minsk';
  return 'pill-status';
}

function renderOrdersTab(orders) {
  const batchesView = document.getElementById('batchesView');
  const detailView = document.getElementById('batchDetailView');
  const batchesList = document.getElementById('batchesList');
  if (!batchesView || !detailView || !batchesList) return;

  if (!orders || orders.length === 0) {
    selectedBatchFilter = null;
    batchesView.style.display = 'block';
    detailView.style.display = 'none';
    batchesList.innerHTML = '<div class="card" style="text-align:center; color:var(--text-sec); padding:36px 16px;">' +
      '<div style="font-size:32px; margin-bottom:8px;">📦</div>' +
      '<div style="font-weight:700; color:var(--text); margin-bottom:4px;">Активных заказов пока нет</div>' +
      '<div style="font-size:12.5px;">Оформите первый заказ во вкладке «Заказать»</div>' +
    '</div>';
    return;
  }

  const groups = {};
  orders.forEach(function(o) {
    const b = o.batchId || 'Текущий сбор';
    if (!groups[b]) groups[b] = [];
    groups[b].push(o);
  });

  if (selectedBatchFilter && groups[selectedBatchFilter]) {
    batchesView.style.display = 'none';
    detailView.style.display = 'block';
    renderBatchDetail(selectedBatchFilter, groups[selectedBatchFilter]);
  } else {
    selectedBatchFilter = null;
    batchesView.style.display = 'block';
    detailView.style.display = 'none';

    const batchNames = Object.keys(groups);
    batchesList.innerHTML = batchNames.map(function(bName) {
      const items = groups[bName];
      const pct = getBatchProgress(items.map(function(x) { return x.status; }));
      let bTotal = 0, bDebt = 0, bWeight = 0;
      items.forEach(function(x) { bTotal += x.totalByn; bDebt += x.debtByn; bWeight += x.weight; });

      const statusBadge = pct >= 100
        ? '<span class="pill pill-minsk">🇧🇾 В Минске</span>'
        : (pct >= 80 ? '<span class="pill pill-transit">✈️ Едет в РБ</span>'
        : (pct >= 55 ? '<span class="pill pill-cn">📦 На складе КНР</span>'
        : (pct >= 30 ? '<span class="pill pill-bought">🛍 Выкуплен</span>'
        : '<span class="pill pill-wait">⏳ Сбор / Выкуп</span>')));

      return '<div class="batch-card" data-batch="' + escapeHtmlApp(bName) + '" onclick="openBatchDetail(this.getAttribute(\'data-batch\'))">' +
        '<div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px;">' +
          '<div>' +
            '<div style="font-size:17px; font-weight:800; letter-spacing:-0.3px;">📦 ' + escapeHtmlApp(bName) + '</div>' +
            '<div style="font-size:12px; color:var(--text-sec); margin-top:2px;">Позиций в партии: <b>' + items.length + ' шт.</b></div>' +
          '</div>' +
          statusBadge +
        '</div>' +
        '<div class="progress-wrap">' +
          '<div class="progress-labels"><span>Путь из Китая в Минск</span><span>' + pct + '%</span></div>' +
          '<div class="progress-track"><div class="progress-fill" style="width:' + pct + '%;"></div></div>' +
        '</div>' +
        '<div class="batch-stats">' +
          '<div><div style="font-size:10.5px; color:var(--text-sec);">Вес партии</div><div style="font-size:13px; font-weight:700;">' + (bWeight > 0 ? (bWeight.toFixed(2) + ' кг') : 'ожидается') + '</div></div>' +
          '<div><div style="font-size:10.5px; color:var(--text-sec);">Сумма</div><div style="font-size:13px; font-weight:700;">' + bTotal.toFixed(2) + ' BYN</div></div>' +
          '<div><div style="font-size:10.5px; color:var(--text-sec);">Остаток</div><div style="font-size:13px; font-weight:800; color:' + (bDebt > 0.01 ? 'var(--danger)' : 'var(--brand)') + ';">' + bDebt.toFixed(2) + ' BYN</div></div>' +
        '</div>' +
        '<div style="margin-top:10px; text-align:right; font-size:12px; font-weight:700; color:var(--brand);">Открыть позиции партии →</div>' +
      '</div>';
    }).join('');
  }
}

function openBatchDetail(batchName) {
  haptic('light');
  selectedBatchFilter = batchName;
  renderOrdersTab(appData.orders);
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function backToBatches() {
  haptic('light');
  selectedBatchFilter = null;
  renderOrdersTab(appData.orders);
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function renderBatchDetail(batchName, items) {
  document.getElementById('batchDetailTitle').innerText = '📦 ' + batchName;
  let sumTotal = 0, sumPaid = 0, sumDebt = 0;
  items.forEach(function(o) { sumTotal += o.totalByn; sumPaid += o.paidByn; sumDebt += o.debtByn; });
  document.getElementById('batchDetailSub').innerText = 'Позиций: ' + items.length + ' шт. • Сумма: ' + sumTotal.toFixed(2) + ' BYN • Остаток: ' + sumDebt.toFixed(2) + ' BYN';

  const listEl = document.getElementById('ordersList');
  listEl.innerHTML = items.map(function(o, idx) {
    const payPill = o.debtByn > 0.01
      ? '<span class="pill pill-debt">К доплате: ' + o.debtByn.toFixed(2) + ' BYN</span>'
      : '<span class="pill pill-paid">Оплачено полностью ✓</span>';

    const delivText = o.weight > 0
      ? (o.deliveryByn.toFixed(2) + ' BYN (' + o.weight.toFixed(3) + ' кг)')
      : 'ожидает взвешивания';

    return '<div class="order-card" onclick="toggleOrderDetails(this)">' +
      '<div class="order-top">' +
        '<div class="order-name">' + (idx + 1) + '. ' + escapeHtmlApp(o.name) + '</div>' +
        '<span class="order-chevron">▼</span>' +
      '</div>' +
      (o.link ? ('<a class="cart-link" href="' + escapeHtmlApp(o.link) + '" target="_blank" onclick="event.stopPropagation()">🔗 Открыть ссылку на товар</a>') : '') +
      '<div class="badges-row">' +
        '<span class="pill ' + getStatusPillClass(o.status) + '">' + escapeHtmlApp(o.status) + '</span>' +
        payPill +
      '</div>' +
      '<div class="order-details">' +
        '<div class="det-line"><span>Цена в Китае:</span><b>' + (o.cny > 0 ? (o.cny + ' ¥') : '—') + '</b></div>' +
        '<div class="det-line"><span>Выкуп (с комиссией):</span><b>' + o.buyoutByn.toFixed(2) + ' BYN</b></div>' +
        '<div class="det-line"><span>Доставка в Минск:</span><b>' + delivText + '</b></div>' +
        '<div class="det-line"><span>Итого по позиции:</span><b>' + o.totalByn.toFixed(2) + ' BYN</b></div>' +
        '<div class="det-line"><span>Внесено предоплаты:</span><b style="color:var(--brand);">' + o.paidByn.toFixed(2) + ' BYN</b></div>' +
        '<div class="det-line"><span>Остаток по позиции:</span><b style="color:' + (o.debtByn > 0.01 ? 'var(--danger)' : 'var(--brand)') + ';">' + o.debtByn.toFixed(2) + ' BYN</b></div>' +
      '</div>' +
    '</div>';
  }).join('');
}

function renderClientApprovals(reqs) {
  const badge = document.getElementById('approvalsBadge');
  const box = document.getElementById('clientApprovalsList');
  if (!box) return;

  const list = Array.isArray(reqs) ? reqs : [];
  if (badge) {
    badge.innerText = list.length;
    badge.style.display = list.length > 0 ? 'inline-block' : 'none';
  }

  if (list.length === 0) {
    box.innerHTML = '<div class="card" style="text-align:center; color:var(--text-sec); padding:32px 16px;">' +
      '<div style="font-size:28px; margin-bottom:8px;">✅</div>' +
      '<div style="font-weight:700; color:var(--text); margin-bottom:4px;">Нет заказов на одобрение</div>' +
      '<div style="font-size:12.5px;">Когда вы оформите корзину, байер проверит фактическую цену и размер, и позиция появится здесь</div>' +
    '</div>';
    return;
  }

  box.innerHTML = list.map(function(r) {
    const isCheckedByBuyer = (r.status === 'Обработан');
    const isApprovedByClient = (r.status === 'Одобрена');

        const statusBadge = isCheckedByBuyer
      ? '<span class="pill pill-wait" style="white-space:nowrap;">💬 Ждёт одобрения</span>'
      : (isApprovedByClient
        ? '<span class="pill pill-paid" style="white-space:nowrap;">✅ Одобрено вами</span>'
        : '<span class="pill pill-status" style="white-space:nowrap;">⏳ На проверке</span>');


    const sizeChanged = (r.actualSize && r.actualSize !== r.size);
    const sizeDisplay = sizeChanged
      ? ('<span style="text-decoration:line-through; color:var(--text-sec);">' + escapeHtmlApp(r.size) + '</span> → <b style="color:var(--brand);">' + escapeHtmlApp(r.actualSize) + '</b>')
      : ('<b>' + escapeHtmlApp(r.actualSize || r.size) + '</b>');

    const priceDisplay = isCheckedByBuyer || isApprovedByClient
      ? ('<b>' + r.actualCny + ' ¥</b> (~<b style="color:var(--brand);">' + r.actualByn.toFixed(2) + ' BYN</b> + доставка по весу)')
      : ('<b>' + (r.estCny > 0 ? ((r.estCny * r.qty) + ' ¥ (ожидает проверки)') : 'уточняется байером') + '</b>');

    const actionBtns = isCheckedByBuyer
      ? '<div class="approval-actions">' +
          '<button type="button" class="btn-approve" onclick="respondClientRequest(' + r.rowIdx + ', \'APPROVE\', this)">✅ Одобрить</button>' +
          '<button type="button" class="btn-reject" onclick="respondClientRequest(' + r.rowIdx + ', \'REJECT\', this)">❌ Отказаться</button>' +
        '</div>'
      : '';

            return '<div class="req-card" style="' + (isCheckedByBuyer ? 'border:1.5px solid var(--warn);' : (isApprovedByClient ? 'border:1.5px solid var(--brand);' : '')) + '">' +
      '<div style="display:flex; justify-content:space-between; align-items:flex-start; flex-wrap:wrap; gap:6px; margin-bottom:6px;">' +
        '<div style="font-size:14.5px; font-weight:700; min-width:0; flex:1 1 180px; word-break:break-word;">' + escapeHtmlApp(r.title) + '</div>' +
        statusBadge +
      '</div>' +

      (r.link ? ('<a class="cart-link" href="' + escapeHtmlApp(r.link) + '" target="_blank">🔗 Ссылка на товар (' + escapeHtmlApp(r.platform) + ')</a>') : '') +
      '<div class="det-line" style="margin-top:6px;"><span>Размер / модель:</span><span>' + sizeDisplay + ' (' + r.qty + ' шт.)</span></div>' +
      '<div class="det-line"><span>Итоговая цена выкупа:</span><span>' + priceDisplay + '</span></div>' +
      (r.buyerComment ? ('<div style="margin-top:6px; padding:8px 10px; border-radius:10px; background:var(--warn-soft); color:var(--warn); font-size:12px; font-weight:600;">💬 Комментарий байера: ' + escapeHtmlApp(r.buyerComment) + '</div>') : '') +
      actionBtns +
    '</div>';
  }).join('');
}

function respondClientRequest(rowIdx, decision, btn) {
  if (decision === 'REJECT' && !confirm('Вы уверены, что хотите отказаться от этой позиции? Она будет удалена.')) {
    return;
  }
  haptic('medium');
  beginOptimisticMutation();

  // Мгновенно обновляем или убираем карточку заявки на экране клиента
  if (Array.isArray(appData.clientRequests)) {
    if (decision === 'APPROVE') {
      appData.clientRequests.forEach(function(r) {
        if (Number(r.rowIdx) === Number(rowIdx)) r.status = 'Одобрена';
      });
    } else {
      appData.clientRequests = appData.clientRequests.filter(function(r) {
        return Number(r.rowIdx) !== Number(rowIdx);
      });
    }
    renderClientApprovals(appData.clientRequests);
  }

  showNotice(decision === 'APPROVE'
    ? '✅ Заказ одобрен! Байер получил уведомление.'
    : '❌ Позиция отменена и удалена.');

  callGasJsonp({
    action: 'respondRequest',
    rowIdx: rowIdx,
    decision: decision
  })
  .then(function(res) {
    const ok = Boolean(res && res.ok);
    if (ok) {
      haptic('success');
    } else {
      showNotice('❌ Ошибка: ' + (res ? res.error : 'попробуйте позже'));
      syncData(false);
    }
    endOptimisticMutation(ok);
  })
  .catch(function() {
    showNotice('❌ Ошибка сети.');
    syncData(false);
    endOptimisticMutation(false);
  });
}

function deleteNotificationItem(rowIdx, mode, btnEl) {
  if (mode === 'ALL' && !confirm('Очистить все события из истории?')) return;
  haptic('light');
  beginOptimisticMutation();

  // Мгновенно убираем уведомление(я) с экрана
  if (mode === 'ALL') {
    appData.notifications = [];
    showNotice('🗑 История событий очищена');
  } else {
    appData.notifications = (appData.notifications || []).filter(function(n) {
      return Number(n.rowIdx) !== Number(rowIdx);
    });
  }
  renderNotifsTab(appData.notifications);

  callGasJsonp({
    action: 'deleteNotification',
    rowIdx: rowIdx || 0,
    mode: mode || 'ONE'
  })
  .then(function(res) {
    const ok = Boolean(res && res.ok);
    if (!ok) {
      showNotice('❌ Не удалось удалить событие');
      syncData(false);
    }
    endOptimisticMutation(ok);
  })
  .catch(function() {
    syncData(false);
    endOptimisticMutation(false);
  });
}

function renderNotifsTab(notifs) {
  const listEl = document.getElementById('notifsList');
  const clearBtn = document.getElementById('btnClearAllNotifs');
  const items = Array.isArray(notifs) ? notifs : [];

  if (clearBtn) {
    clearBtn.style.display = items.length > 0 ? 'inline-block' : 'none';
  }

  if (items.length === 0) {
    listEl.innerHTML = '<div class="card" style="text-align:center; color:var(--text-sec); padding:36px 16px;">' +
      '<div style="font-size:32px; margin-bottom:8px;">🔔</div>' +
      '<div style="font-weight:700; color:var(--text); margin-bottom:4px;">Уведомлений пока нет</div>' +
      '<div style="font-size:12.5px;">Здесь будет отображаться история статусов ваших посылок</div>' +
    '</div>';
    return;
  }

  listEl.innerHTML = items.map(function(n) {
    return '<div class="notif-card ' + (n.isNew ? 'unread' : '') + '">' +
      '<div class="notif-head">' +
        '<div class="notif-title">' + (n.isNew ? '🟢 ' : '') + escapeHtmlApp(n.title) + '</div>' +
        '<div style="display:flex; align-items:center; gap:6px; flex-shrink:0;">' +
          '<div class="notif-date">' + escapeHtmlApp(n.date) + '</div>' +
          '<button type="button" class="notif-del-btn" onclick="deleteNotificationItem(' + n.rowIdx + ', \'ONE\', this)" title="Удалить">✕</button>' +
        '</div>' +
      '</div>' +
      '<div class="notif-body">' + escapeHtmlApp(n.body) + '</div>' +
    '</div>';
  }).join('');
}

function copyReqNumberOnly() {
  haptic('medium');
  const raw = String(appData.requisites || '').trim();
  if (!raw) return;

  const cardMatch = raw.match(/(?:\d[\s-]*){12,19}/);
  const phoneMatch = raw.match(/(?:\+375|80)[\s()-]*\d{2}[\s()-]*\d{3}[\s()-]*\d{2}[\s()-]*\d{2}/);
  const extracted = cardMatch
    ? cardMatch[0].replace(/[\s-]+/g, '')
    : (phoneMatch ? phoneMatch[0].replace(/[\s()-]+/g, '') : raw);

  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(extracted).then(function() {
      showNotice(extracted !== raw ? ('💳 Скопировано: ' + extracted) : '📋 Реквизиты скопированы!');
    });
  }
}

function copyReq() {
  haptic('light');
  const txt = appData.requisites || '';
  if (!txt) return;
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(txt).then(function() {
      showNotice('📋 Реквизиты скопированы!');
    });
  }
}

function submitDeliveryRequest() {
  const addr = document.getElementById('delivAddress').value.trim();
  const method = document.getElementById('delivMethod').value;
  if (!addr) {
    showNotice('Укажите ФИО, телефон, город и № отделения / адрес доставки');
    return;
  }

  haptic('medium');
  const btn = document.getElementById('btnSendDeliv');
  btn.disabled = true;
  btn.innerHTML = '<span>Отправка адреса...</span>';

  const details = 'Способ доставки: ' + method + '\nПолучатель и адрес: ' + addr;
  callGasJsonp({
    action: 'submitForm',
    formType: 'DELIVERY',
    details: details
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
      showNotice('❌ Ошибка отправки: ' + (res ? res.error : 'попробуйте позже'));
    }
  })
  .catch(function() {
    btn.disabled = false;
    btn.innerHTML = '<span>Отправить адрес для посылки</span><span>→</span>';
    showNotice('❌ Ошибка сети.');
  });
}

function openFullChatIdModal() {
  haptic('light');
  const chatId = String(appData.resolvedChatId || '—').trim();
  const uName = String(appData.resolvedUsername || '—').trim();
  const fName = String(appData.clientFullName || uName || 'Клиент').trim();

  const idEl = document.getElementById('fullChatIdValue');
  const metaEl = document.getElementById('fullChatIdMeta');
  if (idEl) idEl.innerText = chatId;
  if (metaEl) metaEl.innerText = fName + (uName && uName !== chatId ? (' • ' + uName) : '');

  const modal = document.getElementById('chatIdModal');
  if (modal) modal.classList.add('show');
}

function closeChatIdModal() {
  const modal = document.getElementById('chatIdModal');
  if (modal) modal.classList.remove('show');
}

function copyFullChatId() {
  haptic('medium');
  const chatId = String(appData.resolvedChatId || '').trim();
  if (!chatId) return;
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(chatId).then(function() {
      showNotice('📋 Chat ID скопирован: ' + chatId);
      closeChatIdModal();
    });
  }
}

function applyVirtualCardTierTheme(issuedTotalByn) {
  const vCard = document.getElementById('virtualPayCard');
  const statusPill = document.getElementById('vCardStatusPill');
  const total = Number(issuedTotalByn) || 0;

  if (!vCard) return;
  vCard.classList.remove('tier-start', 'tier-platinum', 'tier-gold');

  if (total >= 1500) {
    vCard.classList.add('tier-gold');
    if (statusPill) statusPill.innerText = '👑 ЗОЛОТО';
  } else if (total >= 500) {
    vCard.classList.add('tier-platinum');
    if (statusPill) statusPill.innerText = '💎 ПЛАТИНА';
  } else {
    vCard.classList.add('tier-start');
    if (statusPill) statusPill.innerText = '🥉 СТАРТ';
  }
}

function showAccessScreen(reason, res) {
  const screen = document.getElementById('accessScreen');
  if (!screen) return;

  const brand = (res && res.brandTitle) || 'Карманный байер';
  const botUser = (res && res.botUsername) || '';
  const iconEl = document.getElementById('accessIcon');
  const titleEl = document.getElementById('accessTitle');
  const descEl = document.getElementById('accessDesc');
  const manualBox = document.getElementById('manualUrlSetupBox');
  const btnTg = document.getElementById('btnOpenBotTg');

  if (manualBox) manualBox.style.display = 'none';
  if (btnTg) btnTg.style.display = 'none';

  if (reason === 'NO_URL') {
    if (iconEl) iconEl.innerText = '🔗';
    if (titleEl) titleEl.innerText = 'Подключение таблицы';
    if (descEl) descEl.innerText = 'Вставьте ссылку развертывания Google Apps Script (/exec), чтобы подключить приложение к вашей таблице:';
    if (manualBox) manualBox.style.display = 'block';
  } else if (reason === 'GLOBAL_BLOCK') {
    if (iconEl) iconEl.innerText = '🛠';
    if (titleEl) titleEl.innerText = 'Техническое обслуживание';
    if (descEl) descEl.innerText = 'Сервис «' + brand + '» временно приостановлен администратором. Попробуйте зайти позже.';
  } else if (reason === 'USER_BLOCKED') {
    if (iconEl) iconEl.innerText = '⛔';
    if (titleEl) titleEl.innerText = 'Доступ ограничен';
    if (descEl) descEl.innerText = 'Ваш аккаунт заблокирован администратором сервиса «' + brand + '».';
  } else if (reason === 'PENDING_APPROVAL') {
    if (iconEl) iconEl.innerText = '⏳';
    if (titleEl) titleEl.innerText = 'Заявка на рассмотрении';
    if (descEl) descEl.innerText = 'Ваша заявка на доступ в «' + brand + '» уже отправлена байеру! Как только администратор подтвердит её, приложение откроется автоматически.';
  } else if (reason === 'NOT_REGISTERED') {
    if (iconEl) iconEl.innerText = '🔐';
    if (titleEl) titleEl.innerText = 'Закрытый клуб «' + brand + '»';
    if (descEl) descEl.innerText = 'Для получения доступа перейдите в Telegram-бот и нажмите /start — ваша заявка будет передана байеру на одобрение.';
    if (botUser && btnTg) {
      btnTg.href = ['https:', '', 't.me', botUser.replace(/^@/, '')].join('/');
      btnTg.style.display = 'flex';
    }
  } else {
    if (iconEl) iconEl.innerText = '📱';
    if (titleEl) titleEl.innerText = 'Откройте в Telegram';
    const detailStr = (res && res.denyDetail) ? ('\n\n[' + res.denyDetail + ']') : '';
    if (descEl) descEl.innerText = 'Это приложение защищено криптографической проверкой Telegram и работает только внутри официального мессенджера Telegram.' + detailStr;
    if (botUser && btnTg) {
      btnTg.href = ['https:', '', 't.me', botUser.replace(/^@/, '')].join('/');
      btnTg.style.display = 'flex';
    }
  }

  screen.classList.add('show');
}

function hideBootLoader() {
  const loader = document.getElementById('bootLoaderOverlay');
  if (!loader || loader.classList.contains('hide')) return;
  loader.classList.add('hide');
  setTimeout(function() {
    if (loader.parentNode) loader.parentNode.removeChild(loader);
  }, 600);
}

function applyDataToUI(res, isBackground) {
  if (!res || res.accessDenied || res.ok === false) {
    showAccessScreen((res && res.denyReason) || 'NOT_TELEGRAM', {
      denyDetail: (res && (res.denyDetail || res.error)) || 'EMPTY_RESPONSE'
    });
    return;
  }

  const accScreen = document.getElementById('accessScreen');
  if (accScreen) accScreen.classList.remove('show');

  appData = Object.assign({}, appData, res);
  document.title = appData.brandTitle || 'Карманный байер';

  const headerTitleEl = document.getElementById('headerTitle');
  const headerSubEl = document.getElementById('headerSub');
  applyHolidayTheme(res.holidayTheme || 'AUTO');
  if (headerTitleEl) headerTitleEl.innerText = appData.brandTitle || 'Карманный байер';
  if (headerSubEl) headerSubEl.innerText = appData.brandSub || 'Китай → Минск';

  const greetEl = document.getElementById('heroGreeting');
if (greetEl) {
  const firstWord = String(res.clientFullName || res.resolvedUsername || '').trim().split(' ')[0];
  const isNy = currentAppliedHoliday === 'NEWYEAR';
  if (isNy) {
    greetEl.innerText = firstWord
      ? ('🎄 С Новым годом, ' + firstWord + '! Готовы к выгодным заказам из Китая?')
      : '🎄 С Новым годом! Рассчитайте заказ или добавьте в корзину';
  } else {
    greetEl.innerText = firstWord
      ? ('👋 Привет, ' + firstWord + '! Готовы к новым покупкам из Китая?')
      : '👋 Добро пожаловать! Рассчитайте заказ или добавьте в корзину';
  }
}

  const vCardBrandEl = document.getElementById('vCardBrand');
  if (vCardBrandEl) {
    vCardBrandEl.innerText = (appData.brandTitle || 'КАРМАННЫЙ БАЙЕР').toUpperCase() + ' • PAY';
  }

  const vCardNumEl = document.getElementById('vCardNumber');
  if (vCardNumEl) {
    const cid = String(res.resolvedChatId || '').trim();
    vCardNumEl.innerText = cid
      ? ('ID •••• •••• ' + cid.slice(-4).padStart(4, '0'))
      : 'ID •••• •••• 0000';
  }

  applyVirtualCardTierTheme(res.issuedTotalByn);

  const liveRateEl = document.getElementById('liveRate');
  if (liveRateEl) liveRateEl.innerText = Number(appData.rateCny || 0).toFixed(3);

  const balVal = Number(res.balance) || 0;
  const activeTotalVal = Number(res.fin && res.fin.total) || 0;
  const activeDebtVal = Number(res.fin && res.fin.debt) || 0;

  const payBalanceEl = document.getElementById('payBalance');
  const payTotalEl = document.getElementById('payTotal');
  const payDebtEl = document.getElementById('payDebt');
  renderClientPaymentHelpers(res);
  if (payBalanceEl) payBalanceEl.innerText = balVal.toFixed(2) + ' BYN';
  if (payTotalEl) payTotalEl.innerText = activeTotalVal.toFixed(2) + ' BYN';
  if (payDebtEl) {
    payDebtEl.innerText = activeDebtVal.toFixed(2) + ' BYN';
    payDebtEl.style.color = activeDebtVal > 0.01 ? '#fca5a5' : '#6ee7b7';
  }

  const reqBoxEl = document.getElementById('reqBox');
  if (reqBoxEl) reqBoxEl.innerText = appData.requisites || 'Реквизиты не заданы. Уточните у байера.';

  const badge = document.getElementById('notifBadge');
  if (badge) {
    if (appData.unreadCount > 0) {
      badge.innerText = appData.unreadCount;
      badge.style.display = 'inline-block';
    } else {
      badge.style.display = 'none';
    }
  }

  recalc();
  renderCart();
  renderOrdersTab(appData.orders);
  renderClientApprovals(appData.clientRequests);
  renderNotifsTab(appData.notifications);

  if (typeof renderProfileSection === 'function') {
    renderProfileSection(res, isBackground);
  }

  const adminHash = res.admin ? JSON.stringify(res.admin) : '';
  if (!isBackground || adminHash !== lastAdminHash) {
    lastAdminHash = adminHash;
    if (typeof renderAdminSection === 'function') {
      renderAdminSection(res, isBackground);
    }
  }
  hideBootLoader();
}

function syncData(isBackgroundSync) {
  if (isBackgroundSync && isUiBusyWithEdits()) {
    return Promise.resolve();
  }
  const sub = document.querySelector('.boot-loader-sub');
  if (!isBackgroundSync && sub) sub.innerText = 'Запрос данных с сервера...';

  return callGasJsonp({ action: 'getData' })
    .then(function(res) {
      if (isBackgroundSync && (activeMutationsCount > 0 || Date.now() < postMutationCooldownUntil)) {
        return;
      }
      if (!isBackgroundSync && sub) sub.innerText = 'Ответ получен, отрисовка...';
      applyDataToUI(res, Boolean(isBackgroundSync));
      restoreGlobalDirtyInputs();
      hideBootLoader();
    })
    .catch(function(err) {
      hideBootLoader();
      if (!isBackgroundSync) {
        const msg = (err && err.message) ? err.message : 'UNKNOWN';
        showAccessScreen(msg === 'NO_GAS_URL' ? 'NO_URL' : 'NOT_TELEGRAM', {
          denyDetail: 'FETCH_FAIL: ' + msg
        });
      }
    });
}


function manualRefresh(btn) {
  haptic('light');
  const orig = btn.innerText;
  btn.innerText = '↻ ...';
  btn.disabled = true;
  syncData(false).finally(function() {
    btn.innerText = orig;
    btn.disabled = false;
  });
}
function startMiniAppBoot() {
  initTheme();
  applyHolidayTheme('AUTO');
  loadCart();
  renderCart();

  if (!getGasUrl()) {
    showAccessScreen('NO_URL', null);
    return;
  }

  let attempts = 0;
  function bootWithTelegram() {
    const tg = window.Telegram && window.Telegram.WebApp;
    if (tg) {
      tg.ready();
      tg.expand();
      if (tg.initData || attempts >= 15) {
        syncData(false);
        setInterval(function() {
          if (document.visibilityState === 'visible') {
            syncData(true);
          }
        }, 25000);
        return;
      }
    }
    attempts++;
    if (attempts <= 15) {
      setTimeout(bootWithTelegram, 100);
    } else {
      syncData(false);
    }
  }

  bootWithTelegram();
}

if (document.readyState === 'loading') {
  window.addEventListener('DOMContentLoaded', startMiniAppBoot);
} else {
  startMiniAppBoot();
}

const BRAND_3D_ICONS = [
  '<svg viewBox="0 0 32 32" width="30" height="30" fill="none"><defs><linearGradient id="b3d1" x1="4" y1="8" x2="28" y2="28" gradientUnits="userSpaceOnUse"><stop offset="0%" stop-color="#34d399"/><stop offset="100%" stop-color="#059669"/></linearGradient></defs><path d="M11.5 10V8C11.5 5.5 13.5 3.5 16 3.5C18.5 3.5 20.5 5.5 20.5 8V10" stroke="#10b981" stroke-width="2.6" stroke-linecap="round"/><path d="M6 10.5C6.1 9.5 7 8.8 8 8.8H24C25 8.8 25.9 9.5 26 10.5L27.5 25C27.7 26.8 26.3 28.4 24.5 28.4H7.5C5.7 28.4 4.3 26.8 4.5 25L6 10.5Z" fill="url(#b3d1)"/><path d="M12.5 14.5C12.5 16.4 14.1 18 16 18C17.9 18 19.5 16.4 19.5 14.5" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/></svg>',
  '<svg viewBox="0 0 32 32" width="30" height="30" fill="none"><defs><linearGradient id="b3d2" x1="16" y1="3" x2="16" y2="29" gradientUnits="userSpaceOnUse"><stop offset="0%" stop-color="#fde68a"/><stop offset="50%" stop-color="#f59e0b"/><stop offset="100%" stop-color="#b45309"/></linearGradient></defs><path d="M16 3.5L27.5 9.8L16 16L4.5 9.8L16 3.5Z" fill="#fde68a"/><path d="M4.5 9.8L16 16V28.5L4.5 22.2V9.8Z" fill="url(#b3d2)"/><path d="M27.5 9.8L16 16V28.5L27.5 22.2V9.8Z" fill="#d97706"/><path d="M10.2 6.6L21.8 12.8" stroke="#fff" stroke-width="2" stroke-linecap="round"/></svg>',
  '<svg viewBox="0 0 32 32" width="30" height="30" fill="none"><defs><linearGradient id="b3d3" x1="4" y1="6" x2="28" y2="26" gradientUnits="userSpaceOnUse"><stop offset="0%" stop-color="#60a5fa"/><stop offset="100%" stop-color="#1d4ed8"/></linearGradient></defs><path d="M27.5 5.5L4.5 15.2L13.2 18.4L23.5 9.5L15.8 19.6L22.8 25.5L27.5 5.5Z" fill="url(#b3d3)"/><path d="M13.2 18.4L14.5 25.8L18.2 21.6" fill="#1e40af"/></svg>'
];

(function initBrandIconCarousel() {
  let idx = 0;
  function renderStep() {
    const box = document.getElementById('brandAnimIcon');
    if (!box) return;
    box.style.opacity = '0';
    box.style.transform = 'scale(0.82)';
    setTimeout(function() {
      box.innerHTML = BRAND_3D_ICONS[idx % BRAND_3D_ICONS.length];
      box.style.opacity = '1';
      box.style.transform = 'scale(1)';
      idx++;
    }, 180);
  }
  renderStep();
  setInterval(renderStep, 3400);
})();
(function initInteractivePayCard() {
  const card = document.getElementById('virtualPayCard');
  if (!card) return;

  function handleTouchMove(clientX, clientY) {
    const rect = card.getBoundingClientRect();
    const x = (clientX - rect.left) / rect.width - 0.5;
    const y = (clientY - rect.top) / rect.height - 0.5;
    const rotY = (x * 12).toFixed(2);
    const rotX = (-y * 10).toFixed(2);
    card.style.transform = 'perspective(700px) rotateX(' + rotX + 'deg) rotateY(' + rotY + 'deg) scale(0.985)';
  }

  function resetCard() {
    card.classList.remove('is-pressed');
    card.style.transform = '';
  }

  card.addEventListener('touchstart', function(e) {
    card.classList.add('is-pressed');
    haptic('light');
    if (e.touches && e.touches[0]) {
      handleTouchMove(e.touches[0].clientX, e.touches[0].clientY);
    }
  }, { passive: true });

  card.addEventListener('touchmove', function(e) {
    if (e.touches && e.touches[0]) {
      handleTouchMove(e.touches[0].clientX, e.touches[0].clientY);
    }
  }, { passive: true });

  card.addEventListener('touchend', resetCard);
  card.addEventListener('touchcancel', resetCard);
  card.addEventListener('mousedown', function(e) {
    card.classList.add('is-pressed');
    handleTouchMove(e.clientX, e.clientY);
  });
  card.addEventListener('mouseup', resetCard);
  card.addEventListener('mouseleave', resetCard);
})();
(function initAutoHideBootLoader() {
  function dismissLoader() {
    const loader = document.getElementById('bootLoaderOverlay');
    if (!loader || loader.classList.contains('hide')) return;
    loader.classList.add('hide');
    setTimeout(function() {
      if (loader && loader.parentNode) loader.parentNode.removeChild(loader);
    }, 600);
  }

  // 1. Следим за появлением актуального курса в шапке
  const rateEl = document.getElementById('headerRate') || document.querySelector('.rate-pill');
  if (rateEl) {
    const isRateReady = function(txt) {
      const t = (txt || '').trim();
      return t.length > 0 && !t.includes('...') && !t.includes('—') && !t.includes('Загрузка');
    };

    if (isRateReady(rateEl.textContent)) {
      setTimeout(dismissLoader, 350);
    } else {
      const obs = new MutationObserver(function() {
        if (isRateReady(rateEl.textContent)) {
          obs.disconnect();
          setTimeout(dismissLoader, 350);
        }
      });
      obs.observe(rateEl, { childList: true, subtree: true, characterData: true });
    }
  }

  // 2. Резервный страховочный таймер (на случай, если сеть зависла или курс в кэше)
  setTimeout(dismissLoader, 6500);
})();
(function initIosKeyboardDismiss() {
  // 1. Закрытие клавиатуры при нажатии "Ввод" (Enter) в любом <input>
  document.addEventListener('keydown', function(e) {
    if (e.key === 'Enter' || e.keyCode === 13) {
      const el = e.target;
      if (el && el.tagName === 'INPUT') {
        e.preventDefault();
        el.blur();
      }
    }
  });

  // 2. Закрытие клавиатуры при тапе по пустой области экрана вне полей ввода (для iOS)
  document.addEventListener('touchstart', function(e) {
    const active = document.activeElement;
    if (!active || (active.tagName !== 'INPUT' && active.tagName !== 'TEXTAREA' && active.tagName !== 'SELECT')) {
      return;
    }
    const target = e.target;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.closest('label'))) {
      return;
    }
    active.blur();
  }, { passive: true });
})();
function renderClientPaymentHelpers(res) {
  const hintBox = document.getElementById('clientPaySmartHintBox');
  const rcptBox = document.getElementById('clientRecentReceiptsBox');
  const bal = Number(res.balance) || 0;
  const debt = Number(res.fin && res.fin.debt) || 0;
  const netToPay = Math.max(0, Math.round((debt - bal) * 100) / 100);

    if (hintBox) {
    if (debt > 0.01 && bal > 0.01 && netToPay > 0.01) {
      hintBox.innerHTML =
        '<div class="card" style="padding:13px 15px; margin-bottom:12px;">' +
          '<div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:4px;">' +
            '<span style="font-size:13px; font-weight:800; color:var(--text);">💳 Расчёт к доплате</span>' +
            '<span class="pill pill-wait">Остаток: ' + netToPay.toFixed(2) + ' BYN</span>' +
          '</div>' +
          '<div style="font-size:12.5px; color:var(--text-sec);">' +
            'С учётом вашего баланса (<b style="color:var(--text);">' + bal.toFixed(2) + ' BYN</b>) осталось перевести <b style="color:var(--brand);">' + netToPay.toFixed(2) + ' BYN</b>.' +
          '</div>' +
        '</div>';
    } else if (debt > 0.01 && bal >= debt - 0.01) {
      hintBox.innerHTML =
        '<div class="card" style="padding:13px 15px; margin-bottom:12px;">' +
          '<div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:4px;">' +
            '<span style="font-size:13px; font-weight:800; color:var(--text);">💳 Баланс карты Pay</span>' +
            '<span class="pill pill-paid">✅ Достаточно средств</span>' +
          '</div>' +
          '<div style="font-size:12.5px; color:var(--text-sec);">' +
            'Средств на карте (<b style="color:var(--brand);">' + bal.toFixed(2) + ' BYN</b>) полностью хватает для закрытия текущего долга.' +
          '</div>' +
        '</div>';
    } else {
      hintBox.innerHTML = '';
    }
  }
   if (rcptBox) {
    const list = Array.isArray(res.clientReceipts) ? res.clientReceipts : [];
    const latest = list[0];
    if (!latest) {
      rcptBox.innerHTML = '';
      return;
    }

    if (latest.status === 'Ожидает') {
      rcptBox.innerHTML =
        '<div class="card" style="padding:13px 15px; margin-bottom:12px;">' +
          '<div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:4px;">' +
            '<span style="font-size:13px; font-weight:800; color:var(--text);">🧾 Статус последнего чека</span>' +
            '<span class="pill pill-wait">⏳ На проверке</span>' +
          '</div>' +
          '<div style="font-size:12.5px; color:var(--text-sec);">' +
            'Чек на сумму <b style="color:var(--text);">' + Number(latest.declaredSum).toFixed(2) + ' BYN</b> отправлен байеру и ожидает подтверждения.' +
          '</div>' +
        '</div>';
    } else if (latest.status === 'Зачислен') {
      const credited = Number(latest.creditedSum) > 0 ? Number(latest.creditedSum) : Number(latest.declaredSum);
      rcptBox.innerHTML =
        '<div class="card" style="padding:13px 15px; margin-bottom:12px;">' +
          '<div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:4px;">' +
            '<span style="font-size:13px; font-weight:800; color:var(--text);">🧾 Статус последнего чека</span>' +
            '<span class="pill pill-paid">✅ Зачислен</span>' +
          '</div>' +
          '<div style="font-size:12.5px; color:var(--text-sec);">' +
            'На баланс карты Pay зачислено <b style="color:var(--brand);">+' + credited.toFixed(2) + ' BYN</b>.' +
          '</div>' +
        '</div>';
    } else {
      rcptBox.innerHTML =
        '<div class="card" style="padding:13px 15px; margin-bottom:12px;">' +
          '<div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:4px;">' +
            '<span style="font-size:13px; font-weight:800; color:var(--text);">🧾 Статус последнего чека</span>' +
            '<span class="pill pill-debt">❌ Отклонён</span>' +
          '</div>' +
          '<div style="font-size:12.5px; color:var(--text-sec);">' +
            'Чек на <b style="color:var(--text);">' + Number(latest.declaredSum).toFixed(2) + ' BYN</b> не подтверждён. Уточните детали у байера.' +
          '</div>' +
        '</div>';
    }
  }
}
// === ДВИЖОК ПРАЗДНИЧНЫХ ТЕМ ===
function resolveActiveHolidayTheme(overrideMode) {
  const mode = String(overrideMode || 'AUTO').trim().toUpperCase();
  if (mode === 'OFF') return 'NONE';
  if (['NEWYEAR', 'LOVE', 'SPRING', 'SALE'].indexOf(mode) !== -1) return mode;

  const now = new Date();
  const m = now.getMonth() + 1; // 1..12
  const d = now.getDate();      // 1..31

  // 20 декабря — 14 января: Новый год и Рождество
  if ((m === 12 && d >= 20) || (m === 1 && d <= 14)) return 'NEWYEAR';
  // 11 — 15 февраля: День влюблённых
  if (m === 2 && d >= 11 && d <= 15) return 'LOVE';
  // 1 — 10 марта: Весна / 8 Марта
  if (m === 3 && d >= 1 && d <= 10) return 'SPRING';
  // 8 — 13 ноября и 24 — 30 ноября: 11.11 и Black Friday в Китае
  if (m === 11 && ((d >= 8 && d <= 13) || (d >= 24 && d <= 30))) return 'SALE';

  return 'NONE';
}

let currentAppliedHoliday = '';

function applyHolidayTheme(overrideMode) {
  const theme = resolveActiveHolidayTheme(overrideMode);
  if (theme === currentAppliedHoliday) return;
  currentAppliedHoliday = theme;

  document.body.classList.remove('holiday-newyear', 'holiday-love', 'holiday-spring', 'holiday-sale');

  let layer = document.getElementById('holidayParticlesLayer');
  if (layer) layer.remove();

  if (theme === 'NONE') return;

  const classMap = {
    NEWYEAR: 'holiday-newyear',
    LOVE: 'holiday-love',
    SPRING: 'holiday-spring',
    SALE: 'holiday-sale'
  };
  const symbolsMap = {
    NEWYEAR: ['❄️', '✨', '❅'],
    LOVE: ['💖', '✨', '🤍'],
    SPRING: ['🌸', '🌷', '✨'],
    SALE: ['🔥', '⚡', '✨']
  };

  document.body.classList.add(classMap[theme]);

  layer = document.createElement('div');
  layer.id = 'holidayParticlesLayer';
  layer.className = 'holiday-particles-layer';

  const icons = symbolsMap[theme] || ['✨'];
  const count = 12; // Оптимальное количество частиц без нагрузки на батарею
  let html = '';

  for (let i = 0; i < count; i++) {
    const sym = icons[i % icons.length];
    const leftPct = Math.round((i / count) * 94 + Math.random() * 5);
    const durationSec = (7 + Math.random() * 6).toFixed(1);
    const delaySec = (Math.random() * 6).toFixed(1);
    const sizePx = Math.round(11 + Math.random() * 6);
    const driftPx = Math.round(-22 + Math.random() * 44);

    html += '<span class="holiday-particle" style="left:' + leftPct + '%; font-size:' + sizePx + 'px; animation-duration:' + durationSec + 's; animation-delay:-' + delaySec + 's; --drift-x:' + driftPx + 'px;">' + sym + '</span>';
  }

  layer.innerHTML = html;
  document.body.appendChild(layer);
}
