const SHOE_SIZE_CHART = [
  { cm: 22.0, eu: '35.5', us: '4', uk: '3.5' },
  { cm: 22.5, eu: '36', us: '4.5', uk: '4' },
  { cm: 23.0, eu: '36.5', us: '5', uk: '4.5' },
  { cm: 23.5, eu: '37.5', us: '5.5', uk: '5' },
  { cm: 24.0, eu: '38', us: '6', uk: '5.5' },
  { cm: 24.5, eu: '39', us: '6.5', uk: '6' },
  { cm: 25.0, eu: '40', us: '7', uk: '6' },
  { cm: 25.5, eu: '40.5', us: '7.5', uk: '6.5' },
  { cm: 26.0, eu: '41', us: '8', uk: '7' },
  { cm: 26.5, eu: '42', us: '8.5', uk: '7.5' },
  { cm: 27.0, eu: '42.5', us: '9', uk: '8' },
  { cm: 27.5, eu: '43', us: '9.5', uk: '8.5' },
  { cm: 28.0, eu: '44', us: '10', uk: '9' },
  { cm: 28.5, eu: '44.5', us: '10.5', uk: '9.5' },
  { cm: 29.0, eu: '45', us: '11', uk: '10' },
  { cm: 29.5, eu: '45.5', us: '11.5', uk: '10.5' },
  { cm: 30.0, eu: '46', us: '12', uk: '11' },
  { cm: 30.5, eu: '47', us: '12.5', uk: '11.5' },
  { cm: 31.0, eu: '47.5', us: '13', uk: '12' }
];

const CLOTH_SIZE_CHART = [
  { size: 'XS', hMin: 155, hMax: 165, wMin: 42, wMax: 54, ru: '42–44' },
  { size: 'S',  hMin: 163, hMax: 172, wMin: 52, wMax: 64, ru: '44–46' },
  { size: 'M',  hMin: 170, hMax: 178, wMin: 62, wMax: 74, ru: '46–48' },
  { size: 'L',  hMin: 175, hMax: 184, wMin: 72, wMax: 84, ru: '48–50' },
  { size: 'XL', hMin: 180, hMax: 190, wMin: 82, wMax: 95, ru: '50–52' },
  { size: 'XXL', hMin: 184, hMax: 198, wMin: 93, wMax: 112, ru: '52–54' }
];

let currentArchiveBatchFilter = null;
let isAddressFormDirty = false;
let isSizesFormDirty = false;
let wishlistSyncLockUntil = 0;
const WISHLIST_DEL_GUARD_KEY = 'buyer_wish_del_guard_v1';

function markWishlistIdDeleted(id) {
  if (!id) return;
  try {
    const raw = localStorage.getItem(WISHLIST_DEL_GUARD_KEY);
    const map = raw ? JSON.parse(raw) : {};
    map[String(id)] = Date.now() + 30000; // 30 секунд карантина
    localStorage.setItem(WISHLIST_DEL_GUARD_KEY, JSON.stringify(map));
  } catch (e) {}
}

function filterGuardedWishlist(list) {
  const arr = Array.isArray(list) ? list : [];
  try {
    const raw = localStorage.getItem(WISHLIST_DEL_GUARD_KEY);
    if (!raw) return arr;
    const map = JSON.parse(raw);
    const now = Date.now();
    let changed = false;

    Object.keys(map).forEach(function(k) {
      if (now > map[k]) {
        delete map[k];
        changed = true;
      }
    });
    if (changed) {
      localStorage.setItem(WISHLIST_DEL_GUARD_KEY, JSON.stringify(map));
    }

    return arr.filter(function(item) {
      return !(item && item.id && map[String(item.id)]);
    });
  } catch (e) {
    return arr;
  }
}


function escapeHtmlSafe(str) {
  return String(str == null ? '' : str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getResolvedAvatarSrc(p) {
  const fromProfile = String((p && (p.avatarUrl || p.avatar)) || '').trim();
  if (fromProfile && (fromProfile.indexOf('data:image') === 0 || fromProfile.indexOf('http') === 0)) {
    return fromProfile;
  }
  try {
    const localAv = localStorage.getItem('buyer_avatar_v1') || '';
    if (localAv && (localAv.indexOf('data:image') === 0 || localAv.indexOf('http') === 0)) {
      return localAv;
    }
  } catch (e) {}
  const tg = window.Telegram && window.Telegram.WebApp;
  const tgPhoto = tg && tg.initDataUnsafe && tg.initDataUnsafe.user && tg.initDataUnsafe.user.photo_url;
  if (tgPhoto) return String(tgPhoto);
  return '';
}

function handleHeaderAvatarError(imgEl) {
  const btn = imgEl && imgEl.parentNode;
  if (!btn) return;
  const hasWish = Boolean(
    typeof appData !== 'undefined' &&
    appData.profile &&
    Array.isArray(appData.profile.wishlist) &&
    appData.profile.wishlist.length > 0
  );
  btn.classList.remove('has-avatar');
  btn.innerHTML = '<span>👤</span><span class="profile-dot" id="profileWishDot" style="display:' + (hasWish ? 'block' : 'none') + ';"></span>';
}

function updateHeaderProfileAvatar(avatarSrc, hasWishlist) {
  const profToggleBtn = document.getElementById('profileToggleBtn');
  if (!profToggleBtn) return;

  const dotDisplay = hasWishlist ? 'block' : 'none';
  const wishDotHtml = '<span class="profile-dot" id="profileWishDot" style="display:' + dotDisplay + ';"></span>';

  if (avatarSrc) {
    profToggleBtn.classList.add('has-avatar');
    profToggleBtn.innerHTML =
      '<img class="header-btn-avatar" src="' + escapeHtmlSafe(avatarSrc) + '" alt="avatar" onerror="handleHeaderAvatarError(this)">' +
      wishDotHtml;
  } else {
    profToggleBtn.classList.remove('has-avatar');
    profToggleBtn.innerHTML = '<span>👤</span>' + wishDotHtml;
  }
}

function toggleProfileTab() {
  haptic('light');
  const profTab = document.getElementById('tab-profile');
  const wishTab = document.getElementById('tab-wishlist');
  const archTab = document.getElementById('tab-archive');
  const archBatchTab = document.getElementById('tab-archive-batch');

  const isInsideProfile =
    (profTab && profTab.classList.contains('active')) ||
    (wishTab && wishTab.classList.contains('active')) ||
    (archTab && archTab.classList.contains('active')) ||
    (archBatchTab && archBatchTab.classList.contains('active'));

  if (isInsideProfile) {
    closeProfileTab();
  } else {
    const activeTabEl = document.querySelector('.tab.active');
    if (activeTabEl && activeTabEl.id) {
      lastActiveTabBeforeProfile = activeTabEl.id.replace('tab-', '');
    }
    switchTab('profile', null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
}

function closeProfileTab() {
  haptic('light');
  const target = lastActiveTabBeforeProfile || 'calc';
  switchTab(target, null);

  document.querySelectorAll('.dock-item').forEach(function(el) {
    el.classList.remove('active');
    const onclickAttr = el.getAttribute('onclick') || '';
    if (onclickAttr.indexOf("'" + target + "'") !== -1) {
      el.classList.add('active');
    }
  });
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function openProfileSubTab(subName) {
  haptic('light');
  if (subName === 'archive') {
    currentArchiveBatchFilter = null;
    renderArchiveBatchesList(appData.archivedOrders || []);
  } else if (subName === 'wishlist') {
    renderWishlistPage((appData.profile && appData.profile.wishlist) || []);
  }
  switchTab(subName, null);
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function backToProfileTab() {
  haptic('light');
  switchTab('profile', null);
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function renderProfileSection(res, isBackgroundSync) {
  const p = res.profile || {};
  const fullName = String(res.clientFullName || res.resolvedUsername || 'Клиент').trim();
  const uName = String(res.resolvedUsername || '').trim();
  const chatId = String(res.resolvedChatId || '—').trim();

  const nameEl = document.getElementById('profFullName');
  const loginEl = document.getElementById('profLoginId');
  const avatarEl = document.getElementById('profAvatar');

  if (nameEl) nameEl.innerText = fullName;
  if (loginEl) {
    loginEl.innerText = (uName ? (uName + ' • ') : '') + 'ID: ' + chatId;
  }

  const avatarSrc = getResolvedAvatarSrc(p);
  const isWishLocked = Date.now() < wishlistSyncLockUntil;
  const rawServerWish = filterGuardedWishlist(p.wishlist);
  const wishList = isWishLocked
    ? filterGuardedWishlist((appData.profile && Array.isArray(appData.profile.wishlist)) ? appData.profile.wishlist : [])
    : rawServerWish;

  if (!res.profile) res.profile = {};
  res.profile.wishlist = wishList;


  if (avatarEl) {
    const fallbackChar = fullName ? fullName.charAt(0).toUpperCase().replace(/[^A-ZА-ЯЁ0-9]/gi, '') || '👤' : '👤';
    if (avatarSrc) {
      avatarEl.innerHTML = '<img src="' + escapeHtmlSafe(avatarSrc) + '" alt="avatar" onerror="this.parentNode.innerText=\'' + fallbackChar + '\'">';
    } else {
      avatarEl.innerText = fallbackChar;
    }
  }

  updateHeaderProfileAvatar(avatarSrc, wishList.length > 0);

  const issuedSum = Number(res.issuedTotalByn) || 0;
  const tierBadge = document.getElementById('profTierBadge');
  const issuedEl = document.getElementById('profIssuedTotal');
  const fillEl = document.getElementById('profLoyaltyFill');
  const hintEl = document.getElementById('profLoyaltyHint');

  if (issuedEl) issuedEl.innerText = issuedSum.toFixed(2) + ' BYN';

  if (issuedSum >= 1500) {
    if (tierBadge) {
      tierBadge.innerText = '👑 VIP-клиент';
      tierBadge.className = 'pill pill-wait';
    }
    if (fillEl) fillEl.style.width = '100%';
    if (hintEl) hintEl.innerText = 'Максимальный VIP-статус достигнут! Спасибо за доверие ✨';
  } else if (issuedSum >= 500) {
    if (tierBadge) {
      tierBadge.innerText = '🥈 Постоянный';
      tierBadge.className = 'pill pill-bought';
    }
    const pct = Math.min(100, Math.round(((issuedSum - 500) / 1000) * 100));
    if (fillEl) fillEl.style.width = Math.max(15, pct) + '%';
    if (hintEl) hintEl.innerText = 'До уровня «👑 VIP-клиент» (1500 BYN) осталось ' + (1500 - issuedSum).toFixed(0) + ' BYN';
  } else {
    if (tierBadge) {
      tierBadge.innerText = '🥉 Старт';
      tierBadge.className = 'pill pill-minsk';
    }
    const pct = Math.min(100, Math.round((issuedSum / 500) * 100));
    if (fillEl) fillEl.style.width = Math.max(8, pct) + '%';
    if (hintEl) hintEl.innerText = 'До уровня «🥈 Постоянный» (500 BYN) осталось ' + (500 - issuedSum).toFixed(0) + ' BYN';
  }

  const wishBadge = document.getElementById('wishlistCountBadge');
  if (wishBadge) wishBadge.innerText = wishList.length;

  const archList = Array.isArray(res.archivedOrders) ? res.archivedOrders : [];
  const archBadge = document.getElementById('archOrdersCountBadge');
  if (archBadge) archBadge.innerText = archList.length;

  if (!isAddressFormDirty) {
    const fFio = document.getElementById('profAddrFio');
    const fPhone = document.getElementById('profAddrPhone');
    const fCity = document.getElementById('profAddrCity');
    const fBranch = document.getElementById('profAddrBranch');

    if (fFio) fFio.value = p.addrFio || '';
    if (fPhone) fPhone.value = p.addrPhone || '';
    if (fCity) fCity.value = p.addrCity || '';
    if (fBranch) fBranch.value = p.addrBranch || '';

    updateAddressCardVisualState(Boolean(p.addrFio || p.addrPhone || p.addrCity || p.addrBranch), false);
  }

  const useSavedBtn = document.getElementById('btnUseSavedAddr');
  if (useSavedBtn) {
    const hasAddr = Boolean(p.addrFio || p.addrPhone || p.addrCity || p.addrBranch);
    useSavedBtn.style.display = hasAddr ? 'inline' : 'none';
  }

  if (!isSizesFormDirty) {
    const fFoot = document.getElementById('profFootInput');
    const fHeight = document.getElementById('profHeightInput');
    const fWeight = document.getElementById('profWeightInput');

    if (fFoot) fFoot.value = p.footCm || '';
    if (fHeight) fHeight.value = p.heightCm || '';
    if (fWeight) fWeight.value = p.weightKg || '';
  }

  renderLiveSizeTables(true);
  renderWishlistPage(wishList);
  renderArchiveBatchesList(archList);
}

function onAddressFieldInput() {
  isAddressFormDirty = true;
  updateAddressCardVisualState(true, true);
}

function updateAddressCardVisualState(hasData, isDirty) {
  const card = document.getElementById('profileAddressCard');
  const pill = document.getElementById('addrSaveStatusPill');
  if (!card || !pill) return;

  card.classList.remove('saved', 'addr-saved', 'addr-dirty');
  pill.classList.remove('saved', 'dirty', 'empty');

  if (isDirty) {
    card.classList.add('addr-dirty');
    pill.classList.add('dirty');
    pill.innerText = 'Есть изменения';
  } else if (hasData) {
    card.classList.add('saved', 'addr-saved');
    pill.classList.add('saved');
    pill.innerText = 'Сохранён ✓';
  } else {
    pill.classList.add('empty');
    pill.innerText = 'Не заполнен';
  }
}

function saveDeliveryAddressOnly() {
  haptic('medium');
  if (typeof beginOptimisticMutation === 'function') beginOptimisticMutation();

  const payload = {
    action: 'saveProfile',
    addrFio: document.getElementById('profAddrFio').value.trim(),
    addrPhone: document.getElementById('profAddrPhone').value.trim(),
    addrCity: document.getElementById('profAddrCity').value.trim(),
    addrBranch: document.getElementById('profAddrBranch').value.trim(),
    footCm: document.getElementById('profFootInput').value.trim(),
    heightCm: document.getElementById('profHeightInput').value.trim(),
    weightKg: document.getElementById('profWeightInput').value.trim()
  };

  isAddressFormDirty = false;
  appData.profile = Object.assign({}, appData.profile, payload);
  const hasAddr = Boolean(payload.addrFio || payload.addrPhone || payload.addrCity || payload.addrBranch);
  updateAddressCardVisualState(hasAddr, false);
  const useSavedBtn = document.getElementById('btnUseSavedAddr');
  if (useSavedBtn) useSavedBtn.style.display = hasAddr ? 'inline' : 'none';
  showNotice('✅ Адрес доставки сохранён!');

  callGasJsonp(payload)
    .then(function(res) {
      const ok = Boolean(res && res.ok);
      if (ok) {
        haptic('success');
      } else {
        showNotice('❌ Ошибка сохранения: ' + (res ? res.error : 'попробуйте позже'));
        syncData(false);
      }
      if (typeof endOptimisticMutation === 'function') endOptimisticMutation(ok);
    })
    .catch(function() {
      showNotice('❌ Ошибка сети при сохранении адреса');
      syncData(false);
      if (typeof endOptimisticMutation === 'function') endOptimisticMutation(false);
    });
}

function fillSavedDeliveryAddress() {
  haptic('light');
  const p = appData.profile || {};
  const lines = [
    p.addrFio ? ('Получатель: ' + p.addrFio) : '',
    p.addrPhone ? ('Телефон: ' + p.addrPhone) : '',
    p.addrCity ? ('Город: ' + p.addrCity) : '',
    p.addrBranch ? ('Отделение / адрес: ' + p.addrBranch) : ''
  ].filter(Boolean);

  if (lines.length === 0) {
    showNotice('Сначала заполните адрес в разделе «Мой профиль»');
    return;
  }
  const ta = document.getElementById('delivAddress');
  if (ta) {
    ta.value = lines.join('\n');
    showNotice('📋 Адрес подставлен из вашего профиля!');
  }
}

function renderLiveSizeTables(skipDirtyFlag) {
  if (!skipDirtyFlag) isSizesFormDirty = true;
  const footRaw = String(document.getElementById('profFootInput').value || '').replace(',', '.');
  const footVal = parseFloat(footRaw) || 0;
  const heightVal = parseFloat(document.getElementById('profHeightInput').value) || 0;
  const weightVal = parseFloat(document.getElementById('profWeightInput').value) || 0;

  let matchedShoeIdx = -1;
  if (footVal > 0) {
    let minDiff = 999;
    SHOE_SIZE_CHART.forEach(function(row, idx) {
      const diff = Math.abs(row.cm - footVal);
      if (diff < minDiff && diff <= 0.6) {
        minDiff = diff;
        matchedShoeIdx = idx;
      }
    });
  }

  const shoeHint = document.getElementById('shoeMatchHint');
  if (shoeHint) {
    if (matchedShoeIdx !== -1) {
      const m = SHOE_SIZE_CHART[matchedShoeIdx];
      shoeHint.innerHTML = '✅ Ваш ориентировочный размер: <b style="color:var(--brand);">' + m.eu + ' EU</b> (' + m.us + ' US / ' + m.cm.toFixed(1) + ' см)';
    } else if (footVal > 0) {
      shoeHint.innerText = 'Укажите длину стопы в диапазоне от 22.0 до 31.0 см:';
    } else {
      shoeHint.innerText = 'Укажите длину стопы в см — таблица подсветит ваш размер обуви:';
    }
  }

  const shoeBody = document.getElementById('shoeSizeTableBody');
  if (shoeBody) {
    shoeBody.innerHTML = SHOE_SIZE_CHART.map(function(row, idx) {
      const cls = idx === matchedShoeIdx ? ' class="size-match"' : '';
      return '<tr' + cls + '>' +
        '<td>' + row.cm.toFixed(1) + ' см</td>' +
        '<td><b>' + row.eu + '</b></td>' +
        '<td>' + row.us + '</td>' +
        '<td>' + row.uk + '</td>' +
      '</tr>';
    }).join('');
  }

  let matchedClothIdx = -1;
  if (heightVal > 0 || weightVal > 0) {
    let bestScore = -999;
    CLOTH_SIZE_CHART.forEach(function(row, idx) {
      let score = 0;
      if (heightVal > 0) {
        const hMid = (row.hMin + row.hMax) / 2;
        score -= Math.abs(heightVal - hMid) * 0.6;
        if (heightVal >= row.hMin && heightVal <= row.hMax) score += 15;
      }
      if (weightVal > 0) {
        const wMid = (row.wMin + row.wMax) / 2;
        score -= Math.abs(weightVal - wMid) * 0.8;
        if (weightVal >= row.wMin && weightVal <= row.wMax) score += 18;
      }
      if (score > bestScore) {
        bestScore = score;
        matchedClothIdx = idx;
      }
    });
  }

  const clothHint = document.getElementById('clothMatchHint');
  if (clothHint) {
    if (matchedClothIdx !== -1) {
      const c = CLOTH_SIZE_CHART[matchedClothIdx];
      clothHint.innerHTML = '✅ Ваш ориентировочный размер одежды: <b style="color:var(--brand);">' + c.size + '</b> (RU ' + c.ru + ')';
    } else {
      clothHint.innerText = 'Укажите рост и вес — система рассчитает и подсветит размер одежды:';
    }
  }

  const clothBody = document.getElementById('clothSizeTableBody');
  if (clothBody) {
    clothBody.innerHTML = CLOTH_SIZE_CHART.map(function(row, idx) {
      const cls = idx === matchedClothIdx ? ' class="size-match"' : '';
      return '<tr' + cls + '>' +
        '<td><b>' + row.size + '</b></td>' +
        '<td>' + row.hMin + '–' + row.hMax + '</td>' +
        '<td>' + row.wMin + '–' + row.wMax + '</td>' +
        '<td>' + row.ru + '</td>' +
      '</tr>';
    }).join('');
  }
}

function saveSizesOnly() {
  haptic('medium');
  if (typeof beginOptimisticMutation === 'function') beginOptimisticMutation();

  const payload = {
    action: 'saveProfile',
    addrFio: document.getElementById('profAddrFio').value.trim(),
    addrPhone: document.getElementById('profAddrPhone').value.trim(),
    addrCity: document.getElementById('profAddrCity').value.trim(),
    addrBranch: document.getElementById('profAddrBranch').value.trim(),
    footCm: document.getElementById('profFootInput').value.trim(),
    heightCm: document.getElementById('profHeightInput').value.trim(),
    weightKg: document.getElementById('profWeightInput').value.trim()
  };

  isSizesFormDirty = false;
  appData.profile = Object.assign({}, appData.profile, payload);
  showNotice('✅ Параметры размеров сохранены!');

  callGasJsonp(payload)
    .then(function(res) {
      const ok = Boolean(res && res.ok);
      if (ok) {
        haptic('success');
      } else {
        showNotice('❌ Ошибка: ' + (res ? res.error : 'попробуйте позже'));
        syncData(false);
      }
      if (typeof endOptimisticMutation === 'function') endOptimisticMutation(ok);
    })
    .catch(function() {
      showNotice('❌ Ошибка сети при сохранении параметров');
      syncData(false);
      if (typeof endOptimisticMutation === 'function') endOptimisticMutation(false);
    });
}

function clearCalcFormFields() {
  const titleEl = document.getElementById('itemTitleInput');
  const linkEl = document.getElementById('itemLinkInput');
  const sizeEl = document.getElementById('itemSizeInput');
  const qtyEl = document.getElementById('itemQtyInput');
  const commentEl = document.getElementById('itemCommentInput');
  const cnyEl = document.getElementById('cnyInput');
  const weightEl = document.getElementById('weightInput');
  const badgeEl = document.getElementById('detectedPlatformBadge');

  if (titleEl) titleEl.value = '';
  if (linkEl) linkEl.value = '';
  if (sizeEl) sizeEl.value = '';
  if (qtyEl) qtyEl.value = '1';
  if (commentEl) commentEl.value = '';
  if (cnyEl) cnyEl.value = '';
  if (weightEl) weightEl.value = '';
  if (badgeEl) badgeEl.innerHTML = '';

  if (typeof detectedPlatform !== 'undefined') {
    detectedPlatform = '';
  }
  if (typeof recalc === 'function') {
    recalc();
  }
}

function addCurrentToWishlist() {
  const title = document.getElementById('itemTitleInput').value.trim();
  const link = document.getElementById('itemLinkInput').value.trim();
  const size = document.getElementById('itemSizeInput').value.trim();
  const cny = parseFloat(document.getElementById('cnyInput').value) || 0;
  const w = parseFloat(document.getElementById('weightInput').value) || 0;

  if (!title && !link) {
    showNotice('Укажите название товара или вставьте ссылку для сохранения в вишлист');
    return;
  }

  haptic('medium');
  const currentList = Array.isArray(appData.profile && appData.profile.wishlist)
    ? appData.profile.wishlist.slice()
    : [];

  currentList.unshift({
    id: 'w_' + Date.now(),
    platform: detectedPlatform || 'Китай',
    title: title || ('Товар (' + (detectedPlatform || 'Китай') + ')'),
    link: link,
    size: size || '',
    cny: cny,
    weight: w,
    addedAt: new Date().toLocaleDateString('ru-RU')
  });

  clearCalcFormFields();
  saveWishlistToServer(currentList, '🤍 Товар добавлен в вишлист!');
}

function removeWishlistItem(idx) {
  haptic('light');
  const currentList = Array.isArray(appData.profile && appData.profile.wishlist)
    ? appData.profile.wishlist.slice()
    : [];
  if (idx < 0 || idx >= currentList.length) return;
  const removed = currentList[idx];
  if (removed && removed.id) {
    markWishlistIdDeleted(removed.id);
  }
  currentList.splice(idx, 1);
  saveWishlistToServer(currentList, '🗑 Удалено из вишлиста');
}

function moveWishlistItemToCart(idx) {
  const list = (appData.profile && appData.profile.wishlist) || [];
  const item = list[idx];
  if (!item) return;

  haptic('medium');
  const calc = calculateItemCost(item.cny || 0, item.weight || 0, 1);

  cart.push({
    platform: item.platform || 'Китай',
    title: item.title || 'Товар из вишлиста',
    link: item.link || '',
    size: item.size || 'Не указан',
    qty: 1,
    cny: item.cny || 0,
    weight: item.weight || 0,
    comment: '',
    totalByn: calc.totalAll
  });

  saveCart();
  renderCart();
  closeProfileTab();
  switchTab('calc', document.querySelector('.dock-item'));
  showNotice('✅ Товар перенесён в корзину!');
}

function saveWishlistToServer(newList, toastMsg) {
  wishlistSyncLockUntil = Date.now() + 15000;
  if (typeof beginOptimisticMutation === 'function') beginOptimisticMutation();

  if (!appData.profile) appData.profile = {};
  appData.profile.wishlist = newList;
  renderWishlistPage(newList);

  const wishBadge = document.getElementById('wishlistCountBadge');
  const wishDot = document.getElementById('profileWishDot');
  if (wishBadge) wishBadge.innerText = newList.length;
  if (wishDot) wishDot.style.display = newList.length > 0 ? 'block' : 'none';
  if (toastMsg) showNotice(toastMsg);

  callGasJsonp({
    action: 'saveWishlist',
    wishlist: JSON.stringify(newList)
  })
  .then(function(res) {
    const ok = Boolean(res && res.ok);
    if (ok) {
      wishlistSyncLockUntil = Date.now() + 5000;
      haptic('success');
    } else {
      wishlistSyncLockUntil = 0;
      showNotice('❌ Не удалось синхронизировать вишлист');
    }
    if (typeof endOptimisticMutation === 'function') endOptimisticMutation(ok);
  })
  .catch(function() {
    wishlistSyncLockUntil = 0;
    if (typeof endOptimisticMutation === 'function') endOptimisticMutation(false);
  });
}

function renderWishlistPage(list) {
  const countEl = document.getElementById('wishlistPageCount');
  const box = document.getElementById('wishlistContainer');
  const items = Array.isArray(list) ? list : [];

  if (countEl) countEl.innerText = items.length;
  if (!box) return;

  if (items.length === 0) {
    box.innerHTML = '<div class="card" style="text-align:center; color:var(--text-sec); padding:36px 16px;">' +
      '<div style="font-size:32px; margin-bottom:8px;">🤍</div>' +
      '<div style="font-weight:700; color:var(--text); margin-bottom:4px;">Ваш вишлист пока пуст</div>' +
      '<div style="font-size:12.5px;">Сохраняйте понравившиеся товары из калькулятора, чтобы следить за ценой по курсу дня</div>' +
    '</div>';
    return;
  }

  box.innerHTML = items.map(function(it, idx) {
    const calc = calculateItemCost(it.cny || 0, it.weight || 0, 1);
    const meta = [
      it.platform ? escapeHtmlSafe(it.platform) : '',
      it.size ? escapeHtmlSafe(it.size) : '',
      it.cny > 0 ? (it.cny + ' ¥') : '',
      it.weight > 0 ? ('~' + it.weight + ' кг') : ''
    ].filter(Boolean).join(' • ');

    return '<div class="req-card">' +
      '<div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px; margin-bottom:6px;">' +
        '<div style="font-size:14.5px; font-weight:700; flex:1;">' + escapeHtmlSafe(it.title || 'Товар') + '</div>' +
        '<button type="button" class="notif-del-btn" onclick="removeWishlistItem(' + idx + ')" title="Удалить">✕</button>' +
      '</div>' +
      (meta ? ('<div style="font-size:12px; color:var(--text-sec); margin-bottom:6px;">' + meta + '</div>') : '') +
      (it.link ? ('<a class="cart-link" href="' + escapeHtmlSafe(it.link) + '" target="_blank">🔗 Открыть карточку товара</a>') : '') +
      '<div class="det-line" style="margin-top:8px; padding-top:8px; border-top:1px dashed var(--border);">' +
        '<span>По курсу дня (' + appData.rateCny.toFixed(3) + '):</span>' +
        '<b style="color:var(--brand); font-size:15px;">' + calc.totalAll.toFixed(2) + ' BYN</b>' +
      '</div>' +
      '<button type="button" class="btn-brand" style="margin-top:8px; padding:11px;" onclick="moveWishlistItemToCart(' + idx + ')">' +
        '<span>🛒 В корзину заказа</span>' +
      '</button>' +
    '</div>';
  }).join('');
}

let archiveSearchQuery = '';
let currentArchiveReceiptText = '';

function getNormalizedBatchKey(item) {
  const raw = String((item && (item.batchId || item.batch || item.part)) || '').trim();
  return raw || 'Архивная поставка';
}

function handleArchiveSearchInput(val) {
  archiveSearchQuery = String(val || '').trim().toLowerCase();
  renderArchiveBatchesList((typeof appData !== 'undefined' && appData.archivedOrders) || [], true);
}

function renderArchiveBatchesList(archivedOrders, skipInputReset) {
  const pageCountEl = document.getElementById('archPageCount');
  const box = document.getElementById('archOrdersContainer');
  const list = Array.isArray(archivedOrders) ? archivedOrders : [];

  if (pageCountEl) pageCountEl.innerText = list.length;
  if (!box) return;

  if (list.length === 0) {
    currentArchiveBatchFilter = null;
    archiveSearchQuery = '';
    box.innerHTML = '<div class="card" style="text-align:center; color:var(--text-sec); padding:36px 16px;">' +
      '<div style="font-size:32px; margin-bottom:8px;">📦</div>' +
      '<div style="font-weight:700; color:var(--text); margin-bottom:4px;">Выданных заказов пока нет</div>' +
      '<div style="font-size:12.5px;">Здесь будут сохраняться все ваши завершённые поставки с чеками</div>' +
    '</div>';
    return;
  }

  let allWeight = 0;
  const platCounter = {};
  list.forEach(function(item) {
    allWeight += Number(item.weight) || 0;
    const p = String(item.platform || '').trim();
    if (p && p !== 'Другое') {
      platCounter[p] = (platCounter[p] || 0) + 1;
    }
  });

  let topPlatform = '—';
  let topPlatformCnt = 0;
  Object.keys(platCounter).forEach(function(p) {
    if (platCounter[p] > topPlatformCnt) {
      topPlatformCnt = platCounter[p];
      topPlatform = p;
    }
  });

  const statsAndSearchHtml =
    '<div class="card" style="padding:12px 14px; margin-bottom:10px;">' +
      '<div class="batch-stats" style="margin-top:0; padding-top:0; border-top:none;">' +
        '<div>' +
          '<div style="font-size:10.5px; color:var(--text-sec);">Всего вещей</div>' +
          '<div style="font-size:14px; font-weight:800;">' + list.length + ' шт.</div>' +
        '</div>' +
        '<div>' +
          '<div style="font-size:10.5px; color:var(--text-sec);">Общий вес</div>' +
          '<div style="font-size:14px; font-weight:800;">' + (allWeight > 0 ? (allWeight.toFixed(2) + ' кг') : '—') + '</div>' +
        '</div>' +
        '<div>' +
          '<div style="font-size:10.5px; color:var(--text-sec);">Топ площадка</div>' +
          '<div style="font-size:14px; font-weight:800; color:var(--brand);">' + escapeHtmlSafe(topPlatform) + '</div>' +
        '</div>' +
      '</div>' +
      '<input type="text" id="archSearchInput" value="' + escapeHtmlSafe(archiveSearchQuery) + '" placeholder="🔍 Поиск по товару, площадке или партии..." oninput="handleArchiveSearchInput(this.value)" style="margin-top:10px; margin-bottom:0;">' +
    '</div>';

  const groups = {};
  list.forEach(function(item) {
    const bKey = getNormalizedBatchKey(item);
    if (!groups[bKey]) groups[bKey] = [];
    groups[bKey].push(item);
  });

  const q = archiveSearchQuery;
  const batchNames = Object.keys(groups).filter(function(bName) {
    if (!q) return true;
    if (bName.toLowerCase().indexOf(q) !== -1) return true;
    return groups[bName].some(function(o) {
      return String(o.name || '').toLowerCase().indexOf(q) !== -1 ||
             String(o.platform || '').toLowerCase().indexOf(q) !== -1;
    });
  });

  let cardsHtml = '';
  if (batchNames.length === 0) {
    cardsHtml = '<div class="card" style="text-align:center; color:var(--text-sec); padding:26px 16px;">' +
      'По запросу «<b>' + escapeHtmlSafe(q) + '</b>» ничего не найдено' +
    '</div>';
  } else {
    cardsHtml = batchNames.map(function(bName, idx) {
      const items = groups[bName];
      let totalByn = 0;
      let totalCny = 0;
      let totalWeight = 0;
      let latestDate = '';
      const matchedNames = [];

      items.forEach(function(o) {
        totalByn += Number(o.totalByn) || 0;
        totalCny += Number(o.cny) || 0;
        totalWeight += Number(o.weight) || 0;
        const d = String(o.issuedDate || o.deliveredAt || o.updatedAt || o.date || '').trim();
        if (d) latestDate = d;
        if (q && (String(o.name || '').toLowerCase().indexOf(q) !== -1 || String(o.platform || '').toLowerCase().indexOf(q) !== -1)) {
          matchedNames.push(o.name || 'Товар');
        }
      });

      const matchHintHtml = matchedNames.length > 0
        ? '<div style="margin-top:8px; padding:7px 10px; border-radius:10px; background:var(--brand-soft); color:var(--brand); font-size:11.5px; font-weight:700;">' +
            '🔍 Найдено: ' + escapeHtmlSafe(matchedNames.slice(0, 2).join(', ')) + (matchedNames.length > 2 ? (' и ещё ' + (matchedNames.length - 2)) : '') +
          '</div>'
        : '';

      return '<div class="batch-card" data-batch-idx="' + idx + '" onclick="openArchiveBatchByName(this.getAttribute(\'data-batch-name\'))" data-batch-name="' + escapeHtmlSafe(bName) + '">' +
        '<div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px; margin-bottom:10px;">' +
          '<div style="min-width:0; flex:1;">' +
            '<div style="font-size:17px; font-weight:800; letter-spacing:-0.3px;">📦 ' + escapeHtmlSafe(bName) + '</div>' +
            '<div style="font-size:12px; color:var(--text-sec); margin-top:2px;">' +
              'Товаров выдано: <b>' + items.length + ' шт.</b>' +
              (latestDate ? (' • ' + escapeHtmlSafe(latestDate)) : '') +
            '</div>' +
          '</div>' +
          '<span class="pill pill-paid">✅ Выдано</span>' +
        '</div>' +
        '<div class="batch-stats">' +
          '<div>' +
            '<div style="font-size:10.5px; color:var(--text-sec);">Сумма в ¥</div>' +
            '<div style="font-size:13.5px; font-weight:700;">' + (totalCny > 0 ? (totalCny + ' ¥') : '—') + '</div>' +
          '</div>' +
          '<div>' +
            '<div style="font-size:10.5px; color:var(--text-sec);">Общий вес</div>' +
            '<div style="font-size:13.5px; font-weight:700;">' + (totalWeight > 0 ? (totalWeight.toFixed(2) + ' кг') : '—') + '</div>' +
          '</div>' +
          '<div>' +
            '<div style="font-size:10.5px; color:var(--text-sec);">Итого оплачено</div>' +
            '<div style="font-size:13.5px; font-weight:800; color:var(--brand);">' + totalByn.toFixed(2) + ' BYN</div>' +
          '</div>' +
        '</div>' +
        matchHintHtml +
        '<div style="margin-top:10px; text-align:right; font-size:12px; font-weight:700; color:var(--brand);">Открыть все заказы партии →</div>' +
      '</div>';
    }).join('');
  }

  let wrapper = document.getElementById('archCardsListWrap');
  if (!skipInputReset || !wrapper) {
    box.innerHTML = statsAndSearchHtml + '<div id="archCardsListWrap">' + cardsHtml + '</div>';
  } else {
    wrapper.innerHTML = cardsHtml;
  }

  if (currentArchiveBatchFilter && groups[currentArchiveBatchFilter]) {
    renderArchiveBatchItemsView(currentArchiveBatchFilter, groups[currentArchiveBatchFilter]);
  }
}

function openArchiveBatchByName(batchName) {
  haptic('light');
  const targetName = String(batchName || '').trim() || 'Архивная поставка';
  currentArchiveBatchFilter = targetName;

  const list = (appData.archivedOrders || []).filter(function(item) {
    return getNormalizedBatchKey(item) === targetName;
  });

  renderArchiveBatchItemsView(targetName, list);
  switchTab('archive-batch', null);
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function repeatArchivedOrderItem(batchName, itemIdx) {
  const bName = String(batchName || '').trim();
  const list = (appData.archivedOrders || []).filter(function(item) {
    return getNormalizedBatchKey(item) === bName;
  });
  const o = list[itemIdx];
  if (!o) return;

  haptic('medium');
  const rawName = String(o.name || 'Товар из Китая').trim();
  const nameParts = rawName.split('|').map(function(s) { return s.trim(); }).filter(Boolean);
  const cleanTitle = nameParts[0] || rawName;
  const extractedSize = nameParts.length > 1 ? nameParts.slice(1).join(' | ') : 'Не указан';

  const cny = Number(o.cny) || 0;
  const weight = Number(o.weight) || 0;
  const calc = typeof calculateItemCost === 'function'
    ? calculateItemCost(cny, weight, 1)
    : { totalAll: Number(o.totalByn) || 0 };

  if (typeof cart !== 'undefined' && Array.isArray(cart)) {
    cart.push({
      platform: o.platform || 'Китай',
      title: cleanTitle,
      link: o.link || '',
      size: extractedSize,
      qty: 1,
      cny: cny,
      weight: weight,
      comment: 'Повтор заказа из ' + bName,
      totalByn: calc.totalAll
    });
    if (typeof saveCart === 'function') saveCart();
    if (typeof renderCart === 'function') renderCart();
  }

  closeProfileTab();
  switchTab('calc', document.querySelector('.dock-item'));
  showNotice('🔄 Позиция добавлена в корзину по курсу дня (' + calc.totalAll.toFixed(2) + ' BYN)!');
}

function renderArchiveBatchItemsView(batchName, items) {
  const titleEl = document.getElementById('archBatchDetailTitle');
  const subEl = document.getElementById('archBatchDetailSub');
  const box = document.getElementById('archBatchItemsContainer');
  if (!box) return;

  let sumByn = 0;
  items.forEach(function(o) { sumByn += Number(o.totalByn) || 0; });

  if (titleEl) titleEl.innerText = '📦 ' + batchName;
  if (subEl) {
    subEl.innerText = 'Выдано позиций: ' + items.length + ' шт. на сумму ' + sumByn.toFixed(2) + ' BYN';
  }

  if (!items || items.length === 0) {
    box.innerHTML = '<div class="card" style="text-align:center; color:var(--text-sec); padding:28px 16px;">В этой поставке нет позиций</div>';
    return;
  }

  box.innerHTML = items.map(function(o, idx) {
    const cny = Number(o.cny) || 0;
    const buyoutByn = Number(o.buyoutByn) || 0;
    const delivByn = Number(o.deliveryByn) || 0;
    const totalByn = Number(o.totalByn) || 0;
    const paidByn = Number(o.paidByn) || totalByn;
    const weight = Number(o.weight) || 0;
    const dateStr = String(o.issuedDate || o.deliveredAt || o.updatedAt || o.date || '').trim();

    const delivText = weight > 0
      ? (delivByn.toFixed(2) + ' BYN (' + weight.toFixed(3) + ' кг)')
      : (delivByn > 0 ? (delivByn.toFixed(2) + ' BYN') : 'включена / 0.00 BYN');

    return '<div class="order-card open" style="cursor:default;">' +
      '<div class="order-top">' +
        '<div class="order-name">' + (idx + 1) + '. ' + escapeHtmlSafe(o.name || 'Товар') + '</div>' +
      '</div>' +
      (o.link ? ('<a class="cart-link" href="' + escapeHtmlSafe(o.link) + '" target="_blank">🔗 Открыть ссылку на товар</a>') : '') +
      '<div class="badges-row" style="margin-top:8px;">' +
        '<span class="pill pill-minsk">✅ Выдан</span>' +
        (o.platform ? ('<span class="pill pill-bought">' + escapeHtmlSafe(o.platform) + '</span>') : '') +
        '<span class="pill pill-paid">Оплачено: ' + totalByn.toFixed(2) + ' BYN</span>' +
        (dateStr ? ('<span class="pill pill-status">📅 ' + escapeHtmlSafe(dateStr) + '</span>') : '') +
      '</div>' +
      '<div class="order-details" style="display:block; margin-top:10px; padding-top:10px;">' +
        '<div class="det-line"><span>Цена в Китае:</span><b>' + (cny > 0 ? (cny + ' ¥') : '—') + '</b></div>' +
        '<div class="det-line"><span>Выкуп (с комиссией):</span><b>' + buyoutByn.toFixed(2) + ' BYN</b></div>' +
        '<div class="det-line"><span>Доставка и вес:</span><b>' + delivText + '</b></div>' +
        '<div class="det-line"><span>Итого по заказу:</span><b style="color:var(--brand); font-size:14px;">' + totalByn.toFixed(2) + ' BYN</b></div>' +
        '<div class="det-line"><span>Внесено оплаты:</span><b>' + paidByn.toFixed(2) + ' BYN</b></div>' +
      '</div>' +
      '<button type="button" class="btn-secondary" style="width:100%; margin-top:10px; padding:10px; font-weight:700; color:var(--brand); border-color:var(--brand);" data-batch="' + escapeHtmlSafe(batchName) + '" onclick="repeatArchivedOrderItem(this.getAttribute(\'data-batch\'), ' + idx + ')">' +
        '🔄 Повторить заказ (по курсу дня)' +
      '</button>' +
    '</div>';
  }).join('');
}

function openArchiveBatchReceiptModal() {
  haptic('light');
  const bName = currentArchiveBatchFilter || 'Архивная поставка';
  const items = (appData.archivedOrders || []).filter(function(item) {
    return getNormalizedBatchKey(item) === bName;
  });
  if (items.length === 0) return;

  const brand = (appData && appData.brandTitle) || 'Карманный байер';
  const clientName = (appData && (appData.clientFullName || appData.resolvedUsername)) || 'Клиент';
  let sumCny = 0;
  let sumWeight = 0;
  let sumBuyout = 0;
  let sumDeliv = 0;
  let sumTotal = 0;
  let issuedDate = '';

  const itemLines = items.map(function(o, idx) {
    const cny = Number(o.cny) || 0;
    const w = Number(o.weight) || 0;
    const buy = Number(o.buyoutByn) || 0;
    const del = Number(o.deliveryByn) || 0;
    const tot = Number(o.totalByn) || 0;
    const d = String(o.issuedDate || '').trim();
    if (d) issuedDate = d;

    sumCny += cny;
    sumWeight += w;
    sumBuyout += buy;
    sumDeliv += del;
    sumTotal += tot;

    return (idx + 1) + '. ' + (o.name || 'Товар') + '\n' +
      '   • Выкуп: ' + buy.toFixed(2) + ' BYN' + (cny > 0 ? (' (' + cny + ' ¥)') : '') + '\n' +
      '   • Доставка: ' + del.toFixed(2) + ' BYN' + (w > 0 ? (' (' + w.toFixed(3) + ' кг)') : '') + '\n' +
      '   • Сумма: ' + tot.toFixed(2) + ' BYN';
  });

  currentArchiveReceiptText =
    '🧾 ЭЛЕКТРОННЫЙ ЧЕК «' + brand.toUpperCase() + '»\n' +
    '━━━━━━━━━━━━━━━━━━━━\n' +
    '📦 Поставка: ' + bName + '\n' +
    '👤 Получатель: ' + clientName + '\n' +
    (issuedDate ? ('📅 Дата выдачи: ' + issuedDate + '\n') : '') +
    '✅ Статус: Выдан и оплачен полностью\n\n' +
    itemLines.join('\n\n') + '\n\n' +
    '━━━━━━━━━━━━━━━━━━━━\n' +
    '• Позиций выдано: ' + items.length + ' шт.\n' +
    (sumWeight > 0 ? ('• Общий вес: ' + sumWeight.toFixed(3) + ' кг\n') : '') +
    '• Выкуп с комиссией: ' + sumBuyout.toFixed(2) + ' BYN\n' +
    '• Доставка в Минск: ' + sumDeliv.toFixed(2) + ' BYN\n' +
    '💰 ИТОГО ОПЛАЧЕНО: ' + sumTotal.toFixed(2) + ' BYN';

  const bodyEl = document.getElementById('archiveReceiptBody');
  const modal = document.getElementById('archiveReceiptModal');
  if (bodyEl) bodyEl.innerText = currentArchiveReceiptText;
  if (modal) modal.classList.add('show');
}

function closeArchiveBatchReceiptModal() {
  const modal = document.getElementById('archiveReceiptModal');
  if (modal) modal.classList.remove('show');
}

function copyArchiveBatchReceipt() {
  haptic('medium');
  if (!currentArchiveReceiptText) return;
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(currentArchiveReceiptText).then(function() {
      showNotice('📋 Электронный чек скопирован!');
    });
  }
}

function shareArchiveBatchReceipt() {
  haptic('light');
  if (!currentArchiveReceiptText) return;
  const tg = window.Telegram && window.Telegram.WebApp;
  if (tg && tg.openTelegramLink) {
    const shareUrl = ['https:', '', 't.me', 'share', 'url'].join('/') + '?url=' + encodeURIComponent(' ') + '&text=' + encodeURIComponent(currentArchiveReceiptText);
    tg.openTelegramLink(shareUrl);
  } else if (navigator.share) {
    navigator.share({ title: 'Чек поставки', text: currentArchiveReceiptText }).catch(function() {});
  } else {
    copyArchiveBatchReceipt();
  }
}

function backToArchiveBatchesList() {
  haptic('light');
  currentArchiveBatchFilter = null;
  switchTab('archive', null);
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function renderArchiveBatchesList(archivedOrders) {
  const pageCountEl = document.getElementById('archPageCount');
  const box = document.getElementById('archOrdersContainer');
  const list = Array.isArray(archivedOrders) ? archivedOrders : [];

  if (pageCountEl) pageCountEl.innerText = list.length;
  if (!box) return;

  if (list.length === 0) {
    currentArchiveBatchFilter = null;
    box.innerHTML = '<div class="card" style="text-align:center; color:var(--text-sec); padding:36px 16px;">' +
      '<div style="font-size:32px; margin-bottom:8px;">📦</div>' +
      '<div style="font-weight:700; color:var(--text); margin-bottom:4px;">Выданных заказов пока нет</div>' +
      '<div style="font-size:12.5px;">Здесь будут сохраняться все ваши завершённые поставки с чеками</div>' +
    '</div>';
    return;
  }

  const groups = {};
  list.forEach(function(item) {
    const bKey = getNormalizedBatchKey(item);
    if (!groups[bKey]) groups[bKey] = [];
    groups[bKey].push(item);
  });

  const batchNames = Object.keys(groups);

  box.innerHTML = batchNames.map(function(bName, idx) {
    const items = groups[bName];
    let totalByn = 0;
    let totalCny = 0;
    let totalWeight = 0;
    let latestDate = '';

    items.forEach(function(o) {
      totalByn += Number(o.totalByn) || 0;
      totalCny += Number(o.cny) || 0;
      totalWeight += Number(o.weight) || 0;
      const d = String(o.issuedDate || o.deliveredAt || o.updatedAt || o.date || '').trim();
      if (d) latestDate = d;
    });

    return '<div class="batch-card" data-batch-idx="' + idx + '" onclick="openArchiveBatchByName(this.getAttribute(\'data-batch-name\'))" data-batch-name="' + escapeHtmlSafe(bName) + '">' +
      '<div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px; margin-bottom:10px;">' +
        '<div style="min-width:0; flex:1;">' +
          '<div style="font-size:17px; font-weight:800; letter-spacing:-0.3px;">📦 ' + escapeHtmlSafe(bName) + '</div>' +
          '<div style="font-size:12px; color:var(--text-sec); margin-top:2px;">' +
            'Товаров выдано: <b>' + items.length + ' шт.</b>' +
            (latestDate ? (' • ' + escapeHtmlSafe(latestDate)) : '') +
          '</div>' +
        '</div>' +
        '<span class="pill pill-paid">✅ Выдано</span>' +
      '</div>' +
      '<div class="batch-stats">' +
        '<div>' +
          '<div style="font-size:10.5px; color:var(--text-sec);">Сумма в ¥</div>' +
          '<div style="font-size:13.5px; font-weight:700;">' + (totalCny > 0 ? (totalCny + ' ¥') : '—') + '</div>' +
        '</div>' +
        '<div>' +
          '<div style="font-size:10.5px; color:var(--text-sec);">Общий вес</div>' +
          '<div style="font-size:13.5px; font-weight:700;">' + (totalWeight > 0 ? (totalWeight.toFixed(2) + ' кг') : '—') + '</div>' +
        '</div>' +
        '<div>' +
          '<div style="font-size:10.5px; color:var(--text-sec);">Итого оплачено</div>' +
          '<div style="font-size:13.5px; font-weight:800; color:var(--brand);">' + totalByn.toFixed(2) + ' BYN</div>' +
        '</div>' +
      '</div>' +
      '<div style="margin-top:10px; text-align:right; font-size:12px; font-weight:700; color:var(--brand);">Открыть все заказы партии →</div>' +
    '</div>';
  }).join('');

  if (currentArchiveBatchFilter && groups[currentArchiveBatchFilter]) {
    renderArchiveBatchItemsView(currentArchiveBatchFilter, groups[currentArchiveBatchFilter]);
  }
}

function openArchiveBatchByName(batchName) {
  haptic('light');
  const targetName = String(batchName || '').trim() || 'Архивная поставка';
  currentArchiveBatchFilter = targetName;

  const list = (appData.archivedOrders || []).filter(function(item) {
    return getNormalizedBatchKey(item) === targetName;
  });

  renderArchiveBatchItemsView(targetName, list);
  switchTab('archive-batch', null);
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function renderArchiveBatchItemsView(batchName, items) {
  const titleEl = document.getElementById('archBatchDetailTitle');
  const subEl = document.getElementById('archBatchDetailSub');
  const box = document.getElementById('archBatchItemsContainer');
  if (!box) return;

  let sumByn = 0;
  items.forEach(function(o) { sumByn += Number(o.totalByn) || 0; });

  if (titleEl) titleEl.innerText = '📦 ' + batchName;
  if (subEl) {
    subEl.innerText = 'Выдано позиций: ' + items.length + ' шт. на сумму ' + sumByn.toFixed(2) + ' BYN';
  }

  if (!items || items.length === 0) {
    box.innerHTML = '<div class="card" style="text-align:center; color:var(--text-sec); padding:28px 16px;">В этой поставке нет позиций</div>';
    return;
  }

  box.innerHTML = items.map(function(o, idx) {
    const cny = Number(o.cny) || 0;
    const buyoutByn = Number(o.buyoutByn) || 0;
    const delivByn = Number(o.deliveryByn) || 0;
    const totalByn = Number(o.totalByn) || 0;
    const paidByn = Number(o.paidByn) || totalByn;
    const weight = Number(o.weight) || 0;
    const dateStr = String(o.issuedDate || o.deliveredAt || o.updatedAt || o.date || '').trim();

    const delivText = weight > 0
      ? (delivByn.toFixed(2) + ' BYN (' + weight.toFixed(3) + ' кг)')
      : (delivByn > 0 ? (delivByn.toFixed(2) + ' BYN') : 'включена / 0.00 BYN');

    return '<div class="order-card open" style="cursor:default;">' +
      '<div class="order-top">' +
        '<div class="order-name">' + (idx + 1) + '. ' + escapeHtmlSafe(o.name || 'Товар') + '</div>' +
      '</div>' +
      (o.link ? ('<a class="cart-link" href="' + escapeHtmlSafe(o.link) + '" target="_blank">🔗 Открыть ссылку на товар</a>') : '') +
      '<div class="badges-row" style="margin-top:8px;">' +
        '<span class="pill pill-minsk">✅ Выдан</span>' +
        '<span class="pill pill-paid">Оплачено: ' + totalByn.toFixed(2) + ' BYN</span>' +
        (dateStr ? ('<span class="pill pill-status">📅 ' + escapeHtmlSafe(dateStr) + '</span>') : '') +
      '</div>' +
      '<div class="order-details" style="display:block; margin-top:10px; padding-top:10px;">' +
        '<div class="det-line"><span>Цена в Китае:</span><b>' + (cny > 0 ? (cny + ' ¥') : '—') + '</b></div>' +
        '<div class="det-line"><span>Выкуп (с комиссией):</span><b>' + buyoutByn.toFixed(2) + ' BYN</b></div>' +
        '<div class="det-line"><span>Доставка и вес:</span><b>' + delivText + '</b></div>' +
        '<div class="det-line"><span>Итого по заказу:</span><b style="color:var(--brand); font-size:14px;">' + totalByn.toFixed(2) + ' BYN</b></div>' +
        '<div class="det-line"><span>Внесено оплаты:</span><b>' + paidByn.toFixed(2) + ' BYN</b></div>' +
      '</div>' +
    '</div>';
  }).join('');
}

function backToArchiveBatchesList() {
  haptic('light');
  currentArchiveBatchFilter = null;
  switchTab('archive', null);
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function triggerAvatarUpload() {
  haptic('light');
  const inp = document.getElementById('profAvatarFileInput');
  if (inp) inp.click();
}

function handleAvatarFileSelect(event) {
  const file = event && event.target && event.target.files && event.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = function(e) {
    const img = new Image();
    img.onload = function() {
      const canvas = document.createElement('canvas');
      const size = 140;
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');

      const minSide = Math.min(img.width, img.height);
      const sx = (img.width - minSide) / 2;
      const sy = (img.height - minSide) / 2;
      ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);

      const dataUrl = canvas.toDataURL('image/jpeg', 0.80);
      try { localStorage.setItem('buyer_avatar_v1', dataUrl); } catch (err) {}
      if (!appData.profile) appData.profile = {};
      appData.profile.avatarUrl = dataUrl;

      const avatarEl = document.getElementById('profAvatar');
      if (avatarEl) avatarEl.innerHTML = '<img src="' + dataUrl + '" alt="avatar">';

      const hasWish = Array.isArray(appData.profile.wishlist) && appData.profile.wishlist.length > 0;
      updateHeaderProfileAvatar(dataUrl, hasWish);

      if (typeof beginOptimisticMutation === 'function') beginOptimisticMutation();

      const tg = window.Telegram && window.Telegram.WebApp;
      const rawInitData = (tg && tg.initData) ? tg.initData : '';

      fetch(getGasUrl(), {
        method: 'POST',
        redirect: 'follow',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({
          action: 'saveAvatar',
          rawInitData: rawInitData,
          avatarUrl: dataUrl
        })
      })
      .then(function(r) { return r.json(); })
      .then(function(res) {
        const ok = Boolean(res && res.ok);
        if (ok) {
          haptic('success');
          showNotice('✅ Фото профиля обновлено!');
        } else {
          showNotice('⚠️ Фото сохранено локально');
        }
        if (typeof endOptimisticMutation === 'function') endOptimisticMutation(ok);
      })
      .catch(function() {
        if (typeof endOptimisticMutation === 'function') endOptimisticMutation(false);
      });
    };
    img.src = e.target.result;
  };
  reader.readAsDataURL(file);
}

function openReviewModal() {
  haptic('light');
  setReviewStars(5);
  const ta = document.getElementById('reviewTextInput');
  if (ta) ta.value = '';
  const modal = document.getElementById('reviewModal');
  if (modal) modal.classList.add('show');
}

function closeReviewModal() {
  const modal = document.getElementById('reviewModal');
  if (modal) modal.classList.remove('show');
}

function setReviewStars(n) {
  selectedReviewRating = n;
  const bar = document.getElementById('reviewStarsBar');
  if (!bar) return;
  const btns = bar.querySelectorAll('.star-btn');
  btns.forEach(function(b, idx) {
    b.style.opacity = idx < n ? '1' : '0.32';
    b.style.transform = idx < n ? 'scale(1.08)' : 'scale(0.95)';
  });
}

function submitReviewFromModal() {
  const text = (document.getElementById('reviewTextInput').value || '').trim();
  if (!text) {
    showNotice('Напишите пару слов в отзыве перед отправкой');
    return;
  }

  haptic('medium');
  const btn = document.getElementById('btnSendReview');
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = '<span>Отправка...</span>';
  }

  callGasJsonp({
    action: 'submitReview',
    rating: selectedReviewRating,
    text: text
  })
  .then(function(res) {
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = '<span>Отправить отзыв</span>';
    }
    if (res && res.ok) {
      haptic('success');
      closeReviewModal();
      showNotice('⭐ Спасибо! Ваш отзыв отправлен байеру.');
    } else {
      showNotice('❌ Ошибка отправки отзыва');
    }
  })
  .catch(function() {
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = '<span>Отправить отзыв</span>';
    }
  });
}

function shareBotWithFriend() {
  haptic('light');
  const botUser = String(appData.botUsername || '').replace(/^@/, '').trim();
  const botUrl = botUser ? ['https:', '', 't.me', botUser].join('/') : window.location.href;
  const shareText = 'Заказываю оригинальные вещи и кроссовки с Poizon, 1688 и Taobao в Минск через «' + (appData.brandTitle || 'Карманный байер') + '» 🇨🇳✈️';

  const tg = window.Telegram && window.Telegram.WebApp;
  if (tg && tg.openTelegramLink && botUser) {
    const shareUrl = ['https:', '', 't.me', 'share', 'url'].join('/') + '?url=' + encodeURIComponent(botUrl) + '&text=' + encodeURIComponent(shareText);
    tg.openTelegramLink(shareUrl);
  } else if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(shareText + '\n' + botUrl).then(function() {
      showNotice('📤 Ссылка на бота скопирована!');
    });
  }
}
function openReceiptUploadModal() {
  haptic('light');
  const inpAmt = document.getElementById('rcptAmountInput');
  const inpFile = document.getElementById('rcptFileInput');
  
  const curDebt = Number(appData.fin && appData.fin.debt) || 0;
const curBal = Number(appData.balance) || 0;
const netToPay = Math.max(0, Math.round((curDebt - curBal) * 100) / 100);
if (inpAmt) inpAmt.value = netToPay > 0.01 ? netToPay.toFixed(2) : (curDebt > 0.01 ? curDebt.toFixed(2) : '');
  if (inpFile) inpFile.value = '';
  const modal = document.getElementById('receiptUploadModal');
  if (modal) modal.classList.add('show');
}

function closeReceiptUploadModal() {
  const modal = document.getElementById('receiptUploadModal');
  if (modal) modal.classList.remove('show');
}

function compressImageToBase64(file) {
  return new Promise(function(resolve, reject) {
    const reader = new FileReader();
    reader.onload = function(e) {
      if (file.type === 'application/pdf') {
        const raw = String(e.target.result || '');
        resolve({ base64: raw.split(',')[1] || '', mimeType: 'application/pdf' });
        return;
      }
      const img = new Image();
      img.onload = function() {
        const maxW = 720;
        const scale = img.width > maxW ? (maxW / img.width) : 1;
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.72);
        resolve({ base64: dataUrl.split(',')[1] || '', mimeType: 'image/jpeg' });
      };
      img.onerror = reject;
      img.src = e.target.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}
function submitPaymentReceiptFromApp() {
  const amt = parseFloat(String((document.getElementById('rcptAmountInput').value) || '0').replace(',', '.')) || 0;
  const fileInp = document.getElementById('rcptFileInput');
  const file = fileInp && fileInp.files && fileInp.files[0];

  if (amt <= 0) {
    showNotice('⚠️ Укажите сумму перевода в BYN');
    return;
  }
  if (!file) {
    showNotice('⚠️ Выберите скриншот или PDF-файл чека');
    return;
  }

  haptic('medium');
  const btn = document.getElementById('btnSubmitReceipt');
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = '<span>Сжатие файла...</span>';
  }

  compressImageToBase64(file)
    .then(function(encoded) {
      // Мгновенно закрываем окно для пользователя, отправка идёт в фоне
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = '<span>Отправить чек на проверку</span><span>→</span>';
      }
      haptic('success');
      closeReceiptUploadModal();
      if (!Array.isArray(appData.clientReceipts)) appData.clientReceipts = [];
appData.clientReceipts.unshift({ id: 'NEW', declaredSum: amt, status: 'Ожидает', creditedSum: 0 });
if (typeof renderClientPaymentHelpers === 'function') renderClientPaymentHelpers(appData);

      showNotice('✅ Чек отправлен на проверку (' + amt.toFixed(2) + ' BYN)!');

      const tg = window.Telegram && window.Telegram.WebApp;
      const rawInitData = (tg && tg.initData) ? tg.initData : '';
      return fetch(getGasUrl(), {
        method: 'POST',
        redirect: 'follow',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({
          action: 'submitPaymentReceipt',
          rawInitData: rawInitData,
          amount: amt.toFixed(2),
          fileBase64: encoded.base64,
          mimeType: encoded.mimeType
        })
      }).then(function(r) { return r.json(); });
    })
    .then(function(res) {
      if (res && !res.ok) {
        showNotice('❌ Ошибка приёма чека: ' + (res.error || 'попробуйте снова'));
      }
    })
    .catch(function() {
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = '<span>Отправить чек на проверку</span><span>→</span>';
      }
      showNotice('❌ Ошибка сети при отправке чека');
    });
}
