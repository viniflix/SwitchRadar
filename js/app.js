/**
 * SwitchRadar — Comparador Inteligente Switch 2 & 1 (Japão × Brasil)
 * Capas Oficiais 100%, APIs Oficiais Nintendo (BR & JP), Histórico Multi-Plataforma
 * e Calculadora de Câmbio para Cartão Internacional (PTAX Diária) acoplada.
 */
(function () {
  const STORAGE_KEY_USER = 'switch_jp_deals_user_state_v1';
  const STORAGE_KEY_THEME = 'switch_jp_deals_theme_v1';

  const {
    CARD_PRESETS,
    DEFAULT_FEES,
    matchCardPresetId,
    loadFees,
    saveFees,
    loadCachedRate,
    fetchLivePTAX,
    fetchLatestCurrencyPTAX,
    analyzeYenTrend,
    convertJpyToBrl,
    formatBRL,
    formatJPY,
  } = window.CardExchange;

  const {
    getBrPromoInfo,
    computeVerdict,
    saleFreqLabel,
    buildStoreUrls,
    findUpgradeCombo,
    buildBrHistorySeries,
    buildDecisionInsights,
  } = window.DealIntelligence;

  const FLAG_JP = `<svg class="flag-icon" viewBox="0 0 24 24" aria-label="Japão"><rect width="24" height="24" fill="#ffffff"/><circle cx="12" cy="12" r="5.5" fill="#bc002d"/></svg>`;
  const FLAG_BR = `<svg class="flag-icon" viewBox="0 0 24 24" aria-label="Brasil"><rect width="24" height="24" fill="#009c3b"/><polygon points="12,3.5 21.5,12 12,20.5 2.5,12" fill="#ffdf00"/><circle cx="12" cy="12" r="4.2" fill="#002776"/></svg>`;
  const ICON_PROMO = `<span class="flag-icon" style="display:inline-flex;align-items:center;justify-content:center;background:rgba(79,200,192,0.18);color:#4fc8c0;font-size:11px;">📉</span>`;
  const ICON_NUUVEM = `<span class="flag-icon" style="display:inline-flex;align-items:center;justify-content:center;background:rgba(56,189,248,0.18);color:#38bdf8;font-size:10.5px;font-weight:800;">N</span>`;
  const ICON_ENEBA = `<span class="flag-icon" style="display:inline-flex;align-items:center;justify-content:center;background:rgba(168,85,247,0.22);color:#c084fc;font-size:10.5px;font-weight:800;">E</span>`;

  const state = {
    rate: loadCachedRate(),
    fees: loadFees(),
    user: loadUserState(),
    section: 'games',
    preset: 'popular',
    detailGameId: null,
    chartCurrency: 'BRL',
    showSpotlight: true,
    page: 1,
    pageSize: 25,
    compareIds: [],
    filters: {
      search: '',
      sort: 'rank',
      verdict: 'all',
      platform: 'all',
      language: 'all',
      genre: 'all',
      franchise: 'all',
      maxBudgetBrl: 420,
      liveSaleOnly: false,
      amazonOnly: false,
      worthItOnly: false,
      hasDlcOnly: false,
      hideOwned: false,
    },
  };

  function defaultUserState() {
    return {
      ownedGames: {},
      ownedDlcs: {},
      wishlist: {},
      customHistory: {},
      overridePriceJpy: {},
      overridePriceBr: {},
      overrideBrLow: {},
      altStorePrices: {},
      customGames: [],
      notes: {},
    };
  }

  function loadUserState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_USER);
      if (raw) return { ...defaultUserState(), ...JSON.parse(raw) };
    } catch (_) {}
    return defaultUserState();
  }

  function saveUserState() {
    try {
      localStorage.setItem(STORAGE_KEY_USER, JSON.stringify(state.user));
    } catch (_) {}
  }

  function escapeHtml(str) {
    if (str == null) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function showToast(msg) {
    const container = document.getElementById('toast-container');
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = msg;
    container.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transition = 'opacity 0.2s ease';
      setTimeout(() => el.remove(), 220);
    }, 2600);
  }

  // ---------- Dados Calculados ----------
  function getRawCatalog() {
    return [...(state.user.customGames || []), ...window.CATALOG_GAMES];
  }

  function getEffectiveJpy(game) {
    const ov = state.user.overridePriceJpy[game.id];
    return typeof ov === 'number' && ov > 0 ? ov : game.priceJpy;
  }

  function getEffectiveBr(game) {
    const ov = state.user.overridePriceBr[game.id];
    return typeof ov === 'number' && ov > 0 ? ov : game.priceBr;
  }

  function getMergedHistory(game) {
    const base = (game.priceHistory || []).map((p, idx) => ({
      id: `base-${idx}`,
      date: p.date,
      jpy: p.jpy,
      note: p.note || 'Curadoria',
      isCustom: false,
    }));
    const custom = (state.user.customHistory[game.id] || []).map((p) => ({
      ...p,
      isCustom: true,
    }));
    return [...base, ...custom].sort((a, b) => a.date.localeCompare(b.date));
  }

  function isAmazonVerticalArt(url) {
    return Boolean(url && url.includes('ssl-images-amazon.com'));
  }

  function getLiveEntry(gameId) {
    return (window.LIVE_PRICES && window.LIVE_PRICES.items && window.LIVE_PRICES.items[gameId]) || null;
  }

  function formatShortEndDate(isoStr) {
    if (!isoStr) return '';
    try {
      const d = new Date(isoStr);
      return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
    } catch (_) {
      return '';
    }
  }

  function computeGame(game) {
    const live = getLiveEntry(game.id);
    const isAmazonDirect = game.sourceType !== 'eshop_jp';

    // Preço JP: respeita override manual; senão pega o menor entre Amazon JP e promoção ao vivo na eShop JP!
    const manualJpy = state.user.overridePriceJpy[game.id];
    const baseJpy = typeof manualJpy === 'number' && manualJpy > 0 ? manualJpy : game.priceJpy;
    const jpLiveCurrent = live && live.jpCurrent > 0 ? live.jpCurrent : null;
    const jpOnSaleLive = Boolean(live && live.jpOnSale);
    const jpy =
      typeof manualJpy === 'number' && manualJpy > 0
        ? manualJpy
        : !isAmazonDirect && jpLiveCurrent
        ? jpLiveCurrent
        : jpLiveCurrent && jpLiveCurrent < baseJpy
        ? jpLiveCurrent
        : baseJpy;

    // Preço BR: usa preço ao vivo sincronizado da API oficial da Nintendo BR (incluindo promoção ativa!)
    const manualBr = state.user.overridePriceBr[game.id];
    const brReg = live && live.brReg > 0 ? live.brReg : game.priceBr;
    const brLiveCurrent = live && live.brCurrent > 0 ? live.brCurrent : brReg;
    const brPrice = typeof manualBr === 'number' && manualBr > 0 ? manualBr : brLiveCurrent;
    const brOnSaleLive = Boolean(live && live.brOnSale && !(typeof manualBr === 'number' && manualBr > 0));
    const brDiscountPctLive = brOnSaleLive ? live.brDiscountPct : 0;
    const brSaleEndsFmt = brOnSaleLive ? formatShortEndDate(live.brSaleEnds) : '';
    const jpSaleEndsFmt = jpOnSaleLive ? formatShortEndDate(live.jpSaleEnds) : '';

    const conv = convertJpyToBrl(jpy, state.rate.ptax, state.fees);
    const brl = conv.totalBrl;
    const savingsBrl = brPrice - brl;
    const savingsPct = brPrice > 0 ? (savingsBrl / brPrice) * 100 : 0;

    const basePromo = getBrPromoInfo(game, brReg);
    const customLow = state.user.overrideBrLow[game.id];
    const observedLow = live && live.brLowestObserved > 0 ? live.brLowestObserved : null;
    const candidatesLow = [
      typeof customLow === 'number' && customLow > 0 ? customLow : null,
      typeof game.brLowest === 'number' && game.brLowest > 0 ? game.brLowest : null,
      observedLow,
      basePromo.brLowest,
      brPrice,
    ].filter((v) => v != null && v > 0);
    const brLowest = Math.min(...candidatesLow);

    const saleFreq = game.saleFreq || basePromo.saleFreq;
    const brLowestNote = brOnSaleLive
      ? `EM PROMOÇÃO ATIVA AGORA na eShop BR (-${brDiscountPctLive}%${brSaleEndsFmt ? ` até ${brSaleEndsFmt}` : ''})!`
      : basePromo.brLowestNote;
    const savingsVsLow = brLowest - brl;
    const verdict = computeVerdict(brl, brPrice, brLowest, saleFreq);

    const alt = state.user.altStorePrices[game.id] || {};
    const enebaFeePct = typeof alt.enebaFeePct === 'number' ? alt.enebaFeePct : 9;
    const enebaFinal =
      typeof alt.enebaRaw === 'number' && alt.enebaRaw > 0
        ? alt.enebaRaw * (1 + enebaFeePct / 100)
        : null;
    const nuuvemPrice = typeof alt.nuuvem === 'number' && alt.nuuvem > 0 ? alt.nuuvem : null;

    const dlcsComputed = (game.dlcs || []).map((dlc) => {
      const dConv = convertJpyToBrl(dlc.priceJpy, state.rate.ptax, state.fees);
      const dSav = dlc.priceBr - dConv.totalBrl;
      const dPct = dlc.priceBr > 0 ? (dSav / dlc.priceBr) * 100 : 0;
      return {
        ...dlc,
        conv: dConv,
        brl: dConv.totalBrl,
        savingsBrl: dSav,
        savingsPct: dPct,
        isOwned: !!state.user.ownedDlcs[dlc.id],
      };
    });

    // Mescla histórico sincronizado da Nintendo API no histórico multi-plataforma
    const mergedJpHist = getMergedHistory(game);
    if (live && Array.isArray(live.jpHistory)) {
      for (const lp of live.jpHistory) {
        if (!mergedJpHist.some((h) => h.date === lp.date && h.jpy === lp.price)) {
          mergedJpHist.push({ id: `live-jp-${lp.date}`, date: lp.date, jpy: lp.price, note: lp.note, isCustom: false });
        }
      }
      mergedJpHist.sort((a, b) => a.date.localeCompare(b.date));
    }

    const brHistory = buildBrHistorySeries(game, brReg, brLowest, saleFreq);
    if (live && Array.isArray(live.brHistory) && live.brHistory.length) {
      for (const bp of live.brHistory) {
        const existingIdx = brHistory.findIndex((x) => x.date === bp.date);
        if (existingIdx >= 0) brHistory[existingIdx] = { date: bp.date, brl: bp.price, note: bp.note };
        else brHistory.push({ date: bp.date, brl: bp.price, note: bp.note });
      }
      brHistory.sort((a, b) => a.date.localeCompare(b.date));
    }

    const computed = {
      ...game,
      isAmazonDirect,
      effectiveJpy: jpy,
      effectiveBr: brPrice,
      brReg,
      brOnSaleLive,
      brDiscountPctLive,
      brSaleEndsFmt,
      jpOnSaleLive,
      jpDiscountPctLive: jpOnSaleLive ? live.jpDiscountPct : 0,
      jpSaleEndsFmt,
      conv,
      brl,
      savingsBrl,
      savingsPct,
      brLowest,
      saleFreq,
      brLowestNote,
      savingsVsLow,
      verdict,
      alt: {
        enebaRaw: alt.enebaRaw || null,
        enebaFeePct,
        enebaFinal,
        nuuvemPrice,
      },
      storeUrls: buildStoreUrls(game),
      isOwned: !!state.user.ownedGames[game.id],
      isWish: !!state.user.wishlist[game.id],
      isCompared: state.compareIds.includes(game.id),
      dlcsComputed,
      history: mergedJpHist,
      brHistory,
    };

    computed.insights = buildDecisionInsights(computed, analyzeYenTrend(state.rate));
    return computed;
  }

  function getAllGames() {
    return getRawCatalog().map(computeGame);
  }

  // ---------- Visual Helpers ----------
  function renderDiscountBadge(savingsPct, savingsBrl) {
    if (savingsBrl < 0) return `<span class="discount discount--muted">BR mais barato</span>`;
    const pct = Math.round(savingsPct);
    if (pct >= 28) return `<span class="discount discount--error">-${pct}% 🔥</span>`;
    if (pct >= 18) return `<span class="discount discount--warning">-${pct}%</span>`;
    if (pct >= 1) return `<span class="discount discount--info">-${pct}%</span>`;
    return `<span class="discount discount--muted">Mesmo preço</span>`;
  }

  function langMetaHtml(lang) {
    if (lang === 'pt-br') return `<span class="meta-lang-pt">🇧🇷 PT-BR</span>`;
    if (lang === 'en') return `<span class="meta-lang-en">🇺🇸 Inglês</span>`;
    return `<span class="meta-lang-jp">🇯🇵 Apenas JP</span>`;
  }

  function platformText(p) {
    if (p === 'switch2') return 'Switch 2';
    if (p === 'switch2_edition') return 'Switch 2 Ed.';
    return 'Switch 1';
  }

  function renderCoverImg(game, extraClass = '') {
    const cls = `${isAmazonVerticalArt(game.image) ? 'is-vertical-box' : ''} ${extraClass}`.trim();
    if (game.image) {
      return `<img class="${cls}" src="${escapeHtml(game.image)}" alt="${escapeHtml(game.title)}" loading="lazy" />`;
    }
    return `<div style="display:flex;align-items:center;justify-content:center;width:100%;height:100%;font-size:26px;">🎮</div>`;
  }

  // ---------- Header, Sparkline & Market Pulse ----------
  function buildYenSparkline(series) {
    if (!series || series.length < 2) return '';
    const W = 150, H = 36, pad = 3;
    const vals = series.map((s) => s.ptax);
    const min = Math.min(...vals);
    const max = Math.max(...vals);
    const range = Math.max(max - min, 0.0001);
    const pts = series
      .map((s, i) => {
        const x = pad + (i / (series.length - 1)) * (W - pad * 2);
        const y = pad + (1 - (s.ptax - min) / range) * (H - pad * 2);
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
    const last = series[series.length - 1];
    const lastY = pad + (1 - (last.ptax - min) / range) * (H - pad * 2);
    return `
      <svg class="yen-sparkline" viewBox="0 0 ${W} ${H}" role="img" aria-label="Tendência PTAX JPY 30 dias">
        <polyline fill="none" stroke="#4fc8c0" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" points="${pts}" />
        <circle cx="${W - pad}" cy="${lastY.toFixed(1)}" r="3.2" fill="#f78018" />
      </svg>
    `;
  }

  function renderHeaderRate() {
    const dot = document.getElementById('rate-status-dot');
    const lbl = document.getElementById('header-rate-label');
    const summary = document.getElementById('ptax-summary-text');
    const trendBox = document.getElementById('yen-trend-box');

    const r = state.rate;
    const per1000 = convertJpyToBrl(1000, r.ptax, state.fees);
    dot.className = 'status-dot ' + (r.source === 'live' ? 'live' : r.error ? 'error' : '');
    lbl.textContent = `¥1.000 ≈ ${formatBRL(per1000.totalBrl)}`;

    const src = r.source === 'live' ? 'Ao vivo (BCB)' : r.source === 'cache' ? 'Cache local' : 'Ref. 23/12';
    summary.innerHTML =
      `PTAX Venda JPY: <strong>R$ ${r.ptax.toFixed(4).replace('.', ',')}</strong> (${r.ptaxDate} • ${src})<br>` +
      `<span class="muted-small">Spread ${state.fees.spreadPct}% + IOF ${state.fees.iofPct}% → ¥1.000 = <strong>${formatBRL(per1000.totalBrl)}</strong></span>`;

    const trend = analyzeYenTrend(r);
    const deltaSign = trend.deltaPct >= 0 ? '+' : '';
    trendBox.innerHTML = `
      <div class="yen-trend-meta">
        <span class="yen-mood--${trend.mood}">${escapeHtml(trend.label)}</span>
        <span class="muted-small" style="margin:0;">
          30d: mín <strong>${trend.min.toFixed(4).replace('.', ',')}</strong> · máx <strong>${trend.max.toFixed(4).replace('.', ',')}</strong> (${deltaSign}${trend.deltaPct.toFixed(1)}%)
        </span>
      </div>
      ${buildYenSparkline(trend.series)}
    `;
    updateQuickCalc();
  }

  function renderMarketPulse(allGames) {
    const bar = document.getElementById('market-pulse-bar');
    if (state.section !== 'games') {
      bar.classList.add('hidden');
      return;
    }
    bar.classList.remove('hidden');
    const trend = analyzeYenTrend(state.rate);
    const cJp = allGames.filter((g) => g.verdict.code === 'buy_jp').length;
    const cWait = allGames.filter((g) => g.verdict.code === 'wait_br').length;
    const cBr = allGames.filter((g) => g.verdict.code === 'buy_br').length;
    const cSales = allGames.filter((g) => g.brOnSaleLive || g.jpOnSaleLive).length;
    const sign = trend.deltaPct >= 0 ? '+' : '';
    const syncDate = window.LIVE_PRICES?.updatedAt
      ? new Date(window.LIVE_PRICES.updatedAt).toLocaleDateString('pt-BR') + ' ' + new Date(window.LIVE_PRICES.updatedAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
      : '';

    bar.innerHTML = `
      <div class="pulse-left">
        <span class="yen-mood--${trend.mood}">💱 ${escapeHtml(trend.label)}</span>
        <span class="muted-small" style="margin:0;">(${sign}${trend.deltaPct.toFixed(1)}% em 30d)${syncDate ? ` • 🔄 Nintendo API: ${syncDate}` : ''}</span>
      </div>
      <div class="pulse-stats">
        <button class="pulse-stat-btn pulse-stat--sale js-pulse-sales">🏷️ ${cSales} Em Promo Agora</button>
        <button class="pulse-stat-btn pulse-stat--jp js-pulse-verdict" data-verdict="buy_jp">🟢 ${cJp} Comprar JP</button>
        <button class="pulse-stat-btn pulse-stat--wait js-pulse-verdict" data-verdict="wait_br">🟡 ${cWait} Esperar BR</button>
        <button class="pulse-stat-btn pulse-stat--br js-pulse-verdict" data-verdict="buy_br">🔴 ${cBr} Melhor BR</button>
      </div>
    `;
  }

  function renderSpotlight(allGames) {
    const sec = document.getElementById('spotlight-section');
    const grid = document.getElementById('spotlight-grid');
    const toggleBtn = document.getElementById('btn-toggle-spotlight');

    // Mostra vitrine apenas na home "Jogos" sem busca ativa
    if (state.section !== 'games' || state.filters.search.trim() !== '') {
      sec.classList.add('hidden');
      return;
    }
    sec.classList.remove('hidden');
    toggleBtn.textContent = state.showSpotlight ? 'Ocultar destaques' : 'Mostrar destaques 🔥';
    grid.classList.toggle('hidden', !state.showSpotlight);
    if (!state.showSpotlight) return;

    // Seleciona top 4 ofertas imperdíveis (não compradas, veredito Comprar no JP, não JP-only, franquias variadas)
    const ranked = allGames
      .filter((g) => !g.isOwned && g.verdict.code === 'buy_jp' && g.language !== 'jp-only')
      .sort((a, b) => b.insights.dealScore - a.insights.dealScore || b.savingsBrl - a.savingsBrl);

    const picks = [];
    const seenFranchises = new Set();
    for (const g of ranked) {
      if (picks.length >= 4) break;
      if (seenFranchises.has(g.franchise) && ranked.length > 8) continue;
      seenFranchises.add(g.franchise);
      picks.push(g);
    }

    grid.innerHTML = picks
      .map(
        (g) => `
          <article class="spot-card" data-open-game="${g.id}">
            <div class="spot-cover-wrap">
              ${renderCoverImg(g)}
              <span class="spot-badge-tl">${platformText(g.platform)}</span>
              <span class="spot-badge-tr">${renderDiscountBadge(g.savingsPct, g.savingsBrl)}</span>
            </div>
            <div class="spot-body">
              <div class="spot-title">${escapeHtml(g.title)}</div>
              <div class="spot-prices">
                <span class="spot-price-now">${formatBRL(g.brl)}</span>
                <span class="spot-price-old">${formatBRL(g.effectiveBr)}</span>
              </div>
              <div class="spot-save-line">✓ Economize ${formatBRL(g.savingsBrl)} (${formatJPY(g.effectiveJpy)})</div>
            </div>
          </article>
        `
      )
      .join('');
  }

  function updateQuickCalc() {
    const val = parseFloat(document.getElementById('quick-jpy').value);
    const out = document.getElementById('quick-brl-result');
    const sub = document.getElementById('quick-breakdown-result');
    if (isNaN(val) || val <= 0) {
      out.textContent = 'R$ —';
      sub.textContent = 'Digite um valor em ¥';
      return;
    }
    const c = convertJpyToBrl(val, state.rate.ptax, state.fees);
    out.textContent = formatBRL(c.totalBrl);
    sub.textContent = `Base ${formatBRL(c.baseBrl)} + Spread ${formatBRL(c.spreadBrl)} + IOF ${formatBRL(c.iofBrl)}`;
  }

  async function refreshLiveRate(silent = false) {
    const btn = document.getElementById('btn-refresh-rate');
    if (btn) btn.disabled = true;
    state.rate = await fetchLivePTAX('JPY');
    if (btn) btn.disabled = false;
    renderApp();
    if (!silent) {
      showToast(
        state.rate.source === 'live'
          ? `PTAX JPY atualizada (${state.rate.series30d.length} dias do Banco Central)!`
          : 'Usando última PTAX salva em cache.'
      );
    }
  }

  function updateNavBadges(allGames) {
    const ownedCount =
      allGames.filter((g) => g.isOwned).length + Object.keys(state.user.ownedDlcs).length;
    const wishCount = allGames.filter((g) => g.isWish && !g.isOwned).length;
    document.getElementById('nav-owned-count').textContent = ownedCount;
    document.getElementById('nav-wish-count').textContent = wishCount;
    document.getElementById('nav-passes-count').textContent = window.STANDALONE_PASSES.length;
  }

  // ---------- Filtros, Busca Inteligente & Ordenação ----------
  function populateFilterOptions() {
    const raw = getRawCatalog();
    const gSel = document.getElementById('filter-genre');
    const prevG = gSel.value;
    gSel.innerHTML = '<option value="all">Todos</option>';
    [...new Set(raw.map((g) => g.genre))]
      .sort((a, b) => a.localeCompare(b, 'pt-BR'))
      .forEach((g) => {
        const o = document.createElement('option');
        o.value = g;
        o.textContent = g;
        gSel.appendChild(o);
      });
    gSel.value = prevG || 'all';

    const fSel = document.getElementById('filter-franchise');
    const prevF = fSel.value;
    fSel.innerHTML = '<option value="all">Todas</option>';
    const counts = {};
    raw.forEach((g) => { counts[g.franchise] = (counts[g.franchise] || 0) + 1; });
    Object.keys(counts)
      .sort((a, b) => counts[b] - counts[a] || a.localeCompare(b, 'pt-BR'))
      .forEach((fr) => {
        const o = document.createElement('option');
        o.value = fr;
        o.textContent = `${fr} (${counts[fr]})`;
        fSel.appendChild(o);
      });
    fSel.value = prevF || 'all';
  }

  function applyPreset(preset) {
    state.section = 'games';
    state.detailGameId = null;
    state.preset = preset;
    state.page = 1;

    state.filters.verdict = 'all';
    state.filters.platform = 'all';
    state.filters.language = 'all';
    state.filters.franchise = 'all';
    state.filters.maxBudgetBrl = 420;
    state.filters.liveSaleOnly = false;
    state.filters.amazonOnly = false;
    state.filters.hasDlcOnly = false;
    state.filters.worthItOnly = false;

    if (preset === 'popular') {
      state.filters.sort = 'rank';
    } else if (preset === 'live_sales') {
      state.filters.liveSaleOnly = true;
      state.filters.sort = 'price_asc';
    } else if (preset === 'buy_jp') {
      state.filters.verdict = 'buy_jp';
      state.filters.sort = 'deal_score';
    } else if (preset === 'under_200') {
      state.filters.maxBudgetBrl = 200;
      state.filters.sort = 'deal_score';
    } else if (preset === 'ptbr') {
      state.filters.language = 'pt-br';
      state.filters.sort = 'deal_score';
    } else if (preset === 'pokemon') {
      state.filters.franchise = 'Pokémon';
      state.filters.sort = 'savings_brl';
    } else if (preset === 'mario') {
      state.filters.franchise = 'Super Mario';
      state.filters.sort = 'savings_brl';
    } else if (preset === 'zelda') {
      state.filters.franchise = 'The Legend of Zelda';
      state.filters.sort = 'savings_brl';
    } else if (preset === 'switch2') {
      state.filters.platform = 'switch2';
      state.filters.sort = 'rank';
    } else if (preset === 'with_dlcs') {
      state.filters.hasDlcOnly = true;
      state.filters.sort = 'savings_brl';
    }

    syncFilterInputs();
    renderApp();
  }

  function syncFilterInputs() {
    const f = state.filters;
    document.getElementById('sort-select').value = f.sort;
    document.getElementById('filter-verdict').value = f.verdict;
    document.getElementById('filter-platform').value = f.platform;
    document.getElementById('filter-language').value = f.language;
    document.getElementById('filter-genre').value = f.genre;
    document.getElementById('filter-franchise').value = f.franchise;
    document.getElementById('filter-budget').value = f.maxBudgetBrl;
    document.getElementById('budget-label').textContent =
      f.maxBudgetBrl >= 420 ? 'Sem limite' : `Até ${formatBRL(f.maxBudgetBrl)}`;
    document.getElementById('chk-live-sale').checked = f.liveSaleOnly;
    document.getElementById('chk-amazon-only').checked = f.amazonOnly;
    document.getElementById('chk-worth-it').checked = f.worthItOnly;
    document.getElementById('chk-has-dlc').checked = f.hasDlcOnly;
    document.getElementById('chk-hide-owned').checked = f.hideOwned;
    document.getElementById('search-input').value = f.search;
    document.getElementById('btn-clear-search').classList.toggle('hidden', !f.search);
  }

  function hasExtraFilters() {
    const f = state.filters;
    return (
      f.verdict !== 'all' ||
      f.platform !== 'all' ||
      f.language !== 'all' ||
      f.genre !== 'all' ||
      f.franchise !== 'all' ||
      f.maxBudgetBrl < 420 ||
      f.liveSaleOnly ||
      f.amazonOnly ||
      f.worthItOnly ||
      f.hasDlcOnly ||
      f.hideOwned ||
      f.search.trim() !== ''
    );
  }

  function getFilteredGames(allGames) {
    const f = state.filters;
    const rawQ = f.search.trim().toLowerCase();

    // Suporte a busca inteligente de preço: "< 200", "ate 250", "até 180"
    let smartMaxPrice = null;
    let textQ = rawQ;
    const priceMatch = rawQ.match(/(?:<|<=|ate|até)\s*r?\$?\s*(\d+)/i);
    if (priceMatch) {
      smartMaxPrice = parseFloat(priceMatch[1]);
      textQ = rawQ.replace(priceMatch[0], '').trim();
    }

    let list = allGames.filter((g) => {
      if (state.section === 'owned' && !g.isOwned) return false;
      if (state.section === 'wishlist' && !(g.isWish && !g.isOwned)) return false;

      if (smartMaxPrice != null && g.brl > smartMaxPrice) return false;

      if (textQ) {
        const dlcStr = g.dlcsComputed.map((d) => `${d.title} ${d.id}`).join(' ');
        const langStr = g.language === 'pt-br' ? 'pt-br portugues' : g.language === 'en' ? 'ingles english' : 'japones jp';
        const hay = `${g.title} ${g.jpTitle} ${g.franchise} ${g.publisher} ${g.genre} ${g.id} ${langStr} ${dlcStr}`.toLowerCase();
        if (!hay.includes(textQ)) return false;
      }

      if (f.verdict !== 'all' && g.verdict.code !== f.verdict) return false;

      if (f.platform !== 'all') {
        if (f.platform === 'switch2' && g.platform !== 'switch2' && g.platform !== 'switch2_edition') {
          return false;
        } else if (f.platform !== 'switch2' && g.platform !== f.platform) {
          return false;
        }
      }

      if (f.language === 'playable') {
        if (g.language === 'jp-only') return false;
      } else if (f.language !== 'all' && g.language !== f.language) {
        return false;
      }

      if (f.genre !== 'all' && g.genre !== f.genre) return false;
      if (f.franchise !== 'all' && g.franchise !== f.franchise) return false;
      if (f.maxBudgetBrl < 420 && g.brl > f.maxBudgetBrl) return false;
      if (f.liveSaleOnly && !(g.brOnSaleLive || g.jpOnSaleLive)) return false;
      if (f.amazonOnly && !g.isAmazonDirect) return false;
      if (f.worthItOnly && g.savingsPct < 15) return false;
      if (f.hasDlcOnly && g.dlcsComputed.length === 0) return false;
      if (f.hideOwned && g.isOwned && state.section !== 'owned') return false;

      return true;
    });

    list.sort((a, b) => {
      switch (f.sort) {
        case 'deal_score':
          return b.insights.dealScore - a.insights.dealScore || b.savingsBrl - a.savingsBrl;
        case 'savings_brl':
          return b.savingsBrl - a.savingsBrl;
        case 'savings_vs_low':
          return b.savingsVsLow - a.savingsVsLow;
        case 'savings_pct':
          return b.savingsPct - a.savingsPct;
        case 'price_asc':
          return a.brl - b.brl;
        case 'price_desc':
          return b.brl - a.brl;
        case 'rating':
          return (b.rating || 0) - (a.rating || 0) || (b.reviews || 0) - (a.reviews || 0);
        case 'alpha':
          return a.title.localeCompare(b.title, 'pt-BR');
        case 'rank':
        default:
          return (a.rankJp || 999) - (b.rankJp || 999);
      }
    });

    return list;
  }

  // ---------- Renderização Lista Principal (3-Zonas Limpas) ----------
  function renderGamesListView(allGames) {
    const titleEl = document.getElementById('page-title');
    const subEl = document.getElementById('page-subtitle');
    const pillEl = document.getElementById('collection-summary-pill');
    const auditEl = document.getElementById('wishlist-audit-banner');
    const controlsBar = document.getElementById('list-controls-bar');
    const listWell = document.getElementById('games-list-well');
    const listEl = document.getElementById('games-list');
    const emptyEl = document.getElementById('empty-state');
    const pagEl = document.getElementById('pagination');

    renderMarketPulse(allGames);
    renderSpotlight(allGames);

    auditEl.classList.add('hidden');
    auditEl.innerHTML = '';

    if (state.section === 'passes') {
      pagEl.classList.add('hidden');
      controlsBar.classList.add('hidden');
      titleEl.textContent = 'Passes de Upgrade (Switch 1 → Switch 2) & Expansões Avulsas';
      subEl.textContent = 'Códigos online da Amazon JP para quem já tem o jogo base de Switch 1 ou mídia física.';
      pillEl.classList.add('hidden');
      emptyEl.classList.add('hidden');
      listWell.classList.remove('hidden');
      document.getElementById('results-counter').textContent = `EXIBINDO ${window.STANDALONE_PASSES.length} PASSES AVULSOS`;
      renderStandalonePassesList(listEl);
      return;
    }

    controlsBar.classList.remove('hidden');
    const filtered = getFilteredGames(allGames);

    if (state.section === 'owned') {
      titleEl.textContent = 'Meus Jogos Já Comprados';
      subEl.textContent = 'Controle quanto você investiu e quanto economizou em relação à eShop Brasil.';
      const ownedGames = allGames.filter((g) => g.isOwned);
      let spent = 0, saved = 0, dlcCount = 0;
      ownedGames.forEach((g) => { spent += g.brl; saved += g.savingsBrl; });
      allGames.forEach((g) => g.dlcsComputed.forEach((d) => {
        if (d.isOwned) { dlcCount++; spent += d.brl; saved += d.savingsBrl; }
      }));
      window.STANDALONE_PASSES.forEach((p) => {
        if (state.user.ownedDlcs[p.id]) {
          dlcCount++;
          const c = convertJpyToBrl(p.priceJpy, state.rate.ptax, state.fees);
          spent += c.totalBrl;
          saved += p.priceBr - c.totalBrl;
        }
      });
      pillEl.classList.remove('hidden');
      pillEl.innerHTML = `<strong>${ownedGames.length} jogos${dlcCount ? ` + ${dlcCount} DLCs` : ''}</strong> • Total: <strong>${formatBRL(spent)}</strong> • Economia: <strong style="color:var(--color-success)">${formatBRL(saved)}</strong>`;
    } else if (state.section === 'wishlist') {
      titleEl.textContent = 'Minha Wishlist (Planejador de Compra)';
      subEl.textContent = 'Simulação na fatura do cartão internacional + auditoria automática contra o histórico de promoções no Brasil.';
      const wish = allGames.filter((g) => g.isWish && !g.isOwned);
      const totJpy = wish.reduce((s, g) => s + g.effectiveJpy, 0);
      const totBrl = wish.reduce((s, g) => s + g.brl, 0);
      const totSav = wish.reduce((s, g) => s + g.savingsBrl, 0);
      pillEl.classList.remove('hidden');
      pillEl.innerHTML = `<strong>${wish.length} jogos</strong> • Fatura Cartão: <strong>${formatJPY(totJpy)} (${formatBRL(totBrl)})</strong> • Economia: <strong style="color:var(--color-success)">${formatBRL(totSav)}</strong>`;

      const risky = wish.filter((g) => g.verdict.code !== 'buy_jp');
      if (risky.length > 0) {
        const extraSaveWait = risky.reduce((s, g) => s + Math.max(0, g.brl - g.brLowest), 0);
        auditEl.classList.remove('hidden');
        auditEl.innerHTML = `
          <aside class="as-banner as-banner--warning">
            <span>💡</span>
            <div>
              <strong>Auditoria Inteligente da Wishlist:</strong> ${risky.length} ${risky.length === 1 ? 'jogo da sua lista costuma' : 'jogos da sua lista costumam'} sair mais barato em promoções na eShop Brasil (<strong>${risky.map((r) => escapeHtml(r.title)).join(', ')}</strong>). Esperar promo BR neles pode economizar até <strong>${formatBRL(extraSaveWait)}</strong> extras!
            </div>
          </aside>
        `;
      }
    } else {
      titleEl.textContent = 'Catálogo de Códigos Online (Amazon JP × Brasil)';
      subEl.textContent = 'Clique em qualquer jogo para ver o gráfico multi-plataforma, análise de câmbio e comparativo com eShop BR, Nuuvem e Eneba.';
      pillEl.classList.add('hidden');
    }

    const extraActive = hasExtraFilters();
    document.getElementById('active-filter-dot').classList.toggle('hidden', !extraActive);
    document.getElementById('btn-clear-filters').classList.toggle('hidden', !extraActive);

    if (filtered.length === 0) {
      document.getElementById('results-counter').textContent = `EXIBINDO 0 DE ${allGames.length} JOGOS`;
      listWell.classList.add('hidden');
      pagEl.classList.add('hidden');
      emptyEl.classList.remove('hidden');
      document.getElementById('empty-title').textContent =
        state.section === 'owned'
          ? 'Você ainda não marcou nenhum jogo como Já Comprado'
          : state.section === 'wishlist'
          ? 'Sua Wishlist ainda está vazia'
          : 'Nenhum jogo encontrado com esses filtros';
      return;
    }

    emptyEl.classList.add('hidden');
    listWell.classList.remove('hidden');

    const totalPages = state.pageSize >= 999 ? 1 : Math.max(1, Math.ceil(filtered.length / state.pageSize));
    if (state.page > totalPages) state.page = totalPages;
    const startIdx = state.pageSize >= 999 ? 0 : (state.page - 1) * state.pageSize;
    const endIdx = state.pageSize >= 999 ? filtered.length : Math.min(startIdx + state.pageSize, filtered.length);
    const pageSlice = filtered.slice(startIdx, endIdx);

    document.getElementById('results-counter').textContent =
      `EXIBINDO JOGOS ${startIdx + 1} – ${endIdx} DE ${filtered.length} (${allGames.length} NO CATÁLOGO)`;

    listEl.innerHTML = pageSlice
      .map((g) => {
        const isSw2 = g.platform === 'switch2' || g.platform === 'switch2_edition';
        const dlcLineHtml = g.dlcsComputed.length
          ? `<div class="row-dlc-line">
              <span>🎁 <strong>${g.dlcsComputed.length === 1 ? '1 DLC/Upgrade' : `${g.dlcsComputed.length} DLCs/Upgrades`}:</strong>
                ${g.dlcsComputed.map((d) => `${escapeHtml(d.title)} (${formatBRL(d.brl)}${d.isOwned ? ' ✓' : ''})`).join(' • ')}
              </span>
              <a class="row-dlc-amazon js-stop-prop" href="${g.dlcsComputed[0].amazonUrl}" target="_blank" rel="noopener noreferrer">Amazon JP &#8599;&#xFE0E;</a>
            </div>`
          : '';

        const metaParts = [
          escapeHtml(g.publisher),
          platformText(g.platform),
          escapeHtml(g.genre),
          langMetaHtml(g.language),
        ];
        if (g.rating) metaParts.push(`<span class="game-score">★ ${g.rating.toFixed(1)}</span>`);
        if (g.rankJp && g.rankJp <= 77) metaParts.push(`#${g.rankJp} JP`);

        const brLowHint =
          g.verdict.code === 'wait_br'
            ? `<span class="br-low-hint">Menor promo BR: <strong>${formatBRL(g.brLowest)}</strong> (${saleFreqLabel(g.saleFreq)})</span>`
            : g.verdict.code === 'buy_jp' && g.savingsVsLow >= 0
            ? `<span class="br-low-hint">Bate até o menor histórico BR (${formatBRL(g.brLowest)})</span>`
            : `<span class="br-low-hint">eShop BR: ${formatBRL(g.effectiveBr)}</span>`;

        const liveBadges = [];
        if (g.brOnSaleLive) {
          liveBadges.push(`<span class="live-sale-badge">🇧🇷 Promo BR -${g.brDiscountPctLive}%${g.brSaleEndsFmt ? ` até ${g.brSaleEndsFmt}` : ''}</span>`);
        }
        if (g.jpOnSaleLive) {
          liveBadges.push(`<span class="live-sale-badge live-sale-badge--jp">🇯🇵 Promo JP -${g.jpDiscountPctLive}%${g.jpSaleEndsFmt ? ` até ${g.jpSaleEndsFmt}` : ''}</span>`);
        }

        const primaryCtaText = g.isAmazonDirect ? 'Amazon JP &#8599;&#xFE0E;' : 'eShop JP &#8599;&#xFE0E;';
        const primaryCtaUrl = g.isAmazonDirect ? g.amazonUrl : g.storeUrls.eshopJp;

        return `
          <article class="games-list-item ${g.isOwned ? 'is-owned' : ''}" data-open-game="${g.id}">
            <!-- Zona 1: Capa Oficial -->
            <div class="games-list-item-image">
              ${isSw2 ? '<div class="switch2-ribbon">SWITCH 2</div>' : ''}
              <div class="picture-box">${renderCoverImg(g)}</div>
            </div>

            <!-- Zona 2: Título, Metadados, Veredito & DLCs -->
            <div class="row-info-col">
              <div class="row-title-line">
                <h5>${escapeHtml(g.title)}</h5>
                ${g.isOwned ? '<span class="owned-tag">✓ COMPRADO</span>' : ''}
                ${!g.isAmazonDirect ? '<span class="source-tag">eShop JP</span>' : ''}
                ${liveBadges.join('')}
              </div>

              <div class="row-meta-line">
                ${metaParts.join('<span class="meta-sep">•</span>')}
              </div>

              <div class="row-verdict-line">
                <span class="verdict-pill ${g.verdict.cls}" title="${escapeHtml(g.verdict.reason)}">${escapeHtml(g.verdict.shortLabel)}</span>
                ${brLowHint}
              </div>

              ${dlcLineHtml}
            </div>

            <!-- Zona 3: Preço Limpo + Botões de Ação Bem Separados -->
            <div class="row-price-col">
              <div class="row-price-top">
                ${g.savingsBrl > 5 ? `<span class="savings-cash-tag">-${formatBRL(g.savingsBrl)}</span>` : ''}
                ${renderDiscountBadge(g.savingsPct, g.savingsBrl)}
              </div>

              <div class="row-price-main" title="Total estimado no cartão internacional (PTAX + Spread + IOF)">
                ${FLAG_JP}
                <span class="row-brl-big">${formatBRL(g.brl)}</span>
              </div>

              <div class="row-price-sub">
                <span>${formatJPY(g.effectiveJpy)}</span>
                <span>•</span>
                <span>BR ${g.brOnSaleLive ? `<strong style="color:var(--color-info)">${formatBRL(g.effectiveBr)}</strong>` : `<del>${formatBRL(g.effectiveBr)}</del>`}</span>
              </div>

              <div class="row-actions-bar">
                <button class="mini-icon-btn js-toggle-owned ${g.isOwned ? 'is-active-owned' : ''}" data-game-id="${g.id}" title="${g.isOwned ? 'Desmarcar Já Comprado' : 'Marcar como Já Comprado'}">✓</button>
                <button class="mini-icon-btn js-toggle-wish ${g.isWish ? 'is-active-wish' : ''}" data-game-id="${g.id}" title="${g.isWish ? 'Remover da Wishlist' : 'Adicionar à Wishlist'}">${g.isWish ? '♥' : '♡'}</button>
                <button class="mini-icon-btn js-toggle-compare ${g.isCompared ? 'is-active-compare' : ''}" data-game-id="${g.id}" title="Comparar lado a lado (até 3 jogos)">⚖</button>
                <a class="amazon-pill-link js-stop-prop" href="${primaryCtaUrl}" target="_blank" rel="noopener noreferrer" title="${g.isAmazonDirect ? 'Abrir código online na Amazon JP' : 'Abrir página oficial na eShop Japão'}">${primaryCtaText}</a>
              </div>
            </div>
          </article>
        `;
      })
      .join('');

    renderPagination(filtered.length, totalPages);
  }

  function renderPagination(totalItems, totalPages) {
    const pagEl = document.getElementById('pagination');
    if (totalItems <= 25 && state.pageSize === 25) {
      pagEl.classList.add('hidden');
      return;
    }
    pagEl.classList.remove('hidden');

    let html = '';
    if (state.pageSize < 999) {
      html += `<button class="page-btn page-btn--nav js-page-go" data-page="${state.page - 1}" ${state.page <= 1 ? 'disabled' : ''}>‹ Anterior</button>`;
      for (let p = 1; p <= totalPages; p++) {
        html += `<button class="page-btn js-page-go ${p === state.page ? 'active' : ''}" data-page="${p}">${p}</button>`;
      }
      html += `<button class="page-btn page-btn--nav js-page-go" data-page="${state.page + 1}" ${state.page >= totalPages ? 'disabled' : ''}>Próxima ›</button>`;
      html += `<button class="page-btn page-btn--all js-toggle-page-size">Ver todos (${totalItems})</button>`;
    } else {
      html += `<button class="page-btn page-btn--all js-toggle-page-size">Paginar (25/pág)</button>`;
    }
    pagEl.innerHTML = html;
  }

  function renderStandalonePassesList(container) {
    container.innerHTML = window.STANDALONE_PASSES.map((p) => {
      const conv = convertJpyToBrl(p.priceJpy, state.rate.ptax, state.fees);
      const savBrl = p.priceBr - conv.totalBrl;
      const savPct = p.priceBr > 0 ? (savBrl / p.priceBr) * 100 : 0;
      const isOwned = !!state.user.ownedDlcs[p.id];

      return `
        <article class="games-list-item ${isOwned ? 'is-owned' : ''}" style="cursor:default;">
          <div class="games-list-item-image">
            <div class="switch2-ribbon">UPGRADE / DLC</div>
            <div class="picture-box">${renderCoverImg(p)}</div>
          </div>

          <div class="row-info-col">
            <div class="row-title-line">
              <h5>${escapeHtml(p.title)}</h5>
              ${isOwned ? '<span class="owned-tag">✓ COMPRADO</span>' : ''}
            </div>
            <div class="row-meta-line">
              <span>Jogo base: <strong>${escapeHtml(p.parentGame)}</strong></span>
              <span class="meta-sep">•</span>
              <span>${escapeHtml(p.type)}</span>
              ${p.rating ? `<span class="meta-sep">•</span><span class="game-score">★ ${p.rating.toFixed(1)}</span>` : ''}
            </div>
            <div class="muted-small" style="margin:0;">${escapeHtml(p.note)}</div>
          </div>

          <div class="row-price-col">
            <div class="row-price-top">
              ${savBrl > 3 ? `<span class="savings-cash-tag">-${formatBRL(savBrl)}</span>` : ''}
              ${renderDiscountBadge(savPct, savBrl)}
            </div>
            <div class="row-price-main">
              ${FLAG_JP}
              <span class="row-brl-big">${formatBRL(conv.totalBrl)}</span>
            </div>
            <div class="row-price-sub">
              <span>${formatJPY(p.priceJpy)}</span>
              <span>•</span>
              <del>BR ${formatBRL(p.priceBr)}</del>
            </div>
            <div class="row-actions-bar">
              <button class="mini-icon-btn js-toggle-dlc-owned ${isOwned ? 'is-active-owned' : ''}" data-dlc-id="${p.id}" title="Marcar como Já Comprado">✓</button>
              <a class="amazon-pill-link" href="${p.amazonUrl}" target="_blank" rel="noopener noreferrer">Amazon JP &#8599;&#xFE0E;</a>
            </div>
          </div>
        </article>
      `;
    }).join('');
  }

  // ---------- Gráfico Multi-Plataforma Amplo (Amazon JP vs. Ciclos Promo eShop BR + Eneba/Nuuvem) ----------
  function buildMultiPlatformChart(game, currency) {
    const isBrl = currency === 'BRL';
    const jpSeries = game.history.map((h) => ({
      date: h.date,
      ts: new Date(h.date + 'T00:00:00').getTime(),
      val: isBrl ? convertJpyToBrl(h.jpy, state.rate.ptax, state.fees).totalBrl : h.jpy,
      jpy: h.jpy,
      note: h.note,
      platform: 'Amazon JP (Cartão)',
      isCustom: h.isCustom,
    }));

    const brSeries = isBrl
      ? game.brHistory.map((b) => ({
          date: b.date,
          ts: new Date(b.date + 'T00:00:00').getTime(),
          val: b.brl,
          note: b.note,
          platform: 'eShop Brasil',
        }))
      : [];

    const allPts = [...jpSeries, ...brSeries];
    const allTs = allPts.map((p) => p.ts);
    const minTs = Math.min(...allTs);
    const maxTs = Math.max(...allTs);
    const tsSpan = Math.max(maxTs - minTs, 86400000);

    const allVals = allPts.map((p) => p.val);
    if (isBrl && game.alt.enebaFinal) allVals.push(game.alt.enebaFinal);
    if (isBrl && game.alt.nuuvemPrice) allVals.push(game.alt.nuuvemPrice);

    const minV = Math.min(...allVals) * 0.85;
    const maxV = Math.max(...allVals) * 1.1;
    const vSpan = Math.max(maxV - minV, 1);

    const W = 620, H = 225, padL = 76, padR = 18, padT = 18, padB = 30;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;

    const toX = (ts) => (maxTs === minTs ? padL + plotW / 2 : padL + 8 + ((ts - minTs) / tsSpan) * (plotW - 12));
    const toY = (v) => padT + (1 - (v - minV) / vSpan) * plotH;

    // Grade horizontal (4 níveis)
    let grid = '';
    for (let i = 0; i <= 3; i++) {
      const frac = i / 3;
      const y = padT + frac * plotH;
      const v = maxV - frac * vSpan;
      const lbl = isBrl ? formatBRL(v) : formatJPY(v);
      grid += `
        <line x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}" stroke="rgba(241,232,222,0.1)" stroke-dasharray="3 4" stroke-width="1" />
        <text x="${padL - 10}" y="${(y + 4).toFixed(1)}" text-anchor="end" fill="var(--color-text-light)" font-size="10.5">${escapeHtml(lbl)}</text>
      `;
    }

    // Eixo X (4 datas distribuídas)
    let xAxis = '';
    for (let i = 0; i <= 3; i++) {
      const ts = minTs + (i / 3) * tsSpan;
      const d = new Date(ts);
      const lbl = `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getFullYear()).slice(2)}`;
      const x = toX(ts);
      xAxis += `<text x="${x.toFixed(1)}" y="${H - 8}" text-anchor="${i === 0 ? 'start' : i === 3 ? 'end' : 'middle'}" fill="var(--color-text-light)" font-size="10.5">${lbl}</text>`;
    }

    // Linha eShop Brasil (stepped / promo cycles em azul-turquesa #4fc8c0)
    let brPathHtml = '';
    let brDotsHtml = '';
    if (brSeries.length > 1) {
      const brPath = brSeries
        .map((p, i) => `${i === 0 ? 'M' : 'L'} ${toX(p.ts).toFixed(1)} ${toY(p.val).toFixed(1)}`)
        .join(' ');
      brPathHtml = `<path d="${brPath}" fill="none" stroke="#4fc8c0" stroke-width="2" stroke-dasharray="5 3" stroke-linejoin="round" />`;
      brDotsHtml = brSeries
        .map((p) => {
          const dFmt = p.date.split('-').reverse().join('/');
          return `<circle class="js-chart-dot" cx="${toX(p.ts).toFixed(1)}" cy="${toY(p.val).toFixed(1)}" r="4" fill="#4fc8c0" stroke="var(--color-background)" stroke-width="1.5" style="cursor:pointer;" data-platform="eShop Brasil" data-date="${dFmt}" data-primary="${escapeHtml(formatBRL(p.val))}" data-note="${escapeHtml(p.note)}" />`;
        })
        .join('');
    }

    // Linha Amazon JP (coral #ff6b7d, sólida e em destaque)
    const jpPath = jpSeries
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${toX(p.ts).toFixed(1)} ${toY(p.val).toFixed(1)}`)
      .join(' ');
    const jpDotsHtml = jpSeries
      .map((p) => {
        const dFmt = p.date.split('-').reverse().join('/');
        const pri = isBrl ? `${formatBRL(p.val)} (${formatJPY(p.jpy)})` : formatJPY(p.jpy);
        return `<circle class="js-chart-dot" cx="${toX(p.ts).toFixed(1)}" cy="${toY(p.val).toFixed(1)}" r="5.5" fill="${p.isCustom ? '#5fd06f' : '#ff6b7d'}" stroke="#ffffff" stroke-width="1.8" style="cursor:pointer;" data-platform="Amazon JP (Cartão)" data-date="${dFmt}" data-primary="${escapeHtml(pri)}" data-note="${escapeHtml(p.note)}" />`;
      })
      .join('');

    // Marcadores extras (Eneba / Nuuvem salvos pelo usuário)
    let altMarkers = '';
    if (isBrl && game.alt.enebaFinal) {
      const y = toY(game.alt.enebaFinal);
      altMarkers += `<line x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}" stroke="#c084fc" stroke-dasharray="2 3" stroke-width="1.3" />`;
      altMarkers += `<circle class="js-chart-dot" cx="${(W - padR - 4).toFixed(1)}" cy="${y.toFixed(1)}" r="5" fill="#c084fc" stroke="#fff" stroke-width="1.5" style="cursor:pointer;" data-platform="Eneba (c/ taxa)" data-date="Cotação salva" data-primary="${escapeHtml(formatBRL(game.alt.enebaFinal))}" data-note="Vitrine ${formatBRL(game.alt.enebaRaw)} + ${game.alt.enebaFeePct}%" />`;
    }
    if (isBrl && game.alt.nuuvemPrice) {
      const y = toY(game.alt.nuuvemPrice);
      altMarkers += `<circle class="js-chart-dot" cx="${(W - padR - 18).toFixed(1)}" cy="${y.toFixed(1)}" r="5" fill="#38bdf8" stroke="#fff" stroke-width="1.5" style="cursor:pointer;" data-platform="Nuuvem BR" data-date="Cotação salva" data-primary="${escapeHtml(formatBRL(game.alt.nuuvemPrice))}" data-note="Parceiro oficial BR" />`;
    }

    const legendHtml = isBrl
      ? `<div class="chart-legend">
          <span><i class="legend-dot" style="background:#ff6b7d;"></i>Amazon JP (Cartão R$)</span>
          <span><i class="legend-dot" style="background:#4fc8c0;"></i>eShop Brasil (ciclos de promoções)</span>
          ${game.alt.enebaFinal ? `<span><i class="legend-dot" style="background:#c084fc;"></i>Eneba (${formatBRL(game.alt.enebaFinal)})</span>` : ''}
          ${game.alt.nuuvemPrice ? `<span><i class="legend-dot" style="background:#38bdf8;"></i>Nuuvem (${formatBRL(game.alt.nuuvemPrice)})</span>` : ''}
        </div>`
      : `<div class="chart-legend"><span><i class="legend-dot" style="background:#ff6b7d;"></i>Histórico Amazon JP em Ienes (¥)</span></div>`;

    return `
      ${legendHtml}
      <div class="chart-box" id="detail-chart-box">
        <svg class="chart-svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">
          ${grid}
          ${xAxis}
          ${brPathHtml}
          ${altMarkers}
          ${jpSeries.length > 1 ? `<path d="${jpPath}" fill="none" stroke="#ff6b7d" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round" />` : ''}
          ${brDotsHtml}
          ${jpDotsHtml}
        </svg>
        <div class="chart-tooltip hidden" id="detail-chart-tooltip"></div>
      </div>
    `;
  }

  function buildComboBanner(game) {
    const combo = findUpgradeCombo(game.id);
    if (!combo) return '';
    const allRaw = getRawCatalog();
    const sw1Raw = allRaw.find((x) => x.id === combo.sw1Id);
    const sw2Raw = allRaw.find((x) => x.id === combo.sw2Id);
    if (!sw1Raw || !sw2Raw) return '';

    const sw1 = computeGame(sw1Raw);
    const sw2 = computeGame(sw2Raw);
    const upgBrl = convertJpyToBrl(combo.upgradeJpy, state.rate.ptax, state.fees).totalBrl;
    const comboJpy = sw1.effectiveJpy + combo.upgradeJpy;
    const comboBrl = sw1.brl + upgBrl;
    const diff = sw2.brl - comboBrl;
    if (diff <= 1 && !combo.freeWithNso) return '';

    const nsoExtra = combo.freeWithNso
      ? ` Assinantes do <strong>NSO + Pacote Adicional</strong> ganham o Upgrade Pass <strong>GRÁTIS</strong> (total apenas <strong>${formatBRL(sw1.brl)}</strong> — economia extra de <strong>${formatBRL(sw2.brl - sw1.brl)}</strong>)!`
      : '';

    return `
      <aside class="as-banner as-banner--info">
        <span>🔀</span>
        <div>
          <strong>Dica de Combo Econômico (Switch 1 + Upgrade Pass):</strong>
          Switch 1 na Amazon JP (${formatBRL(sw1.brl)}) + Upgrade Pass (${formatBRL(upgBrl)}) = <strong>${formatJPY(comboJpy)} (${formatBRL(comboBrl)})</strong> — ${diff > 0 ? `<strong>${formatBRL(diff)} mais barato</strong>` : 'similar'} que a Switch 2 Edition direto (${formatBRL(sw2.brl)})!${nsoExtra}
        </div>
      </aside>
    `;
  }

  // ---------- Página Interna do Jogo ----------
  function renderDetailView(gameId) {
    const raw = getRawCatalog().find((x) => x.id === gameId);
    if (!raw) {
      state.detailGameId = null;
      renderApp();
      return;
    }
    const g = computeGame(raw);
    const isSw2 = g.platform === 'switch2' || g.platform === 'switch2_edition';
    const todayIso = new Date().toISOString().slice(0, 10);
    const urls = g.storeUrls;
    const ins = g.insights;

    // Tabela Multi-Loja ordenada
    const storeRows = [
      {
        icon: FLAG_JP,
        name: g.isAmazonDirect ? 'Amazon Japão (Código Online · Cartão)' : 'Nintendo eShop Japão (Live API · Cartão)',
        detail: g.jpOnSaleLive
          ? `🎉 Promo ativa na eShop JP (-${g.jpDiscountPctLive}%${g.jpSaleEndsFmt ? ` até ${g.jpSaleEndsFmt}` : ''}) • ${formatJPY(g.effectiveJpy)}`
          : g.discountAmazonPct > 0
          ? `🎉 -${g.discountAmazonPct}% na Amazon JP • ${formatJPY(g.effectiveJpy)}`
          : `Digital JP • ${formatJPY(g.effectiveJpy)}`,
        price: g.brl,
        oldPrice: g.listPriceJpy && g.listPriceJpy > g.effectiveJpy ? convertJpyToBrl(g.listPriceJpy, state.rate.ptax, state.fees).totalBrl : null,
        actionHtml: g.isAmazonDirect
          ? `<a class="button button--brand button--sm" href="${urls.amazonJp}" target="_blank" rel="noopener noreferrer">Amazon JP &#8599;&#xFE0E;</a>`
          : `<a class="button button--brand button--sm" href="${urls.eshopJp}" target="_blank" rel="noopener noreferrer">eShop JP &#8599;&#xFE0E;</a>`,
      },
      {
        icon: FLAG_BR,
        name: g.brOnSaleLive ? 'Nintendo eShop Brasil (PROMO ATIVA AGORA!)' : 'Nintendo eShop Brasil (Atual · Live API)',
        detail: g.brOnSaleLive
          ? `🔥 -${g.brDiscountPctLive}% ao vivo${g.brSaleEndsFmt ? ` até ${g.brSaleEndsFmt}` : ''} (cheio: ${formatBRL(g.brReg)})`
          : g.priceBrNote,
        price: g.effectiveBr,
        oldPrice: g.brOnSaleLive ? g.brReg : null,
        actionHtml: `<a class="button ${g.brOnSaleLive ? 'button--brand' : ''} button--sm" href="${urls.eshopBr}" target="_blank" rel="noopener noreferrer">eShop BR &#8599;&#xFE0E;</a>`,
      },
      {
        icon: ICON_PROMO,
        name: 'eShop Brasil (Menor Histórico Promo)',
        detail: `Freq.: ${saleFreqLabel(g.saleFreq)} • ${g.brLowestNote}`,
        price: g.brLowest,
        oldPrice: g.brLowest < g.brReg - 1 ? g.brReg : null,
        actionHtml: `<a class="button button--sm" href="${urls.eshopPrices}" target="_blank" rel="noopener noreferrer">eShop-Prices &#8599;&#xFE0E;</a>`,
      },
      {
        icon: ICON_NUUVEM,
        name: 'Nuuvem Brasil (Oficial / Parcelado)',
        detail: g.alt.nuuvemPrice ? 'Cotação salva por você • PIX / parcelamento' : 'Parceiro oficial Nintendo BR (PIX, cupons e Drops)',
        price: g.alt.nuuvemPrice,
        oldPrice: null,
        actionHtml: `<a class="button button--sm" href="${urls.nuuvem}" target="_blank" rel="noopener noreferrer">Nuuvem &#8599;&#xFE0E;</a>`,
      },
      {
        icon: ICON_ENEBA,
        name: 'Eneba (Keys & Gift Cards JP/BR)',
        detail: g.alt.enebaFinal ? `Vitrine ${formatBRL(g.alt.enebaRaw)} + ${g.alt.enebaFeePct}% taxa de checkout` : 'Key direta ou Gift Card JP/BR (~9% taxa no checkout)',
        price: g.alt.enebaFinal,
        oldPrice: null,
        actionHtml: `<a class="button button--sm" href="${urls.enebaGame}" target="_blank" rel="noopener noreferrer">Eneba &#8599;&#xFE0E;</a>`,
      },
    ];

    const priced = storeRows.filter((r) => r.price != null).sort((a, b) => a.price - b.price);
    const unpriced = storeRows.filter((r) => r.price == null);
    const medals = ['🥇', '🥈', '🥉'];
    const comparisonRowsHtml = [...priced, ...unpriced]
      .map((r, i) => `
        <tr>
          <td class="medal-cell">${r.price != null && i < 3 ? medals[i] : '•'}</td>
          <td><div class="country-cell">${r.icon}<span>${escapeHtml(r.name)}</span></div></td>
          <td class="muted-small" style="margin:0;">${escapeHtml(r.detail)}</td>
          <td class="col-right">
            ${r.price != null
              ? `<div class="price-cell-stack">${r.oldPrice ? `<del>${formatBRL(r.oldPrice)}</del>` : ''}<strong>${formatBRL(r.price)}</strong></div>`
              : `<span class="muted-small" style="margin:0;">Conferir</span>`}
          </td>
          <td class="col-right">${r.actionHtml}</td>
        </tr>
      `)
      .join('');

    const dlcsBlockHtml = g.dlcsComputed.length
      ? `
        <div class="well detail-well">
          <div class="simple-title" style="margin-bottom:12px;">🎁 DLCS &amp; UPGRADES DISPONÍVEIS NA AMAZON JP (${g.dlcsComputed.length})</div>
          <table class="prices-table">
            <thead>
              <tr>
                <th>CONTEÚDO</th>
                <th>TIPO</th>
                <th class="col-right">AMAZON JP</th>
                <th class="col-right">ESHOP BR</th>
                <th class="col-right">AÇÕES</th>
              </tr>
            </thead>
            <tbody>
              ${g.dlcsComputed
                .map((d) => `
                  <tr>
                    <td><strong>${escapeHtml(d.title)}</strong><div class="muted-small">${escapeHtml(d.note)}</div></td>
                    <td><span class="discount discount--info">${escapeHtml(d.type)}</span></td>
                    <td class="col-right"><div class="price-cell-stack"><span style="font-size:11px;color:var(--color-text-light);">${formatJPY(d.priceJpy)}</span><strong>${formatBRL(d.brl)}</strong></div></td>
                    <td class="col-right">${formatBRL(d.priceBr)}</td>
                    <td class="col-right">
                      <div style="display:inline-flex;gap:6px;">
                        <button class="button button--sm js-toggle-dlc-owned ${d.isOwned ? 'button--owned' : ''}" data-dlc-id="${d.id}">${d.isOwned ? '✓ Comprado' : '○ Comprado'}</button>
                        <a class="button button--brand button--sm" href="${d.amazonUrl}" target="_blank" rel="noopener noreferrer">JP &#8599;&#xFE0E;</a>
                      </div>
                    </td>
                  </tr>
                `)
                .join('')}
            </tbody>
          </table>
        </div>
      `
      : '';

    const historyRowsHtml = [...g.history]
      .reverse()
      .map((h) => {
        const brl = convertJpyToBrl(h.jpy, state.rate.ptax, state.fees).totalBrl;
        return `
          <div class="history-list-row">
            <span class="muted-small" style="margin:0;">${h.date.split('-').reverse().join('/')} · ${escapeHtml(h.note)}</span>
            <span style="display:inline-flex;align-items:center;gap:6px;font-variant-numeric:tabular-nums;">
              <strong>${formatJPY(h.jpy)}</strong>
              <span class="muted-small" style="margin:0;">(${formatBRL(brl)})</span>
              ${h.isCustom ? `<button class="history-del-btn js-delete-history" data-game-id="${g.id}" data-hist-id="${h.id}" title="Remover">✕</button>` : ''}
            </span>
          </div>
        `;
      })
      .join('');

    const heroBgStyle = g.image
      ? `background-image: url('${escapeHtml(g.image)}');`
      : `background: linear-gradient(135deg, #511938, #1f1830);`;

    document.getElementById('detail-view').innerHTML = `
      <div class="game-hero">
        <div class="hero-background" style="${heroBgStyle}"></div>
        <div class="wrapper hero-inner">
          <div class="hero-cover">
            ${isSw2 ? '<div class="switch2-ribbon">NINTENDO SWITCH 2</div>' : ''}
            <div class="picture-box">${renderCoverImg(g)}</div>
          </div>

          <div class="hero-meta">
            <a href="#games" class="hero-back-link" id="btn-back-to-list">← Voltar para a listagem</a>
            <h1>${escapeHtml(g.title)}</h1>
            <div class="hero-publisher">by ${escapeHtml(g.publisher)} • ${platformText(g.platform)} • ${escapeHtml(g.genre)} (${g.releaseYear})</div>
            <div class="hero-jp-line">${escapeHtml(g.jpTitle)}</div>
            <div class="hero-release">
              ${langMetaHtml(g.language)} ${g.rating ? ` • ★ ${g.rating.toFixed(1)} (${g.reviews} avaliações JP)` : ''} ${g.rankJp && g.rankJp <= 77 ? ` • #${g.rankJp} Mais Vendido JP` : ''}
            </div>

            <div class="hero-actions">
              <a class="button button--brand" href="${g.isAmazonDirect ? urls.amazonJp : urls.eshopJp}" target="_blank" rel="noopener noreferrer">🛒 ${g.isAmazonDirect ? 'Comprar na Amazon JP' : 'Ver na eShop JP'} (${formatBRL(g.brl)}) &#8599;&#xFE0E;</a>
              ${g.brOnSaleLive ? `<a class="button" style="border-color:var(--color-info);color:var(--color-info);" href="${urls.eshopBr}" target="_blank" rel="noopener noreferrer">🇧🇷 Promo BR (${formatBRL(g.effectiveBr)}) &#8599;&#xFE0E;</a>` : ''}
              <button class="button js-toggle-owned ${g.isOwned ? 'button--owned' : ''}" data-game-id="${g.id}">${g.isOwned ? '✓ Já Comprado' : '○ Marcar Comprado'}</button>
              <button class="button js-toggle-wish ${g.isWish ? 'button--wishlist-active' : ''}" data-game-id="${g.id}">${g.isWish ? '♥ Na Wishlist' : '♡ Wishlist'}</button>
              ${g.isUserCustom ? `<button class="button button--sm js-delete-custom-game" data-game-id="${g.id}">🗑 Remover</button>` : ''}
            </div>
          </div>
        </div>
      </div>

      <div class="wrapper main-wrapper">
        <!-- Coluna Principal Ampla -->
        <div class="detail-primary-col">
          <!-- 1. Card de Insights de Decisão: Comprar Agora ou Esperar? -->
          <div class="well detail-well">
            <div class="insight-header">
              <div class="insight-headline insight-headline--${ins.actionTone}">${escapeHtml(ins.actionHeadline)}</div>
              <span class="deal-score-pill">Nota da Oferta: <strong>${ins.dealScore}/100</strong></span>
            </div>

            <div class="insight-cards-grid">
              ${ins.cards
                .map(
                  (c) => `
                    <div class="insight-mini-card sig-${c.signal}">
                      <div class="simple-title">${c.icon} ${c.label}</div>
                      <h4>${escapeHtml(c.title)}</h4>
                      <p>${escapeHtml(c.body)}</p>
                    </div>
                  `
                )
                .join('')}
            </div>

            <div class="strategy-box">
              <div class="simple-title">📋 ORIENTAÇÃO: ONDE ESTÁ MELHOR &amp; ESTRATÉGIA</div>
              <ol class="strategy-list">
                ${ins.strategySteps.map((s) => `<li>${escapeHtml(s)}</li>`).join('')}
              </ol>
            </div>
          </div>

          ${buildComboBanner(g)}

          <!-- 2. Gráfico Multi-Plataforma Amplo (Amazon JP × eShop Brasil × Eneba/Nuuvem) -->
          <div class="well detail-well">
            <div class="history-card-head">
              <div>
                <div class="simple-title">📈 HISTÓRICO DE PREÇOS MULTI-PLATAFORMA (${state.chartCurrency})</div>
                <div class="muted-small" style="margin-top:2px;">Compare a curva da Amazon JP (Cartão) com os ciclos promocionais da eShop Brasil.</div>
              </div>
              <div class="mini-toggle">
                <button class="js-chart-curr ${state.chartCurrency === 'BRL' ? 'active' : ''}" data-curr="BRL">Multi-Plataforma (R$)</button>
                <button class="js-chart-curr ${state.chartCurrency === 'JPY' ? 'active' : ''}" data-curr="JPY">Amazon JP (¥)</button>
              </div>
            </div>

            ${buildMultiPlatformChart(g, state.chartCurrency)}

            <form class="history-add-inline" id="form-add-history" data-game-id="${g.id}">
              <input type="date" id="hist-date" value="${todayIso}" required />
              <input type="number" id="hist-jpy" placeholder="Novo preço (¥)" min="1" required />
              <input type="text" id="hist-note" placeholder="Nota (ex: Oferta Amazon JP)" />
              <button type="submit" class="button button--brand button--sm" style="height:32px;">+ Registrar</button>
            </form>

            <div class="history-list">
              ${historyRowsHtml}
            </div>
          </div>

          <!-- 3. Tabela Comparativa Multi-Loja -->
          <div class="well detail-well">
            <div class="simple-title" style="margin-bottom:12px;">🏪 COMPARATIVO DE LOJAS (ORDENADO POR MENOR PREÇO)</div>
            ${g.language === 'jp-only' ? `<aside class="as-banner as-banner--warning"><span>🌐</span><div><strong>Atenção ao idioma:</strong> ${escapeHtml(g.languageNote)}</div></aside>` : ''}

            <table class="prices-table">
              <thead>
                <tr>
                  <th></th>
                  <th>LOJA / ALTERNATIVA</th>
                  <th>DETALHES</th>
                  <th class="col-right">PREÇO</th>
                  <th class="col-right">LINK</th>
                </tr>
              </thead>
              <tbody>${comparisonRowsHtml}</tbody>
            </table>

            <div class="store-editor-bar">
              <div class="simple-title">REGISTRAR COTAÇÃO VISTA NA ENEBA OU NUUVEM</div>
              <form class="store-editor-grid" id="form-alt-stores" data-game-id="${g.id}">
                <label class="mini-field">
                  <span>Eneba Vitrine (R$)</span>
                  <input type="number" id="alt-eneba" class="text-input" step="0.01" min="0" placeholder="Ex: 235.00" value="${g.alt.enebaRaw || ''}" />
                </label>
                <label class="mini-field">
                  <span>Nuuvem BR (R$)</span>
                  <input type="number" id="alt-nuuvem" class="text-input" step="0.01" min="0" placeholder="Ex: 299.90" value="${g.alt.nuuvemPrice || ''}" />
                </label>
                <label class="mini-field">
                  <span>Taxa Eneba %</span>
                  <input type="number" id="alt-eneba-fee" class="text-input" step="0.5" min="0" max="25" value="${g.alt.enebaFeePct}" />
                </label>
                <button type="submit" class="button button--brand button--sm" style="height:34px;">Salvar</button>
              </form>
            </div>
          </div>

          ${dlcsBlockHtml}
        </div>

        <!-- Coluna Direita Lateral (Resumo Financeiro Cartão + Ficha + Notas) -->
        <aside class="detail-side-col">
          <div class="well detail-well">
            <div class="simple-title">💳 SIMULAÇÃO NA FATURA DO CARTÃO</div>
            <div class="nubank-stack">
              <div class="nb-row"><span>${g.isAmazonDirect ? 'Preço Amazon JP' : 'Preço eShop JP'}</span><strong>${formatJPY(g.effectiveJpy)}</strong></div>
              <div class="nb-row"><span>PTAX Base (${state.rate.ptax.toFixed(4).replace('.', ',')})</span><strong>${formatBRL(g.conv.baseBrl)}</strong></div>
              <div class="nb-row"><span>Spread (${state.fees.spreadPct}%)</span><strong>+${formatBRL(g.conv.spreadBrl)}</strong></div>
              <div class="nb-row"><span>IOF (${state.fees.iofPct}%)</span><strong>+${formatBRL(g.conv.iofBrl)}</strong></div>
              <div class="nb-row nb-row--total"><span>Total Estimado</span><span>${formatBRL(g.brl)}</span></div>
            </div>
          </div>

          <div class="well detail-well">
            <div class="simple-title">ℹ️ INFORMAÇÕES &amp; AJUSTES BR</div>
            <table class="side-table">
              <tr><td>${g.isAmazonDirect ? 'ASIN Amazon JP' : 'ID eShop (NSUID)'}</td><td>${escapeHtml(g.isAmazonDirect ? g.id : (g.nsuidJp || g.nsuidBr || g.id))}</td></tr>
              <tr><td>Idioma eShop JP</td><td>${langMetaHtml(g.language)}</td></tr>
              <tr><td>Promoções BR</td><td>${saleFreqLabel(g.saleFreq)}</td></tr>
              <tr><td>Menor Promo BR</td><td>${formatBRL(g.brLowest)}</td></tr>
            </table>
            <p class="muted-small" style="margin-top:8px;">${escapeHtml(g.languageNote)}</p>

            <div class="history-add-form">
              <div class="simple-title">AJUSTAR ESHOP BR &amp; MENOR PROMO BR</div>
              <div class="history-add-row">
                <input type="number" id="input-override-br" value="${g.brReg.toFixed(2)}" step="0.10" min="1" title="Preço cheio eShop BR" />
                <input type="number" id="input-override-br-low" value="${g.brLowest.toFixed(2)}" step="0.10" min="1" title="Menor promo BR" />
              </div>
              <button class="button button--sm" id="btn-save-override-br" data-game-id="${g.id}" style="width:100%;">Atualizar valores BR</button>
            </div>
          </div>

          <div class="well detail-well">
            <div class="simple-title">📝 SUAS ANOTAÇÕES</div>
            <textarea class="notes-textarea" id="detail-notes" data-game-id="${g.id}" placeholder="Ex: Esperar promo BR, zerar antes o anterior...">${escapeHtml(state.user.notes[g.id] || '')}</textarea>
          </div>
        </aside>
      </div>
    `;

    bindDetailHandlers(g);
  }

  function bindDetailHandlers(game) {
    document.getElementById('btn-back-to-list').addEventListener('click', (e) => {
      e.preventDefault();
      state.detailGameId = null;
      renderApp();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });

    const box = document.getElementById('detail-chart-box');
    const tip = document.getElementById('detail-chart-tooltip');
    if (box && tip) {
      box.querySelectorAll('.js-chart-dot').forEach((dot) => {
        dot.addEventListener('mouseenter', () => {
          tip.innerHTML = `<div style="font-size:10.5px;text-transform:uppercase;color:var(--color-link);font-weight:700;">${dot.dataset.platform}</div><strong>${dot.dataset.date}</strong> · ${dot.dataset.primary}<div style="opacity:.8;margin-top:2px;">${dot.dataset.note}</div>`;
          tip.classList.remove('hidden');
          const dRect = dot.getBoundingClientRect();
          const bRect = box.getBoundingClientRect();
          const left = Math.min(Math.max(dRect.left - bRect.left - 75, 6), bRect.width - 175);
          const top = Math.max(dRect.top - bRect.top - 74, 6);
          tip.style.left = `${left}px`;
          tip.style.top = `${top}px`;
        });
        dot.addEventListener('mouseleave', () => tip.classList.add('hidden'));
      });
    }

    const altForm = document.getElementById('form-alt-stores');
    if (altForm) {
      altForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const enebaRaw = parseFloat(document.getElementById('alt-eneba').value);
        const nuuvem = parseFloat(document.getElementById('alt-nuuvem').value);
        const enebaFeePct = parseFloat(document.getElementById('alt-eneba-fee').value);
        state.user.altStorePrices[game.id] = {
          enebaRaw: !isNaN(enebaRaw) && enebaRaw > 0 ? enebaRaw : null,
          nuuvem: !isNaN(nuuvem) && nuuvem > 0 ? nuuvem : null,
          enebaFeePct: !isNaN(enebaFeePct) && enebaFeePct >= 0 ? enebaFeePct : 9,
        };
        saveUserState();
        renderApp();
        showToast('Cotações da Eneba / Nuuvem atualizadas na tabela e no gráfico!');
      });
    }

    const form = document.getElementById('form-add-history');
    if (form) {
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const date = document.getElementById('hist-date').value;
        const jpy = parseInt(document.getElementById('hist-jpy').value, 10);
        const note = document.getElementById('hist-note').value.trim() || 'Registro manual';
        if (!date || isNaN(jpy) || jpy <= 0) return;

        if (!state.user.customHistory[game.id]) state.user.customHistory[game.id] = [];
        state.user.customHistory[game.id].push({ id: 'c-' + Date.now(), date, jpy, note });

        const raw = getRawCatalog().find((x) => x.id === game.id);
        const merged = getMergedHistory(raw);
        if (merged.length) state.user.overridePriceJpy[game.id] = merged[merged.length - 1].jpy;

        saveUserState();
        renderApp();
        showToast(`Preço ${formatJPY(jpy)} adicionado ao histórico!`);
      });
    }

    const btnBr = document.getElementById('btn-save-override-br');
    if (btnBr) {
      btnBr.addEventListener('click', () => {
        const val = parseFloat(document.getElementById('input-override-br').value);
        const low = parseFloat(document.getElementById('input-override-br-low').value);
        if (!isNaN(val) && val > 0) state.user.overridePriceBr[game.id] = val;
        if (!isNaN(low) && low > 0) state.user.overrideBrLow[game.id] = low;
        saveUserState();
        renderApp();
        showToast('Valores de referência BR atualizados!');
      });
    }

    const notesEl = document.getElementById('detail-notes');
    if (notesEl) {
      notesEl.addEventListener('input', () => {
        state.user.notes[game.id] = notesEl.value;
        saveUserState();
      });
    }
  }

  // ---------- Comparador Lado a Lado ----------
  function renderCompareBar(allGames) {
    const bar = document.getElementById('compare-bar');
    const itemsEl = document.getElementById('compare-bar-items');
    if (state.compareIds.length === 0) {
      bar.classList.add('hidden');
      document.body.classList.remove('has-compare-bar');
      return;
    }
    bar.classList.remove('hidden');
    document.body.classList.add('has-compare-bar');
    itemsEl.innerHTML = state.compareIds
      .map((id) => {
        const g = allGames.find((x) => x.id === id);
        if (!g) return '';
        return `<span class="compare-chip">${escapeHtml(g.title)} <button class="js-toggle-compare" data-game-id="${id}" title="Remover">✕</button></span>`;
      })
      .join('');
    document.getElementById('btn-open-compare').textContent = `⚖ Comparar (${state.compareIds.length}/3)`;
  }

  function openCompareModal() {
    const all = getAllGames();
    const games = state.compareIds.map((id) => all.find((g) => g.id === id)).filter(Boolean);
    if (games.length < 2) {
      showToast('Selecione pelo menos 2 jogos (clique em ⚖ nas linhas) para comparar!');
      return;
    }

    const rows = [
      { label: 'Nota da Oferta', fn: (g) => `<strong>${g.insights.dealScore}/100</strong>` },
      { label: 'Veredito', fn: (g) => `<span class="verdict-pill ${g.verdict.cls}">${escapeHtml(g.verdict.label)}</span>` },
      { label: 'Amazon JP (¥)', fn: (g) => `<strong>${formatJPY(g.effectiveJpy)}</strong>` },
      { label: 'Cartão Internacional (R$)', fn: (g) => `<strong style="font-size:15px;">${formatBRL(g.brl)}</strong>` },
      { label: 'eShop BR (Cheio)', fn: (g) => formatBRL(g.effectiveBr) },
      { label: 'Menor Promo BR', fn: (g) => `<strong>${formatBRL(g.brLowest)}</strong> <small class="muted-small">(${saleFreqLabel(g.saleFreq)})</small>` },
      { label: 'Economia vs BR', fn: (g) => renderDiscountBadge(g.savingsPct, g.savingsBrl) + ` <small>(${formatBRL(g.savingsBrl)})</small>` },
      { label: 'Idioma na eShop JP', fn: (g) => langMetaHtml(g.language) },
      { label: 'Plataforma', fn: (g) => platformText(g.platform) },
      { label: 'DLCs / Upgrades', fn: (g) => (g.dlcsComputed.length ? `${g.dlcsComputed.length} disponível(is)` : 'Nenhum') },
      {
        label: 'Ações',
        fn: (g) =>
          `<div style="display:flex;gap:6px;flex-wrap:wrap;">
            <a class="button button--brand button--sm" href="${g.amazonUrl}" target="_blank" rel="noopener noreferrer">Amazon JP &#8599;&#xFE0E;</a>
            <a class="button button--sm" href="${g.storeUrls.eshopPrices}" target="_blank" rel="noopener noreferrer">eShop-Prices &#8599;&#xFE0E;</a>
          </div>`,
      },
    ];

    document.getElementById('compare-modal-body').innerHTML = `
      <table class="compare-table">
        <thead>
          <tr>
            <th>CRITÉRIO</th>
            ${games.map((g) => `<th style="color:var(--color-text);font-size:14px;text-transform:none;letter-spacing:0;">${escapeHtml(g.title)}</th>`).join('')}
          </tr>
        </thead>
        <tbody>
          ${rows.map((r) => `<tr><th>${r.label}</th>${games.map((g) => `<td>${r.fn(g)}</td>`).join('')}</tr>`).join('')}
        </tbody>
      </table>
    `;
    document.getElementById('compare-modal').classList.remove('hidden');
  }

  // ---------- Renderização Global ----------
  function renderApp() {
    renderHeaderRate();
    const allGames = getAllGames();
    updateNavBadges(allGames);
    renderCompareBar(allGames);

    const header = document.getElementById('site-header');
    const listView = document.getElementById('list-view');
    const detailView = document.getElementById('detail-view');

    document.querySelectorAll('.nav-link').forEach((a) => {
      a.classList.toggle('active', !state.detailGameId && a.dataset.section === state.section);
    });
    document.querySelectorAll('.qpill[data-preset]').forEach((btn) => {
      btn.classList.toggle('active', state.section === 'games' && btn.dataset.preset === state.preset);
    });

    if (state.detailGameId) {
      header.classList.add('header--inverted');
      listView.classList.add('hidden');
      detailView.classList.remove('hidden');
      renderDetailView(state.detailGameId);
    } else {
      header.classList.remove('header--inverted');
      detailView.classList.add('hidden');
      listView.classList.remove('hidden');
      renderGamesListView(allGames);
    }
    updateNbCalcGameChip(allGames);
  }

  // ---------- Tema Claro / Escuro & Backup ----------
  function initTheme() {
    const saved = localStorage.getItem(STORAGE_KEY_THEME) || 'dark';
    document.documentElement.className = saved === 'light' ? 'light-mode' : 'dark-mode';
    document.getElementById('btn-theme-toggle').textContent = saved === 'light' ? '🌙' : '☀';
  }

  function toggleTheme() {
    const isLight = document.documentElement.classList.contains('light-mode');
    const next = isLight ? 'dark' : 'light';
    document.documentElement.className = next === 'light' ? 'light-mode' : 'dark-mode';
    localStorage.setItem(STORAGE_KEY_THEME, next);
    document.getElementById('btn-theme-toggle').textContent = next === 'light' ? '🌙' : '☀';
  }

  function exportBackup() {
    const payload = { app: 'SwitchRadar', version: 2, exportedAt: new Date().toISOString(), fees: state.fees, user: state.user };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `switchradar-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Backup .json exportado!');
  }

  function importBackup(file) {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(reader.result);
        if (!parsed || !parsed.user) throw new Error('Inválido');
        state.user = { ...defaultUserState(), ...parsed.user };
        if (parsed.fees) {
          state.fees = parsed.fees;
          saveFees(state.fees);
          document.getElementById('input-spread').value = state.fees.spreadPct;
          document.getElementById('input-iof').value = state.fees.iofPct;
        }
        saveUserState();
        populateFilterOptions();
        renderApp();
        showToast('Backup restaurado com sucesso!');
      } catch (_) {
        showToast('Arquivo de backup JSON inválido.');
      }
    };
    reader.readAsText(file);
  }

  function resetAllFilters() {
    state.section = 'games';
    state.preset = 'popular';
    state.detailGameId = null;
    state.page = 1;
    state.filters = {
      search: '',
      sort: 'rank',
      verdict: 'all',
      platform: 'all',
      language: 'all',
      genre: 'all',
      franchise: 'all',
      maxBudgetBrl: 420,
      liveSaleOnly: false,
      amazonOnly: false,
      worthItOnly: false,
      hasDlcOnly: false,
      hideOwned: false,
    };
    syncFilterInputs();
    renderApp();
  }

  // ---------- Eventos ----------
  function bindEvents() {
    function closePopovers() {
      document.getElementById('calc-popover').classList.add('hidden');
      document.getElementById('menu-popover').classList.add('hidden');
    }

    document.getElementById('nav-brand').addEventListener('click', (e) => {
      e.preventDefault();
      resetAllFilters();
    });

    document.querySelectorAll('.nav-link').forEach((link) => {
      link.addEventListener('click', (e) => {
        e.preventDefault();
        state.section = link.dataset.section;
        state.detailGameId = null;
        state.page = 1;
        closePopovers();
        renderApp();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    });

    document.querySelectorAll('.qpill[data-preset]').forEach((btn) => {
      btn.addEventListener('click', () => applyPreset(btn.dataset.preset));
    });

    document.getElementById('btn-toggle-spotlight').addEventListener('click', () => {
      state.showSpotlight = !state.showSpotlight;
      renderApp();
    });

    document.getElementById('btn-toggle-calc').addEventListener('click', () => {
      document.getElementById('menu-popover').classList.add('hidden');
      document.getElementById('calc-popover').classList.toggle('hidden');
    });

    document.getElementById('btn-toggle-menu').addEventListener('click', () => {
      document.getElementById('calc-popover').classList.add('hidden');
      document.getElementById('menu-popover').classList.toggle('hidden');
    });

    document.getElementById('btn-theme-toggle').addEventListener('click', toggleTheme);

    // Câmbio & Perfis de Cartão Internacional
    function syncCardPresetUI() {
      const presetId = matchCardPresetId(state.fees);
      const topPreset = document.getElementById('select-card-preset');
      const widPreset = document.getElementById('nb-calc-preset');
      if (topPreset) topPreset.value = presetId;
      if (widPreset) widPreset.value = presetId;
      document.getElementById('input-spread').value = state.fees.spreadPct;
      document.getElementById('input-iof').value = state.fees.iofPct;
      const spreadLbl = document.getElementById('nb-spread-label');
      const iofLbl = document.getElementById('nb-iof-label');
      if (spreadLbl) spreadLbl.textContent = `${String(state.fees.spreadPct).replace('.', ',')}%`;
      if (iofLbl) iofLbl.textContent = `${state.fees.iofPct.toFixed(2).replace('.', ',')}%`;
    }

    function applyCardPresetById(presetId, triggerToast = true) {
      const preset = CARD_PRESETS.find((p) => p.id === presetId);
      if (!preset) return;
      state.fees = { spreadPct: preset.spreadPct, iofPct: preset.iofPct };
      saveFees(state.fees);
      syncCardPresetUI();
      renderApp();
      if (triggerToast) showToast(`Perfil aplicado: Spread ${preset.spreadPct}% + IOF ${preset.iofPct.toFixed(2).replace('.', ',')}%`);
    }

    syncCardPresetUI();
    document.getElementById('quick-jpy').addEventListener('input', updateQuickCalc);
    document.getElementById('btn-refresh-rate').addEventListener('click', () => refreshLiveRate(false));

    const topPresetEl = document.getElementById('select-card-preset');
    if (topPresetEl) {
      topPresetEl.addEventListener('change', (e) => {
        if (e.target.value !== 'custom') applyCardPresetById(e.target.value);
      });
    }

    document.getElementById('btn-apply-fees').addEventListener('click', () => {
      const sp = parseFloat(document.getElementById('input-spread').value);
      const iof = parseFloat(document.getElementById('input-iof').value);
      if (isNaN(sp) || isNaN(iof) || sp < 0 || iof < 0) return;
      state.fees = { spreadPct: sp, iofPct: iof };
      saveFees(state.fees);
      syncCardPresetUI();
      renderApp();
      showToast(`Taxas aplicadas: Spread ${sp}% + IOF ${iof}%`);
    });

    document.getElementById('btn-reset-fees').addEventListener('click', () => {
      state.fees = { ...DEFAULT_FEES };
      saveFees(state.fees);
      syncCardPresetUI();
      renderApp();
      showToast('Restaurado para taxa padrão (Spread 4% + IOF 3,50%).');
    });

    // Adicionar jogo customizado
    document.getElementById('btn-open-add-game').addEventListener('click', () => {
      closePopovers();
      document.getElementById('add-game-modal').classList.remove('hidden');
    });
    document.getElementById('btn-close-add-game').addEventListener('click', () => {
      document.getElementById('add-game-modal').classList.add('hidden');
    });
    document.getElementById('btn-cancel-add-game').addEventListener('click', () => {
      document.getElementById('add-game-modal').classList.add('hidden');
    });
    document.getElementById('form-add-custom-game').addEventListener('submit', (e) => {
      e.preventDefault();
      const title = document.getElementById('cg-title').value.trim();
      const asin = document.getElementById('cg-asin').value.trim().toUpperCase();
      const jpy = parseInt(document.getElementById('cg-jpy').value, 10);
      const br = parseFloat(document.getElementById('cg-br').value);
      const brLowRaw = parseFloat(document.getElementById('cg-br-low').value);
      const franchise = document.getElementById('cg-franchise').value.trim() || 'Outro';
      const platform = document.getElementById('cg-platform').value;
      const language = document.getElementById('cg-lang').value;
      if (!title || !asin || isNaN(jpy) || isNaN(br)) return;

      const today = new Date().toISOString().slice(0, 10);
      const newGame = {
        id: asin,
        title,
        jpTitle: `${title} | オンラインコード版`,
        platform,
        rankJp: null,
        publisher: franchise,
        genre: 'Ação / Aventura',
        franchise,
        language,
        languageNote: 'Jogo adicionado manualmente por você',
        releaseYear: new Date().getFullYear(),
        priceJpy: jpy,
        listPriceJpy: jpy,
        discountAmazonPct: 0,
        priceBr: br,
        brLowest: !isNaN(brLowRaw) && brLowRaw > 0 ? brLowRaw : br,
        priceBrNote: 'Preço informado por você',
        rating: null,
        reviews: 0,
        image: '',
        amazonUrl: `https://www.amazon.co.jp/dp/${encodeURIComponent(asin)}`,
        priceHistory: [{ date: today, jpy, note: 'Adicionado manualmente' }],
        dlcs: [],
        isUserCustom: true,
      };
      state.user.customGames = [newGame, ...(state.user.customGames || []).filter((g) => g.id !== asin)];
      saveUserState();
      populateFilterOptions();
      document.getElementById('add-game-modal').classList.add('hidden');
      e.target.reset();
      state.detailGameId = asin;
      renderApp();
      showToast(`"${title}" adicionado ao catálogo!`);
    });

    // Comparador
    document.getElementById('btn-open-compare').addEventListener('click', openCompareModal);
    document.getElementById('btn-clear-compare').addEventListener('click', () => { state.compareIds = []; renderApp(); });
    document.getElementById('btn-close-compare').addEventListener('click', () => { document.getElementById('compare-modal').classList.add('hidden'); });
    document.getElementById('compare-modal').addEventListener('click', (e) => {
      if (e.target.id === 'compare-modal') document.getElementById('compare-modal').classList.add('hidden');
    });

    // Backup
    document.getElementById('btn-export-json').addEventListener('click', exportBackup);
    document.getElementById('input-import-json').addEventListener('change', (e) => {
      if (e.target.files && e.target.files[0]) { importBackup(e.target.files[0]); e.target.value = ''; }
    });

    // Busca & Filtros
    const searchInput = document.getElementById('search-input');
    const clearSearch = document.getElementById('btn-clear-search');
    searchInput.addEventListener('input', (e) => {
      state.filters.search = e.target.value;
      clearSearch.classList.toggle('hidden', !e.target.value);
      state.page = 1;
      renderApp();
    });
    clearSearch.addEventListener('click', () => {
      searchInput.value = '';
      state.filters.search = '';
      clearSearch.classList.add('hidden');
      state.page = 1;
      renderApp();
    });

    document.getElementById('sort-select').addEventListener('change', (e) => { state.filters.sort = e.target.value; state.page = 1; renderApp(); });
    document.getElementById('btn-toggle-filters').addEventListener('click', () => { document.getElementById('advanced-filters-panel').classList.toggle('hidden'); });
    document.getElementById('btn-clear-filters').addEventListener('click', resetAllFilters);
    document.getElementById('btn-empty-reset').addEventListener('click', resetAllFilters);

    document.getElementById('filter-verdict').addEventListener('change', (e) => { state.filters.verdict = e.target.value; state.preset = ''; state.page = 1; renderApp(); });
    document.getElementById('filter-platform').addEventListener('change', (e) => { state.filters.platform = e.target.value; state.preset = ''; state.page = 1; renderApp(); });
    document.getElementById('filter-language').addEventListener('change', (e) => { state.filters.language = e.target.value; state.preset = ''; state.page = 1; renderApp(); });
    document.getElementById('filter-genre').addEventListener('change', (e) => { state.filters.genre = e.target.value; state.page = 1; renderApp(); });
    document.getElementById('filter-franchise').addEventListener('change', (e) => { state.filters.franchise = e.target.value; state.preset = ''; state.page = 1; renderApp(); });
    document.getElementById('filter-budget').addEventListener('input', (e) => {
      const v = parseInt(e.target.value, 10);
      state.filters.maxBudgetBrl = v;
      state.preset = '';
      state.page = 1;
      document.getElementById('budget-label').textContent = v >= 420 ? 'Sem limite' : `Até ${formatBRL(v)}`;
      renderApp();
    });

    document.getElementById('chk-live-sale').addEventListener('change', (e) => { state.filters.liveSaleOnly = e.target.checked; state.page = 1; renderApp(); });
    document.getElementById('chk-amazon-only').addEventListener('change', (e) => { state.filters.amazonOnly = e.target.checked; state.page = 1; renderApp(); });
    document.getElementById('chk-worth-it').addEventListener('change', (e) => { state.filters.worthItOnly = e.target.checked; state.page = 1; renderApp(); });
    document.getElementById('chk-has-dlc').addEventListener('change', (e) => { state.filters.hasDlcOnly = e.target.checked; state.page = 1; renderApp(); });
    document.getElementById('chk-hide-owned').addEventListener('change', (e) => { state.filters.hideOwned = e.target.checked; state.page = 1; renderApp(); });

    // Delegação global
    document.addEventListener('click', (e) => {
      if (e.target.closest('.js-stop-prop')) return;

      const pulseSales = e.target.closest('.js-pulse-sales');
      if (pulseSales) {
        applyPreset('live_sales');
        return;
      }

      const pulseBtn = e.target.closest('.js-pulse-verdict');
      if (pulseBtn) {
        const v = pulseBtn.dataset.verdict;
        state.filters.verdict = state.filters.verdict === v ? 'all' : v;
        state.preset = v === 'buy_jp' && state.filters.verdict === 'buy_jp' ? 'buy_jp' : '';
        state.page = 1;
        syncFilterInputs();
        renderApp();
        return;
      }

      const ownedBtn = e.target.closest('.js-toggle-owned');
      if (ownedBtn) {
        e.stopPropagation();
        const id = ownedBtn.dataset.gameId;
        const next = !state.user.ownedGames[id];
        if (next) state.user.ownedGames[id] = true;
        else delete state.user.ownedGames[id];
        saveUserState();
        renderApp();
        showToast(next ? '✓ Marcado como Já Comprado!' : 'Removido de Já Comprados.');
        return;
      }

      const wishBtn = e.target.closest('.js-toggle-wish');
      if (wishBtn) {
        e.stopPropagation();
        const id = wishBtn.dataset.gameId;
        const next = !state.user.wishlist[id];
        if (next) state.user.wishlist[id] = true;
        else delete state.user.wishlist[id];
        saveUserState();
        renderApp();
        showToast(next ? '♥ Adicionado à Wishlist!' : 'Removido da Wishlist.');
        return;
      }

      const cmpBtn = e.target.closest('.js-toggle-compare');
      if (cmpBtn) {
        e.stopPropagation();
        const id = cmpBtn.dataset.gameId;
        if (state.compareIds.includes(id)) {
          state.compareIds = state.compareIds.filter((x) => x !== id);
        } else {
          if (state.compareIds.length >= 3) { showToast('Você pode comparar até 3 jogos por vez.'); return; }
          state.compareIds.push(id);
        }
        renderApp();
        return;
      }

      const dlcBtn = e.target.closest('.js-toggle-dlc-owned');
      if (dlcBtn) {
        e.stopPropagation();
        const dlcId = dlcBtn.dataset.dlcId;
        const next = !state.user.ownedDlcs[dlcId];
        if (next) state.user.ownedDlcs[dlcId] = true;
        else delete state.user.ownedDlcs[dlcId];
        saveUserState();
        renderApp();
        showToast(next ? '✓ DLC/Upgrade marcada como Já Comprada!' : 'DLC desmarcada.');
        return;
      }

      const delCustom = e.target.closest('.js-delete-custom-game');
      if (delCustom) {
        const gid = delCustom.dataset.gameId;
        state.user.customGames = (state.user.customGames || []).filter((g) => g.id !== gid);
        saveUserState();
        populateFilterOptions();
        state.detailGameId = null;
        renderApp();
        showToast('Jogo customizado removido.');
        return;
      }

      const currBtn = e.target.closest('.js-chart-curr');
      if (currBtn) { state.chartCurrency = currBtn.dataset.curr; renderApp(); return; }

      const delHist = e.target.closest('.js-delete-history');
      if (delHist) {
        const gid = delHist.dataset.gameId;
        const hid = delHist.dataset.histId;
        state.user.customHistory[gid] = (state.user.customHistory[gid] || []).filter((h) => h.id !== hid);
        const raw = getRawCatalog().find((x) => x.id === gid);
        const merged = getMergedHistory(raw);
        if (merged.length) {
          const last = merged[merged.length - 1];
          if (last.isCustom) state.user.overridePriceJpy[gid] = last.jpy;
          else delete state.user.overridePriceJpy[gid];
        }
        saveUserState();
        renderApp();
        showToast('Registro removido do histórico.');
        return;
      }

      const pageGo = e.target.closest('.js-page-go');
      if (pageGo && !pageGo.disabled) {
        state.page = parseInt(pageGo.dataset.page, 10) || 1;
        renderApp();
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }

      const togglePageSize = e.target.closest('.js-toggle-page-size');
      if (togglePageSize) {
        state.pageSize = state.pageSize >= 999 ? 25 : 9999;
        state.page = 1;
        renderApp();
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }

      const gameRow = e.target.closest('[data-open-game]');
      if (gameRow) {
        closePopovers();
        state.detailGameId = gameRow.dataset.openGame;
        renderApp();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        closePopovers();
        closeNbCalcWidget();
        document.getElementById('compare-modal').classList.add('hidden');
        document.getElementById('add-game-modal').classList.add('hidden');
        if (state.detailGameId) { state.detailGameId = null; renderApp(); }
      }
    });

    bindNbCalcWidget();
  }

  // ---------- Widget Flutuante: Calculadora Câmbio Nubank (PTAX Diária — 6 moedas) ----------
  function updateNbCalcGameChip(allGames) {
    const chip = document.getElementById('nb-calc-game-chip');
    if (!chip) return;
    if (!state.detailGameId) {
      chip.classList.add('hidden');
      chip.dataset.jpy = '';
      return;
    }
    const g = allGames.find((x) => x.id === state.detailGameId);
    if (!g) {
      chip.classList.add('hidden');
      return;
    }
    chip.classList.remove('hidden');
    chip.dataset.jpy = String(g.effectiveJpy);
    chip.textContent = `🎮 Usar preço de ${g.title} (${formatJPY(g.effectiveJpy)})`;
  }

  function openNbCalcWidget() {
    const widget = document.getElementById('nb-calc-widget');
    const fab = document.getElementById('nb-calc-fab');
    if (!widget || !fab) return;
    const calcPop = document.getElementById('calc-popover');
    const menuPop = document.getElementById('menu-popover');
    if (calcPop) calcPop.classList.add('hidden');
    if (menuPop) menuPop.classList.add('hidden');
    widget.classList.remove('hidden');
    fab.setAttribute('aria-expanded', 'true');
    const spreadLbl = document.getElementById('nb-spread-label');
    const iofLbl = document.getElementById('nb-iof-label');
    if (spreadLbl) spreadLbl.textContent = `${String(state.fees.spreadPct).replace('.', ',')}%`;
    if (iofLbl) iofLbl.textContent = `${state.fees.iofPct.toFixed(2).replace('.', ',')}%`;
    const widPreset = document.getElementById('nb-calc-preset');
    if (widPreset) widPreset.value = matchCardPresetId(state.fees);
    const input = document.getElementById('nb-calc-valor');
    if (input) setTimeout(() => input.focus(), 60);
  }

  function closeNbCalcWidget() {
    const widget = document.getElementById('nb-calc-widget');
    const fab = document.getElementById('nb-calc-fab');
    if (!widget || !fab) return;
    widget.classList.add('hidden');
    fab.setAttribute('aria-expanded', 'false');
  }

  function toggleNbCalcWidget() {
    const widget = document.getElementById('nb-calc-widget');
    if (!widget) return;
    if (widget.classList.contains('hidden')) openNbCalcWidget();
    else closeNbCalcWidget();
  }

  async function runNbCalcQuery() {
    const inputValor = document.getElementById('nb-calc-valor');
    const selectMoeda = document.getElementById('nb-calc-moeda');
    const btn = document.getElementById('nb-calc-btn');
    const box = document.getElementById('nb-calc-result');
    const spanCotacao = document.getElementById('nb-cotacao-base');
    const spanData = document.getElementById('nb-data-ptax');
    const spanTotal = document.getElementById('nb-total');
    const spreadLbl = document.getElementById('nb-spread-label');
    const iofLbl = document.getElementById('nb-iof-label');

    const valor = parseFloat(inputValor.value);
    if (isNaN(valor) || valor <= 0) {
      showToast('Insira um valor válido para calcular o câmbio.');
      inputValor.focus();
      return;
    }

    const moeda = selectMoeda.value;
    const spreadMult = 1 + (Number(state.fees.spreadPct) || 0) / 100;
    const iofMult = 1 + (Number(state.fees.iofPct) || 0) / 100;

    if (spreadLbl) spreadLbl.textContent = `${String(state.fees.spreadPct).replace('.', ',')}%`;
    if (iofLbl) iofLbl.textContent = `${state.fees.iofPct.toFixed(2).replace('.', ',')}%`;

    box.classList.remove('hidden');
    btn.textContent = 'Calculando...';
    btn.disabled = true;
    spanCotacao.textContent = 'Buscando...';
    spanData.textContent = '...';
    spanTotal.textContent = '...';

    try {
      const live = await fetchLatestCurrencyPTAX(moeda);
      const calculoBase = valor * live.ptax;
      const totalComTaxas = calculoBase * spreadMult * iofMult;

      spanData.textContent = live.ptaxDate;
      spanCotacao.textContent = live.ptax.toFixed(4).replace('.', ',');
      spanTotal.textContent = totalComTaxas.toFixed(2).replace('.', ',');
    } catch (err) {
      // Fallback imediato caso JPY já esteja em cache e Bacen oscile
      if (moeda === 'JPY' && state.rate && state.rate.ptax) {
        const totalFallback = valor * state.rate.ptax * spreadMult * iofMult;
        spanData.textContent = `${state.rate.ptaxDate} (cache)`;
        spanCotacao.textContent = state.rate.ptax.toFixed(4).replace('.', ',');
        spanTotal.textContent = totalFallback.toFixed(2).replace('.', ',');
      } else {
        spanCotacao.textContent = 'Erro de conexão';
        spanData.textContent = 'Tente novamente';
        spanTotal.textContent = 'Erro';
      }
      console.error('[SwitchRadar PTAX Widget]', err);
    } finally {
      btn.textContent = 'Calcular Câmbio';
      btn.disabled = false;
    }
  }

  function bindNbCalcWidget() {
    const fab = document.getElementById('nb-calc-fab');
    const topBtn = document.getElementById('btn-topbar-nb-calc');
    const closeBtn = document.getElementById('btn-close-nb-calc');
    const calcBtn = document.getElementById('nb-calc-btn');
    const inputValor = document.getElementById('nb-calc-valor');
    const selectMoeda = document.getElementById('nb-calc-moeda');
    const selectPreset = document.getElementById('nb-calc-preset');
    const gameChip = document.getElementById('nb-calc-game-chip');

    if (fab) fab.addEventListener('click', toggleNbCalcWidget);
    if (topBtn) topBtn.addEventListener('click', toggleNbCalcWidget);
    if (closeBtn) closeBtn.addEventListener('click', closeNbCalcWidget);
    if (calcBtn) calcBtn.addEventListener('click', runNbCalcQuery);

    if (selectPreset) {
      selectPreset.addEventListener('change', (e) => {
        const preset = CARD_PRESETS.find((p) => p.id === e.target.value);
        if (!preset) return;
        state.fees = { spreadPct: preset.spreadPct, iofPct: preset.iofPct };
        saveFees(state.fees);
        const topPreset = document.getElementById('select-card-preset');
        if (topPreset) topPreset.value = preset.id;
        document.getElementById('input-spread').value = preset.spreadPct;
        document.getElementById('input-iof').value = preset.iofPct;
        const spreadLbl = document.getElementById('nb-spread-label');
        const iofLbl = document.getElementById('nb-iof-label');
        if (spreadLbl) spreadLbl.textContent = `${String(preset.spreadPct).replace('.', ',')}%`;
        if (iofLbl) iofLbl.textContent = `${preset.iofPct.toFixed(2).replace('.', ',')}%`;
        renderApp();
        showToast(`Cartão atualizado: Spread ${preset.spreadPct}% + IOF ${preset.iofPct.toFixed(2).replace('.', ',')}%`);
        if (inputValor && parseFloat(inputValor.value) > 0) runNbCalcQuery();
      });
    }

    if (inputValor) {
      inputValor.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          runNbCalcQuery();
        }
      });
    }

    if (selectMoeda) {
      selectMoeda.addEventListener('change', () => {
        const placeholders = {
          JPY: 'Ex: 7182',
          USD: 'Ex: 59.99',
          EUR: 'Ex: 59.99',
          GBP: 'Ex: 49.99',
          CAD: 'Ex: 79.99',
          ARS: 'Ex: 45000',
        };
        if (inputValor) inputValor.placeholder = placeholders[selectMoeda.value] || 'Ex: 100';
        if (inputValor && parseFloat(inputValor.value) > 0) {
          runNbCalcQuery();
        }
      });
    }

    if (gameChip) {
      gameChip.addEventListener('click', () => {
        const jpy = gameChip.dataset.jpy;
        if (!jpy) return;
        if (selectMoeda) selectMoeda.value = 'JPY';
        if (inputValor) inputValor.value = jpy;
        runNbCalcQuery();
      });
    }
  }

  function init() {
    initTheme();
    populateFilterOptions();
    bindEvents();
    renderApp();
    refreshLiveRate(true);
  }

  document.addEventListener('DOMContentLoaded', init);
})();
