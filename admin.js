let clientRoleFilter = 'ALL';
let selectedAdminClientLogin = null;
let selectedAdminOrderBatch = null;
let selectedAdminOrderClientLogin = null;
let activeReceiptsSubMode = 'PENDING';
let selectedReceiptClientByMode = { PENDING: null, APPROVED: null, REJECTED: null };
const receiptThumbCache = {};


function escapeHtmlAdm(str) {
  return String(str == null ? '' : str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function buildAdminClientAvatarHtml(avatarUrl, fallbackName) {
  const initial = escapeHtmlAdm(String(fallbackName || 'К').charAt(0).toUpperCase());
  const src = String(avatarUrl || '').trim();
  const isValidImg = /^(?:https?:\/\/|data:image\/(?:jpeg|jpg|png|webp);base64,)/i.test(src);
  if (isValidImg) {
    return '<img src="' + escapeHtmlAdm(src) + '" alt="av" style="width:100%; height:100%; object-fit:cover;" onerror="this.parentNode.innerText=\'' + initial + '\'">';
  }
  return initial;
}

function ensureAdminOrdersSections() {
  const admHub = document.getElementById('tab-admin');
  if (!admHub || !admHub.parentNode) return;

  if (!document.getElementById('tab-adm-orders')) {
    const s1 = document.createElement('section');
    s1.id = 'tab-adm-orders';
    s1.className = 'tab';
    s1.innerHTML =
      '<div class="section-head">' +
        '<button type="button" class="btn-secondary" onclick="openAdminSubTab(\'admin\')">← В меню Админа</button>' +
        '<button type="button" class="btn-secondary" onclick="manualRefresh(this)">↻ Обновить</button>' +
      '</div>' +
      '<div class="card-title-row" style="margin:6px 4px 10px;">' +
        '<span style="font-size:16px; font-weight:800;">📦 Активные партии заказов</span>' +
        '<span class="pill pill-minsk" id="admOrdersBatchesBadge">0</span>' +
      '</div>' +
      '<div id="admOrdersBatchesList"></div>';
    admHub.parentNode.insertBefore(s1, admHub.nextSibling);
  }

  if (!document.getElementById('tab-adm-batch-clients')) {
    const s2 = document.createElement('section');
    s2.id = 'tab-adm-batch-clients';
    s2.className = 'tab';
    s2.innerHTML =
      '<div class="section-head">' +
        '<button type="button" class="btn-secondary" onclick="backToAdminOrdersBatches()">← К партиям</button>' +
        '<button type="button" class="btn-secondary" onclick="manualRefresh(this)">↻ Обновить</button>' +
      '</div>' +
      '<div class="card" style="padding:14px 16px;">' +
        '<div style="font-size:17px; font-weight:800;" id="admBatchClientsTitle">📦 Партия</div>' +
        '<div style="font-size:12px; color:var(--text-sec); margin-top:2px;" id="admBatchClientsSub">—</div>' +
      '</div>' +
      '<div id="admBatchClientsList"></div>';
    const prev1 = document.getElementById('tab-adm-orders');
    prev1.parentNode.insertBefore(s2, prev1.nextSibling);
  }

  if (!document.getElementById('tab-adm-client-orders')) {
    const s3 = document.createElement('section');
    s3.id = 'tab-adm-client-orders';
    s3.className = 'tab';
    s3.innerHTML =
      '<div class="section-head">' +
        '<button type="button" class="btn-secondary" onclick="backToAdminBatchClients()">← К клиентам партии</button>' +
        '<button type="button" class="btn-secondary" onclick="manualRefresh(this)">↻ Обновить</button>' +
      '</div>' +
      '<div id="admClientOrdersSummary"></div>' +
      '<div id="admClientOrdersItemsList"></div>';
    const prev2 = document.getElementById('tab-adm-batch-clients');
    prev2.parentNode.insertBefore(s3, prev2.nextSibling);
  }
}

function ensureAdminClientDetailSection() {
  let sec = document.getElementById('tab-adm-client-detail');
  if (sec) return sec;
  const admClientsTab = document.getElementById('tab-adm-clients');
  if (!admClientsTab || !admClientsTab.parentNode) return null;

  sec = document.createElement('section');
  sec.id = 'tab-adm-client-detail';
  sec.className = 'tab';
  sec.innerHTML =
    '<div class="section-head">' +
      '<button type="button" class="btn-secondary" onclick="backToAdminClientsList()">← К списку клиентов</button>' +
      '<button type="button" class="btn-secondary" onclick="manualRefresh(this)">↻ Обновить</button>' +
    '</div>' +
    '<div id="admClientDetailBody"></div>';

  admClientsTab.parentNode.insertBefore(sec, admClientsTab.nextSibling);
  return sec;
}

function openAdminClientDetail(login) {
  haptic('light');
  ensureAdminClientDetailSection();
  selectedAdminClientLogin = String(login || '').trim();
  renderAdminClientDetail();
  switchTab('adm-client-detail', null);
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function backToAdminClientsList() {
  haptic('light');
  selectedAdminClientLogin = null;
  renderAdminClients();
  switchTab('adm-clients', null);
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function openAdminSubTab(tabName) {
  haptic('light');
  ensureAdminOrdersSections();
  if (tabName !== 'adm-client-detail') {
    selectedAdminClientLogin = null;
  }
  if (tabName === 'adm-orders') {
    selectedAdminOrderBatch = null;
    selectedAdminOrderClientLogin = null;
    renderAdminOrdersBatches();
  }
  if (tabName === 'broadcast') {
    updateBroadcastAudienceCount();
  }
  switchTab(tabName, null);
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function openAdminOrderBatch(batchName) {
  haptic('light');
  ensureAdminOrdersSections();
  selectedAdminOrderBatch = batchName;
  selectedAdminOrderClientLogin = null;
  renderAdminBatchClients();
  switchTab('adm-batch-clients', null);
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function backToAdminOrdersBatches() {
  haptic('light');
  selectedAdminOrderBatch = null;
  selectedAdminOrderClientLogin = null;
  renderAdminOrdersBatches();
  switchTab('adm-orders', null);
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function openAdminOrderClient(clientLogin) {
  haptic('light');
  ensureAdminOrdersSections();
  selectedAdminOrderClientLogin = clientLogin;
  renderAdminClientOrdersInBatch();
  switchTab('adm-client-orders', null);
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function backToAdminBatchClients() {
  haptic('light');
  selectedAdminOrderClientLogin = null;
  renderAdminBatchClients();
  switchTab('adm-batch-clients', null);
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function renderAdminOrdersBatches() {
  ensureAdminOrdersSections();
  const box = document.getElementById('admOrdersBatchesList');
  const badge = document.getElementById('admOrdersBatchesBadge');
  if (!box || !appData || !appData.admin) return;

  const orders = Array.isArray(appData.admin.activeOrders) ? appData.admin.activeOrders : [];
  if (orders.length === 0) {
    if (badge) badge.innerText = '0';
    box.innerHTML = '<div class="card" style="text-align:center; color:var(--text-sec); padding:36px 16px;">' +
      '<div style="font-size:32px; margin-bottom:8px;">📦</div>' +
      '<div style="font-weight:700; color:var(--text); margin-bottom:4px;">Активных заказов в работе нет</div>' +
      '<div style="font-size:12.5px;">Переведите одобренные заявки в «Заказы», чтобы управлять их выкупом и доставкой</div>' +
    '</div>';
    return;
  }

  const batchMap = {};
  orders.forEach(function(o) {
    const b = o.batchId || 'Текущий сбор';
    if (!batchMap[b]) {
      batchMap[b] = { name: b, items: [], clients: {}, totalByn: 0, debtByn: 0 };
    }
    batchMap[b].items.push(o);
    batchMap[b].clients[o.clientLogin] = true;
    batchMap[b].totalByn += Number(o.totalByn) || 0;
    batchMap[b].debtByn += Number(o.debtByn) || 0;
  });

  const batchKeys = Object.keys(batchMap);
  if (badge) badge.innerText = batchKeys.length;

  box.innerHTML = batchKeys.map(function(bName) {
    const b = batchMap[bName];
    const clientsCount = Object.keys(b.clients).length;

    return '<div class="batch-card" data-batch="' + escapeHtmlAdm(bName) + '" onclick="openAdminOrderBatch(this.getAttribute(\'data-batch\'))">' +
      '<div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px; margin-bottom:10px;">' +
        '<div>' +
          '<div style="font-size:17px; font-weight:800; letter-spacing:-0.3px;">📦 ' + escapeHtmlAdm(bName) + '</div>' +
          '<div style="font-size:12px; color:var(--text-sec); margin-top:2px;">Клиентов: <b>' + clientsCount + '</b> • Позиций: <b>' + b.items.length + ' шт.</b></div>' +
        '</div>' +
        '<span class="pill ' + (b.debtByn > 0.01 ? 'pill-debt' : 'pill-paid') + '">' +
          (b.debtByn > 0.01 ? ('Долг: ' + b.debtByn.toFixed(2) + ' BYN') : 'Оплачено ✓') +
        '</span>' +
      '</div>' +
      '<div class="batch-stats">' +
        '<div><div style="font-size:10.5px; color:var(--text-sec);">Позиций</div><div style="font-size:13.5px; font-weight:700;">' + b.items.length + ' шт.</div></div>' +
        '<div><div style="font-size:10.5px; color:var(--text-sec);">Сумма партии</div><div style="font-size:13.5px; font-weight:700;">' + b.totalByn.toFixed(2) + ' BYN</div></div>' +
        '<div><div style="font-size:10.5px; color:var(--text-sec);">Остаток</div><div style="font-size:13.5px; font-weight:800; color:' + (b.debtByn > 0.01 ? 'var(--danger)' : 'var(--brand)') + ';">' + b.debtByn.toFixed(2) + ' BYN</div></div>' +
      '</div>' +
      '<div style="margin-top:10px; text-align:right; font-size:12px; font-weight:700; color:var(--brand);">Открыть клиентов партии →</div>' +
    '</div>';
  }).join('');

  if (selectedAdminOrderBatch && batchMap[selectedAdminOrderBatch]) {
    renderAdminBatchClients();
  }
}

function renderAdminBatchClients() {
  ensureAdminOrdersSections();
  const titleEl = document.getElementById('admBatchClientsTitle');
  const subEl = document.getElementById('admBatchClientsSub');
  const box = document.getElementById('admBatchClientsList');
  if (!box || !appData || !appData.admin) return;

  const batchOrders = (appData.admin.activeOrders || []).filter(function(o) {
    return (o.batchId || 'Текущий сбор') === selectedAdminOrderBatch;
  });

  if (titleEl) titleEl.innerText = '📦 ' + (selectedAdminOrderBatch || 'Партия');

  const allClients = Array.isArray(appData.admin.clients) ? appData.admin.clients : [];
  const cliMap = {};
  let batchSum = 0;

  batchOrders.forEach(function(o) {
    batchSum += Number(o.totalByn) || 0;
    if (!cliMap[o.clientLogin]) {
      const foundCli = allClients.find(function(item) {
        return String(item.login || '').trim() === String(o.clientLogin || '').trim();
      });
      cliMap[o.clientLogin] = {
        login: o.clientLogin,
        fullName: o.clientFullName || (foundCli && foundCli.fullName) || o.clientLogin,
        avatarUrl: o.clientAvatarUrl || (foundCli && (foundCli.avatarUrl || foundCli.photoUrl || foundCli.avatar)) || '',
        balance: Number(o.clientBalance) || 0,
        items: [],
        totalByn: 0,
        debtByn: 0
      };
    }
    cliMap[o.clientLogin].items.push(o);
    cliMap[o.clientLogin].totalByn += Number(o.totalByn) || 0;
    cliMap[o.clientLogin].debtByn += Number(o.debtByn) || 0;
  });

  const cliKeys = Object.keys(cliMap);
  if (subEl) {
    subEl.innerText = 'Клиентов: ' + cliKeys.length + ' • Позиций: ' + batchOrders.length + ' шт. • Сумма: ' + batchSum.toFixed(2) + ' BYN';
  }

  if (cliKeys.length === 0) {
    box.innerHTML = '<div class="card" style="text-align:center; color:var(--text-sec); padding:28px 16px;">В этой партии нет активных заказов</div>';
    return;
  }

  box.innerHTML = cliKeys.map(function(cLogin) {
    const c = cliMap[cLogin];
    const initial = escapeHtmlAdm(String(c.fullName || c.login || 'К').charAt(0).toUpperCase());
    const avHtml = buildAdminClientAvatarHtml(c.avatarUrl, c.fullName || c.login);
    return '<div class="req-card" style="cursor:pointer;" data-login="' + escapeHtmlAdm(cLogin) + '" onclick="openAdminOrderClient(this.getAttribute(\'data-login\'))">' +
      '<div style="display:flex; align-items:center; justify-content:space-between; gap:10px;">' +
        '<div style="display:flex; align-items:center; gap:10px; min-width:0; flex:1;">' +
          '<div class="profile-avatar" style="width:40px; height:40px; border-radius:12px; font-size:15px;">' + avHtml + '</div>' +
          '<div style="min-width:0; flex:1;">' +
            '<div style="font-size:14.5px; font-weight:800; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">' + escapeHtmlAdm(c.fullName) + '</div>' +
            '<div style="font-size:11.5px; color:var(--text-sec);">' + escapeHtmlAdm(c.login) + ' • <b>' + c.items.length + ' шт.</b></div>' +
          '</div>' +
        '</div>' +
        '<span style="font-size:15px; font-weight:700; color:var(--brand);">→</span>' +
      '</div>' +
      '<div class="batch-stats" style="margin-top:10px; padding-top:10px;">' +
        '<div><div style="font-size:10px; color:var(--text-sec);">Баланс</div><div style="font-size:13px; font-weight:800; color:var(--brand);">' + c.balance.toFixed(2) + ' BYN</div></div>' +
        '<div><div style="font-size:10px; color:var(--text-sec);">Заказы партии</div><div style="font-size:13px; font-weight:700;">' + c.totalByn.toFixed(2) + ' BYN</div></div>' +
        '<div><div style="font-size:10px; color:var(--text-sec);">Остаток</div><div style="font-size:13px; font-weight:800; color:' + (c.debtByn > 0.01 ? 'var(--danger)' : 'var(--brand)') + ';">' + c.debtByn.toFixed(2) + ' BYN</div></div>' +
      '</div>' +
    '</div>';
  }).join('');

  if (selectedAdminOrderClientLogin && cliMap[selectedAdminOrderClientLogin]) {
    renderAdminClientOrdersInBatch();
  }
}

function renderAdminClientOrdersInBatch() {
  ensureAdminOrdersSections();
  const sumBox = document.getElementById('admClientOrdersSummary');
  const itemsBox = document.getElementById('admClientOrdersItemsList');
  if (!sumBox || !itemsBox || !appData || !appData.admin) return;

  const clientItems = (appData.admin.activeOrders || []).filter(function(o) {
    return (o.batchId || 'Текущий сбор') === selectedAdminOrderBatch && o.clientLogin === selectedAdminOrderClientLogin;
  });

  if (clientItems.length === 0) {
    sumBox.innerHTML = '';
    itemsBox.innerHTML = '<div class="card" style="text-align:center; color:var(--text-sec); padding:28px 16px;">Активных позиций не найдено</div>';
    return;
  }

  const first = clientItems[0];
  const allClients = Array.isArray(appData.admin.clients) ? appData.admin.clients : [];
  const foundCli = allClients.find(function(item) {
    return String(item.login || '').trim() === String(first.clientLogin || '').trim();
  });

  const clientName = first.clientFullName || (foundCli && foundCli.fullName) || first.clientLogin;
  const clientBal = Number(first.clientBalance) || 0;
  const avatarUrl = first.clientAvatarUrl || (foundCli && (foundCli.avatarUrl || foundCli.photoUrl || foundCli.avatar)) || '';
  const initial = escapeHtmlAdm(String(clientName || first.clientLogin || 'К').charAt(0).toUpperCase());
  const avHtml = buildAdminClientAvatarHtml(avatarUrl, clientName || first.clientLogin);
  let activeBatchTotal = 0;
  let activeBatchDebt = 0;
  let unpaidBuyoutSum = 0;
  let unpaidDelivSum = 0;

  clientItems.forEach(function(o) {
    activeBatchTotal += Number(o.totalByn) || 0;
    activeBatchDebt += Number(o.debtByn) || 0;
    unpaidBuyoutSum += Math.max(0, (Number(o.buyoutTotal) || 0) - (Number(o.paidBuyout) || 0));
    unpaidDelivSum += Math.max(0, (Number(o.deliveryTotal) || 0) - (Number(o.paidDelivery) || 0));
  });

  let hintHtml = '';
  let quickPayBtnHtml = '';

  if (activeBatchDebt <= 0.01) {
    hintHtml = '<div style="margin-top:10px; padding:9px 11px; border-radius:12px; background:var(--brand-soft); color:var(--brand); font-size:12px; font-weight:700;">✅ Все позиции клиента в этой партии полностью оплачены!</div>';
  } else if (unpaidBuyoutSum > 0.01 && unpaidDelivSum > 0.01 && clientBal >= activeBatchDebt - 0.01) {
    hintHtml = '<div style="margin-top:10px; padding:9px 11px; border-radius:12px; background:var(--brand-soft); color:var(--brand); font-size:12px; font-weight:700;">💡 Баланса (' + clientBal.toFixed(2) + ' BYN) полностью хватает, чтобы закрыть и выкуп, и доставку по всем позициям (' + activeBatchDebt.toFixed(2) + ' BYN)!</div>';
    quickPayBtnHtml = '<button type="button" class="btn-primary" style="margin-top:10px; padding:11px;" onclick="payAdminClientBatch(\'ALL\', this)">⚡ Закрыть выкуп и доставку (' + activeBatchDebt.toFixed(2) + ' BYN)</button>';
  } else if (unpaidBuyoutSum > 0.01 && clientBal >= unpaidBuyoutSum - 0.01) {
    hintHtml = '<div style="margin-top:10px; padding:9px 11px; border-radius:12px; background:var(--brand-soft); color:var(--brand); font-size:12px; font-weight:700;">💡 Баланса (' + clientBal.toFixed(2) + ' BYN) хватает, чтобы полностью закрыть ВЫКУП всех позиций (' + unpaidBuyoutSum.toFixed(2) + ' BYN)!</div>';
    quickPayBtnHtml = '<button type="button" class="btn-primary" style="margin-top:10px; padding:11px;" onclick="payAdminClientBatch(\'BUYOUT\', this)">🛍 Закрыть весь выкуп (' + unpaidBuyoutSum.toFixed(2) + ' BYN)</button>';
  } else if (unpaidDelivSum > 0.01 && clientBal >= unpaidDelivSum - 0.01) {
    hintHtml = '<div style="margin-top:10px; padding:9px 11px; border-radius:12px; background:var(--brand-soft); color:var(--brand); font-size:12px; font-weight:700;">💡 Баланса (' + clientBal.toFixed(2) + ' BYN) хватает, чтобы закрыть ДОСТАВКУ (' + unpaidDelivSum.toFixed(2) + ' BYN).</div>';
    quickPayBtnHtml = '<button type="button" class="btn-primary" style="margin-top:10px; padding:11px;" onclick="payAdminClientBatch(\'DELIVERY\', this)">🚚 Закрыть всю доставку (' + unpaidDelivSum.toFixed(2) + ' BYN)</button>';
  } else if (clientBal > 0.01) {
    hintHtml = '<div style="margin-top:10px; padding:9px 11px; border-radius:12px; background:var(--warn-soft); color:var(--warn); font-size:12px; font-weight:700;">⚠️ На балансе ' + clientBal.toFixed(2) + ' BYN — можно частично закрыть выкуп или доставку (общий остаток: ' + activeBatchDebt.toFixed(2) + ' BYN).</div>';
  } else {
    hintHtml = '<div style="margin-top:10px; padding:9px 11px; border-radius:12px; background:var(--danger-soft); color:var(--danger); font-size:12px; font-weight:700;">💳 Баланс клиента 0.00 BYN. Пополните столбец R в «Сводке по клиентам» перед списанием оплаты.</div>';
  }

  sumBox.innerHTML =
    '<div class="card">' +
      '<div style="display:flex; justify-content:space-between; align-items:center; gap:10px;">' +
        '<div style="display:flex; align-items:center; gap:10px; min-width:0; flex:1;">' +
          '<div class="profile-avatar" style="width:42px; height:42px; border-radius:13px; font-size:16px;">' + avHtml + '</div>' +
          '<div style="min-width:0; flex:1;">' +
            '<div style="font-size:16px; font-weight:800; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">' + escapeHtmlAdm(clientName) + '</div>' +
            '<div style="font-size:12px; color:var(--text-sec); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">' + escapeHtmlAdm(first.clientLogin) + ' • ' + escapeHtmlAdm(selectedAdminOrderBatch) + '</div>' +
          '</div>' +
        '</div>' +
        '<span class="pill pill-minsk" style="flex-shrink:0;">Баланс: ' + clientBal.toFixed(2) + ' BYN</span>' +
      '</div>' +
      '<div class="batch-stats" style="margin-top:10px;">' +
        '<div><div style="font-size:10px; color:var(--text-sec);">Активные заказы</div><div style="font-size:13.5px; font-weight:700;">' + activeBatchTotal.toFixed(2) + ' BYN</div></div>' +
        '<div><div style="font-size:10px; color:var(--text-sec);">Баланс клиента</div><div style="font-size:13.5px; font-weight:800; color:var(--brand);">' + clientBal.toFixed(2) + ' BYN</div></div>' +
        '<div><div style="font-size:10px; color:var(--text-sec);">Долг партии</div><div style="font-size:13.5px; font-weight:800; color:' + (activeBatchDebt > 0.01 ? 'var(--danger)' : 'var(--brand)') + ';">' + activeBatchDebt.toFixed(2) + ' BYN</div></div>' +
      '</div>' +
      hintHtml +
      quickPayBtnHtml +
    '</div>';

      itemsBox.innerHTML = clientItems.map(function(o, idx) {
    const buyoutNeed = Number(o.buyoutTotal) || 0;
    const delivNeed = Number(o.deliveryTotal) || 0;
    const paidBuy = Number(o.paidBuyout || 0);
    const paidDel = Number(o.paidDelivery || 0);

    const overBuy = Math.max(0, Math.round((paidBuy - buyoutNeed) * 100) / 100);
    const overDel = Math.max(0, Math.round((paidDel - delivNeed) * 100) / 100);
    const totalOverpay = Math.round((overBuy + overDel) * 100) / 100;
    const hasOverpay = totalOverpay > 0.01;

    const isRowFullyPaid = !hasOverpay &&
                           (buyoutNeed + delivNeed > 0.01) &&
                           (paidBuy + 0.01 >= buyoutNeed) &&
                           (paidDel + 0.01 >= delivNeed);

    const onInputShowBtn = 'var b=document.getElementById(\'btnSavePay_' + o.rowIdx + '\'); if(b){b.style.display=\'flex\';} var p=document.getElementById(\'paidBadge_' + o.rowIdx + '\'); if(p){p.style.display=\'none\';}';

    const overpayHtml = hasOverpay
      ? '<div style="margin-top:10px; padding:9px 11px; border-radius:12px; background:var(--warn-soft); color:var(--warn); font-size:12px; font-weight:700;">' +
          '⚠️ Обнаружена переплата: <b>' + totalOverpay.toFixed(2) + ' BYN</b> (оплачено больше текущей стоимости).' +
        '</div>' +
        '<button type="button" class="btn-primary" style="margin-top:8px; padding:11px;" onclick="refundAdminOrderOverpay(' + o.rowIdx + ', ' + totalOverpay.toFixed(2) + ', this)">' +
          '↩️ Вернуть переплату на баланс (+' + totalOverpay.toFixed(2) + ' BYN)' +
        '</button>'
      : '';

    return '<div class="req-card"' + (hasOverpay ? ' style="border-color:var(--warn);"' : '') + '>' +
      '<div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px;">' +
        '<div style="font-size:14px; font-weight:800;">' + (idx + 1) + '. ' + escapeHtmlAdm(o.title) + '</div>' +
        '<span class="pill ' + getStatusPillClass(o.status) + '">' + escapeHtmlAdm(o.status) + '</span>' +
      '</div>' +
      (o.link ? ('<a class="cart-link" href="' + escapeHtmlAdm(o.link) + '" target="_blank">🔗 Открыть ссылку на товар</a>') : '') +
      '<div class="det-line" style="margin-top:6px;"><span>Выкуп с комиссией:</span><b>' + buyoutNeed.toFixed(2) + ' BYN</b></div>' +
      '<div class="det-line"><span>Доставка клиенту:</span><b>' + (delivNeed > 0 ? (delivNeed.toFixed(2) + ' BYN (' + o.weight.toFixed(3) + ' кг)') : '0.00 BYN (не взвешен)') + '</b></div>' +
      '<div class="grid-2" style="margin-top:10px;">' +
        '<div>' +
          '<label class="field-label">' +
            '<span>Оплачено<br>выкуп</span>' +
            (buyoutNeed > 0 && paidBuy + 0.01 < buyoutNeed ? ('<span class="help-link" onclick="document.getElementById(\'admPayBuy_' + o.rowIdx + '\').value=\'' + buyoutNeed.toFixed(2) + '\'; haptic(\'light\'); ' + onInputShowBtn + '">Всё (' + buyoutNeed.toFixed(2) + ')</span>') : '') +
          '</label>' +
          '<input type="number" step="0.01" id="admPayBuy_' + o.rowIdx + '" value="' + paidBuy.toFixed(2) + '" oninput="' + onInputShowBtn + '" style="margin-bottom:0;">' +
        '</div>' +
        '<div>' +
          '<label class="field-label">' +
            '<span>Оплачено<br>доставка</span>' +
            (delivNeed > 0 && paidDel + 0.01 < delivNeed ? ('<span class="help-link" onclick="document.getElementById(\'admPayDel_' + o.rowIdx + '\').value=\'' + delivNeed.toFixed(2) + '\'; haptic(\'light\'); ' + onInputShowBtn + '">Всё (' + delivNeed.toFixed(2) + ')</span>') : '') +
          '</label>' +
          '<input type="number" step="0.01" id="admPayDel_' + o.rowIdx + '" value="' + paidDel.toFixed(2) + '" oninput="' + onInputShowBtn + '" style="margin-bottom:0;">' +
        '</div>' +
      '</div>' +
      overpayHtml +
      '<div id="paidBadge_' + o.rowIdx + '" style="display:' + (isRowFullyPaid ? 'block' : 'none') + '; margin-top:10px; padding:9px 12px; border-radius:12px; background:var(--brand-soft); color:var(--brand); font-size:12px; font-weight:700; text-align:center;">✅ Позиция полностью оплачена</div>' +
      '<button type="button" id="btnSavePay_' + o.rowIdx + '" class="btn-primary" style="display:' + ((isRowFullyPaid || hasOverpay) ? 'none' : 'flex') + '; margin-top:10px; padding:11px;" onclick="saveAdminOrderRowPayment(' + o.rowIdx + ', this)">💾 Сохранить оплату</button>' +
    '</div>';
  }).join('');

}
function applyOptimisticOrderPayment(rowIdx, newBuy, newDel) {
  if (!appData || !appData.admin || !Array.isArray(appData.admin.activeOrders)) return;
  let targetLogin = '';
  let totalDelta = 0;

  appData.admin.activeOrders.forEach(function(o) {
    if (Number(o.rowIdx) === Number(rowIdx)) {
      const oldBuy = Number(o.paidBuyout) || 0;
      const oldDel = Number(o.paidDelivery) || 0;
      totalDelta = (newBuy - oldBuy) + (newDel - oldDel);
      targetLogin = o.clientLogin;

      o.paidBuyout = Number(newBuy.toFixed(2));
      o.paidDelivery = Number(newDel.toFixed(2));
      o.paidByn = Number((o.paidBuyout + o.paidDelivery).toFixed(2));
      o.debtByn = Number(Math.max(0, (Number(o.totalByn) || 0) - o.paidByn).toFixed(2));

      if (o.paidBuyout + 0.01 >= (Number(o.buyoutTotal) || 0) && o.status === 'Ожидает выкупа') {
        o.status = 'Выкуплен';
      }
    }
  });

  if (targetLogin && Math.abs(totalDelta) > 0.009) {
    appData.admin.activeOrders.forEach(function(o) {
      if (o.clientLogin === targetLogin) {
        o.clientBalance = Number(Math.max(0, (Number(o.clientBalance) || 0) - totalDelta).toFixed(2));
      }
    });
    if (Array.isArray(appData.admin.clients)) {
      appData.admin.clients.forEach(function(c) {
        if (c.login === targetLogin) {
          c.balance = Number(Math.max(0, (Number(c.balance) || 0) - totalDelta).toFixed(2));
        }
      });
    }
  }
}

function saveAdminOrderRowPayment(rowIdx, btn) {
  const inpBuy = document.getElementById('admPayBuy_' + rowIdx);
  const inpDel = document.getElementById('admPayDel_' + rowIdx);
  const buyVal = parseFloat(String((inpBuy && inpBuy.value) || '0').replace(',', '.')) || 0;
  const delVal = parseFloat(String((inpDel && inpDel.value) || '0').replace(',', '.')) || 0;

  haptic('medium');
  if (typeof clearDirtyByPrefix === 'function') {
    clearDirtyByPrefix('admPayBuy_' + rowIdx);
    clearDirtyByPrefix('admPayDel_' + rowIdx);
  }
  if (typeof beginOptimisticMutation === 'function') beginOptimisticMutation();

  applyOptimisticOrderPayment(rowIdx, buyVal, delVal);
  renderAdminClientOrdersInBatch();
  if (typeof restoreGlobalDirtyInputs === 'function') restoreGlobalDirtyInputs();

  callGasJsonp({
    action: 'adminUpdateOrderPayment',
    rowIdx: rowIdx,
    paidBuyout: buyVal.toFixed(2),
    paidDelivery: delVal.toFixed(2)
  })
  .then(function(res) {
    const ok = Boolean(res && res.ok);
    if (ok) {
      haptic('success');
      if (document.activeElement && document.activeElement.blur) {
        document.activeElement.blur();
      }
      showNotice(res.autoStatusChanged
        ? '✅ Оплата списана с баланса, статус изменён на «Выкуплен»!'
        : '✅ Оплата сохранена и списана с баланса клиента!');
    } else {
      showNotice('❌ ' + (res && res.error ? res.error : 'Не удалось сохранить оплату'));
      syncData(false);
    }
    if (typeof endOptimisticMutation === 'function') endOptimisticMutation(ok);
  })
  .catch(function() {
    showNotice('❌ Ошибка сети при сохранении оплаты');
    syncData(false);
    if (typeof endOptimisticMutation === 'function') endOptimisticMutation(false);
  });
}

function refundAdminOrderOverpay(rowIdx, amount, btn) {
  haptic('medium');
  if (typeof clearDirtyByPrefix === 'function') {
    clearDirtyByPrefix('admPayBuy_' + rowIdx);
    clearDirtyByPrefix('admPayDel_' + rowIdx);
  }
  if (typeof beginOptimisticMutation === 'function') beginOptimisticMutation();

  const targetOrder = (appData && appData.admin && Array.isArray(appData.admin.activeOrders))
    ? appData.admin.activeOrders.find(function(o) { return Number(o.rowIdx) === Number(rowIdx); })
    : null;
  if (targetOrder) {
    const nextBuy = Math.min(Number(targetOrder.paidBuyout) || 0, Number(targetOrder.buyoutTotal) || 0);
    const nextDel = Math.min(Number(targetOrder.paidDelivery) || 0, Number(targetOrder.deliveryTotal) || 0);
    applyOptimisticOrderPayment(rowIdx, nextBuy, nextDel);
    renderAdminClientOrdersInBatch();
    if (typeof restoreGlobalDirtyInputs === 'function') restoreGlobalDirtyInputs();
  }

  callGasJsonp({
    action: 'adminRefundOverpayment',
    rowIdx: rowIdx
  })
  .then(function(res) {
    const ok = Boolean(res && res.ok);
    if (ok) {
      haptic('success');
      showNotice('↩️ Переплата +' + Number(res.refunded || amount).toFixed(2) + ' BYN возвращена на баланс клиента!');
    } else {
      showNotice('❌ ' + (res && res.error ? res.error : 'Не удалось вернуть переплату'));
      syncData(false);
    }
    if (typeof endOptimisticMutation === 'function') endOptimisticMutation(ok);
  })
  .catch(function() {
    showNotice('❌ Ошибка сети при возврате переплаты');
    syncData(false);
    if (typeof endOptimisticMutation === 'function') endOptimisticMutation(false);
  });
}

function payAdminClientBatch(mode, btn) {
  if (!selectedAdminOrderBatch || !selectedAdminOrderClientLogin) return;
  haptic('medium');
  if (typeof beginOptimisticMutation === 'function') beginOptimisticMutation();

  if (appData && appData.admin && Array.isArray(appData.admin.activeOrders)) {
    appData.admin.activeOrders.forEach(function(o) {
      const bName = o.batchId || 'Текущий сбор';
      if (bName === selectedAdminOrderBatch && o.clientLogin === selectedAdminOrderClientLogin) {
        const nextBuy = (mode === 'ALL' || mode === 'BUYOUT') ? (Number(o.buyoutTotal) || 0) : (Number(o.paidBuyout) || 0);
        const nextDel = (mode === 'ALL' || mode === 'DELIVERY') ? (Number(o.deliveryTotal) || 0) : (Number(o.paidDelivery) || 0);
        applyOptimisticOrderPayment(o.rowIdx, nextBuy, nextDel);
      }
    });
    renderAdminClientOrdersInBatch();
    if (typeof restoreGlobalDirtyInputs === 'function') restoreGlobalDirtyInputs();
  }

  callGasJsonp({
    action: 'adminPayClientBatch',
    batchId: selectedAdminOrderBatch,
    clientLogin: selectedAdminOrderClientLogin,
    mode: mode
  })
  .then(function(res) {
    const ok = Boolean(res && res.ok);
    if (ok) {
      haptic('success');
      const labels = {
        ALL: '✅ Выкуп и доставка по всем позициям закрыты с баланса!',
        BUYOUT: '✅ Весь выкуп клиента в партии закрыт с баланса!',
        DELIVERY: '✅ Вся доставка клиента в партии закрыта с баланса!'
      };
      showNotice(labels[mode] || '✅ Оплата списана с баланса!');
    } else {
      showNotice('❌ ' + (res && res.error ? res.error : 'Не удалось списать оплату'));
      syncData(false);
    }
    if (typeof endOptimisticMutation === 'function') endOptimisticMutation(ok);
  })
  .catch(function() {
    showNotice('❌ Ошибка сети при списании оплаты');
    syncData(false);
    if (typeof endOptimisticMutation === 'function') endOptimisticMutation(false);
  });
}

function setClientRoleFilter(mode, btnEl) {
  haptic('light');
  clientRoleFilter = mode;
  document.querySelectorAll('#cliFilterBar .filter-pill').forEach(function(b) {
    b.classList.remove('active');
  });
  if (btnEl) btnEl.classList.add('active');
  renderAdminClients();
}

function copyAdminText(text, label) {
  haptic('light');
  const val = String(text || '').trim();
  if (!val) return;
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(val).then(function() {
      showNotice('📋 ' + (label || 'Скопировано') + ': ' + val);
    });
  }
}

function openClientChat(chatId, login) {
  haptic('light');
  const cleanLogin = String(login || '').trim().replace(/^@/, '');
  const cleanId = String(chatId || '').trim();
  const tg = window.Telegram && window.Telegram.WebApp;
  let url = '';
  if (cleanLogin && isNaN(Number(cleanLogin))) {
    url = ['https:', '', 't.me', cleanLogin].join('/');
  } else if (cleanId) {
    url = 'tg://user?id=' + cleanId;
  }
  if (!url) {
    showNotice('У клиента не указан @username или Chat ID');
    return;
  }
  if (tg && tg.openTelegramLink && url.indexOf('https://t.me') === 0) {
    tg.openTelegramLink(url);
  } else {
    window.open(url, '_blank');
  }
}

function copyClientFullAddressAdmin(addrStr) {
  haptic('medium');
  if (!addrStr) return;
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(addrStr).then(function() {
      showNotice('📋 Адрес клиента скопирован!');
    });
  }
}

function updateAdminReqPricePreview(rowIdx) {
  const inp = document.getElementById('admPrice_' + rowIdx);
  const previewEl = document.getElementById('admPriceBynHint_' + rowIdx);
  if (!inp || !previewEl) return;

  const cnyVal = parseFloat(inp.value) || 0;
  if (cnyVal <= 0) {
    previewEl.style.display = 'none';
    return;
  }

  const baseByn = Math.ceil((cnyVal * (appData.rateCny || 0.48)) * 10) / 10;
  const feeByn = Math.max(baseByn * (appData.feePct || 0.10), (appData.minFee || 5.0));
  const totalBuyoutByn = baseByn + feeByn;

  previewEl.style.display = 'block';
  previewEl.innerHTML = '💰 Выкуп для клиента (с комиссией, без доставки): <b style="color:var(--brand);">' + totalBuyoutByn.toFixed(2) + ' BYN</b>';
}

function adminSaveRequest(rowIdx, btn) {
  haptic('medium');
  const inpPrice = document.getElementById('admPrice_' + rowIdx);
  const inpSize = document.getElementById('admSize_' + rowIdx);
  const inpComment = document.getElementById('admBComment_' + rowIdx);
  const sel = document.getElementById('admStat_' + rowIdx);

  const actPrice = inpPrice ? inpPrice.value.trim() : '';
  const actSize = inpSize ? inpSize.value.trim() : '';
  const bComment = inpComment ? inpComment.value.trim() : '';
  const st = sel ? sel.value : '';

  if (st === 'Обработан' && (!actPrice || parseFloat(actPrice) <= 0)) {
    showNotice('⚠️ Укажите фактическую цену в ¥ перед отправкой клиенту на одобрение');
    if (inpPrice) inpPrice.focus();
    return;
  }

  if (typeof clearDirtyByPrefix === 'function') {
    clearDirtyByPrefix('admPrice_' + rowIdx);
    clearDirtyByPrefix('admSize_' + rowIdx);
    clearDirtyByPrefix('admBComment_' + rowIdx);
  }
  if (typeof beginOptimisticMutation === 'function') beginOptimisticMutation();

  // Мгновенно обновляем или убираем карточку заявки на экране
  if (appData && appData.admin && Array.isArray(appData.admin.requests)) {
    if (st === 'Перенесена в Заказы' || st === 'Отменена') {
      appData.admin.requests = appData.admin.requests.filter(function(r) {
        return Number(r.rowIdx) !== Number(rowIdx);
      });
    } else {
      appData.admin.requests.forEach(function(r) {
        if (Number(r.rowIdx) === Number(rowIdx)) {
          if (actPrice) r.actualCny = parseFloat(actPrice) || r.actualCny;
          r.actualSize = actSize;
          r.buyerComment = bComment;
          if (st) r.status = st;
        }
      });
    }
    renderAdminSection(appData, false);
    if (typeof restoreGlobalDirtyInputs === 'function') restoreGlobalDirtyInputs();
  }

  callGasJsonp({
    action: 'adminUpdateRequest',
    rowIdx: rowIdx,
    actualPrice: actPrice,
    actualSize: actSize,
    buyerComment: bComment,
    status: st
  })
  .then(function(res) {
    const ok = Boolean(res && res.ok);
    if (ok) {
      haptic('success');
      if (document.activeElement && document.activeElement.blur) {
        document.activeElement.blur();
      }
      showNotice(st === 'Обработан'
        ? '✅ Условия сохранены и отправлены клиенту на одобрение!'
        : (st === 'Перенесена в Заказы'
          ? '✅ Заказ перенесён в работу и удалён из списка заявок!'
          : '✅ Заявка обновлена!'));
    } else {
      showNotice('❌ Ошибка: ' + (res ? res.error : 'попробуйте позже'));
      syncData(false);
    }
    if (typeof endOptimisticMutation === 'function') endOptimisticMutation(ok);
  })
  .catch(function() {
    showNotice('❌ Ошибка сети при сохранении заявки');
    syncData(false);
    if (typeof endOptimisticMutation === 'function') endOptimisticMutation(false);
  });
}

function renderAdminClientDetail() {
  if (!selectedAdminClientLogin) return;
  ensureAdminClientDetailSection();
  const box = document.getElementById('admClientDetailBody');
  if (!box || !appData || !appData.admin) return;

  const list = Array.isArray(appData.admin.clients) ? appData.admin.clients : [];
  const c = list.find(function(item) { return item.login === selectedAdminClientLogin; });

  if (!c) {
    box.innerHTML = '<div class="card" style="text-align:center; color:var(--text-sec); padding:28px 16px;">Клиент не найден</div>';
    return;
  }

  const isOwner = Boolean(appData.isOwner);
  const isPending = (c.status === 'На одобрении');
  const isBlocked = (c.status === 'Заблокирован');
  const hasDebt = Number(c.debt) > 0.01;
  const nextStatus = isBlocked ? 'Активен' : 'Заблокирован';

  const initial = escapeHtmlAdm(String(c.fullName || c.login || 'К').charAt(0).toUpperCase());
  const avHtml = buildAdminClientAvatarHtml(c.avatarUrl, c.fullName || c.login);

  const roleBadge = c.isManager
    ? '<span class="pill pill-minsk">👑 Менеджер</span>'
    : '<span class="pill pill-status">Клиент</span>';
  const accessBadge = isPending
    ? '<span class="pill pill-debt">⏳ На одобрении</span>'
    : (isBlocked
      ? '<span class="pill pill-debt">⛔ Заблокирован</span>'
      : '<span class="pill pill-paid">🟢 Активен</span>');

  const fullAddr = [c.addrFio, c.addrPhone, c.addrCity, c.addrBranch].filter(Boolean).join(', ');
  const copyAddrBtn = fullAddr
    ? '<button type="button" class="btn-secondary" style="padding:4px 8px; font-size:11px;" data-addr="' + escapeHtmlAdm(fullAddr) + '" onclick="copyClientFullAddressAdmin(this.getAttribute(\'data-addr\'))">📋 Копировать</button>'
    : '';

  const copyIdChip = c.chatId
    ? '<span style="cursor:pointer; text-decoration:underline dotted; color:var(--brand); font-weight:700;" data-cid="' + escapeHtmlAdm(c.chatId) + '" onclick="copyAdminText(this.getAttribute(\'data-cid\'), \'Chat ID клиента\')">ID: ' + escapeHtmlAdm(c.chatId) + ' ↗</span>'
    : '';

  const ownerFinHtml = isOwner
    ? '<div class="det-line"><span>Начислено по активным:</span><b>' + Number(c.accruedTotal || 0).toFixed(2) + ' BYN</b></div>' +
      '<div class="det-line"><span>Оплачено по активным:</span><b style="color:var(--brand);">' + Number(c.paidTotal || 0).toFixed(2) + ' BYN</b></div>' +
      '<div class="det-line"><span>Выкуплено за всё время:</span><b>' + Number(c.issuedTotal || 0).toFixed(2) + ' BYN</b></div>'
    : '';

  const mgrBtnHtml = (isOwner && c.chatId && !isPending)
    ? '<button type="button" class="btn-secondary" style="width:100%; padding:12px; border-radius:var(--radius-md); font-weight:700; margin-bottom:8px; ' +
        (c.isManager ? 'border-color:var(--warn); color:var(--warn);' : 'border-color:var(--brand); color:var(--brand);') +
      '" data-cid="' + escapeHtmlAdm(c.chatId) + '" onclick="toggleManagerRole(this.getAttribute(\'data-cid\'), ' + (!c.isManager) + ', this)">' +
        (c.isManager ? '👑 Снять права менеджера' : '👑 Выдать права менеджера (+ Админ)') +
      '</button>'
    : '';

  const accessButtonsHtml = isPending
    ? '<div style="display:flex; gap:8px;">' +
        '<button type="button" class="btn-approve" style="padding:12px; font-size:13.5px;" data-login="' + escapeHtmlAdm(c.login) + '" onclick="toggleClientBlock(this.getAttribute(\'data-login\'), \'Активен\', this)">✅ Одобрить доступ</button>' +
        '<button type="button" class="btn-reject" style="padding:12px; font-size:13.5px;" data-login="' + escapeHtmlAdm(c.login) + '" onclick="toggleClientBlock(this.getAttribute(\'data-login\'), \'REJECT\', this)">❌ Отклонить</button>' +
      '</div>'
    : '<button type="button" class="' + (isBlocked ? 'btn-primary' : 'btn-reject') + '" style="width:100%; padding:12px; border-radius:var(--radius-md); font-size:13.5px;" data-login="' + escapeHtmlAdm(c.login) + '" onclick="toggleClientBlock(this.getAttribute(\'data-login\'), \'' + nextStatus + '\', this)">' +
        (isBlocked ? '🔓 Разблокировать доступ' : '⛔ Заблокировать клиента') +
      '</button>';

  box.innerHTML =
    '<div class="card">' +
      '<div style="display:flex; align-items:center; gap:12px; margin-bottom:12px;">' +
        '<div class="profile-avatar" style="width:52px; height:52px; font-size:20px;">' + avHtml + '</div>' +
        '<div style="min-width:0; flex:1;">' +
          '<div style="font-size:17px; font-weight:800; line-height:1.25;">' + escapeHtmlAdm(c.fullName) + '</div>' +
          '<div style="font-size:12px; color:var(--text-sec); margin-top:2px;">' + escapeHtmlAdm(c.login) + (copyIdChip ? (' • ' + copyIdChip) : '') + '</div>' +
        '</div>' +
      '</div>' +
      '<div class="badges-row" style="margin-bottom:0;">' +
        roleBadge +
        accessBadge +
        '<span class="pill pill-status">' + escapeHtmlAdm(c.tierLabel || '🥉 Старт') + '</span>' +
      '</div>' +
    '</div>' +

    '<div class="card">' +
      '<div class="field-label">💳 Баланс и заказы клиента</div>' +
      '<div class="det-line"><span>Неиспользованный баланс (R):</span><b style="color:var(--brand); font-size:14px;">' + Number(c.balance || 0).toFixed(2) + ' BYN</b></div>' +
      '<div class="det-line"><span>Активных позиций в работе:</span><b>' + (c.activeOrdersCount || 0) + ' шт.</b></div>' +
      ownerFinHtml +
      '<div class="det-line" style="margin-top:4px; padding-top:6px; border-top:1px solid var(--border);">' +
        '<span>Долг по активным заказам:</span>' +
        '<b style="color:' + (hasDebt ? 'var(--danger)' : 'var(--brand)') + ';">' + Number(c.debt || 0).toFixed(2) + ' BYN</b>' +
      '</div>' +
    '</div>' +

    '<div class="card">' +
      '<div class="field-label">📏 Параметры размеров</div>' +
      '<div class="det-line"><span>Длина стопы:</span><b>' + (c.footCm ? (escapeHtmlAdm(c.footCm) + ' см') : 'не указана') + '</b></div>' +
      '<div class="det-line"><span>Рост:</span><b>' + (c.heightCm ? (escapeHtmlAdm(c.heightCm) + ' см') : 'не указан') + '</b></div>' +
      '<div class="det-line"><span>Вес:</span><b>' + (c.weightKg ? (escapeHtmlAdm(c.weightKg) + ' кг') : 'не указан') + '</b></div>' +
    '</div>' +

    '<div class="card">' +
      '<div class="field-label">' +
        '<span>🚚 Адрес доставки по умолчанию</span>' +
        copyAddrBtn +
      '</div>' +
      '<div class="det-line"><span>ФИО получателя:</span><b>' + escapeHtmlAdm(c.addrFio || '—') + '</b></div>' +
      '<div class="det-line"><span>Телефон:</span><b>' + escapeHtmlAdm(c.addrPhone || '—') + '</b></div>' +
      '<div class="det-line"><span>Город:</span><b>' + escapeHtmlAdm(c.addrCity || '—') + '</b></div>' +
      '<div class="det-line"><span>Отделение / адрес:</span><b>' + escapeHtmlAdm(c.addrBranch || '—') + '</b></div>' +
    '</div>' +

    '<div class="card">' +
      '<div class="field-label">⚙️ Управление клиентом</div>' +
      '<button type="button" class="btn-brand" style="margin-bottom:8px;" data-cid="' + escapeHtmlAdm(c.chatId) + '" data-login="' + escapeHtmlAdm(c.login) + '" onclick="openClientChat(this.getAttribute(\'data-cid\'), this.getAttribute(\'data-login\'))">' +
        '<span>💬 Написать клиенту в Telegram</span>' +
      '</button>' +
      mgrBtnHtml +
      accessButtonsHtml +
    '</div>';
}

function renderAdminClients() {
  const listEl = document.getElementById('admClientsList');
  const countEl = document.getElementById('admClientsCount');
  if (!listEl || !appData || !appData.admin || !Array.isArray(appData.admin.clients)) return;

  const query = (document.getElementById('admClientSearch').value || '').trim().toLowerCase();

  const filtered = appData.admin.clients.filter(function(c) {
    if (clientRoleFilter === 'PENDING' && c.status !== 'На одобрении') return false;
    if (clientRoleFilter === 'MANAGERS' && !c.isManager) return false;
    if (clientRoleFilter === 'BLOCKED' && c.status !== 'Заблокирован') return false;
    if (!query) return true;
    return String(c.login || '').toLowerCase().includes(query) ||
           String(c.fullName || '').toLowerCase().includes(query) ||
           String(c.chatId || '').toLowerCase().includes(query);
  });

  if (countEl) countEl.innerText = filtered.length;

  if (filtered.length === 0) {
    listEl.innerHTML = '<div style="text-align:center; color:var(--text-sec); padding:18px 0; font-size:13px;">Клиенты по заданному фильтру не найдены</div>';
    return;
  }

  listEl.innerHTML = filtered.map(function(c) {
    const isPending = (c.status === 'На одобрении');
    const isBlocked = (c.status === 'Заблокирован');
    const initial = escapeHtmlAdm(String(c.fullName || c.login || 'К').charAt(0).toUpperCase());
    const avHtml = buildAdminClientAvatarHtml(c.avatarUrl, c.fullName || c.login);

    const mgrBadge = c.isManager ? ' <span class="pill pill-minsk" style="padding:2px 6px; font-size:10px;">👑 Менеджер</span>' : '';
    const pendBadge = isPending ? ' <span class="pill pill-debt" style="padding:2px 6px; font-size:10px;">⏳ На одобрении</span>' : '';
    const blkBadge = isBlocked ? ' <span class="pill pill-debt" style="padding:2px 6px; font-size:10px;">⛔ Блок</span>' : '';
    const balBadge = Number(c.balance) > 0.01 ? (' • <span style="color:var(--brand); font-weight:700;">баланс ' + Number(c.balance).toFixed(2) + ' BYN</span>') : '';
    const debtBadge = Number(c.debt) > 0.01 ? (' • <span style="color:var(--danger); font-weight:700;">долг ' + Number(c.debt).toFixed(2) + ' BYN</span>') : '';

    const rightSideHtml = isPending
      ? '<div style="display:flex; gap:5px; flex-shrink:0;" onclick="event.stopPropagation()">' +
          '<button type="button" class="btn-approve" style="padding:6px 10px; font-size:11.5px; border-radius:9px;" data-login="' + escapeHtmlAdm(c.login) + '" onclick="toggleClientBlock(this.getAttribute(\'data-login\'), \'Активен\', this)">✅</button>' +
          '<button type="button" class="btn-reject" style="padding:6px 10px; font-size:11.5px; border-radius:9px;" data-login="' + escapeHtmlAdm(c.login) + '" onclick="toggleClientBlock(this.getAttribute(\'data-login\'), \'REJECT\', this)">❌</button>' +
        '</div>'
      : '<div style="font-size:15px; font-weight:700; color:var(--text-sec); padding-left:6px;">→</div>';

    return '<div class="cli-row" style="cursor:pointer;' + (isPending ? ' background:var(--danger-soft); margin:0 -8px 6px; padding:10px 8px; border-radius:12px; border-bottom:none;' : '') + '" data-login="' + escapeHtmlAdm(c.login) + '" onclick="openAdminClientDetail(this.getAttribute(\'data-login\'))">' +
      '<div style="display:flex; align-items:center; gap:10px; min-width:0; flex:1;">' +
        '<div class="profile-avatar" style="width:38px; height:38px; border-radius:12px; font-size:15px;">' + avHtml + '</div>' +
        '<div style="min-width:0; flex:1;">' +
          '<div style="font-size:13.5px; font-weight:700; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">' + escapeHtmlAdm(c.fullName) + mgrBadge + pendBadge + blkBadge + '</div>' +
          '<div style="font-size:11px; color:var(--text-sec); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">' +
            escapeHtmlAdm(c.login) + balBadge + debtBadge +
          '</div>' +
        '</div>' +
      '</div>' +
      rightSideHtml +
    '</div>';
  }).join('');

  if (selectedAdminClientLogin) {
    renderAdminClientDetail();
  }
}

function toggleClientBlock(login, newStatus, btn) {
  haptic('medium');
  if (typeof beginOptimisticMutation === 'function') beginOptimisticMutation();

  if (appData && appData.admin && Array.isArray(appData.admin.clients)) {
    if (newStatus === 'REJECT') {
      appData.admin.clients = appData.admin.clients.filter(function(c) { return c.login !== login; });
      if (selectedAdminClientLogin === login) selectedAdminClientLogin = null;
    } else {
      appData.admin.clients.forEach(function(c) {
        if (c.login === login) c.status = newStatus;
      });
    }
    appData.admin.pendingClientsCount = appData.admin.clients.filter(function(c) {
      return c.status === 'На одобрении';
    }).length;
    renderAdminSection(appData, false);
    if (newStatus === 'REJECT' && document.getElementById('tab-adm-client-detail').classList.contains('active')) {
      backToAdminClientsList();
    }
  }

  callGasJsonp({
    action: 'toggleClientStatus',
    login: login,
    status: newStatus
  })
  .then(function(res) {
    const ok = Boolean(res && res.ok);
    if (ok) {
      haptic('success');
      if (newStatus === 'REJECT') {
        showNotice('❌ Заявка клиента отклонена и удалена.');
      } else if (newStatus === 'Заблокирован') {
        showNotice('⛔ Доступ клиента заблокирован');
      } else {
        showNotice('✅ Клиент одобрен! Приветственное письмо отправлено в Telegram.');
      }
    } else {
      showNotice('❌ Ошибка: ' + (res ? res.error : 'попробуйте позже'));
      syncData(false);
    }
    if (typeof endOptimisticMutation === 'function') endOptimisticMutation(ok);
  })
  .catch(function() {
    syncData(false);
    if (typeof endOptimisticMutation === 'function') endOptimisticMutation(false);
  });
}

function toggleManagerRole(targetChatId, makeManager, btn) {
  haptic('medium');
  if (typeof beginOptimisticMutation === 'function') beginOptimisticMutation();

  if (appData && appData.admin && Array.isArray(appData.admin.clients)) {
    appData.admin.clients.forEach(function(c) {
      if (String(c.chatId) === String(targetChatId)) {
        c.isManager = Boolean(makeManager);
      }
    });
    renderAdminSection(appData, false);
  }

  callGasJsonp({
    action: 'toggleManagerRole',
    targetChatId: targetChatId,
    makeManager: makeManager ? '1' : '0'
  })
  .then(function(res) {
    const ok = Boolean(res && res.ok);
    if (ok) {
      haptic('success');
      showNotice(makeManager
        ? '👑 Пользователь назначен менеджером! Ему отправлено уведомление в Telegram.'
        : 'ℹ️ Права менеджера отозваны.');
    } else {
      showNotice('❌ Ошибка: ' + (res ? res.error : 'попробуйте позже'));
      syncData(false);
    }
    if (typeof endOptimisticMutation === 'function') endOptimisticMutation(ok);
  })
  .catch(function() {
    syncData(false);
    if (typeof endOptimisticMutation === 'function') endOptimisticMutation(false);
  });
}
function recalcMargin() {
  const cny = parseFloat(document.getElementById('simCny').value) || 0;
  const w = parseFloat(document.getElementById('simWeight').value) || 0;
  if (cny <= 0 && w <= 0) {
    document.getElementById('simRev').innerText = '0.00 BYN';
    document.getElementById('simCost').innerText = '0.00 BYN';
    document.getElementById('simProfit').innerText = '0.00 BYN';
    return;
  }

  const s = (appData.admin && appData.admin.settings) ? appData.admin.settings : {};
  const cnyClientRate = Number(s.rateCnyClient) || appData.rateCny || 0.48;
  const cnyCostRate = Number(s.rateCnyCost) || 0.45;
  const usdRate = Number(s.rateUsd) || appData.rateUsd || 3.25;
  const tariffUsd = Number(s.tariff) || appData.tariff || 5.5;
  const feePct = s.feePct !== undefined ? (Number(s.feePct) / 100) : (appData.feePct || 0.10);
  const minFee = s.minFee !== undefined ? Number(s.minFee) : (appData.minFee || 5.0);
  const insPct = (Number(s.insurancePct) || 2) / 100;
  const cargoRateUsd = (appData.admin && appData.admin.avgCargoCost) ? appData.admin.avgCargoCost : 4.30;

  const baseByn = cny > 0 ? Math.ceil((cny * cnyClientRate) * 10) / 10 : 0;
  const feeByn = baseByn > 0 ? Math.max(baseByn * feePct, minFee) : 0;
  const delivByn = w > 0 ? Math.ceil((w * tariffUsd * usdRate) * 10) / 10 : 0;

  const revByn = baseByn + feeByn + delivByn;
  const itemCostByn = cny * cnyCostRate;
  const cargoCostByn = w > 0 ? (w * cargoRateUsd * usdRate * (1 + insPct)) : 0;
  const totalCostByn = itemCostByn + cargoCostByn;
  const profitByn = revByn - totalCostByn;

  document.getElementById('simRev').innerText = revByn.toFixed(2) + ' BYN';
  document.getElementById('simCost').innerText = totalCostByn.toFixed(2) + ' BYN';
  const profEl = document.getElementById('simProfit');
  profEl.innerText = (profitByn >= 0 ? '+' : '') + profitByn.toFixed(2) + ' BYN';
  profEl.style.color = profitByn >= 0 ? 'var(--brand)' : 'var(--danger)';
}

function renderReportsTab(analytics) {
  if (!analytics) return;
  document.getElementById('repUpdatedAt').innerText = 'Обновлено: ' + (analytics.updatedAt || 'сейчас');
  document.getElementById('repFrozenCash').innerText = Number(analytics.frozenCash || 0).toFixed(2) + ' BYN';
  document.getElementById('repDebtCash').innerText = Number(analytics.debtCash || 0).toFixed(2) + ' BYN';

  const stuck = Array.isArray(analytics.stuckList) ? analytics.stuckList : [];
  document.getElementById('repStuckCount').innerText = stuck.length + ' шт.';
  const stuckBox = document.getElementById('repStuckList');
  if (stuck.length > 0) {
    stuckBox.innerHTML = '<div style="margin-top:8px; padding-top:8px; border-top:1px dashed var(--border);">' +
      stuck.map(function(st) {
        return '<div style="font-size:12px; margin-bottom:5px; color:var(--text);">' +
          '⚠️ <b>' + escapeHtmlAdm(st.client) + '</b> — ' + escapeHtmlAdm(st.title) + ' <span class="pill pill-debt">' + st.days + ' дн. (' + escapeHtmlAdm(st.status) + ')</span>' +
        '</div>';
      }).join('') +
    '</div>';
  } else {
    stuckBox.innerHTML = '<div style="font-size:12px; color:var(--brand); margin-top:6px;">✅ Зависших посылок свыше 20 дней нет</div>';
  }

  const f = analytics.funnel || { total: 0, processed: 0, approved: 0, moved: 0, conversion: 0 };
  document.getElementById('repFunnelConv').innerText = 'Конверсия: ' + f.conversion + '%';
  document.getElementById('repFunnelBox').innerHTML =
    '<div class="det-line"><span>1. Поступило заявок из корзины:</span><b>' + f.total + ' шт.</b></div>' +
    '<div class="det-line"><span>2. Обработано (выставлена цена):</span><b>' + f.processed + ' шт.</b></div>' +
    '<div class="det-line"><span>3. Одобрено клиентами:</span><b>' + f.approved + ' шт.</b></div>' +
    '<div class="det-line"><span>4. Перенесено в работу («Заказы»):</span><b style="color:var(--brand);">' + f.moved + ' шт.</b></div>';

  const plats = Array.isArray(analytics.platforms) ? analytics.platforms : [];
  const platBox = document.getElementById('repPlatformsBox');
  if (plats.length > 0) {
    const maxP = Math.max.apply(null, plats.map(function(p) { return Math.max(1, p.profit); }));
    platBox.innerHTML = plats.map(function(p) {
      const pct = Math.max(6, Math.min(100, Math.round((Math.max(0, p.profit) / maxP) * 100)));
      return '<div class="stat-bar-row">' +
        '<div class="stat-bar-top"><span><b>' + escapeHtmlAdm(p.name) + '</b> (' + p.count + ' поз.)</span><b style="color:var(--brand);">' + p.profit.toFixed(2) + ' BYN</b></div>' +
        '<div class="stat-bar-bg"><div class="stat-bar-fill" style="width:' + pct + '%;"></div></div>' +
      '</div>';
    }).join('');
  } else {
    platBox.innerHTML = '<div style="font-size:12.5px; color:var(--text-sec);">Пока нет данных по площадкам</div>';
  }

  document.getElementById('repYearTitle').innerText = analytics.year || new Date().getFullYear();
  const yNet = Number(analytics.yearNet || 0);
  const yEl = document.getElementById('repYearNet');
  yEl.innerText = (yNet >= 0 ? '+' : '') + yNet.toFixed(2) + ' BYN';
  yEl.style.color = yNet >= 0 ? 'var(--brand)' : 'var(--danger)';

  const pnl = Array.isArray(analytics.pnlMonths) ? analytics.pnlMonths : [];
  const pnlBox = document.getElementById('repPnlBox');
  if (pnl.length > 0) {
    pnlBox.innerHTML = pnl.map(function(m) {
      const clr = m.net >= 0 ? 'var(--brand)' : 'var(--danger)';
      return '<div class="det-line"><span>' + escapeHtmlAdm(m.month) + ' (выручка ' + m.rev.toFixed(0) + ' BYN):</span><b style="color:' + clr + ';">' + (m.net >= 0 ? '+' : '') + m.net.toFixed(2) + ' BYN</b></div>';
    }).join('');
  } else {
    pnlBox.innerHTML = '<div style="font-size:12.5px; color:var(--text-sec);">Нет закрытых операций за текущий год</div>';
  }

  const vips = Array.isArray(analytics.vipClients) ? analytics.vipClients : [];
  const vipBox = document.getElementById('repVipBox');
  if (vips.length > 0) {
    vipBox.innerHTML = vips.map(function(v, idx) {
      const medal = idx === 0 ? '🥇' : (idx === 1 ? '🥈' : (idx === 2 ? '🥉' : (idx + 1) + '.'));
      return '<div class="det-line"><span>' + medal + ' <b>' + escapeHtmlAdm(v.fullName) + '</b> (' + escapeHtmlAdm(v.login) + ')</span><b style="color:var(--brand);">' + v.issued.toFixed(2) + ' BYN</b></div>';
    }).join('');
  } else {
    vipBox.innerHTML = '<div style="font-size:12.5px; color:var(--text-sec);">Рейтинг сформируется после выдачи первых заказов</div>';
  }
}

function sendAnalyticsToTgFromApp(btn) {
  haptic('medium');
  btn.disabled = true;
  const orig = btn.innerHTML;
  btn.innerHTML = '<span>Формирование отчёта...</span>';

  callGasJsonp({ action: 'sendAnalyticsReport' })
  .then(function(res) {
    btn.disabled = false;
    btn.innerHTML = orig;
    if (res && res.ok) {
      haptic('success');
      showNotice('📊 Полный сводный отчёт отправлен вам в Telegram!');
    } else {
      showNotice('❌ Ошибка: ' + (res ? res.error : 'попробуйте позже'));
    }
  })
  .catch(function() {
    btn.disabled = false;
    btn.innerHTML = orig;
    showNotice('❌ Ошибка сети при отправке отчёта.');
  });
}

function updateBroadcastPreview() {
  const inp = document.getElementById('bcMessageInput');
  if (!inp) return;

  if (!inp.dataset.previewBound) {
    inp.dataset.previewBound = '1';
    inp.addEventListener('input', updateBroadcastPreview);
  }

  let previewBox = document.getElementById('bcLivePreviewBox');
  if (!previewBox) {
    previewBox = document.createElement('div');
    previewBox.id = 'bcLivePreviewBox';
    previewBox.style.cssText = 'background:var(--surface-alt); border:1px dashed var(--border); border-radius:14px; padding:11px 13px; margin-bottom:12px; font-size:12.5px; line-height:1.45; color:var(--text); display:none;';
    inp.parentNode.insertBefore(previewBox, inp.nextSibling);
  }

  const raw = inp.value.trim();
  if (!raw) {
    previewBox.style.display = 'none';
    return;
  }

  const sampleRendered = raw
    .replace(/\{имя\}/gi, 'Александр')
    .replace(/\{долг\}/gi, '145.50 BYN');

  previewBox.style.display = 'block';
  previewBox.innerHTML =
    '<div style="font-size:10.5px; font-weight:700; color:var(--brand); margin-bottom:4px;">👁 Предпросмотр сообщения (пример):</div>' +
    '<div style="white-space:pre-line;">' + escapeHtmlAdm(sampleRendered) + '</div>';
}

function updateBroadcastAudienceCount() {
  const countEl = document.getElementById('bcRecipientsCount');
  if (!countEl || !appData || !appData.admin) return;
  const aud = document.getElementById('bcAudienceSelect').value;
  if (aud === 'DEBTORS') {
    countEl.innerText = (appData.admin.debtorsCount || 0) + ' чел.';
  } else {
    countEl.innerText = (appData.admin.activeClientsCount || 0) + ' чел.';
  }
  updateBroadcastPreview();
}

function applyBroadcastTemplate(type) {
  haptic('light');
  const brand = appData.brandTitle || 'Карманный байер';
  const rate = appData.rateCny ? appData.rateCny.toFixed(3) : '0.480';
  const box = document.getElementById('bcMessageInput');
  if (type === 'RATE') {
    box.value = 'Привет, {имя}! 📉\nВ «' + brand + '» обновился выгодный курс юаня: 1¥ = ' + rate + ' BYN!\n\nСамое время оформить кроссовки или одежду с Poizon, 1688 и Taobao. Рассчитайте стоимость прямо в приложении 👇';
  } else if (type === 'BATCH') {
    box.value = 'Привет, {имя}! 📦\nОткрыт сбор новой карго-партии из Китая!\n\nОформляйте позиции через корзину в приложении — выкупим в день оплаты и быстро отправим на склад в КНР 🇨🇳✈️';
  } else if (type === 'DEBT') {
    document.getElementById('bcAudienceSelect').value = 'DEBTORS';
    updateBroadcastAudienceCount();
    box.value = 'Здравствуйте, {имя}! 💳\nНапоминаем, что по вашим заказам в «' + brand + '» есть остаток к доплате: {долг}.\n\nАктуальные реквизиты для оплаты доступны в приложении во вкладке «Оплата» 👇';
  }
  updateBroadcastPreview();
}

function runBroadcastFromApp() {
  const msg = document.getElementById('bcMessageInput').value.trim();
  if (!msg) {
    showNotice('Введите текст рассылки или выберите готовый шаблон!');
    return;
  }
  const aud = document.getElementById('bcAudienceSelect').value;
  const incBtn = document.getElementById('bcIncludeBtn').checked ? '1' : '0';

  haptic('medium');
  const btn = document.getElementById('btnRunBroadcast');
  btn.disabled = true;
  btn.innerHTML = '<span>Отправка рассылки...</span>';

  callGasJsonp({
    action: 'sendBroadcast',
    audience: aud,
    message: msg,
    includeBtn: incBtn
  })
  .then(function(res) {
    btn.disabled = false;
    btn.innerHTML = '<span>📢 Запустить рассылку</span><span>→</span>';
    if (res && res.ok) {
      haptic('success');
      showNotice('✅ Рассылка завершена! Доставлено сообщений: ' + (res.sentCount || 0) + ' шт.');
      document.getElementById('bcMessageInput').value = '';
      updateBroadcastPreview();
    } else {
      showNotice('❌ Ошибка: ' + (res ? res.error : 'попробуйте позже'));
    }
  })
  .catch(function() {
    btn.disabled = false;
    btn.innerHTML = '<span>📢 Запустить рассылку</span><span>→</span>';
    showNotice('❌ Ошибка сети при запуске рассылки.');
  });
}

function isEditingAdminRequests() {
  const reqList = document.getElementById('admRequestsList');
  const active = document.activeElement;
  if (!reqList || !active) return false;
  return reqList.contains(active) && (active.tagName === 'INPUT' || active.tagName === 'SELECT' || active.tagName === 'TEXTAREA');
}

function isEditingAdminClientOrders() {
  const ordList = document.getElementById('admClientOrdersItemsList');
  const active = document.activeElement;
  if (!ordList || !active) return false;
  return ordList.contains(active) && (active.tagName === 'INPUT' || active.tagName === 'SELECT');
}

function renderAdminSection(res, isBackgroundSync) {
  const admNav = document.getElementById('navAdmin');
  if (!res.isStaff || !res.admin) {
    admNav.style.display = 'none';
    return;
  }
  admNav.style.display = 'flex';
  ensureAdminOrdersSections();

  const isOwner = Boolean(res.isOwner);
  document.getElementById('admRoleLabel').innerText = isOwner ? 'Панель владельца' : 'Панель менеджера';
  document.getElementById('admOwnerProfitWrap').style.display = isOwner ? 'grid' : 'none';
  document.getElementById('tileAdmSettings').style.display = isOwner ? 'flex' : 'none';
  document.getElementById('tileAdmReports').style.display = isOwner ? 'flex' : 'none';
  document.getElementById('admMarginCard').style.display = isOwner ? 'block' : 'none';
  const btnMgrFilter = document.getElementById('btnFilterManagers');
  if (btnMgrFilter) btnMgrFilter.style.display = isOwner ? 'block' : 'none';

  document.getElementById('admActive').innerText = res.admin.activeCount + ' шт.';
  const debtStr = res.admin.totalDebt.toFixed(2) + ' BYN';
  document.getElementById('admDebt').innerText = debtStr;
  document.getElementById('admDebtSubTotal').innerText = debtStr;

  if (isOwner) {
    document.getElementById('admMonthProfit').innerText = res.admin.monthProfit.toFixed(2) + ' BYN';
    document.getElementById('admTotalProfit').innerText = res.admin.totalProfit.toFixed(2) + ' BYN';
  }

  const reqs = Array.isArray(res.admin.requests) ? res.admin.requests : [];
  document.getElementById('hubReqBadge').innerText = reqs.length;
  document.getElementById('admRequestsCount').innerText = reqs.length;
  document.getElementById('hubCliBadge').innerText = Array.isArray(res.admin.clients) ? res.admin.clients.length : 0;
  document.getElementById('hubDebtBadge').innerText = Array.isArray(res.admin.debtors) ? res.admin.debtors.length : 0;

  const hubOrdBadge = document.getElementById('hubOrdBadge');
  if (hubOrdBadge) {
    hubOrdBadge.innerText = res.admin.activeCount || 0;
  }

  const pendingCnt = Number(res.admin.pendingClientsCount) || 0;
  const hubPendEl = document.getElementById('hubPendingCliBadge');
  const pillPendEl = document.getElementById('pendingClientsPillBadge');
  if (hubPendEl) {
    hubPendEl.innerText = '⏳ ' + pendingCnt;
    hubPendEl.style.display = pendingCnt > 0 ? 'inline-block' : 'none';
  }
  if (pillPendEl) {
    pillPendEl.innerText = pendingCnt;
    pillPendEl.style.display = pendingCnt > 0 ? 'inline-block' : 'none';
  }

  if (!isBackgroundSync || !isEditingAdminClientOrders()) {
    renderAdminOrdersBatches();
  }

  const admReqList = document.getElementById('admRequestsList');
  if (!isBackgroundSync || !isEditingAdminRequests()) {
    if (reqs.length > 0) {
      admReqList.innerHTML = reqs.map(function(r) {
        const isApprovedByClient = (r.status === 'Одобрена');
        const manualStatuses = ['Новая', 'Обработан', 'Перенесена в Заказы', 'Отменена'];
        let stOpts = '';
        if (isApprovedByClient) {
          stOpts += '<option value="Одобрена" selected disabled>✅ Одобрена клиентом</option>';
        }
        stOpts += manualStatuses.map(function(s) {
          return '<option value="' + s + '"' + (r.status === s ? ' selected' : '') + '>' + s + '</option>';
        }).join('');

        const badgeCls = isApprovedByClient ? 'pill-paid' : (r.status === 'Обработан' ? 'pill-wait' : 'pill-status');
        const cardHighlightStyle = isApprovedByClient
          ? ' style="border: 1.5px solid var(--brand); background: linear-gradient(160deg, var(--surface) 0%, var(--brand-soft) 100%);"'
          : '';

        return '<div class="req-card"' + cardHighlightStyle + '>' +
          '<div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px;">' +
            '<div style="font-size:14px; font-weight:700;">' + escapeHtmlAdm(r.fullName) + ' <span style="color:var(--text-sec); font-weight:500;">(' + escapeHtmlAdm(r.nick) + ')</span></div>' +
            '<span class="pill ' + badgeCls + '">' + (isApprovedByClient ? '✅ Одобрена' : escapeHtmlAdm(r.status)) + '</span>' +
          '</div>' +
          '<div style="font-size:13.5px; font-weight:700; margin-top:6px;">' + escapeHtmlAdm(r.title) + '</div>' +
          (r.link ? ('<a class="cart-link" href="' + escapeHtmlAdm(r.link) + '" target="_blank">🔗 Ссылка на товар (' + escapeHtmlAdm(r.platform) + ')</a>') : '') +
          '<div class="det-line" style="margin-top:6px;"><span>Размер клиента:</span><b>' + escapeHtmlAdm(r.size) + ' (' + r.qty + ' шт.)</b></div>' +
          '<div class="det-line"><span>Цена клиента:</span><b>' + (r.estCny > 0 ? ((r.estCny * r.qty) + ' ¥' + (r.qty > 1 ? (' (' + r.estCny + ' ¥/шт.)') : '')) : 'не указано') + '</b></div>' +
          (r.comment ? ('<div class="det-line"><span>Комментарий клиента:</span><b>' + escapeHtmlAdm(r.comment) + '</b></div>') : '') +
          '<div class="grid-2" style="margin-top:10px;">' +
            '<div>' +
              '<label class="field-label">Факт. цена (¥)</label>' +
              '<input type="number" step="0.01" id="admPrice_' + r.rowIdx + '" value="' + (r.actualCny > 0 ? r.actualCny : '') + '" placeholder="' + (r.estCny > 0 ? (r.estCny * r.qty) : '0.00') + '" oninput="updateAdminReqPricePreview(' + r.rowIdx + ')" style="margin-bottom:0;">' +
            '</div>' +
            '<div>' +
              '<label class="field-label">Факт. размер / мод.</label>' +
              '<input type="text" id="admSize_' + r.rowIdx + '" value="' + escapeHtmlAdm(r.actualSize || '') + '" placeholder="' + escapeHtmlAdm(r.size || 'Без изменений') + '" style="margin-bottom:0;">' +
            '</div>' +
          '</div>' +
          '<div id="admPriceBynHint_' + r.rowIdx + '" style="display:none; margin-top:6px; font-size:11.5px; color:var(--text-sec);"></div>' +
          '<div style="margin-top:8px;">' +
            '<label class="field-label">Комментарий для клиента (необязательно)</label>' +
            '<input type="text" id="admBComment_' + r.rowIdx + '" value="' + escapeHtmlAdm(r.buyerComment || '') + '" placeholder="Например: 42.5 EU нет в наличии, есть 43 EU" style="margin-bottom:0;">' +
          '</div>' +
          '<div style="margin-top:8px;">' +
            '<label class="field-label">Статус заявки</label>' +
            '<select id="admStat_' + r.rowIdx + '" style="margin-bottom:0;">' + stOpts + '</select>' +
          '</div>' +
          '<button type="button" class="btn-primary" style="margin-top:10px; padding:11px;" onclick="adminSaveRequest(' + r.rowIdx + ', this)">Сохранить и уведомить</button>' +
        '</div>';
      }).join('');

      reqs.forEach(function(r) {
        if (r.actualCny > 0) updateAdminReqPricePreview(r.rowIdx);
      });
    } else {
      admReqList.innerHTML = '<div style="text-align:center; color:var(--text-sec); padding:28px 16px;">' +
        '<div style="font-size:28px; margin-bottom:8px;">📥</div>Новых заявок из корзины пока нет' +
      '</div>';
    }
  }

    const debtBox = document.getElementById('admDebtorsList');
  if (res.admin.debtors && res.admin.debtors.length > 0) {
    debtBox.innerHTML = res.admin.debtors.map(function(d) {
      // Убираем сырые теги <b> / </b> из строки сервера и красиво подсвечиваем сумму
      const cleanStr = String(d || '').replace(/<\/?b>/gi, '');
      const safeStr = escapeHtmlAdm(cleanStr).replace(
        /(\d+(?:[.,]\d+)?\s*(?:BYN|руб\.?|р\.?))/gi,
        '<b style="color:var(--danger); font-weight:800;">$1</b>'
      );

      return '<div class="cli-row" style="padding:10px 0;">' +
        '<span style="font-size:13px; font-weight:600; color:var(--text);">💳 ' + safeStr + '</span>' +
      '</div>';
    }).join('');
  } else {
    debtBox.innerHTML = '<div style="text-align:center; color:var(--text-sec); padding:16px 0;">Должников нет 🎉</div>';
  }


  renderAdminClients();
  renderAdminReceipts();
  renderAdminBatchesManager();
  updateBroadcastAudienceCount();

  if (isOwner && res.admin.analytics) {
    renderReportsTab(res.admin.analytics);
  }

  const settingsTab = document.getElementById('tab-adm-settings');
  const activeEl = document.activeElement;
  const isEditingSettings = Boolean(settingsTab && activeEl && settingsTab.contains(activeEl));
  if (isOwner && res.admin.settings && !isEditingSettings) {
    const s = res.admin.settings;
    document.getElementById('setBotMode').value = s.botMode || 'Работает';
    document.getElementById('setCnyCost').value = s.rateCnyCost;
    document.getElementById('setCnyClient').value = s.rateCnyClient;
    document.getElementById('setUsd').value = s.rateUsd;
    document.getElementById('setTariff').value = s.tariff;
    document.getElementById('setFeePct').value = s.feePct;
    document.getElementById('setMinFee').value = s.minFee;
    document.getElementById('setInsPct').value = s.insurancePct;
    document.getElementById('setRequisites').value = s.requisites;
    const holSel = document.getElementById('setHolidayTheme');
    if (holSel) holSel.value = s.holidayTheme || 'AUTO';
    const brandSel = document.getElementById('setBrandTheme');
    if (brandSel) brandSel.value = s.brandTheme || 'DEFAULT';

    
  }
}

function saveSettings() {
  haptic('medium');
  const btn = document.getElementById('btnSaveSet');
  btn.disabled = true; btn.innerText = 'Сохранение...';

  const payload = {
    botMode: document.getElementById('setBotMode').value,
    holidayTheme: document.getElementById('setHolidayTheme') ? document.getElementById('setHolidayTheme').value : 'AUTO',
    brandTheme: document.getElementById('setBrandTheme') ? document.getElementById('setBrandTheme').value : 'DEFAULT',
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
    action: 'saveAdminSettings',
    settings: JSON.stringify(payload)
  })
  .then(function(res) {
    btn.disabled = false; btn.innerText = 'Сохранить изменения в таблицу';
    if (res && res.ok) {
      haptic('success');
      showNotice('✅ Настройки и фирменный стиль сохранены в таблицу!');
      applyHolidayTheme(payload.holidayTheme);
      if (typeof applyBrandAccentTheme === 'function') applyBrandAccentTheme(payload.brandTheme);
      syncData(true);
    } else {
      showNotice('❌ Ошибка: ' + (res ? res.error : 'нет прав'));
    }
  })
  .catch(function(err) {
    btn.disabled = false; btn.innerText = 'Сохранить изменения в таблицу';
    showNotice('❌ Ошибка сети: ' + (err && err.message ? err.message : 'TIMEOUT'));
  });
}

function ensureAdminReceiptsSection() {
  if (document.getElementById('tab-adm-receipts')) return;
  const admHub = document.getElementById('tab-admin');
  if (!admHub || !admHub.parentNode) return;

  const sec = document.createElement('section');
  sec.id = 'tab-adm-receipts';
  sec.className = 'tab';
  sec.innerHTML =
    '<div class="section-head">' +
      '<button type="button" class="btn-secondary" onclick="openAdminSubTab(\'admin\')">← В меню Админа</button>' +
      '<button type="button" class="btn-secondary" onclick="manualRefresh(this)">↻ Обновить</button>' +
    '</div>' +
    '<div class="sub-tabs rcpt-sub-tabs" style="margin-bottom:10px; gap:5px;">' +
      '<button type="button" class="sub-tab-btn active" id="rcptTabBtn_PENDING" onclick="switchAdminReceiptsMode(\'PENDING\')">' +
        '<span>⏳ Ожидают</span><span class="sub-tab-badge" id="rcptBadge_PENDING">0</span>' +
      '</button>' +
      '<button type="button" class="sub-tab-btn" id="rcptTabBtn_APPROVED" onclick="switchAdminReceiptsMode(\'APPROVED\')">' +
        '<span>✅ Принятые</span><span class="sub-tab-badge" id="rcptBadge_APPROVED" style="background:var(--brand-grad);">0</span>' +
      '</button>' +
      '<button type="button" class="sub-tab-btn" id="rcptTabBtn_REJECTED" onclick="switchAdminReceiptsMode(\'REJECTED\')">' +
        '<span>❌ Отмена</span><span class="sub-tab-badge" id="rcptBadge_REJECTED" style="background:var(--surface-alt); color:var(--text-sec);">0</span>' +
      '</button>' +
    '</div>' +
    '<div id="rcptModeHintBox" style="font-size:12px; color:var(--text-sec); background:var(--surface-alt); border:1px solid var(--border); border-radius:14px; padding:9px 12px; margin-bottom:12px;"></div>' +
    '<div id="admReceiptsContentBox"></div>';

  admHub.parentNode.insertBefore(sec, admHub.nextSibling);
}

function switchAdminReceiptsMode(mode) {
  haptic('light');
  activeReceiptsSubMode = mode;
  selectedReceiptClientByMode[mode] = null;
  renderAdminReceipts();
}

function openReceiptClientGroup(mode, login) {
  haptic('light');
  selectedReceiptClientByMode[mode] = String(login || '').trim();
  renderAdminReceipts();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function backToReceiptClientGroups(mode) {
  haptic('light');
  selectedReceiptClientByMode[mode] = null;
  renderAdminReceipts();
}

function formatShortReceiptDate(raw, dateOnly) {
  const s = String(raw || '').trim();
  if (!s || s === 'не распознана') return s || '—';

  const ruMatch = s.match(/^(\d{2}\.\d{2}\.\d{4})(?:[,\s]+(\d{2}:\d{2}))?/);
  if (ruMatch) {
    if (dateOnly) return ruMatch[1];
    return ruMatch[1] + (ruMatch[2] ? (' ' + ruMatch[2]) : '');
  }

  const d = new Date(s);
  if (!isNaN(d.getTime())) {
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const yyyy = d.getFullYear();
    if (dateOnly) return dd + '.' + mm + '.' + yyyy;
    const hh = String(d.getHours()).padStart(2, '0');
    const min = String(d.getMinutes()).padStart(2, '0');
    return dd + '.' + mm + '.' + yyyy + ' ' + hh + ':' + min;
  }

  return s.replace(/\s*GMT.*$/i, '').slice(0, 18);
}

function openReceiptFullModal(title, previewUrl, driveUrl, isPdf) {
  haptic('light');
  const titleEl = document.getElementById('receiptFullModalTitle');
  const imgEl = document.getElementById('receiptFullPreviewImg');
  const pdfEl = document.getElementById('receiptFullPdfHint');
  const linkEl = document.getElementById('receiptFullDriveLink');

  if (titleEl) titleEl.innerText = '🧾 ' + (title || 'Просмотр чека');
  if (linkEl) linkEl.href = driveUrl || previewUrl || '#';

  const modal = document.getElementById('receiptFullModal');
  if (modal) modal.classList.add('show');

  const targetUrl = driveUrl || previewUrl || '';
  const cachedVal = receiptThumbCache[targetUrl] || '';

  if (isPdf || cachedVal === 'PDF') {
    if (imgEl) imgEl.style.display = 'none';
    if (pdfEl) pdfEl.style.display = 'block';
    return;
  }

  if (pdfEl) pdfEl.style.display = 'none';
  if (imgEl) {
    imgEl.style.display = 'block';
    imgEl.alt = '⏳ Загрузка чека...';
    imgEl.src = cachedVal || previewUrl || '';

    if (!cachedVal && targetUrl && typeof callGasJsonp === 'function') {
      callGasJsonp({ action: 'getReceiptImage', fileUrl: targetUrl })
        .then(function(res) {
          if (res && res.ok) {
            if (res.isPdf) {
              receiptThumbCache[targetUrl] = 'PDF';
              if (imgEl) imgEl.style.display = 'none';
              if (pdfEl) pdfEl.style.display = 'block';
            } else if (res.dataUrl && imgEl) {
              receiptThumbCache[targetUrl] = res.dataUrl;
              imgEl.src = res.dataUrl;
              imgEl.alt = 'Чек';
            }
          }
        })
        .catch(function() {});
    }
  }
}

function closeReceiptFullModal() {
  const modal = document.getElementById('receiptFullModal');
  if (modal) modal.classList.remove('show');
}

function updateReceiptFactBtnLabel(receiptId) {
  const inp = document.getElementById('rcptFactInp_' + receiptId);
  const btn = document.getElementById('rcptFactBtn_' + receiptId);
  if (!inp || !btn) return;
  const val = parseFloat(String(inp.value || '0').replace(',', '.')) || 0;
  btn.innerText = '💳 Зачислить факт (' + val.toFixed(2) + ' BYN)';
}

function hydrateReceiptThumbnails() {
  const imgs = Array.prototype.slice.call(document.querySelectorAll('img.rcpt-lazy-thumb[data-drive-url]'));
  const queue = [];

  imgs.forEach(function(img) {
    const url = img.getAttribute('data-drive-url');
    if (!url) return;

    if (receiptThumbCache[url]) {
      img.src = receiptThumbCache[url];
      img.style.display = 'block';
      return;
    }

    if (img.dataset.loading !== '1') {
      img.dataset.loading = '1';
      queue.push({ img: img, url: url });
    }
  });

  function loadNext(idx) {
    if (idx >= queue.length) return;
    const item = queue[idx];

    if (receiptThumbCache[item.url]) {
      item.img.src = receiptThumbCache[item.url];
      item.img.style.display = 'block';
      item.img.dataset.loading = '0';
      loadNext(idx + 1);
      return;
    }

    if (typeof callGasJsonp !== 'function') return;
    callGasJsonp({ action: 'getReceiptImage', fileUrl: item.url })
      .then(function(res) {
        item.img.dataset.loading = '0';
        if (res && res.ok && res.dataUrl && res.dataUrl.indexOf('data:image/') === 0) {
          receiptThumbCache[item.url] = res.dataUrl;
          item.img.src = res.dataUrl;
          item.img.style.display = 'block';
        }
      })
      .catch(function() {
        item.img.dataset.loading = '0';
      })
      .finally(function() {
        setTimeout(function() { loadNext(idx + 1); }, 120);
      });
  }

  loadNext(0);
}

function buildReceiptCardHtml(rc, showModerationControls) {
  const isPdf = Boolean(rc.isPdf);
    const cachedSrc = receiptThumbCache[rc.fileUrl] || '';
  const thumbHtml = isPdf
    ? '<div onclick="openReceiptFullModal(\'' + escapeHtmlAdm(rc.fullName + ' • ' + rc.id) + '\', \'\', \'' + escapeHtmlAdm(rc.fileUrl) + '\', true)" ' +
        'style="height:110px; border-radius:14px; background:var(--surface-alt); border:1px dashed var(--border); display:flex; flex-direction:column; align-items:center; justify-content:center; gap:4px; cursor:pointer; margin-bottom:10px;">' +
        '<span style="font-size:28px;">📄</span>' +
        '<span style="font-size:12px; font-weight:700; color:var(--brand);">PDF-чек • Нажмите, чтобы открыть</span>' +
      '</div>'
    : '<div onclick="openReceiptFullModal(\'' + escapeHtmlAdm(rc.fullName + ' • ' + rc.id) + '\', \'' + escapeHtmlAdm(rc.previewUrl) + '\', \'' + escapeHtmlAdm(rc.fileUrl) + '\', false)" ' +
        'style="position:relative; height:145px; border-radius:14px; overflow:hidden; border:1px solid var(--border); background:var(--surface-alt); cursor:pointer; margin-bottom:10px; display:flex; align-items:center; justify-content:center;">' +
        '<span style="font-size:12px; color:var(--text-sec); font-weight:600; pointer-events:none;">🧾 Нажмите, чтобы открыть чек</span>' +
        '<img class="rcpt-lazy-thumb" data-drive-url="' + escapeHtmlAdm(rc.fileUrl) + '" src="' + escapeHtmlAdm(cachedSrc) + '" alt="Чек" ' +
          'style="position:absolute; inset:0; width:100%; height:100%; object-fit:cover; pointer-events:none; display:' + (cachedSrc ? 'block' : 'none') + ';" onerror="this.style.display=\'none\';">' +
        '<div style="position:absolute; bottom:8px; right:8px; background:rgba(0,0,0,0.68); backdrop-filter:blur(8px); color:#fff; font-size:11px; font-weight:700; padding:4px 9px; border-radius:999px; border:1px solid rgba(255,255,255,0.25); z-index:2; pointer-events:none;">🔍 Открыть полностью</div>' +
      '</div>';

  const hasOcrSum = Number(rc.ocrSum) > 0;
  const ocrMatch = hasOcrSum && Math.abs(Number(rc.ocrSum) - Number(rc.declaredSum)) < 0.05;
  const ocrSumText = hasOcrSum
    ? ('<b style="color:' + (ocrMatch ? 'var(--brand)' : 'var(--warn)') + ';">' + Number(rc.ocrSum).toFixed(2) + ' BYN' + (ocrMatch ? ' (совпадает)' : ' (отличается)') + '</b>')
    : '<span style="color:var(--text-sec);">' + escapeHtmlAdm(rc.ocrRaw || 'не распознана') + '</span>';

  const cleanOcrDate = rc.ocrDate ? formatShortReceiptDate(rc.ocrDate, true) : 'не распознана';
  const recipOk = (rc.recipientStatus === 'Подтверждён');
  const dateOk = (rc.dateStatus === 'Актуальна');

  const checksHtml =
    '<div class="badges-row" style="margin-top:8px; margin-bottom:8px;">' +
      '<span class="pill ' + (recipOk ? 'pill-paid' : 'pill-debt') + '">' +
        (recipOk ? '✅ Получатель подтверждён' : '⚠️ Получатель не найден') +
      '</span>' +
      '<span class="pill ' + (dateOk ? 'pill-minsk' : 'pill-wait') + '">' +
        (dateOk ? '✅ Дата актуальна' : '⚠️ Дата: проверить') +
      '</span>' +
    '</div>';

  let controlsHtml = '';
  if (showModerationControls) {
    const defaultFact = Number(rc.declaredSum || 0).toFixed(2);
    const ocrBtnHtml = hasOcrSum
      ? '<button type="button" class="btn-approve" onclick="submitReceiptDecision(\'' + escapeHtmlAdm(rc.id) + '\', \'APPROVE\', ' + Number(rc.ocrSum).toFixed(2) + ')">✅ Зачислить по OCR (' + Number(rc.ocrSum).toFixed(2) + ')</button>'
      : '<button type="button" class="btn-approve" disabled style="opacity:0.45;">✅ По OCR (нет)</button>';

    controlsHtml =
      '<div style="margin-top:8px;">' +
        '<label class="field-label">Фактическая сумма к зачислению (BYN)</label>' +
        '<input type="number" step="0.01" id="rcptFactInp_' + escapeHtmlAdm(rc.id) + '" value="' + defaultFact + '" oninput="updateReceiptFactBtnLabel(\'' + escapeHtmlAdm(rc.id) + '\')" style="margin-bottom:8px;">' +
      '</div>' +
      '<div class="approval-actions" style="margin-top:0; margin-bottom:8px;">' +
        ocrBtnHtml +
        '<button type="button" class="btn-reject" onclick="submitReceiptDecision(\'' + escapeHtmlAdm(rc.id) + '\', \'REJECT\', 0)">❌ Отклонить</button>' +
      '</div>' +
      '<button type="button" id="rcptFactBtn_' + escapeHtmlAdm(rc.id) + '" class="btn-primary" style="padding:11px;" onclick="submitReceiptFactDecision(\'' + escapeHtmlAdm(rc.id) + '\')">' +
        '💳 Зачислить факт (' + defaultFact + ' BYN)' +
      '</button>';
  } else if (rc.status === 'Зачислен') {
    const finalCredited = Number(rc.creditedSum) > 0 ? Number(rc.creditedSum) : Number(rc.declaredSum);
    controlsHtml =
      '<div style="margin-top:8px; padding:8px 11px; border-radius:11px; background:var(--brand-soft); color:var(--brand); font-size:12px; font-weight:800; text-align:center;">' +
        '✅ Зачислено на баланс: +' + finalCredited.toFixed(2) + ' BYN' +
      '</div>';
  } else {
    controlsHtml =
      '<div style="margin-top:8px; padding:8px 11px; border-radius:11px; background:var(--danger-soft); color:var(--danger); font-size:12px; font-weight:800; text-align:center;">' +
        '❌ Чек отклонён' +
      '</div>';
  }

  return '<div class="req-card">' +
    '<div style="margin-bottom:8px;">' +
      '<div style="font-size:14.5px; font-weight:800; line-height:1.3; word-break:break-word;">' + escapeHtmlAdm(rc.fullName) + '</div>' +
      '<div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-top:4px;">' +
        '<span style="font-size:11.5px; color:var(--text-sec);">' + escapeHtmlAdm(rc.login) + '</span>' +
        '<span class="pill pill-status" style="font-size:10.5px;">' + escapeHtmlAdm(formatShortReceiptDate(rc.date, false)) + '</span>' +
      '</div>' +
    '</div>' +
    thumbHtml +
    '<div class="det-line"><span>Сумма заявленная клиентом:</span><b>' + Number(rc.declaredSum).toFixed(2) + ' BYN</b></div>' +
    '<div class="det-line"><span>Сумма по OCR:</span>' + ocrSumText + '</div>' +
    '<div class="det-line"><span>Дата по OCR:</span><b>' + escapeHtmlAdm(cleanOcrDate) + '</b></div>' +
    checksHtml +
    controlsHtml +
  '</div>';
}

function renderGroupedReceiptsTab(mode, list, hintBox, contentBox) {
  const allClients = (appData && appData.admin && Array.isArray(appData.admin.clients)) ? appData.admin.clients : [];
  const cliMap = {};

  list.forEach(function(rc) {
    if (!cliMap[rc.login]) {
      const foundCli = allClients.find(function(c) { return c.login === rc.login; });
      cliMap[rc.login] = {
        login: rc.login,
        fullName: rc.fullName || (foundCli && foundCli.fullName) || rc.login,
        avatarUrl: (foundCli && foundCli.avatarUrl) || '',
        items: [],
        totalSum: 0
      };
    }
    cliMap[rc.login].items.push(rc);
    const val = mode === 'APPROVED'
      ? (Number(rc.creditedSum) > 0 ? Number(rc.creditedSum) : Number(rc.declaredSum))
      : Number(rc.declaredSum);
    cliMap[rc.login].totalSum += val;
  });

  const selectedLogin = selectedReceiptClientByMode[mode];
  if (selectedLogin && cliMap[selectedLogin]) {
    const grp = cliMap[selectedLogin];
    if (hintBox) {
      const icon = mode === 'PENDING' ? '⏳' : (mode === 'APPROVED' ? '✅' : '❌');
      hintBox.innerHTML =
        '<div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">' +
          '<span style="min-width:0; flex:1; word-break:break-word;">' + icon + ' <b>' + escapeHtmlAdm(grp.fullName) + '</b> (' + grp.items.length + ' шт.)</span>' +
          '<button type="button" class="btn-secondary" style="padding:4px 9px; font-size:11px; flex-shrink:0;" onclick="backToReceiptClientGroups(\'' + mode + '\')">← Все клиенты</button>' +
        '</div>';
    }
    contentBox.innerHTML = grp.items.map(function(rc) {
      return buildReceiptCardHtml(rc, mode === 'PENDING');
    }).join('');
        hydrateReceiptThumbnails();
    if (mode === 'PENDING' && typeof restoreGlobalDirtyInputs === 'function') {
      restoreGlobalDirtyInputs();
    }
    return;
  }

  selectedReceiptClientByMode[mode] = null;
  if (hintBox) {
    if (mode === 'PENDING') {
      hintBox.innerHTML = '💡 <b>Ожидают проверки:</b> выберите клиента, чтобы сверить скриншот с OCR и зачислить пополнение.';
    } else if (mode === 'APPROVED') {
      hintBox.innerHTML = '💡 <b>Принятые чеки:</b> нажмите на клиента, чтобы открыть историю всех его зачисленных платежей.';
    } else {
      hintBox.innerHTML = '💡 <b>Отменённые чеки:</b> нажмите на клиента, чтобы посмотреть его отклонённые переводы.';
    }
  }

  const keys = Object.keys(cliMap);
  if (keys.length === 0) {
    const emptyText = mode === 'PENDING'
      ? 'Новых чеков на проверку нет 🎉'
      : (mode === 'APPROVED' ? 'Принятых чеков пока нет' : 'Отменённых чеков нет');
    contentBox.innerHTML = '<div class="card" style="text-align:center; color:var(--text-sec); padding:32px 16px;">' + emptyText + '</div>';
    return;
  }

  const sumColor = mode === 'REJECTED' ? 'var(--danger)' : (mode === 'APPROVED' ? 'var(--brand)' : 'var(--warn)');
  const sumPrefix = mode === 'APPROVED' ? '+' : '';

  contentBox.innerHTML = keys.map(function(login) {
    const g = cliMap[login];
    const initial = escapeHtmlAdm(String(g.fullName || login || 'К').charAt(0).toUpperCase());
    const avHtml = buildAdminClientAvatarHtml(c.avatarUrl, c.fullName || c.login);

    return '<div class="req-card" style="cursor:pointer;" data-login="' + escapeHtmlAdm(login) + '" onclick="openReceiptClientGroup(\'' + mode + '\', this.getAttribute(\'data-login\'))">' +
      '<div style="display:flex; align-items:center; justify-content:space-between; gap:10px;">' +
        '<div style="display:flex; align-items:center; gap:10px; min-width:0; flex:1;">' +
          '<div class="profile-avatar" style="width:40px; height:40px; border-radius:12px; font-size:15px;">' + avHtml + '</div>' +
          '<div style="min-width:0; flex:1;">' +
            '<div style="font-size:14px; font-weight:800; line-height:1.25; word-break:break-word;">' + escapeHtmlAdm(g.fullName) + '</div>' +
            '<div style="font-size:11.5px; color:var(--text-sec); margin-top:2px;">' + escapeHtmlAdm(g.login) + ' • Чеков: <b>' + g.items.length + ' шт.</b></div>' +
          '</div>' +
        '</div>' +
        '<div style="text-align:right; flex-shrink:0;">' +
          '<div style="font-size:13px; font-weight:800; color:' + sumColor + ';">' + sumPrefix + g.totalSum.toFixed(2) + ' BYN</div>' +
          '<div style="font-size:11px; color:var(--text-sec);">Открыть →</div>' +
        '</div>' +
      '</div>' +
    '</div>';
  }).join('');
}

function renderAdminReceipts() {
  ensureAdminReceiptsSection();
  const all = (appData && appData.admin && Array.isArray(appData.admin.receipts)) ? appData.admin.receipts : [];

  const pendingList = all.filter(function(r) { return r.status === 'Ожидает'; });
  const approvedList = all.filter(function(r) { return r.status === 'Зачислен'; });
  const rejectedList = all.filter(function(r) { return r.status === 'Отклонён'; });

  const hubBadge = document.getElementById('hubReceiptsBadge');
  if (hubBadge) {
    hubBadge.innerText = pendingList.length;
    hubBadge.style.display = pendingList.length > 0 ? 'inline-block' : 'none';
  }

  const bPend = document.getElementById('rcptBadge_PENDING');
  const bAppr = document.getElementById('rcptBadge_APPROVED');
  const bRej = document.getElementById('rcptBadge_REJECTED');
  if (bPend) bPend.innerText = pendingList.length;
  if (bAppr) bAppr.innerText = approvedList.length;
  if (bRej) bRej.innerText = rejectedList.length;

  ['PENDING', 'APPROVED', 'REJECTED'].forEach(function(m) {
    const btn = document.getElementById('rcptTabBtn_' + m);
    if (btn) btn.classList.toggle('active', activeReceiptsSubMode === m);
  });

  const hintBox = document.getElementById('rcptModeHintBox');
  const contentBox = document.getElementById('admReceiptsContentBox');
  if (!contentBox) return;

  const targetList = activeReceiptsSubMode === 'PENDING'
    ? pendingList
    : (activeReceiptsSubMode === 'APPROVED' ? approvedList : rejectedList);

  renderGroupedReceiptsTab(activeReceiptsSubMode, targetList, hintBox, contentBox);
}

function submitReceiptFactDecision(receiptId) {
  const inp = document.getElementById('rcptFactInp_' + receiptId);
  const amt = parseFloat(String((inp && inp.value) || '0').replace(',', '.')) || 0;
  if (amt <= 0) {
    showNotice('⚠️ Укажите фактическую сумму больше 0 BYN');
    return;
  }
  submitReceiptDecision(receiptId, 'APPROVE', amt);
}

function submitReceiptDecision(receiptId, decision, amount) {
  haptic('medium');
  if (typeof clearDirtyByPrefix === 'function') clearDirtyByPrefix('rcptFactInp_' + receiptId);
  if (typeof beginOptimisticMutation === 'function') beginOptimisticMutation();

  // Мгновенно перемещаем чек в нужную вкладку и обновляем баланс клиента (Optimistic UI)
  if (appData && appData.admin && Array.isArray(appData.admin.receipts)) {
    appData.admin.receipts.forEach(function(rc) {
      if (rc.id === receiptId) {
        if (decision === 'APPROVE') {
          rc.status = 'Зачислен';
          rc.creditedSum = Number(amount);
          if (Array.isArray(appData.admin.clients)) {
            appData.admin.clients.forEach(function(c) {
              if (c.login === rc.login) {
                c.balance = Number(((Number(c.balance) || 0) + Number(amount)).toFixed(2));
              }
            });
          }
        } else {
          rc.status = 'Отклонён';
        }
      }
    });
    renderAdminReceipts();
  }

  callGasJsonp({
    action: 'adminReceiptDecision',
    receiptId: receiptId,
    decision: decision,
    amount: Number(amount || 0).toFixed(2)
  })
  .then(function(res) {
    const ok = Boolean(res && res.ok);
    if (ok) {
      haptic('success');
      showNotice(decision === 'APPROVE'
        ? ('✅ Зачислено +' + Number(amount).toFixed(2) + ' BYN на баланс клиента!')
        : '❌ Чек отклонён и перенесён в «Отменённые»');
    } else {
      showNotice('❌ ' + (res && res.error ? res.error : 'Ошибка обработки чека'));
      syncData(false);
    }
    if (typeof endOptimisticMutation === 'function') endOptimisticMutation(ok);
  })
  .catch(function() {
    showNotice('❌ Ошибка сети');
    syncData(false);
    if (typeof endOptimisticMutation === 'function') endOptimisticMutation(false);
  });
}
function ensureAdminBatchesManagerSection() {
  if (document.getElementById('tab-adm-batches')) return;
  const admHub = document.getElementById('tab-admin');
  if (!admHub || !admHub.parentNode) return;

  const sec = document.createElement('section');
  sec.id = 'tab-adm-batches';
  sec.className = 'tab';
  sec.innerHTML =
    '<div class="section-head">' +
      '<button type="button" class="btn-secondary" onclick="openAdminSubTab(\'admin\')">← В меню Админа</button>' +
      '<button type="button" class="btn-primary" style="width:auto; padding:8px 13px; font-size:12.5px;" onclick="openCreateBatchModal()">+ Новая партия</button>' +
    '</div>' +
    '<div class="card-title-row" style="margin:6px 4px 10px;">' +
      '<span style="font-size:16px; font-weight:800;">🚚 Управление партиями (Карго)</span>' +
      '<span class="pill pill-minsk" id="admBatchesMgrCount">0</span>' +
    '</div>' +
    '<div id="admBatchesMgrList"></div>';

  admHub.parentNode.insertBefore(sec, admHub.nextSibling);
}

function openCreateBatchModal() {
  haptic('light');
  const batches = (appData && appData.admin && Array.isArray(appData.admin.batches)) ? appData.admin.batches : [];
  const nextNum = batches.length + 1;
  const codeInp = document.getElementById('newBatchCodeInp');
  const rateInp = document.getElementById('newBatchRateInp');
  const extraInp = document.getElementById('newBatchExtraInp');

  if (codeInp) codeInp.value = 'Партия #' + nextNum;
  if (rateInp) rateInp.value = (appData && appData.admin && appData.admin.avgCargoCost) ? Number(appData.admin.avgCargoCost).toFixed(2) : '4.30';
  if (extraInp) extraInp.value = '0';

  const modal = document.getElementById('createBatchModal');
  if (modal) modal.classList.add('show');
}

function closeCreateBatchModal() {
  const modal = document.getElementById('createBatchModal');
  if (modal) modal.classList.remove('show');
}

function submitCreateNewBatch() {
  const code = (document.getElementById('newBatchCodeInp').value || '').trim();
  const rate = parseFloat(String(document.getElementById('newBatchRateInp').value || '4.30').replace(',', '.')) || 4.30;
  const extra = parseFloat(String(document.getElementById('newBatchExtraInp').value || '0').replace(',', '.')) || 0;
  const status = document.getElementById('newBatchStatusInp').value || 'Сбор';

  if (!code) {
    showNotice('⚠️ Введите название или номер партии');
    return;
  }

  haptic('medium');
  closeCreateBatchModal();
  if (typeof beginOptimisticMutation === 'function') beginOptimisticMutation();

  // Мгновенно добавляем карточку новой партии в список (Optimistic UI)
  if (appData && appData.admin) {
    if (!Array.isArray(appData.admin.batches)) appData.admin.batches = [];
    const todayStr = new Date().toLocaleDateString('ru-RU');
    appData.admin.batches.unshift({
      rowIdx: 999,
      code: code,
      date: todayStr,
      estWeight: 0,
      factWeight: 0,
      cargoRateUsd: rate,
      extraUsd: extra,
      status: status
    });
    renderAdminBatchesManager();
  }

  callGasJsonp({
    action: 'adminCreateBatch',
    code: code,
    cargoRateUsd: rate.toFixed(2),
    extraUsd: extra.toFixed(2),
    status: status
  })
  .then(function(res) {
    const ok = Boolean(res && res.ok);
    if (ok) {
      haptic('success');
      showNotice('✅ Партия «' + code + '» создана и открыта для заказов!');
    } else {
      showNotice('❌ ' + (res && res.error ? res.error : 'Не удалось создать партию'));
      syncData(false);
    }
    if (typeof endOptimisticMutation === 'function') endOptimisticMutation(ok);
  })
  .catch(function() {
    showNotice('❌ Ошибка сети при создании партии');
    syncData(false);
    if (typeof endOptimisticMutation === 'function') endOptimisticMutation(false);
  });
}

function renderAdminBatchesManager() {
  ensureAdminBatchesManagerSection();
  const batches = (appData && appData.admin && Array.isArray(appData.admin.batches)) ? appData.admin.batches : [];
  const activeOrders = (appData && appData.admin && Array.isArray(appData.admin.activeOrders)) ? appData.admin.activeOrders : [];

  const hubBadge = document.getElementById('hubBatchesBadge');
  const countBadge = document.getElementById('admBatchesMgrCount');
  if (hubBadge) hubBadge.innerText = batches.length;
  if (countBadge) countBadge.innerText = batches.length;

  const listEl = document.getElementById('admBatchesMgrList');
  if (!listEl) return;

  if (batches.length === 0) {
    listEl.innerHTML = '<div class="card" style="text-align:center; color:var(--text-sec); padding:32px 16px;">' +
      '<div style="font-size:30px; margin-bottom:8px;">🚚</div>' +
      '<div style="font-weight:700; color:var(--text); margin-bottom:6px;">Партий пока нет</div>' +
      '<button type="button" class="btn-primary" onclick="openCreateBatchModal()">+ Создать первую партию</button>' +
    '</div>';
    return;
  }

  listEl.innerHTML = batches.map(function(b) {
    const safeCode = escapeHtmlAdm(b.code);
    const itemsInBatch = activeOrders.filter(function(o) { return o.batchId === b.code; });
   const stagePillCls = b.status === 'Закрыт'
  ? 'pill-status'
  : (b.status === 'В Минске'
    ? 'pill-minsk'
    : (b.status === 'Доставка'
      ? 'pill-transit'
      : (b.status === 'Подготовка к Доставке' ? 'pill-wait' : 'pill-paid')));


    const stageOpts = ['Сбор','Подготовка к Доставке', 'Доставка', 'В Минске', 'Закрыт'].map(function(st) {
      return '<option value="' + st + '"' + (b.status === st ? ' selected' : '') + '>' + st + '</option>';
    }).join('');

    const itemStatusOpts = [
      { val: '', label: '— Не менять статус товаров —' },
      { val: 'Выкуплен', label: '🛍 Выкуплен' },
      { val: 'На складе КНР', label: '📦 На складе КНР' },
      { val: 'Едет в РБ', label: '✈️ Едет в РБ' },
      { val: 'В Минске', label: '🇧🇾 В Минске' },
      { val: 'Выдан', label: '✅ Выдан (в архив)' }
    ].map(function(opt) {
      return '<option value="' + opt.val + '">' + opt.label + '</option>';
    }).join('');

    return '<div class="req-card">' +
      '<div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px; margin-bottom:8px;">' +
        '<div>' +
          '<div style="font-size:16px; font-weight:800;">📦 ' + safeCode + '</div>' +
          '<div style="font-size:11.5px; color:var(--text-sec); margin-top:2px;">Создана: ' + escapeHtmlAdm(b.date || '—') + ' • Позиций: <b>' + itemsInBatch.length + ' шт.</b></div>' +
        '</div>' +
        '<span class="pill ' + stagePillCls + '">' + escapeHtmlAdm(b.status) + '</span>' +
      '</div>' +

      '<div class="grid-3" style="margin-top:8px;">' +
        '<div>' +
          '<label class="field-label">Факт. вес (кг)</label>' +
          '<input type="number" step="0.001" id="batFactW_' + safeCode + '" value="' + Number(b.factWeight || 0) + '" style="margin-bottom:0;">' +
        '</div>' +
        '<div>' +
          '<label class="field-label">Карго ($/кг)</label>' +
          '<input type="number" step="0.01" id="batRate_' + safeCode + '" value="' + Number(b.cargoRateUsd || 4.30).toFixed(2) + '" style="margin-bottom:0;">' +
        '</div>' +
        '<div>' +
          '<label class="field-label">Доп. ($)</label>' +
          '<input type="number" step="0.01" id="batExtra_' + safeCode + '" value="' + Number(b.extraUsd || 0).toFixed(2) + '" style="margin-bottom:0;">' +
        '</div>' +
      '</div>' +

      '<div class="grid-2" style="margin-top:8px;">' +
        '<div>' +
          '<label class="field-label">Этап партии (Карго)</label>' +
          '<select id="batStage_' + safeCode + '" style="margin-bottom:0;">' + stageOpts + '</select>' +
        '</div>' +
        '<div>' +
          '<label class="field-label">Массовый статус товаров</label>' +
          '<select id="batItemsSt_' + safeCode + '" style="margin-bottom:0;">' + itemStatusOpts + '</select>' +
        '</div>' +
      '</div>' +

      '<div class="approval-actions" style="margin-top:10px;">' +
        '<button type="button" class="btn-secondary" style="padding:10px; font-weight:700;" data-code="' + safeCode + '" onclick="saveAdminBatchSettings(this.getAttribute(\'data-code\'))">⚖️ Сохранить вес и тариф</button>' +
        '<button type="button" class="btn-primary" style="padding:10px;" data-code="' + safeCode + '" onclick="applyAdminBatchStatuses(this.getAttribute(\'data-code\'))">🚚 Обновить статусы</button>' +
      '</div>' +
    '</div>';
  }).join('');

  if (typeof restoreGlobalDirtyInputs === 'function') restoreGlobalDirtyInputs();
}

function saveAdminBatchSettings(code) {
  const wInp = document.getElementById('batFactW_' + code);
  const rInp = document.getElementById('batRate_' + code);
  const eInp = document.getElementById('batExtra_' + code);
  const sInp = document.getElementById('batStage_' + code);

  const factW = parseFloat(String((wInp && wInp.value) || '0').replace(',', '.')) || 0;
  const rateUsd = parseFloat(String((rInp && rInp.value) || '4.30').replace(',', '.')) || 4.30;
  const extraUsd = parseFloat(String((eInp && eInp.value) || '0').replace(',', '.')) || 0;
  const stage = sInp ? sInp.value : 'Сбор';

  haptic('medium');
  if (typeof clearDirtyByPrefix === 'function') {
    clearDirtyByPrefix('batFactW_' + code);
    clearDirtyByPrefix('batRate_' + code);
    clearDirtyByPrefix('batExtra_' + code);
  }
  if (typeof beginOptimisticMutation === 'function') beginOptimisticMutation();

  if (appData && appData.admin && Array.isArray(appData.admin.batches)) {
    appData.admin.batches.forEach(function(b) {
      if (b.code === code) {
        b.factWeight = factW;
        b.cargoRateUsd = rateUsd;
        b.extraUsd = extraUsd;
        b.status = stage;
      }
    });
    renderAdminBatchesManager();
  }

  callGasJsonp({
    action: 'adminUpdateBatchSettings',
    code: code,
    factWeight: factW.toFixed(3),
    cargoRateUsd: rateUsd.toFixed(2),
    extraUsd: extraUsd.toFixed(2),
    batchStatus: stage
  })
  .then(function(res) {
    const ok = Boolean(res && res.ok);
    if (ok) {
      haptic('success');
      showNotice('✅ Параметры «' + code + '» сохранены, доставка по позициям пересчитана!');
    } else {
      showNotice('❌ ' + (res && res.error ? res.error : 'Ошибка сохранения'));
      syncData(false);
    }
    if (typeof endOptimisticMutation === 'function') endOptimisticMutation(ok);
  })
  .catch(function() {
    showNotice('❌ Ошибка сети');
    syncData(false);
    if (typeof endOptimisticMutation === 'function') endOptimisticMutation(false);
  });
}

function applyAdminBatchStatuses(code) {
  const stageEl = document.getElementById('batStage_' + code);
  const itemsStEl = document.getElementById('batItemsSt_' + code);
  const batchStage = stageEl ? stageEl.value : '';
  const itemsStatus = itemsStEl ? itemsStEl.value : '';

  if (itemsStatus === 'Выдан' && !confirm('Перевести все позиции партии «' + code + '» в статус «Выдан» и перенести в архив?')) {
    return;
  }

  haptic('medium');
  if (typeof beginOptimisticMutation === 'function') beginOptimisticMutation();

  if (appData && appData.admin) {
    if (Array.isArray(appData.admin.batches) && batchStage) {
      appData.admin.batches.forEach(function(b) {
        if (b.code === code) b.status = batchStage;
      });
    }
    if (Array.isArray(appData.admin.activeOrders) && itemsStatus) {
      if (itemsStatus === 'Выдан') {
        appData.admin.activeOrders = appData.admin.activeOrders.filter(function(o) { return o.batchId !== code; });
      } else {
        appData.admin.activeOrders.forEach(function(o) {
          if (o.batchId === code) o.status = itemsStatus;
        });
      }
    }
    renderAdminBatchesManager();
  }

  callGasJsonp({
    action: 'adminChangeBatchStatus',
    code: code,
    batchStage: batchStage,
    itemsStatus: itemsStatus
  })
  .then(function(res) {
    const ok = Boolean(res && res.ok);
    if (ok) {
      haptic('success');
      showNotice(res.message || ('✅ Статусы партии «' + code + '» обновлены!'));
    } else {
      showNotice('❌ ' + (res && res.error ? res.error : 'Ошибка обновления статусов'));
      syncData(false);
    }
    if (typeof endOptimisticMutation === 'function') endOptimisticMutation(ok);
  })
  .catch(function() {
    showNotice('❌ Ошибка сети');
    syncData(false);
    if (typeof endOptimisticMutation === 'function') endOptimisticMutation(false);
  });
}
