let previousTabBeforeProfile = 'calc';
let currentReviewStars = 5;

const SIZE_CHART_DATA = [
  { cm: 22.5, eu: '36', us: '4', uk: '3.5', cloth: 'XS (42)' },
  { cm: 23.0, eu: '36.5', us: '4.5', uk: '4', cloth: 'XS (42)' },
  { cm: 23.5, eu: '37.5', us: '5', uk: '4.5', cloth: 'S (44)' },
  { cm: 24.0, eu: '38', us: '5.5', uk: '5', cloth: 'S (44)' },
  { cm: 24.5, eu: '39', us: '6.5', uk: '5.5', cloth: 'S / M' },
  { cm: 25.0, eu: '40', us: '7', uk: '6', cloth: 'M (46)' },
  { cm: 25.5, eu: '40.5', us: '7.5', uk: '6.5', cloth: 'M (46)' },
  { cm: 26.0, eu: '41', us: '8', uk: '7', cloth: 'M / L' },
  { cm: 26.5, eu: '42', us: '8.5', uk: '7.5', cloth: 'L (48)' },
  { cm: 27.0, eu: '42.5', us: '9', uk: '8', cloth: 'L (48)' },
  { cm: 27.5, eu: '43', us: '9.5', uk: '8.5', cloth: 'L / XL' },
  { cm: 28.0, eu: '44', us: '10', uk: '9', cloth: 'XL (50)' },
  { cm: 28.5, eu: '44.5', us: '10.5', uk: '9.5', cloth: 'XL (50)' },
  { cm: 29.0, eu: '45', us: '11', uk: '10', cloth: 'XXL (52)' },
  { cm: 29.5, eu: '45.5', us: '11.5', uk: '10.5', cloth: 'XXL (52)' },
  { cm: 30.0, eu: '46', us: '12', uk: '11', cloth: '3XL (54)' }
];

function toggleProfileTab() {
  haptic('light');
  const profTab = document.getElementById('tab-profile');
  if (profTab && profTab.classList.contains('active')) {
    closeProfileTab();
    return;
  }
  const activeTab = document.querySelector('.tab.active');
  if (activeTab && activeTab.id !== 'tab-profile') {
    previousTabBeforeProfile = activeTab.id.replace('tab-', '');
  }
  switchTab('profile', null);
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function closeProfileTab() {
  haptic('light');
  switchTab(previousTabBeforeProfile || 'calc', null);
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function addCurrentToWishlist() {
  haptic('medium');
  const title = document.getElementById('itemTitleInput').value.trim();
  const link = document.getElementById('itemLinkInput').value.trim();
  const size = document.getElementById('itemSizeInput').value.trim() || 'Не указан';
  const cny = parseFloat(document.getElementById('cnyInput').value) || 0;
  const w = parseFloat(document.getElementById('weightInput').value) || 0;

  if (!title && !link) {
    showNotice('Укажите название товара или ссылку, чтобы сохранить в вишлист!');
    return;
  }

  const platObj = detectPlatform(link) || { name: 'Другое', cls: 'plat-other' };
  if (!appData.profile) appData.profile = { footCm: '', heightCm: '', weightKg: '', defaultAddress: '', wishlist: [] };
  if (!Array.isArray(appData.profile.wishlist)) appData.profile.wishlist = [];

  appData.profile.wishlist.unshift({
    platform: platObj.name,
    platCls: platObj.cls,
    title: title || 'Товар из Китая',
    link: link,
    size: size,
    cny: cny,
    weight: w
  });

  if (appData.profile.wishlist.length > 30) {
    appData.profile.wishlist = appData.profile.wishlist.slice(0, 30);
  }

  renderWishlist();
  callGasJsonp({
    action: 'saveProfile',
    profile: JSON.stringify({ wishlist: appData.profile.wishlist })
  }).catch(function() {});

  haptic('success');
  showNotice('🤍 Сохранено в ваш личный вишлист (иконка 👤 вверху)!');
}

function moveWishlistItemToCart(idx) {
  haptic('medium');
  const wl = (appData.profile && Array.isArray(appData.profile.wishlist)) ? appData.profile.wishlist : [];
  const item = wl[idx];
  if (!item) return;

  const calc = calculateItemCost(Number(item.cny) || 0, Number(item.weight) || 0, 1);
  cartItems.push({
    platform: item.platform || 'Другое',
    platCls: item.platCls || 'plat-other',
    title: item.title || 'Товар из Китая',
    link: item.link || '',
    size: item.size || 'Не указан',
    qty: 1,
    comment: '',
    cny: Number(item.cny) || 0,
    weight: Number(item.weight) || 0,
    totalByn: Number(calc.totalAll.toFixed(2))
  });

  renderCart();
  switchTab('calc', null);
  haptic('success');
  showNotice('🛒 Товар перенесён в корзину по актуальному курсу!');
}

function removeWishlistItem(idx) {
  haptic('light');
  if (!appData.profile || !Array.isArray(appData.profile.wishlist)) return;
  appData.profile.wishlist.splice(idx, 1);
  renderWishlist();
  callGasJsonp({
    action: 'saveProfile',
    profile: JSON.stringify({ wishlist: appData.profile.wishlist })
  }).catch(function() {});
}

function renderWishlist() {
  const box = document.getElementById('wishlistContainer');
  const cntEl = document.getElementById('wishlistCount');
  const dotEl = document.getElementById('profileWishDot');
  const wl = (appData.profile && Array.isArray(appData.profile.wishlist)) ? appData.profile.wishlist : [];

  if (cntEl) cntEl.innerText = wl.length;
  if (dotEl) dotEl.style.display = wl.length > 0 ? 'block' : 'none';
  if (!box) return;

  if (wl.length === 0) {
    box.innerHTML = '<div style="font-size:12.5px; color:var(--text-sec); text-align:center; padding:12px 0;">Вишлист пока пуст. Нажмите «🤍 В вишлист» на вкладке «Заказать», чтобы отложить товар.</div>';
    return;
  }

  box.innerHTML = wl.map(function(it, idx) {
    const cny = Number(it.cny) || 0;
    const w = Number(it.weight) || 0;
    const calc = calculateItemCost(cny, w, 1);
    const priceLabel = cny > 0 ? (cny + ' ¥ → <b>' + calc.totalAll.toFixed(2) + ' BYN</b>' + (w <= 0 ? ' (выкуп)' : '')) : 'цена не указана';

    return '<div class="cart-item">' +
      '<div class="cart-item-top">' +
        '<div><span class="plat-badge ' + (it.platCls || 'plat-other') + '">' + (it.platform || 'Китай') + '</span> <b style="font-size:13px; margin-left:4px;">' + it.title + '</b></div>' +
        '<button class="cart-del" onclick="removeWishlistItem(' + idx + ')">✕</button>' +
      '</div>' +
      (it.link ? ('<a class="cart-link" href="' + it.link + '" target="_blank">' + it.link + '</a>') : '') +
      '<div class="cart-meta" style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-top:8px;">' +
        '<span>Размер: <b>' + (it.size || '—') + '</b> • ' + priceLabel + '</span>' +
        '<button class="btn-secondary" style="padding:5px 10px; background:var(--brand-soft); color:var(--brand); border:none; flex-shrink:0;" onclick="moveWishlistItemToCart(' + idx + ')">🛒 В корзину</button>' +
      '</div>' +
    '</div>';
  }).join('');
}

function renderLiveSizeTable() {
  const tbody = document.getElementById('liveSizeTableBody');
  const hintEl = document.getElementById('sizeMatchHint');
  const footInp = document.getElementById('profFootInput');
  if (!tbody) return;

  const userFoot = footInp ? (parseFloat(footInp.value) || 0) : 0;
  let matchedRow = null;

  if (userFoot >= 21 && userFoot <= 32) {
    let bestDiff = 999;
    SIZE_CHART_DATA.forEach(function(row) {
      const diff = Math.abs(row.cm - userFoot);
      if (diff < bestDiff) {
        bestDiff = diff;
        matchedRow = row;
      }
    });
  }

  if (hintEl) {
    hintEl.innerHTML = matchedRow
      ? ('🎯 Под вашу стопу <b>' + userFoot + ' см</b> подходит размер <b style="color:var(--brand);">' + matchedRow.eu + ' EU (' + matchedRow.us + ' US)</b>:')
      : 'Введите длину стопы в см — таблица автоматически подсветит ваш размер для Poizon / Nike / Adidas:';
  }

  tbody.innerHTML = SIZE_CHART_DATA.map(function(row) {
    const isMatch = matchedRow && matchedRow.cm === row.cm;
    return '<tr class="' + (isMatch ? 'size-match' : '') + '">' +
      '<td>' + row.cm.toFixed(1) + ' см</td>' +
      '<td>' + row.eu + '</td>' +
      '<td>' + row.us + '</td>' +
      '<td>' + row.uk + '</td>' +
      '<td>' + row.cloth + '</td>' +
    '</tr>';
  }).join('');
}

function saveProfileFromTab() {
  haptic('medium');
  const btn = document.getElementById('btnSaveProfile');
  if (btn) {
    btn.disabled = true;
    btn.innerText = 'Сохранение...';
  }

  const payload = {
    footCm: document.getElementById('profFootInput').value.trim(),
    heightCm: document.getElementById('profHeightInput').value.trim(),
    weightKg: document.getElementById('profWeightInput').value.trim(),
    defaultAddress: document.getElementById('profDefaultAddrInput').value.trim(),
    wishlist: (appData.profile && appData.profile.wishlist) ? appData.profile.wishlist : []
  };

  callGasJsonp({
    action: 'saveProfile',
    profile: JSON.stringify(payload)
  })
  .then(function(res) {
    if (btn) {
      btn.disabled = false;
      btn.innerText = 'Сохранить мои параметры';
    }
    if (res && res.ok) {
      appData.profile = payload;
      updateSavedAddressButton();
      haptic('success');
      showNotice('✅ Ваши параметры и адрес доставки сохранены!');
    } else {
      showNotice('❌ Ошибка: ' + (res ? res.error : 'попробуйте позже'));
    }
  })
  .catch(function() {
    if (btn) {
      btn.disabled = false;
      btn.innerText = 'Сохранить мои параметры';
    }
    showNotice('❌ Ошибка сети при сохранении профиля.');
  });
}

function updateSavedAddressButton() {
  const btn = document.getElementById('btnUseSavedAddr');
  const savedAddr = appData.profile && appData.profile.defaultAddress ? String(appData.profile.defaultAddress).trim() : '';
  if (btn) btn.style.display = savedAddr ? 'inline' : 'none';
}

function fillSavedDeliveryAddress() {
  haptic('light');
  const savedAddr = appData.profile && appData.profile.defaultAddress ? String(appData.profile.defaultAddress).trim() : '';
  if (savedAddr) {
    document.getElementById('delivAddress').value = savedAddr;
    showNotice('📋 Адрес подставлен из вашего профиля!');
  }
}

function renderProfileSection(res, isBackgroundSync) {
  const fullName = res.clientFullName || firstName || 'Клиент';
  const loginStr = (res.resolvedUsername || 'без @ника') + ' • ID: ' + (res.resolvedChatId || '—');
  const issued = Number(res.issuedTotalByn) || 0;

  const avEl = document.getElementById('profAvatar');
  const fnEl = document.getElementById('profFullName');
  const lgEl = document.getElementById('profLoginId');
  const totEl = document.getElementById('profIssuedTotal');
  const tierEl = document.getElementById('profTierBadge');
  const fillEl = document.getElementById('profLoyaltyFill');
  const hintEl = document.getElementById('profLoyaltyHint');

  if (avEl) avEl.innerText = fullName.charAt(0).toUpperCase();
  if (fnEl) fnEl.innerText = fullName;
  if (lgEl) lgEl.innerText = loginStr;
  if (totEl) totEl.innerText = issued.toFixed(2) + ' BYN';

  let tierName = '🥉 Старт';
  let pct = Math.min(100, Math.round((issued / 500) * 100));
  let hintText = 'До уровня «🥈 Постоянный» (500 BYN) осталось ' + Math.max(0, 500 - issued).toFixed(0) + ' BYN';

  if (issued >= 1500) {
    tierName = '👑 VIP-клиент';
    pct = 100;
    hintText = 'Максимальный статус! Приоритетный выкуп и персональные условия.';
  } else if (issued >= 500) {
    tierName = '🥈 Постоянный';
    pct = Math.min(100, Math.round(((issued - 500) / 1000) * 100));
    hintText = 'До статуса «👑 VIP-клиент» (1 500 BYN) осталось ' + Math.max(0, 1500 - issued).toFixed(0) + ' BYN';
  }

  if (tierEl) tierEl.innerText = tierName;
  if (fillEl) fillEl.style.width = Math.max(8, pct) + '%';
  if (hintEl) hintEl.innerText = hintText;

  if (!isBackgroundSync && res.profile) {
    document.getElementById('profFootInput').value = res.profile.footCm || '';
    document.getElementById('profHeightInput').value = res.profile.heightCm || '';
    document.getElementById('profWeightInput').value = res.profile.weightKg || '';
    document.getElementById('profDefaultAddrInput').value = res.profile.defaultAddress || '';
  }

  updateSavedAddressButton();
  renderWishlist();
  renderLiveSizeTable();

  const archList = Array.isArray(res.archivedOrders) ? res.archivedOrders : [];
  const archCntEl = document.getElementById('archOrdersCount');
  const archBox = document.getElementById('archOrdersContainer');
  if (archCntEl) archCntEl.innerText = archList.length;

  if (archBox) {
    if (archList.length === 0) {
      archBox.innerHTML = '<div style="font-size:12.5px; color:var(--text-sec); text-align:center; padding:10px 0;">Завершённых (выданных) заказов пока нет</div>';
    } else {
      archBox.innerHTML = archList.map(function(a) {
        return '<div class="cli-row">' +
          '<div style="min-width:0; flex:1;">' +
            '<div style="font-size:13px; font-weight:700; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">' + a.name + '</div>' +
            '<div style="font-size:11px; color:var(--text-sec);">' + (a.batchId ? ('Партия ' + a.batchId + ' • ') : '') + (a.cny > 0 ? (a.cny + ' ¥ • ') : '') + (a.weight > 0 ? (a.weight + ' кг') : '') + '</div>' +
          '</div>' +
          '<div style="font-size:13px; font-weight:800; color:var(--brand); flex-shrink:0;">' + Number(a.totalByn).toFixed(2) + ' BYN</div>' +
        '</div>';
      }).join('');
    }
  }
}

function openReviewModal() {
  haptic('light');
  setReviewStars(5);
  document.getElementById('reviewTextInput').value = '';
  document.getElementById('reviewModal').classList.add('open');
}

function closeReviewModal() {
  document.getElementById('reviewModal').classList.remove('open');
}

function setReviewStars(n) {
  haptic('light');
  currentReviewStars = n;
  const btns = document.querySelectorAll('#reviewStarsBar .star-btn');
  btns.forEach(function(b, idx) {
    b.style.opacity = (idx < n) ? '1' : '0.3';
  });
}

function submitReviewFromModal() {
  const txt = document.getElementById('reviewTextInput').value.trim();
  if (!txt) {
    showNotice('Напишите пару слов для отзыва!');
    return;
  }
  haptic('medium');
  const btn = document.getElementById('btnSendReview');
  btn.disabled = true;
  btn.innerHTML = '<span>Отправка...</span>';

  callGasJsonp({
    action: 'submitReview',
    rating: currentReviewStars,
    text: txt
  })
  .then(function(res) {
    btn.disabled = false;
    btn.innerHTML = '<span>Отправить отзыв</span>';
    if (res && res.ok) {
      closeReviewModal();
      haptic('success');
      showNotice('🌟 Спасибо за ваш отзыв! Он отправлен байеру.');
    } else {
      showNotice('❌ Ошибка: ' + (res ? res.error : 'попробуйте позже'));
    }
  })
  .catch(function() {
    btn.disabled = false;
    btn.innerHTML = '<span>Отправить отзыв</span>';
    showNotice('❌ Ошибка сети при отправке отзыва.');
  });
}

function shareBotWithFriend() {
  haptic('medium');
  const brand = appData.brandTitle || 'Карманный байер';
  const botU = appData.botUsername ? String(appData.botUsername).replace(/^@/, '') : '';
  const botLink = botU ? ['https:', '', 't.me', botU].join('/') : '';
  const shareText = 'Рекомендую «' + brand + '» — удобный расчёт и заказ товаров из Китая (Poizon, 1688, Taobao) прямо в Telegram!' + (botLink ? ('\n' + botLink) : '');

  const shareUrl = ['https:', '', 't.me', 'share', 'url'].join('/') +
    '?url=' + encodeURIComponent(botLink || ['https:', '', 't.me'].join('/')) +
    '&text=' + encodeURIComponent('Рекомендую «' + brand + '» — заказ товаров с Poizon, 1688 и Taobao прямо в Telegram!');

  const tg = window.Telegram && window.Telegram.WebApp;
  if (tg && tg.openTelegramLink) {
    tg.openTelegramLink(shareUrl);
  } else if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(shareText).then(function() {
      showNotice('📋 Приглашение скопировано в буфер обмена!');
    });
  }
}
