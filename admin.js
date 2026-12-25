let clientRoleFilter = 'ALL';

function setClientRoleFilter(mode, btnEl) {
  haptic('light');
  clientRoleFilter = mode;
  document.querySelectorAll('#cliFilterBar .filter-pill').forEach(function(b) {
    b.classList.remove('active');
  });
  if (btnEl) btnEl.classList.add('active');
  renderAdminClients();
}

function openAdminSubTab(tabName) {
  haptic('light');
  if (appData && !appData.isOwner && (tabName === 'adm-settings' || tabName === 'reports')) {
    showNotice('Этот раздел доступен только владельцу.');
    return;
  }
  switchTab(tabName, null);
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function recalcMargin() {
  if (!appData || !appData.isOwner || !appData.admin || !appData.admin.settings) return;
  const s = appData.admin.settings;
  const cny = parseFloat(document.getElementById('simCny').value) || 0;
  const w = parseFloat(document.getElementById('simWeight').value) || 0;
  if (cny <= 0 && w <= 0) {
    document.getElementById('simRev').innerText = '0.00 BYN';
    document.getElementById('simCost').innerText = '0.00 BYN';
    document.getElementById('simProfit').innerText = '0.00 BYN';
    return;
  }
  const clientPrice = cny > 0 ? Math.ceil((cny * s.rateCnyClient) * 10) / 10 : 0;
  const fee = cny > 0 ? Math.max(clientPrice * (s.feePct / 100), s.minFee) : 0;
  const clientDeliv = w > 0 ? Math.ceil((w * s.tariff * s.rateUsd) * 10) / 10 : 0;
  const rev = clientPrice + fee + clientDeliv;

  const cargoRate = appData.admin.avgCargoCost || 4.30;
  const buyoutCost = cny * s.rateCnyCost;
  const delivCost = w > 0 ? ((w * cargoRate * s.rateUsd) + (cny * (s.insurancePct / 100) * s.rateCnyCost)) : 0;
  const cost = buyoutCost + delivCost;
  const profit = rev - cost;

  document.getElementById('simRev').innerText = rev.toFixed(2) + ' BYN';
  document.getElementById('simCost').innerText = cost.toFixed(2) + ' BYN';
  document.getElementById('simProfit').innerText = (profit >= 0 ? '+' : '') + profit.toFixed(2) + ' BYN';
}

function openClientChat(login, cChatId) {
  haptic('light');
  const cleanLogin = String(login || '').trim();
  const cleanId = String(cChatId || '').trim();
  const tg = window.Telegram && window.Telegram.WebApp;

  if (cleanLogin.startsWith('@') && cleanLogin.length > 1) {
    const tgUrl = ['https:', '', 't.me', cleanLogin.slice(1)].join('/');
    if (tg && tg.openTelegramLink) {
      tg.openTelegramLink(tgUrl);
    } else {
      window.open(tgUrl, '_blank');
    }
    return;
  }

  if (cleanId) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(cleanId).catch(function() {});
    }
    try {
      window.location.href = 'tg://user?id=' + cleanId;
    } catch (e) {}
    showNotice('У клиента скрыт @username. Его Chat ID (' + cleanId + ') скопирован — вставьте ID в поиск Telegram.');
  }
}

function toggleManagerRole(targetChatId, makeManager, btn) {
  haptic('medium');
  btn.disabled = true;
  callGasJsonp({
    action: 'toggleManager',
    chatId: chatId,
    targetChatId: targetChatId,
    makeManager: makeManager ? '1' : '0'
  })
  .then(function(res) {
    btn.disabled = false;
    if (res && res.ok) {
      haptic('success');
      showNotice(makeManager ? '👑 Права Менеджера выданы! Сотрудник получил уведомление.' : 'ℹ️ Права Менеджера сняты.');
      syncData(true);
    } else {
      showNotice('❌ Ошибка: ' + (res ? res.error : 'нет доступа'));
    }
  })
  .catch(function() { btn.disabled = false; });
}

function saveAdminRequestRow(rowIdx, btn) {
  haptic('medium');
  const priceEl = document.getElementById('admReqPrice_' + rowIdx);
  const statusEl = document.getElementById('admReqStatus_' + rowIdx);
  btn.disabled = true;
  btn.innerText = '...';

  callGasJsonp({
    action: 'adminUpdateRequest',
    chatId: chatId,
    rowIdx: rowIdx,
    actualPrice: priceEl ? priceEl.value : '',
    newStatus: statusEl ? statusEl.value : ''
  })
  .then(function(res) {
    btn.disabled = false;
    btn.innerText = 'OK';
    if (res && res.ok) {
      haptic('success');
      showNotice('✅ Заявка обновлена!');
      syncData(true);
    } else {
      showNotice('❌ Ошибка: ' + (res ? res.error : 'нет доступа'));
    }
  })
  .catch(function() { btn.disabled = false; btn.innerText = 'OK'; });
}

function renderAdminRequests() {
  const box = document.getElementById('admRequestsList');
  const cntEl = document.getElementById('admRequestsCount');
  const hubBadge = document.getElementById('hubReqBadge');
  if (!box || !appData || !appData.admin) return;
  const list = Array.isArray(appData.admin.requests) ? appData.admin.requests : [];
  if (cntEl) cntEl.innerText = list.length;
  if (hubBadge) hubBadge.innerText = list.length;

  if (list.length === 0) {
    box.innerHTML = '<div class="card" style="text-align:center; color:var(--text-sec); padding:24px 16px;">Новых заявок нет</div>';
    return;
  }

  box.innerHTML = list.map(function(r) {
    const curPrice = r.actualCny > 0 ? r.actualCny : (r.estCny * r.qty);
    const statuses = ['Новая', 'Обработан', 'Одобрена', 'Перенесена в Заказы', 'Отменена'];
    const opts = statuses.map(function(st) {
      return '<option value="' + st + '" ' + (r.status === st ? 'selected' : '') + '>' + st + '</option>';
    }).join('');

    return '<div class="card" style="margin-bottom:10px;">' +
      '<div class="cart-item-top">' +
        '<div><span class="plat-badge plat-other">' + r.platform + '</span> <b style="font-size:12.5px;">' + r.fullName + ' (' + r.nick + ')</b></div>' +
        '<span style="font-size:10.5px; color:var(--text-sec);">' + r.date + '</span>' +
      '</div>' +
      '<div style="font-size:14px; font-weight:700; margin-top:4px;">' + r.title + '</div>' +
      (r.link ? ('<a class="cart-link" href="' + r.link + '" target="_blank">🔗 Открыть ссылку на товар</a>') : '') +
      '<div class="cart-meta" style="margin-bottom:10px;">' +
        'Размер: <b>' + r.size + '</b> • Кол-во: <b>' + r.qty + ' шт.</b> • Клиент ввёл: <b>' + r.estCny + '¥/шт.</b>' +
        (r.comment ? ('<br>Комментарий: <i>' + r.comment + '</i>') : '') +
      '</div>' +
      '<div style="display:flex; gap:6px; align-items:center;">' +
        '<input type="number" id="admReqPrice_' + r.rowIdx + '" value="' + (curPrice || '') + '" placeholder="Факт. ¥" style="margin-bottom:0; padding:8px 10px; font-size:12.5px; width:92px;">' +
        '<select id="admReqStatus_' + r.rowIdx + '" style="margin-bottom:0; padding:8px 8px; font-size:12px; flex:1;">' + opts + '</select>' +
        '<button class="btn-primary" style="width:auto; padding:8px 12px; font-size:12px;" onclick="saveAdminRequestRow(' + r.rowIdx + ', this)">OK</button>' +
      '</div>' +
    '</div>';
  }).join('');
}

function renderAdminClients() {
  const box = document.getElementById('admClientsList');
  const hubCliBadge = document.getElementById('hubCliBadge');
  if (!box || !appData || !appData.admin) return;
  const allClients = Array.isArray(appData.admin.clients) ? appData.admin.clients : [];
  if (hubCliBadge) hubCliBadge.innerText = allClients.length;

  const isOwner = Boolean(appData.isOwner);
  const mgrFilterBtn = document.getElementById('btnFilterManagers');
  if (mgrFilterBtn) mgrFilterBtn.style.display = isOwner ? 'block' : 'none';

  const searchEl = document.getElementById('admClientSearch');
  const q = searchEl ? (searchEl.value || '').trim().toLowerCase() : '';
  const filtered = allClients.filter(function(c) {
    if (clientRoleFilter === 'MANAGERS' && !c.isManager) return false;
    if (clientRoleFilter === 'BLOCKED' && c.status !== 'Заблокирован') return false;
    return !q || c.login.toLowerCase().includes(q) || c.fullName.toLowerCase().includes(q) || c.chatId.includes(q);
  });
  const cntEl = document.getElementById('admClientsCount');
  if (cntEl) cntEl.innerText = filtered.length;

  if (filtered.length === 0) {
    box.innerHTML = '<div style="font-size:12px; color:var(--text-sec); padding:10px 0; text-align:center;">Клиенты по выбранному фильтру не найдены</div>';
    return;
  }

  box.innerHTML = filtered.map(function(c) {
    const isBlocked = (c.status === 'Заблокирован');
    const nextSt = isBlocked ? 'Активен' : 'Заблокирован';
    const btnStyle = isBlocked
      ? 'background:var(--brand-soft); color:var(--brand); border:none;'
      : 'background:var(--danger-soft); color:var(--danger); border:none;';
    const btnText = isBlocked ? 'Разблок.' : 'Блок';
    const hasContact = c.login.startsWith('@') || Boolean(c.chatId);

    const chatBtn = hasContact
      ? '<button class="btn-secondary" style="padding:7px 9px;" onclick="openClientChat(\'' + c.login.replace(/'/g, "\\'") + '\', \'' + c.chatId + '\')" title="Написать в Telegram">💬</button>'
      : '';

    let mgrBtn = '';
    if (isOwner && c.chatId !== chatId) {
      if (c.chatId) {
        mgrBtn = c.isManager
          ? '<button class="btn-secondary" style="padding:7px 9px; background:var(--warn-soft); color:var(--warn); border:none;" onclick="toggleManagerRole(\'' + c.chatId + '\', false, this)" title="Отозвать права менеджера">👑 Снять</button>'
          : '<button class="btn-secondary" style="padding:7px 9px; background:var(--brand-soft); color:var(--brand); border:none;" onclick="toggleManagerRole(\'' + c.chatId + '\', true, this)" title="Выдать доступ менеджера">👑 + Админ</button>';
      } else {
        mgrBtn = '<span style="font-size:10px; color:var(--text-sec); padding:0 4px;">Нет ID</span>';
      }
    }

    const mgrTag = c.isManager ? ' <span class="pill pill-wait" style="font-size:9.5px; padding:2px 6px;">Менеджер</span>' : '';
    const subInfo = isOwner
      ? (c.login + ' • Выдано: ' + c.issuedTotal.toFixed(0) + ' BYN')
      : (c.login + (c.debt > 0.01 ? (' • Долг: ' + c.debt.toFixed(0) + ' BYN') : ''));

    return '<div class="cli-row">' +
      '<div style="min-width:0; flex:1;">' +
        '<div style="font-size:13px; font-weight:700; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">' + c.fullName + mgrTag + '</div>' +
        '<div style="font-size:11px; color:var(--text-sec);">' + subInfo + '</div>' +
      '</div>' +
      '<div style="display:flex; align-items:center; gap:5px; flex-shrink:0;">' +
        mgrBtn +
        chatBtn +
        '<button class="btn-secondary" style="' + btnStyle + '" onclick="toggleClientAccess(\'' + c.login.replace(/'/g, "\\'") + '\', \'' + nextSt + '\', this)">' + btnText + '</button>' +
      '</div>' +
    '</div>';
  }).join('');
}

function toggleClientAccess(targetLogin, newStatus, btn) {
  haptic('medium');
  btn.disabled = true;
  callGasJsonp({
    action: 'toggleClient',
    chatId: chatId,
    targetLogin: targetLogin,
    newStatus: newStatus
  }).then(function(res) {
    if (res && res.ok) {
      haptic('success');
      syncData(true);
    } else {
      btn.disabled = false;
      showNotice('❌ Ошибка изменения статуса');
    }
  }).catch(function() { btn.disabled = false; });
}

function saveSettings() {
  haptic('medium');
  const btn = document.getElementById('btnSaveSet');
  btn.disabled = true;
  btn.innerText = 'Сохранение...';

  const payload = {
    botMode: document.getElementById('setBotMode').value,
    rateCnyCost: document.getElementById('setCnyCost').value,
    rateCnyClient: document.getElementById('setCnyClient').value,
    rateUsd: document.getElementById('setUsd').value,
    tariff: document.getElementById('setTariff').value,
    feePct: document.getElementById('setFeePct').value,
    minFee: document.getElementById('setMinFee').value,
    insurancePct: document.getElementById('setInsPct').value,
    requisites: document.getElementById('setRequisites').value
  };

  callGasJsonp({
    action: 'saveSettings',
    chatId: chatId,
    settings: JSON.stringify(payload)
  })
  .then(function(res) {
    btn.disabled = false;
    btn.innerText = 'Сохранить изменения в таблицу';
    if (res && res.ok) {
      haptic('success');
      showNotice('✅ Настройки успешно обновлены в Google Таблице!');
      syncData(false);
    } else {
      showNotice('❌ Ошибка: ' + (res ? res.error : 'нет доступа'));
    }
  })
  .catch(function() {
    btn.disabled = false;
    btn.innerText = 'Сохранить изменения в таблицу';
    showNotice('❌ Ошибка сети при сохранении.');
  });
}

function renderReportsTab(an) {
  if (!an) return;
  document.getElementById('repUpdatedAt').innerText = 'Обновлено: ' + (an.updatedAt || '');

  document.getElementById('repFrozenCash').innerText = an.cashflow.frozenCash.toFixed(2) + ' BYN';
  document.getElementById('repDebtCash').innerText = an.cashflow.totalClientDebt.toFixed(2) + ' BYN';
  document.getElementById('repStuckCount').innerText = an.cashflow.stuckCount + ' шт.';

  const stuckBox = document.getElementById('repStuckList');
  if (an.cashflow.stuckOrders && an.cashflow.stuckOrders.length > 0) {
    stuckBox.innerHTML = an.cashflow.stuckOrders.map(function(s) {
      return '<div style="font-size:11.5px; color:var(--text-sec); padding:5px 0; border-top:1px dashed var(--border);">' +
        '⏳ <b>' + s.days + ' дн.</b> • ' + s.client + ' — ' + s.title + ' (' + s.status + ')' +
      '</div>';
    }).join('');
  } else {
    stuckBox.innerHTML = '<div style="font-size:11.5px; color:var(--brand); margin-top:6px;">✅ Зависших посылок (>20 дней) нет</div>';
  }

  const f = an.funnel;
  const convPct = f.total > 0 ? ((f.approved / f.total) * 100).toFixed(1) : '0.0';
  document.getElementById('repFunnelConv').innerText = convPct + '%';
  document.getElementById('repFunnelBox').innerHTML =
    '<div class="det-line"><span>1. Отправлено из корзины:</span><b>' + f.total + ' поз.</b></div>' +
    '<div class="det-line"><span>2. Обработано байером:</span><b>' + f.processed + ' поз.</b></div>' +
    '<div class="det-line"><span>3. Одобрено клиентами:</span><b style="color:var(--brand);">' + f.approved + ' поз.</b></div>' +
    '<div class="det-line"><span>4. Перенесено в Заказы:</span><b>' + f.transferred + ' поз.</b></div>';

  const platBox = document.getElementById('repPlatformsBox');
  if (an.platforms && an.platforms.length > 0) {
    const maxP = Math.max(1, an.platforms[0].profit);
    platBox.innerHTML = an.platforms.map(function(p) {
      const pct = Math.max(6, Math.min(100, Math.round((Math.max(0, p.profit) / maxP) * 100)));
      return '<div class="stat-bar-row">' +
        '<div class="stat-bar-top">' +
          '<span><b>' + p.name + '</b> (' + p.count + ' шт., ~' + p.avgWeight + ' кг)</span>' +
          '<b style="color:var(--brand);">+' + p.profit.toFixed(2) + ' BYN</b>' +
        '</div>' +
        '<div class="stat-bar-bg"><div class="stat-bar-fill" style="width:' + pct + '%;"></div></div>' +
      '</div>';
    }).join('');
  } else {
    platBox.innerHTML = '<div style="font-size:12px; color:var(--text-sec);">Данных по площадкам пока нет</div>';
  }

  const vipBox = document.getElementById('repVipBox');
  if (an.topClients && an.topClients.length > 0) {
    vipBox.innerHTML = an.topClients.slice(0, 10).map(function(c, i) {
      return '<div class="cli-row">' +
        '<div style="min-width:0; flex:1;">' +
          '<div style="font-size:13px; font-weight:700;">' + (i + 1) + '. ' + c.label + '</div>' +
          '<div style="font-size:11px; color:var(--text-sec);">' + c.count + ' поз. • Оборот: ' + c.rev.toFixed(0) + ' BYN • Ср. чек: ' + c.avgCheck.toFixed(0) + ' BYN</div>' +
        '</div>' +
        '<div style="font-size:13px; font-weight:800; color:var(--brand);">+' + c.profit.toFixed(2) + ' BYN</div>' +
      '</div>';
    }).join('');
  } else {
    vipBox.innerHTML = '<div style="font-size:12px; color:var(--text-sec);">Данных по клиентам пока нет</div>';
  }

  document.getElementById('repYearTitle').innerText = an.year;
  document.getElementById('repYearNet').innerText = an.yearTotals.net.toFixed(2) + ' BYN (' + an.yearTotals.marginPct + '%)';
  document.getElementById('repPnlBox').innerHTML = an.pnl.map(function(m) {
    if (m.rev <= 0 && m.extra <= 0) return '';
    return '<div class="det-line" style="padding:4px 0; border-bottom:1px solid var(--border);">' +
      '<span><b>' + m.month + '</b> (выр. ' + m.rev.toFixed(0) + ' BYN)</span>' +
      '<b style="color:' + (m.net >= 0 ? 'var(--brand)' : 'var(--danger)') + ';">' + (m.net >= 0 ? '+' : '') + m.net.toFixed(2) + ' BYN (' + m.marginPct + '%)</b>' +
    '</div>';
  }).join('') || '<div style="font-size:12px; color:var(--text-sec);">Нет закрытых операций за ' + an.year + ' год</div>';
}

function sendAnalyticsToTgFromApp(btn) {
  haptic('medium');
  btn.disabled = true;
  btn.innerText = 'Отправка в Telegram...';
  callGasJsonp({ action: 'sendAnalyticsToTg', chatId: chatId })
    .then(function(res) {
      btn.disabled = false;
      btn.innerHTML = '<span>✈️ Прислать сводку отчётов в Telegram</span>';
      if (res && res.ok) {
        haptic('success');
        showNotice('✅ Аналитический отчёт отправлен вам в личные сообщения Telegram!');
      } else {
        showNotice('❌ Ошибка: ' + (res ? res.error : 'нет доступа'));
      }
    })
    .catch(function() {
      btn.disabled = false;
      btn.innerHTML = '<span>✈️ Прислать сводку отчётов в Telegram</span>';
    });
}

function applyBroadcastTemplate(type) {
  haptic('light');
  const box = document.getElementById('bcMessageInput');
  const rate = appData && appData.rateCny ? appData.rateCny.toFixed(3) : '0.480';
  if (type === 'RATE') {
    box.value = 'Привет, {имя}! 🇨🇳✨\nСегодня снизили курс юаня до ' + rate + ' BYN!\nОтличное время оформить заказ на Poizon, 1688 или Taobao — расчёт и корзина уже доступны в приложении 👇';
  } else if (type === 'BATCH') {
    box.value = 'Привет, {имя}! 📦\nОткрыт сбор новой партии карго из Китая в Минск! Успейте добавить свои позиции в корзину, чтобы попасть в ближайшую отправку ✈️';
  } else if (type === 'DEBT') {
    document.getElementById('bcAudienceSelect').value = 'DEBTORS';
    updateBroadcastAudienceCount();
    box.value = 'Привет, {имя}! 👋\nНапоминаем об остатке к доплате по вашим заказам: {долг}.\nРеквизиты для оплаты и форма доставки по РБ доступны во вкладке «Оплата» 👇';
  }
}

function updateBroadcastAudienceCount() {
  if (!appData || !appData.admin) return;
  const aud = document.getElementById('bcAudienceSelect').value;
  const clientsArr = Array.isArray(appData.admin.clients) ? appData.admin.clients : [];
  const debtorsArr = Array.isArray(appData.admin.debtors) ? appData.admin.debtors : [];
  const activeWithId = clientsArr.filter(function(c) { return c.status !== 'Заблокирован' && Boolean(c.chatId); }).length;
  const cnt = (aud === 'DEBTORS') ? debtorsArr.length : (appData.admin.activeClientsCount || activeWithId);
  const el = document.getElementById('bcRecipientsCount');
  if (el) el.innerText = cnt + ' чел.';
}

function runBroadcastFromApp() {
  const text = document.getElementById('bcMessageInput').value.trim();
  const audience = document.getElementById('bcAudienceSelect').value;
  const includeBtn = document.getElementById('bcIncludeBtn').checked ? '1' : '0';

  if (!text) {
    showNotice('Введите текст сообщения для рассылки!');
    return;
  }

  haptic('medium');
  const btn = document.getElementById('btnRunBroadcast');
  btn.disabled = true;
  btn.innerText = 'Отправка рассылки...';

  callGasJsonp({
    action: 'sendBroadcast',
    chatId: chatId,
    audience: audience,
    message: text,
    includeBtn: includeBtn
  })
  .then(function(res) {
    btn.disabled = false;
    btn.innerHTML = '<span>📢 Запустить рассылку</span><span>→</span>';
    if (res && res.ok) {
      haptic('success');
      showNotice('✅ Рассылка завершена! Доставлено сообщений: ' + res.sent + ' шт.');
      document.getElementById('bcMessageInput').value = '';
    } else {
      showNotice('❌ Ошибка рассылки: ' + (res ? res.error : 'нет доступа'));
    }
  })
  .catch(function() {
    btn.disabled = false;
    btn.innerHTML = '<span>📢 Запустить рассылку</span><span>→</span>';
    showNotice('❌ Ошибка сети при отправке рассылки.');
  });
}

function renderAdminSection(res, isBackgroundSync) {
  const isStaff = Boolean(res.isStaff || res.isOwner || res.isManager);
  const isOwner = Boolean(res.isOwner);

  if (isStaff && res.admin) {
    document.getElementById('navAdmin').style.display = 'flex';
    document.getElementById('admRoleLabel').innerText = isOwner ? 'Панель владельца' : 'Панель менеджера';

    document.getElementById('admOwnerProfitWrap').style.display = isOwner ? 'block' : 'none';
    document.getElementById('tileAdmSettings').style.display = isOwner ? 'flex' : 'none';
    document.getElementById('tileAdmReports').style.display = isOwner ? 'flex' : 'none';
    document.getElementById('admMarginCard').style.display = isOwner ? 'block' : 'none';

    document.getElementById('admActive').innerText = res.admin.activeCount + ' шт.';
    document.getElementById('admDebt').innerText = res.admin.totalDebt.toFixed(2) + ' BYN';
    document.getElementById('admDebtSubTotal').innerText = res.admin.totalDebt.toFixed(2) + ' BYN';

    if (isOwner) {
      document.getElementById('admMonthProfit').innerText = res.admin.monthProfit.toFixed(2) + ' BYN';
      document.getElementById('admTotalProfit').innerText = res.admin.totalProfit.toFixed(2) + ' BYN';
    }

    const debtors = Array.isArray(res.admin.debtors) ? res.admin.debtors : [];
    const clients = Array.isArray(res.admin.clients) ? res.admin.clients : [];
    const requests = Array.isArray(res.admin.requests) ? res.admin.requests : [];

    const hubReqBadge = document.getElementById('hubReqBadge');
    const hubCliBadge = document.getElementById('hubCliBadge');
    const hubDebtBadge = document.getElementById('hubDebtBadge');

    if (hubReqBadge) hubReqBadge.innerText = requests.length;
    if (hubCliBadge) hubCliBadge.innerText = clients.length;
    if (hubDebtBadge) hubDebtBadge.innerText = debtors.length;

    document.getElementById('admDebtorsList').innerHTML = debtors.length > 0
      ? debtors.join('<br>') : 'Должников нет';

    renderAdminRequests();
    renderAdminClients();
    updateBroadcastAudienceCount();

    if (isOwner) {
      if (res.admin.analytics) renderReportsTab(res.admin.analytics);
      if (!isBackgroundSync && res.admin.settings) {
        const s = res.admin.settings;
        document.getElementById('setBotMode').value = s.botMode;
        document.getElementById('setCnyCost').value = s.rateCnyCost;
        document.getElementById('setCnyClient').value = s.rateCnyClient;
        document.getElementById('setUsd').value = s.rateUsd;
        document.getElementById('setTariff').value = s.tariff;
        document.getElementById('setFeePct').value = s.feePct;
        document.getElementById('setMinFee').value = s.minFee;
        document.getElementById('setInsPct').value = s.insurancePct;
        document.getElementById('setRequisites').value = s.requisites;
      }
    }
  } else {
    document.getElementById('navAdmin').style.display = 'none';
  }
}
