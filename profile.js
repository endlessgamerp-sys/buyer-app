let previousTabBeforeProfile = 'calc';
let currentReviewStars = 5;
let savedAddressSnapshot = { fio: '', phone: '', city: '', branch: '' };
let activeArchiveBatchFilter = null;

const SHOE_SIZE_CHART = [
  { cm: 22.5, eu: '36', us: '4', uk: '3.5' },
  { cm: 23.0, eu: '36.5', us: '4.5', uk: '4' },
  { cm: 23.5, eu: '37.5', us: '5', uk: '4.5' },
  { cm: 24.0, eu: '38', us: '5.5', uk: '5' },
  { cm: 24.5, eu: '39', us: '6.5', uk: '5.5' },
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
  { cm: 30.0, eu: '46', us: '12', uk: '11' }
];

const CLOTH_SIZE_CHART = [
  { code: 'XS', minH: 155, maxH: 165, minW: 42, maxW: 52, ru: '42' },
  { code: 'S',  minH: 162, maxH: 172, minW: 50, maxW: 60, ru: '44' },
  { code: 'M',  minH: 168, maxH: 178, minW: 58, maxW: 68, ru: '46' },
  { code: 'L',  minH: 174, maxH: 184, minW: 66, maxW: 78, ru: '48' },
  { code: 'XL', minH: 178, maxH: 188, minW: 76, maxW: 88, ru: '50' },
  { code: 'XXL', minH: 182, maxH: 194, minW: 86, maxW: 98, ru: '52' },
  { code: '3XL', minH: 185, maxH: 205, minW: 96, maxW: 115, ru: '54' }
];

function ensureArchiveBatchDetailSection() {
  let sec = document.getElementById('tab-archive-batch');
  if (sec) return sec;
  const archTab = document.getElementById('tab-archive');
  if (!archTab || !archTab.parentNode) return null;

  sec = document.createElement('section');
  sec.id = 'tab-archive-batch';
  sec.className = 'tab';
  sec.innerHTML =
    '<div class="section-head">' +
      '<button class="btn-secondary" onclick="backToArchiveBatchesList()">← К выданным поставкам</button>' +
      '<div class="section-sub">Архив</div>' +
    '</div>' +
    '<div class="section-title" style="margin: 0 2px 4px;" id="archBatchDetailTitle">Поставка</div>' +
    '<div style="font-size:12px; color:var(--text-sec); margin: 0 2px 12px;" id="archBatchDetailSub">Детализация выкупа, доставки и ссылки на товары</div>' +
    '<div id="archBatchItemsContainer"></div>';

  archTab.parentNode.insertBefore(sec, archTab.nextSibling);
  return sec;
}

function toggleProfileTab() {
  haptic('light');
  const profTab = document.getElementById('tab-profile');
  const wishTab = document.getElementById('tab-wishlist');
  const archTab = document.getElementById('tab-archive');
  const archBatchTab = document.getElementById('tab-archive-batch');
  if ((profTab && profTab.classList.contains('active')) ||
      (wishTab && wishTab.classList.contains('active')) ||
      (archTab && archTab.classList.contains('active')) ||
      (archBatchTab && archBatchTab.classList.contains('active'))) {
    closeProfileTab();
    return;
  }
  const activeTab = document.querySelector('.tab.active');
  if (activeTab && ['tab-profile', 'tab-wishlist', 'tab-archive', 'tab-archive-batch'].indexOf(activeTab.id) === -1) {
    previousTabBeforeProfile = activeTab.id.replace('tab-', '');
  }
  switchTab('profile', null);
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function closeProfileTab() {
  haptic('light');
  activeArchiveBatchFilter = null;
  switchTab(previousTabBeforeProfile || 'calc', null);
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function openProfileSubTab(subName) {
  haptic('light');
  if (subName === 'archive') activeArchiveBatchFilter = null;
  switchTab(subName, null);
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function backToProfileTab() {
  haptic('light');
  activeArchiveBatchFilter = null;
  switchTab('profile', null);
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function backToArchiveBatchesList() {
  haptic('light');
  activeArchiveBatchFilter = null;
  switchTab('archive', null);
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function triggerAvatarUpload() {
  haptic('light');
  const inp = document.getElementById('profAvatarFileInput');
  if (inp) inp.click();
}

function handleAvatarFileSelect(event) {
  const file = event && event.target && event.target.files ? event.target.files[0] : null;
  if (!file) return;

  const reader = new FileReader();
  reader.onload = function(e) {
    const img = new Image();
    img.onload = function() {
      const canvas = document.createElement('canvas');
      const size = 120;
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');

      const minSide = Math.min(img.width, img.height);
      const sx = (img.width - minSide) / 2;
      const sy = (img.height - minSide) / 2;
      ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);

      const dataUrl = canvas.toDataURL('image/jpeg', 0.72);
      if (!appData.profile) appData.profile = {};
      appData.profile.avatarUrl = dataUrl;
      renderAvatarDisplay(dataUrl, appData.clientFullName || firstName);

      callGasJsonp({
        action: 'saveProfile',
        profile: JSON.stringify({ avatarUrl: dataUrl })
      })
      .then(function(res) {
        if (res && res.ok) {
          haptic('success');
          showNotice('📷 Фото профиля обновлено!');
        }
      })
      .catch(function() {});
    };
    img.src = e.target.result;
  };
  reader.readAsDataURL(file);
}

function renderAvatarDisplay(avatarUrl, fullName) {
  const avEl = document.getElementById('profAvatar');
  const headerBtn = document.getElementById('profileToggleBtn');
  const cleanUrl = String(avatarUrl || '').trim();
  const initial = String(fullName || 'К').charAt(0).toUpperCase();

  if (avEl) {
    if (cleanUrl) {
      avEl.innerHTML = '<img src="' + cleanUrl + '" alt="avatar" onerror="this.parentNode.innerText=\'' + initial + '\'">';
    } else {
      avEl.innerText = initial;
    }
  }

  if (headerBtn) {
    const dotEl = document.getElementById('profileWishDot');
    const dotHtml = dotEl ? dotEl.outerHTML : '<span class="profile-dot" id="profileWishDot" style="display:none;"></span>';
    if (cleanUrl) {
      headerBtn.style.padding = '0';
      headerBtn.innerHTML = '<img src="' + cleanUrl + '" alt="me" style="width:100%; height:100%; object-fit:cover; border-radius:50%; display:block;" onerror="this.parentNode.innerHTML=\'<span>👤</span>' + dotHtml.replace(/"/g, '&quot;') + '\'">' + dotHtml;
    } else {
      headerBtn.style.padding = '';
      headerBtn.innerHTML = '<span>👤</span>' + dotHtml;
    }
  }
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
  if (!appData.profile) appData.profile = { wishlist: [] };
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

  if (typeof resetOrderFormFields === 'function') {
    resetOrderFormFields();
  }

  renderWishlist();
  callGasJsonp({
    action: 'saveProfile',
    profile: JSON.stringify({ wishlist: appData.profile.wishlist })
  }).catch(function() {});

  haptic('success');
  showNotice('🤍 Сохранено в ваш личный вишлист (Профиль → Мой вишлист)!');
}

function moveWishlistItemToCart(idx) {
  haptic('medium');
  const wl = (appData.profile && Array.isArray(appData.profile.wishlist)) ? appData.profile.wishlist : [];
  const item = wl[idx];
  if (!item) return;

  const autoMetrics = typeof getClientMetricsSummaryForOrder === 'function'
    ? getClientMetricsSummaryForOrder()
    : '';

  const calc = calculateItemCost(Number(item.cny) || 0, Number(item.weight) || 0, 1);
  cartItems.push({
    platform: item.platform || 'Другое',
    platCls: item.platCls || 'plat-other',
    title: item.title || 'Товар из Китая',
    link: item.link || '',
    size: item.size || 'Не указан',
    qty: 1,
    comment: autoMetrics,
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
  const badgeEl = document.getElementById('wishlistCountBadge');
  const pageCntEl = document.getElementById('wishlistPageCount');
  const dotEl = document.getElementById('profileWishDot');
  const wl = (appData.profile && Array.isArray(appData.profile.wishlist)) ? appData.profile.wishlist : [];

  if (badgeEl) badgeEl.innerText = wl.length;
  if (pageCntEl) pageCntEl.innerText = wl.length;
  if (dotEl) dotEl.style.display = wl.length > 0 ? 'block' : 'none';
  if (!box) return;

  if (wl.length === 0) {
    box.innerHTML = '<div class="card" style="text-align:center; color:var(--text-sec); padding:32px 16px;">' +
      '<div style="font-size:28px; margin-bottom:8px;">🤍</div>Вишлист пока пуст. Нажмите «🤍 В вишлист» на вкладке «Заказать», чтобы отложить товар.' +
    '</div>';
    return;
  }

  box.innerHTML = wl.map(function(it, idx) {
    const cny = Number(it.cny) || 0;
    const w = Number(it.weight) || 0;
    const calc = calculateItemCost(cny, w, 1);
    const priceLabel = cny > 0 ? (cny + ' ¥ → <b>' + calc.totalAll.toFixed(2) + ' BYN</b>' + (w <= 0 ? ' (выкуп)' : '')) : 'цена не указана';

    return '<div class="card" style="padding:14px;">' +
      '<div class="cart-item-top">' +
        '<div><span class="plat-badge ' + (it.platCls || 'plat-other') + '">' + (it.platform || 'Китай') + '</span> <b style="font-size:13.5px; margin-left:4px;">' + it.title + '</b></div>' +
        '<button class="cart-del" onclick="removeWishlistItem(' + idx + ')">✕</button>' +
      '</div>' +
      (it.link ? ('<a class="cart-link" href="' + it.link + '" target="_blank">' + it.link + '</a>') : '') +
      '<div class="cart-meta" style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-top:10px;">' +
        '<span>Размер: <b>' + (it.size || '—') + '</b> • ' + priceLabel + '</span>' +
        '<button class="btn-secondary" style="padding:6px 11px; background:var(--brand-soft); color:var(--brand); border:none; flex-shrink:0;" onclick="moveWishlistItemToCart(' + idx + ')">🛒 В корзину</button>' +
      '</div>' +
    '</div>';
  }).join('');
}

function getMatchedShoeRow(footRaw) {
  const num = parseFloat(String(footRaw || '').replace(',', '.')) || 0;
  if (num < 21 || num > 32) return null;
  let bestDiff = 999;
  let matched = null;
  SHOE_SIZE_CHART.forEach(function(row) {
    const diff = Math.abs(row.cm - num);
    if (diff < bestDiff) {
      bestDiff = diff;
      matched = row;
    }
  });
  return matched;
}

function getMatchedClothRow(hRaw, wRaw) {
  const h = parseFloat(String(hRaw || '').replace(',', '.')) || 0;
  const w = parseFloat(String(wRaw || '').replace(',', '.')) || 0;
  if (h < 140 || w < 35) return null;

  let bestScore = 99999;
  let matched = null;
  CLOTH_SIZE_CHART.forEach(function(row) {
    const midH = (row.minH + row.maxH) / 2;
    const midW = (row.minW + row.maxW) / 2;
    const score = Math.abs(h - midH) * 0.6 + Math.abs(w - midW) * 1.4;
    if (score < bestScore) {
      bestScore = score;
      matched = row;
    }
  });
  return matched;
}

function renderLiveSizeTables() {
  const shoeBody = document.getElementById('shoeSizeTableBody');
  const shoeHint = document.getElementById('shoeMatchHint');
  const clothBody = document.getElementById('clothSizeTableBody');
  const clothHint = document.getElementById('clothMatchHint');

  const footVal = document.getElementById('profFootInput') ? document.getElementById('profFootInput').value : '';
  const heightVal = document.getElementById('profHeightInput') ? document.getElementById('profHeightInput').value : '';
  const weightVal = document.getElementById('profWeightInput') ? document.getElementById('profWeightInput').value : '';

  const matchedShoe = getMatchedShoeRow(footVal);
  const matchedCloth = getMatchedClothRow(heightVal, weightVal);

  if (shoeHint) {
    shoeHint.innerHTML = matchedShoe
      ? ('🎯 Под вашу стопу <b>' + String(footVal).replace('.', ',') + ' см</b> подходит размер обуви <b style="color:var(--brand);">' + matchedShoe.eu + ' EU (' + matchedShoe.us + ' US)</b>:')
      : 'Укажите длину стопы в см — таблица подсветит ваш размер обуви:';
  }

  if (shoeBody) {
    shoeBody.innerHTML = SHOE_SIZE_CHART.map(function(row) {
      const isMatch = matchedShoe && matchedShoe.cm === row.cm;
      return '<tr class="' + (isMatch ? 'size-match' : '') + '">' +
        '<td>' + row.cm.toFixed(1).replace('.', ',') + ' см</td>' +
        '<td>' + row.eu + '</td>' +
        '<td>' + row.us + '</td>' +
        '<td>' + row.uk + '</td>' +
      '</tr>';
    }).join('');
  }

  if (clothHint) {
    clothHint.innerHTML = matchedCloth
      ? ('🎯 Под рост <b>' + heightVal + ' см</b> и вес <b>' + weightVal + ' кг</b> подходит размер одежды <b style="color:var(--brand);">' + matchedCloth.code + ' (RU ' + matchedCloth.ru + ')</b>:')
      : 'Укажите рост и вес — система рассчитает и подсветит размер одежды:';
  }

  if (clothBody) {
    clothBody.innerHTML = CLOTH_SIZE_CHART.map(function(row) {
      const isMatch = matchedCloth && matchedCloth.code === row.code;
      return '<tr class="' + (isMatch ? 'size-match' : '') + '">' +
        '<td>' + row.code + '</td>' +
        '<td>' + row.minH + '–' + row.maxH + ' см</td>' +
        '<td>' + row.minW + '–' + row.maxW + ' кг</td>' +
        '<td>' + row.ru + '</td>' +
      '</tr>';
    }).join('');
  }
}

function saveSizesOnly() {
  haptic('medium');
  const btn = document.getElementById('btnSaveSizesOnly');
  if (btn) {
    btn.disabled = true;
    btn.innerText = 'Сохранение...';
  }

  const footComma = document.getElementById('profFootInput').value.trim().replace(/\./g, ',');
  document.getElementById('profFootInput').value = footComma;
  const hVal = document.getElementById('profHeightInput').value.trim();
  const wVal = document.getElementById('profWeightInput').value.trim();

  callGasJsonp({
    action: 'saveProfile',
    profile: JSON.stringify({
      footCm: footComma,
      heightCm: hVal,
      weightKg: wVal
    })
  })
  .then(function(res) {
    if (btn) {
      btn.disabled = false;
      btn.innerText = 'Сохранить мои параметры';
    }
    if (res && res.ok) {
      if (!appData.profile) appData.profile = {};
      appData.profile.footCm = footComma;
      appData.profile.heightCm = hVal;
      appData.profile.weightKg = wVal;
      haptic('success');
      showNotice('✅ Ваши параметры размеров сохранены в таблицу!');
    } else {
      showNotice('❌ Ошибка: ' + (res ? res.error : 'попробуйте позже'));
    }
  })
  .catch(function() {
    if (btn) {
      btn.disabled = false;
      btn.innerText = 'Сохранить мои параметры';
    }
    showNotice('❌ Ошибка сети при сохранении параметров.');
  });
}

function getCurrentAddressInputs() {
  return {
    fio: document.getElementById('profAddrFio') ? document.getElementById('profAddrFio').value.trim() : '',
    phone: document.getElementById('profAddrPhone') ? document.getElementById('profAddrPhone').value.trim() : '',
    city: document.getElementById('profAddrCity') ? document.getElementById('profAddrCity').value.trim() : '',
    branch: document.getElementById('profAddrBranch') ? document.getElementById('profAddrBranch').value.trim() : ''
  };
}

function updateAddressVisualState(forceSaved) {
  const card = document.getElementById('profileAddressCard');
  const pill = document.getElementById('addrSaveStatusPill');
  const btn = document.getElementById('btnSaveAddressOnly');
  if (!card || !pill || !btn) return;

  const cur = getCurrentAddressInputs();
  const hasAnyValue = Boolean(cur.fio || cur.phone || cur.city || cur.branch);
  const isDirty = (cur.fio !== savedAddressSnapshot.fio) ||
                  (cur.phone !== savedAddressSnapshot.phone) ||
                  (cur.city !== savedAddressSnapshot.city) ||
                  (cur.branch !== savedAddressSnapshot.branch);

  card.classList.remove('addr-saved', 'addr-dirty');
  btn.classList.remove('btn-danger-pulse');

  if (!hasAnyValue && !isDirty) {
    pill.className = 'addr-status-pill empty';
    pill.innerText = 'Не заполнен';
    btn.innerText = 'Сохранить адрес доставки';
    return;
  }

  if (isDirty && !forceSaved) {
    card.classList.add('addr-dirty');
    pill.className = 'addr-status-pill dirty';
    pill.innerText = '⚠️ Есть несохранённые изменения';
    btn.classList.add('btn-danger-pulse');
    btn.innerText = 'Сохранить изменённый адрес';
  } else {
    card.classList.add('addr-saved');
    pill.className = 'addr-status-pill saved';
    pill.innerText = '✅ Принято и сохранено';
    btn.innerText = 'Адрес сохранён ✓';
  }
}

function onAddressFieldInput() {
  updateAddressVisualState(false);
}

function saveDeliveryAddressOnly() {
  haptic('medium');
  const cur = getCurrentAddressInputs();
  if (!cur.fio && !cur.phone && !cur.city && !cur.branch) {
    showNotice('Заполните хотя бы одно поле адреса доставки!');
    return;
  }

  const btn = document.getElementById('btnSaveAddressOnly');
  if (btn) {
    btn.disabled = true;
    btn.innerText = 'Сохранение...';
  }

  callGasJsonp({
    action: 'saveProfile',
    profile: JSON.stringify({
      addrFio: cur.fio,
      addrPhone: cur.phone,
      addrCity: cur.city,
      addrBranch: cur.branch
    })
  })
  .then(function(res) {
    if (btn) btn.disabled = false;
    if (res && res.ok) {
      if (!appData.profile) appData.profile = {};
      appData.profile.addrFio = cur.fio;
      appData.profile.addrPhone = cur.phone;
      appData.profile.addrCity = cur.city;
      appData.profile.addrBranch = cur.branch;
      savedAddressSnapshot = Object.assign({}, cur);
      updateAddressVisualState(true);
      updateSavedAddressButton();
      haptic('success');
      showNotice('✅ Адрес доставки сохранён и передан в сводку байеру!');
    } else {
      if (btn) btn.innerText = 'Сохранить адрес доставки';
      showNotice('❌ Ошибка: ' + (res ? res.error : 'попробуйте позже'));
    }
  })
  .catch(function() {
    if (btn) {
      btn.disabled = false;
      btn.innerText = 'Сохранить адрес доставки';
    }
    showNotice('❌ Ошибка сети при сохранении адреса.');
  });
}

function getFormattedSavedAddressString() {
  if (!appData || !appData.profile) return '';
  const p = appData.profile;
  return [p.addrFio, p.addrPhone, p.addrCity, p.addrBranch].filter(Boolean).join(', ');
}

function updateSavedAddressButton() {
  const btn = document.getElementById('btnUseSavedAddr');
  const fullAddr = getFormattedSavedAddressString();
  if (btn) btn.style.display = fullAddr ? 'inline' : 'none';
}

function fillSavedDeliveryAddress() {
  haptic('light');
  const fullAddr = getFormattedSavedAddressString();
  if (fullAddr) {
    document.getElementById('delivAddress').value = fullAddr;
    showNotice('📋 Адрес подставлен из вашего профиля!');
  }
}

function getClientMetricsSummaryForOrder() {
  if (!appData || !appData.profile) return '';
  const p = appData.profile;
  const parts = [];
  if (p.footCm) {
    const sh = getMatchedShoeRow(p.footCm);
    parts.push('стопа ' + String(p.footCm).replace('.', ',') + ' см' + (sh ? (' (' + sh.eu + ' EU)') : ''));
  }
  if (p.heightCm || p.weightKg) {
    const cl = getMatchedClothRow(p.heightCm, p.weightKg);
    const hw = [p.heightCm ? ('рост ' + p.heightCm + ' см') : '', p.weightKg ? ('вес ' + p.weightKg + ' кг') : ''].filter(Boolean).join(', ');
    parts.push(hw + (cl ? (' (' + cl.code + ')') : ''));
  }
  return parts.length > 0 ? ('📏 Параметры клиента: ' + parts.join(' | ')) : '';
}

function groupArchivedOrdersByBatch(archArr) {
  const map = {};
  const list = [];
  (archArr || []).forEach(function(item) {
    const bId = String(item.batchId || 'Без номера партии').trim() || 'Без номера партии';
    if (!map[bId]) {
      map[bId] = { batchId: bId, items: [], buyoutByn: 0, deliveryByn: 0, totalByn: 0 };
      list.push(map[bId]);
    }
    map[bId].items.push(item);
    map[bId].buyoutByn += Number(item.buyoutByn) || 0;
    map[bId].deliveryByn += Number(item.deliveryByn) || 0;
    map[bId].totalByn += Number(item.totalByn) || 0;
  });
  return list;
}

function openArchiveBatchDetail(batchId) {
  haptic('light');
  ensureArchiveBatchDetailSection();
  activeArchiveBatchFilter = batchId;
  renderSelectedArchiveBatchDetail();
  switchTab('archive-batch', null);
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function renderSelectedArchiveBatchDetail() {
  ensureArchiveBatchDetailSection();
  const box = document.getElementById('archBatchItemsContainer');
  const titleEl = document.getElementById('archBatchDetailTitle');
  if (!box || !appData) return;

  const groups = groupArchivedOrdersByBatch(appData.archivedOrders || []);
  const found = groups.find(function(g) { return g.batchId === activeArchiveBatchFilter; });
  if (!found) {
    if (titleEl) titleEl.innerText = activeArchiveBatchFilter || 'Поставка';
    box.innerHTML = '<div class="card" style="text-align:center; color:var(--text-sec); padding:28px 16px;">Позиции в этой поставке не найдены</div>';
    return;
  }

  if (titleEl) titleEl.innerText = '✅ Поставка ' + found.batchId + ' (' + found.items.length + ' поз.)';

  box.innerHTML = found.items.map(function(a) {
    const platObj = a.platform ? detectPlatform(a.link || a.platform) : null;
    const platHtml = a.platform
      ? '<span class="plat-badge ' + (platObj ? platObj.cls : 'plat-other') + '">' + a.platform + '</span> '
      : '';
    const linkHtml = a.link
      ? '<a class="cart-link" href="' + a.link + '" target="_blank">🔗 Открыть карточку товара</a>'
      : '';

    return '<div class="card" style="padding:14px;">' +
      '<div class="order-head" style="margin-bottom:6px;">' +
        '<div class="order-title">' + platHtml + a.name + '</div>' +
        '<span class="pill pill-paid">Выдан</span>' +
      '</div>' +
      linkHtml +
      '<div style="margin-top:10px; padding-top:10px; border-top:1px dashed var(--border); font-size:12.5px;">' +
        '<div class="det-line"><span>Сумма за заказ (выкуп' + (a.cny > 0 ? (' ' + a.cny.toFixed(0) + ' ¥') : '') + '):</span><b>' + Number(a.buyoutByn || 0).toFixed(2) + ' BYN</b></div>' +
        '<div class="det-line"><span>Сумма за доставку' + (a.weight > 0 ? (' (' + a.weight.toFixed(3) + ' кг)') : '') + ':</span><b>' + Number(a.deliveryByn || 0).toFixed(2) + ' BYN</b></div>' +
        '<div class="det-line" style="margin-top:4px; padding-top:4px; border-top:1px solid var(--border);"><span>Итого оплачено за позицию:</span><b style="color:var(--brand);">' + Number(a.totalByn || 0).toFixed(2) + ' BYN</b></div>' +
      '</div>' +
    '</div>';
  }).join('');
}

function renderProfileSection(res, isBackgroundSync) {
  const fullName = res.clientFullName || firstName || 'Клиент';
  const loginStr = (res.resolvedUsername || 'без @ника') + ' • ID: ' + (res.resolvedChatId || '—');
  const issued = Number(res.issuedTotalByn) || 0;

  const heroCard = document.getElementById('profileHeroCard');
  const fnEl = document.getElementById('profFullName');
  const lgEl = document.getElementById('profLoginId');
  const totEl = document.getElementById('profIssuedTotal');
  const tierEl = document.getElementById('profTierBadge');
  const fillEl = document.getElementById('profLoyaltyFill');
  const hintEl = document.getElementById('profLoyaltyHint');

  renderAvatarDisplay(res.profile ? res.profile.avatarUrl : '', fullName);
  if (fnEl) fnEl.innerText = fullName;
  if (lgEl) lgEl.innerText = loginStr;
  if (totEl) totEl.innerText = issued.toFixed(2) + ' BYN';

  let tierName = '🥉 Старт';
  let tierClass = 'tier-start';
  let pct = Math.min(100, Math.round((issued / 500) * 100));
  let hintText = 'До уровня «🥈 Постоянный» (500 BYN) осталось ' + Math.max(0, 500 - issued).toFixed(0) + ' BYN';

  if (issued >= 1500) {
    tierName = '👑 VIP-клиент';
    tierClass = 'tier-vip';
    pct = 100;
    hintText = 'Максимальный золотой статус! Приоритетный выкуп и персональные условия.';
  } else if (issued >= 500) {
    tierName = '🥈 Постоянный';
    tierClass = 'tier-regular';
    pct = Math.min(100, Math.round(((issued - 500) / 1000) * 100));
    hintText = 'До статуса «👑 VIP-клиент» (1 500 BYN) осталось ' + Math.max(0, 1500 - issued).toFixed(0) + ' BYN';
  }

  if (heroCard) {
    heroCard.classList.remove('tier-start', 'tier-regular', 'tier-vip');
    heroCard.classList.add(tierClass);
  }
  if (tierEl) tierEl.innerText = tierName;
  if (fillEl) fillEl.style.width = Math.max(8, pct) + '%';
  if (hintEl) hintEl.innerText = hintText;

  if (!isBackgroundSync && res.profile) {
    document.getElementById('profFootInput').value = String(res.profile.footCm || '').replace('.', ',');
    document.getElementById('profHeightInput').value = res.profile.heightCm || '';
    document.getElementById('profWeightInput').value = res.profile.weightKg || '';

    const snap = {
      fio: res.profile.addrFio || '',
      phone: res.profile.addrPhone || '',
      city: res.profile.addrCity || '',
      branch: res.profile.addrBranch || ''
    };
    document.getElementById('profAddrFio').value = snap.fio;
    document.getElementById('profAddrPhone').value = snap.phone;
    document.getElementById('profAddrCity').value = snap.city;
    document.getElementById('profAddrBranch').value = snap.branch;
    savedAddressSnapshot = snap;
    updateAddressVisualState(true);
  }

  updateSavedAddressButton();
  renderWishlist();
  renderLiveSizeTables();

  const archList = Array.isArray(res.archivedOrders) ? res.archivedOrders : [];
  const archGroups = groupArchivedOrdersByBatch(archList);
  const archBadge = document.getElementById('archOrdersCountBadge');
  const archPageCnt = document.getElementById('archPageCount');
  const archBox = document.getElementById('archOrdersContainer');
  if (archBadge) archBadge.innerText = archList.length;
  if (archPageCnt) archPageCnt.innerText = archList.length;

  if (archBox) {
    if (archGroups.length === 0) {
      archBox.innerHTML = '<div class="card" style="text-align:center; color:var(--text-sec); padding:32px 16px;">' +
        '<div style="font-size:28px; margin-bottom:8px;">📦</div>Завершённых (выданных) поставок пока нет' +
      '</div>';
    } else {
      archBox.innerHTML = archGroups.map(function(g) {
        return '<button class="batch-tile" onclick="openArchiveBatchDetail(\'' + g.batchId.replace(/'/g, "\\'") + '\')">' +
          '<div class="batch-tile-head">' +
            '<div>' +
              '<div class="batch-tile-title">✅ ' + g.batchId + ' →</div>' +
              '<div style="font-size:11.5px; color:var(--text-sec); margin-top:2px;">Выдано позиций: <b>' + g.items.length + ' шт.</b></div>' +
            '</div>' +
            '<span class="pill pill-paid">Выдана</span>' +
          '</div>' +
          '<div class="batch-tile-grid">' +
            '<div>' +
              '<div class="batch-stat-lbl">Выкуп заказа</div>' +
              '<div class="batch-stat-val">' + g.buyoutByn.toFixed(2) + ' BYN</div>' +
            '</div>' +
            '<div>' +
              '<div class="batch-stat-lbl">Доставка</div>' +
              '<div class="batch-stat-val">' + g.deliveryByn.toFixed(2) + ' BYN</div>' +
            '</div>' +
            '<div>' +
              '<div class="batch-stat-lbl">Итого</div>' +
              '<div class="batch-stat-val" style="color:var(--brand);">' + g.totalByn.toFixed(2) + ' BYN</div>' +
            '</div>' +
          '</div>' +
        '</button>';
      }).join('');
    }
  }

  if (activeArchiveBatchFilter) {
    renderSelectedArchiveBatchDetail();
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
