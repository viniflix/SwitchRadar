/**
 * SwitchRadar — Comparador Inteligente Switch 2 & 1 (Japão × Brasil)
 * Capas Oficiais 100%, APIs Oficiais Nintendo (BR & JP), Histórico Multi-Plataforma
 * e Calculadora de Câmbio para Cartão Internacional (PTAX Diária) acoplada.
 */
(function () {
  const STORAGE_KEY_USER = 'switch_jp_deals_user_state_v1';
  const STORAGE_KEY_THEME = 'switch_jp_deals_theme_v1';
  const AMAZON_JP_TAG = 'switchradar-22';
  const AMAZON_JP_LIBRARY_URL = 'https://www.amazon.co.jp/gp/swvgdtt/your-account/manageDownloads.html';
  const NINTENDO_ACCOUNT_URL = 'https://accounts.nintendo.com/profile/edit';

  function withAmazonAffiliateTag(rawUrl) {
    if (!rawUrl) return rawUrl;
    try {
      const u = new URL(rawUrl);
      if (/amazon\.co\.jp$/i.test(u.hostname)) {
        if (!u.searchParams.get('tag')) {
          u.searchParams.set('tag', AMAZON_JP_TAG);
        }
        return u.toString();
      }
    } catch (_) {}
    return rawUrl;
  }

  const { icon, semDot } = window.LucideIcons;

  const {
    CARD_BRANDS,
    PAYMENT_PROFILES,
    DEFAULT_FEES,
    getProfileById,
    getBrandInfo,
    matchCardPresetId,
    loadFees,
    saveFees,
    loadCachedRate,
    fetchLivePTAX,
    fetchLatestCurrencyPTAX,
    analyzeYenTrend,
    convertJpyToBrl,
    convertCurrencyToBrl,
    formatForeignCurrency,
    formatBRL,
    formatApproxBRL,
    formatUSD,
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
  const FLAG_CL = `<svg class="flag-icon" viewBox="0 0 24 24" aria-label="Chile"><rect width="24" height="12" fill="#ffffff"/><rect y="12" width="24" height="12" fill="#d52b1e"/><rect width="11" height="12" fill="#0039a6"/><circle cx="5.5" cy="6" r="2.2" fill="#ffffff"/></svg>`;
  const FLAG_CO = `<svg class="flag-icon" viewBox="0 0 24 24" aria-label="Colômbia"><rect width="24" height="12" fill="#fcd116"/><rect y="12" width="24" height="6" fill="#003893"/><rect y="18" width="24" height="6" fill="#ce1126"/></svg>`;
  const FLAG_MX = `<svg class="flag-icon" viewBox="0 0 24 24" aria-label="México"><rect width="8" height="24" fill="#006847"/><rect x="8" width="8" height="24" fill="#ffffff"/><rect x="16" width="8" height="24" fill="#ce1126"/><circle cx="12" cy="12" r="2" fill="#8c5b32"/></svg>`;
  const FLAG_PE = `<svg class="flag-icon" viewBox="0 0 24 24" aria-label="Peru"><rect width="8" height="24" fill="#d91023"/><rect x="8" width="8" height="24" fill="#ffffff"/><rect x="16" width="8" height="24" fill="#d91023"/></svg>`;
  const FLAG_US = `<svg class="flag-icon" viewBox="0 0 24 24" aria-label="EUA"><rect width="24" height="24" fill="#b22234"/><rect y="3" width="24" height="2.5" fill="#ffffff"/><rect y="8" width="24" height="2.5" fill="#ffffff"/><rect y="13" width="24" height="2.5" fill="#ffffff"/><rect y="18" width="24" height="2.5" fill="#ffffff"/><rect width="12" height="13" fill="#3c3b6e"/></svg>`;
  const ICON_PROMO = `<span class="flag-icon" style="display:inline-flex;align-items:center;justify-content:center;background:var(--sem-info-bg);color:var(--sem-info);">${icon('trending-down', { size: 10 })}</span>`;
  const ICON_NUUVEM = `<span class="flag-icon" style="display:inline-flex;align-items:center;justify-content:center;background:rgba(56,189,248,0.18);color:#38bdf8;font-size:10.5px;font-weight:800;">N</span>`;
  const ICON_ENEBA = `<span class="flag-icon" style="display:inline-flex;align-items:center;justify-content:center;background:rgba(168,85,247,0.22);color:#c084fc;font-size:10.5px;font-weight:800;">E</span>`;

  const AMERICAS_META = {
    CL: { code: 'CL', label: 'Chile', nintendoCountry: 'Chile', currency: 'CLP', flag: FLAG_CL, cardNote: 'Cartão BR / conta global direto no Switch (varia por banco)' },
    CO: { code: 'CO', label: 'Colômbia', nintendoCountry: 'Colômbia', currency: 'COP', flag: FLAG_CO, cardNote: 'Cartão BR / conta global direto no Switch (varia por banco)' },
    MX: { code: 'MX', label: 'México', nintendoCountry: 'México', currency: 'MXN', flag: FLAG_MX, cardNote: 'Cartão BR / conta global direto no Switch (alta aprovação)' },
    PE: { code: 'PE', label: 'Peru', nintendoCountry: 'Peru', currency: 'PEN', flag: FLAG_PE, cardNote: 'Cartão BR / conta global direto no Switch (varia por banco)' },
    US: { code: 'US', label: 'EUA', nintendoCountry: 'Estados Unidos', currency: 'USD', flag: FLAG_US, cardNote: 'Cartão BR / Wise / Nomad (use ZIP 99701 Alasca sem imposto)' },
  };

  const state = {
    rate: loadCachedRate(),
    fees: loadFees(),
    user: loadUserState(),
    section: 'games',
    preset: 'popular',
    detailGameId: null,
    buyGuideTab: null,
    chartCurrency: 'BRL',
    showSpotlight: true,
    page: 1,
    pageSize: 25,
    compareIds: [],
    filters: {
      search: '',
      sort: 'rank',
      verdict: 'all',
      winningStore: 'all',
      minDiscountPct: 0,
      platform: 'all',
      language: 'all',
      genre: 'all',
      franchise: 'all',
      maxBudgetBrl: 420,
      liveSaleOnly: false,
      endingSoonOnly: false,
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
      targetPrices: {},
      customHistory: {},
      overridePriceJpy: {},
      overridePriceBr: {},
      overrideBrLow: {},
      altStorePrices: {},
      customGames: [],
      notes: {},
      amazonCaptures: {},
      amazonAsin: {},
      skipAmazonGuide: false,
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

  // ---------- Frescor do preço Amazon JP: verificado, estimado ou desatualizado ----------
  const AMAZON_STALE_DAYS = 7;
  let amazonFactorCache = { key: '', byPublisher: {}, global: 0.9 };

  function daysSinceIso(iso) {
    const t = new Date(iso).getTime();
    if (!t) return 999;
    return Math.max(0, Math.floor((Date.now() - t) / 86400000));
  }

  function medianOf(arr) {
    const s = [...arr].sort((a, b) => a - b);
    const m = Math.floor(s.length / 2);
    return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
  }

  function getAmazonFactors() {
    const caps = state.user.amazonCaptures || {};
    const key = `${Object.keys(caps).length}:${Object.values(caps).reduce((s, c) => s + (c.ts || 0), 0)}:${window.LIVE_PRICES?.updatedAt || ''}`;
    if (amazonFactorCache.key === key) return amazonFactorCache;
    const samples = {};
    const all = [];
    for (const g of window.CATALOG_GAMES) {
      const live = getLiveEntry(g.id);
      if (!live || !(live.jpReg > 0)) continue;
      const cap = caps[g.id];
      let price = null;
      if (cap && cap.price > 0) price = cap.price;
      else if (g.sourceType !== 'eshop_jp' && g.priceJpy > 0) price = g.priceJpy;
      if (!price) continue;
      const ratio = price / live.jpReg;
      if (ratio < 0.5 || ratio > 1.05) continue;
      const pub = (g.publisher || 'x').toLowerCase();
      (samples[pub] = samples[pub] || []).push(ratio);
      all.push(ratio);
    }
    const byPublisher = {};
    for (const [pub, arr] of Object.entries(samples)) {
      if (arr.length >= 3) byPublisher[pub] = medianOf(arr);
    }
    amazonFactorCache = { key, byPublisher, global: all.length >= 5 ? medianOf(all) : 0.9 };
    return amazonFactorCache;
  }

  /**
   * Define o preço da Amazon JP usado nos cálculos e o seu nível de confiança:
   *  - verified: capturado/curado há até 7 dias
   *  - estimated: mais antigo, recalculado pelo preço ao vivo da eShop JP × fator de desconto aprendido por publisher
   *  - stale: mais antigo e sem referência ao vivo para estimar
   */
  function resolveAmazonPrice(game, live, capture) {
    const histLast = (game.priceHistory || []).slice(-1)[0];
    const catalogDate = histLast ? histLast.date : null;
    const sources = [];
    if (capture && capture.price > 0) {
      sources.push({ price: capture.price, ageDays: daysSinceIso(capture.ts), checkedAt: capture.ts, kind: 'capture' });
    }
    if (game.sourceType !== 'eshop_jp' && game.priceJpy > 0 && catalogDate) {
      sources.push({ price: game.priceJpy, ageDays: daysSinceIso(catalogDate + 'T12:00:00'), checkedAt: catalogDate, kind: 'catalog' });
    }
    sources.sort((a, b) => a.ageDays - b.ageDays);
    const newest = sources[0];
    if (newest && newest.ageDays <= AMAZON_STALE_DAYS) {
      return { price: newest.price, status: 'verified', ageDays: newest.ageDays, checkedAt: newest.checkedAt };
    }
    const ref = live && live.jpCurrent > 0 ? live.jpCurrent : null;
    if (ref) {
      const f = getAmazonFactors();
      const factor = f.byPublisher[(game.publisher || 'x').toLowerCase()] || f.global;
      return {
        price: Math.round(ref * factor),
        status: 'estimated',
        ageDays: newest ? newest.ageDays : null,
        checkedAt: newest ? newest.checkedAt : null,
        factor,
      };
    }
    return {
      price: newest ? newest.price : game.priceJpy,
      status: 'stale',
      ageDays: newest ? newest.ageDays : null,
      checkedAt: newest ? newest.checkedAt : null,
    };
  }

  function freshnessBadge(g) {
    if (!g.isAmazonDirect || !g.amazonStatus) return '';
    if (g.amazonStatus === 'verified') {
      const d = g.amazonAgeDays || 0;
      return `<span class="fresh-badge fresh-badge--ok" title="Preço da Amazon JP confirmado">${d === 0 ? 'Verificado hoje' : `Verificado há ${d}d`}</span>`;
    }
    if (g.amazonStatus === 'estimated') {
      return `<span class="fresh-badge fresh-badge--est" title="Estimado pela eShop JP × desconto típico da Amazon. Confirme antes de comprar.">Estimado</span>`;
    }
    return `<span class="fresh-badge fresh-badge--stale" title="Sem verificação recente e sem referência ao vivo">Desatualizado</span>`;
  }

  function computeGame(game) {
    const live = getLiveEntry(game.id);

    // Preço JP: respeita override manual; senão usa o preço Amazon (verificado/capturado/estimado) ou a promoção ao vivo na eShop JP
    const manualJpy = state.user.overridePriceJpy[game.id];
    const jpLiveCurrent = live && live.jpCurrent > 0 ? live.jpCurrent : null;
    const jpOnSaleLive = Boolean(live && live.jpOnSale);

    const capture = state.user.amazonCaptures[game.id] || null;
    const linkedAsin = state.user.amazonAsin[game.id] || null;
    const isAmazonDirect = game.sourceType !== 'eshop_jp' || Boolean(capture);
    const amazonUrl = withAmazonAffiliateTag(linkedAsin ? `https://www.amazon.co.jp/dp/${linkedAsin}` : game.amazonUrl);
    const amz = isAmazonDirect ? resolveAmazonPrice(game, live, capture) : null;
    const baseJpy = typeof manualJpy === 'number' && manualJpy > 0 ? manualJpy : amz ? amz.price : game.priceJpy;
    const jpy =
      typeof manualJpy === 'number' && manualJpy > 0
        ? manualJpy
        : !isAmazonDirect && jpLiveCurrent
        ? jpLiveCurrent
        : jpLiveCurrent && jpLiveCurrent < baseJpy
        ? jpLiveCurrent
        : baseJpy;
    const amazonStatus = amz ? amz.status : null;
    const amazonAgeDays = amz ? amz.ageDays : null;
    const amazonPromoHint = Boolean(isAmazonDirect && jpOnSaleLive && amz && amz.status !== 'verified');

    // Preço BR: usa preço ao vivo sincronizado da API oficial da Nintendo BR (incluindo promoção ativa!)
    const manualBr = state.user.overridePriceBr[game.id];
    const brReg = live && live.brReg > 0 ? live.brReg : game.priceBr;
    const brLiveCurrent = live && live.brCurrent > 0 ? live.brCurrent : brReg;
    const brPrice = typeof manualBr === 'number' && manualBr > 0 ? manualBr : brLiveCurrent;
    const brOnSaleLive = Boolean(live && live.brOnSale && !(typeof manualBr === 'number' && manualBr > 0));
    const brDiscountPctLive = brOnSaleLive ? live.brDiscountPct : 0;
    const brSaleEndsFmt = brOnSaleLive ? formatShortEndDate(live.brSaleEnds) : '';
    const jpSaleEndsFmt = jpOnSaleLive ? formatShortEndDate(live.jpSaleEnds) : '';

    const conv = convertJpyToBrl(jpy, state.rate, state.fees);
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
      ? `Oferta ativa na eShop BR (-${brDiscountPctLive}%${brSaleEndsFmt ? ` · até ${brSaleEndsFmt}` : ''})`
      : basePromo.brLowestNote;
    const savingsVsLow = brLowest - brl;

    // eShops das Américas sincronizadas pela API oficial Nintendo (CO, CL, MX, PE, US — cartão BR direto no Switch)
    const americasDeals = [];
    if (live && live.americas) {
      for (const [code, entry] of Object.entries(live.americas)) {
        const meta = AMERICAS_META[code];
        if (!meta || !entry || !(entry.curP > 0)) continue;
        const cur = entry.cur || meta.currency;
        const amConv = convertCurrencyToBrl(entry.curP, cur, state.rate, state.fees);
        const amRegConv = entry.reg && entry.reg > entry.curP ? convertCurrencyToBrl(entry.reg, cur, state.rate, state.fees) : null;
        const lowRaw = entry.low && entry.low > 0 ? entry.low : entry.curP;
        const amLowConv = lowRaw === entry.curP ? amConv : convertCurrencyToBrl(lowRaw, cur, state.rate, state.fees);
        americasDeals.push({
          code,
          label: meta.label,
          nintendoCountry: meta.nintendoCountry,
          flag: meta.flag,
          cardNote: meta.cardNote,
          currency: cur,
          rawPrice: entry.curP,
          regPrice: entry.reg || entry.curP,
          rawFormatted: formatForeignCurrency(entry.curP, cur),
          regFormatted: formatForeignCurrency(entry.reg || entry.curP, cur),
          onSale: Boolean(entry.sale),
          discountPct: entry.pct || 0,
          ends: entry.ends || null,
          saleEndsFmt: entry.sale ? formatShortEndDate(entry.ends) : '',
          conv: amConv,
          brl: amConv.totalBrl,
          regBrl: amRegConv ? amRegConv.totalBrl : null,
          lowPrice: lowRaw,
          lowFormatted: formatForeignCurrency(lowRaw, cur),
          lowBrl: amLowConv.totalBrl,
          lowDate: entry.lowDate || null,
          lowPct: entry.lowPct || 0,
        });
      }
      americasDeals.sort((a, b) => a.brl - b.brl);
    }
    const bestAmericas = americasDeals[0] || null;
    const bestAmericasLow = americasDeals.length
      ? [...americasDeals].sort((a, b) => a.lowBrl - b.lowBrl)[0]
      : null;
    const americasOnSaleLive = americasDeals.some((d) => d.onSale);
    const brLowestObserved = live?.brLowestObserved || null;
    const brLowestDate = live?.brLowestDate || null;
    const jpLowestObserved = live?.jpLowestObserved || jpLiveCurrent || null;
    const jpLowestDate = live?.jpLowestDate || null;

    // Urgência de oferta (horas restantes até acabar a promoção mais próxima nas 7 regiões)
    const nowMs = Date.now();
    const saleEndDates = [];
    if (brOnSaleLive && live?.brSaleEnds) saleEndDates.push(live.brSaleEnds);
    if (jpOnSaleLive && live?.jpSaleEnds) saleEndDates.push(live.jpSaleEnds);
    americasDeals.forEach((d) => {
      if (d.onSale && d.ends) saleEndDates.push(d.ends);
    });
    let soonestSaleHours = null;
    for (const iso of saleEndDates) {
      const diffH = (new Date(iso).getTime() - nowMs) / 3600000;
      if (diffH > 0 && (soonestSaleHours == null || diffH < soonestSaleHours)) {
        soonestSaleHours = diffH;
      }
    }
    const isEndingSoon = soonestSaleHours != null && soonestSaleHours <= 48;
    const targetPriceRaw = Number((state.user.targetPrices || {})[game.id] || 0);
    const targetPrice = targetPriceRaw > 0 ? targetPriceRaw : null;

    const verdict = computeVerdict(brl, brPrice, brLowest, saleFreq, bestAmericas);

    // Melhor opção real disponível hoje (entre Amazon JP / eShop JP, eShop BR e eShops das Américas)
    const jpIsEshopBetter = !isAmazonDirect || (jpLiveCurrent && jpLiveCurrent < baseJpy && !(typeof manualJpy === 'number' && manualJpy > 0));
    const jpStoreId = jpIsEshopBetter ? 'eshop_jp' : 'amazon_jp';
    const storeUrlsRaw = buildStoreUrls({ ...game, amazonUrl });
    const storeUrls = { ...storeUrlsRaw, amazonJp: withAmazonAffiliateTag(storeUrlsRaw.amazonJp || amazonUrl) };

    const candidates = [
      {
        storeId: jpStoreId,
        country: 'JP',
        label: jpStoreId === 'amazon_jp' ? 'Amazon JP' : 'eShop JP',
        shortLabel: jpStoreId === 'amazon_jp' ? 'Amazon JP' : 'eShop JP',
        brl,
        isApprox: true,
        rawFormatted: formatJPY(jpy),
        flag: FLAG_JP,
        url: jpStoreId === 'amazon_jp' ? amazonUrl : storeUrls.eshopJp,
        isExternal: true,
      },
      {
        storeId: 'eshop_br',
        country: 'BR',
        label: 'eShop Brasil',
        shortLabel: 'eShop BR',
        brl: brPrice,
        isApprox: false,
        rawFormatted: formatBRL(brPrice),
        flag: FLAG_BR,
        url: storeUrls.eshopBr,
        isExternal: true,
      },
    ];
    if (bestAmericas) {
      candidates.push({
        storeId: 'eshop_americas',
        country: bestAmericas.code,
        label: `eShop ${bestAmericas.label}`,
        shortLabel: `eShop ${bestAmericas.code}`,
        brl: bestAmericas.brl,
        isApprox: true,
        rawFormatted: bestAmericas.rawFormatted,
        flag: bestAmericas.flag,
        url: null,
        isExternal: false,
        americas: bestAmericas,
      });
    }
    candidates.sort((a, b) => a.brl - b.brl);
    let bestOverall = candidates[0];
    // Se eShop BR empata (diferença <= R$ 1,50), prioriza BR pela praticidade (0% IOF, sem trocar país)
    if (bestOverall.storeId !== 'eshop_br' && brPrice - bestOverall.brl <= 1.5) {
      bestOverall = candidates.find((c) => c.storeId === 'eshop_br') || bestOverall;
    }
    bestOverall.savingsVsBr = brPrice - bestOverall.brl;
    bestOverall.savingsPctVsBr = brPrice > 0 ? (bestOverall.savingsVsBr / brPrice) * 100 : 0;

    const alt = state.user.altStorePrices[game.id] || {};
    const enebaFeePct = typeof alt.enebaFeePct === 'number' ? alt.enebaFeePct : 9;
    const enebaFinal =
      typeof alt.enebaRaw === 'number' && alt.enebaRaw > 0
        ? alt.enebaRaw * (1 + enebaFeePct / 100)
        : null;
    const nuuvemPrice = typeof alt.nuuvem === 'number' && alt.nuuvem > 0 ? alt.nuuvem : null;

    const dlcsComputed = (game.dlcs || []).map((dlc) => {
      const dConv = convertJpyToBrl(dlc.priceJpy, state.rate, state.fees);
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
      amazonUrl,
      amazonStatus,
      amazonAgeDays,
      amazonCheckedAt: amz ? amz.checkedAt : null,
      amazonPromoHint,
      isAmazonLinked: Boolean(linkedAsin),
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
      americasDeals,
      bestAmericas,
      bestAmericasLow,
      americasOnSaleLive,
      brLowestObserved,
      brLowestDate,
      jpLowestObserved,
      jpLowestDate,
      soonestSaleHours,
      isEndingSoon,
      targetPrice,
      hitTarget: Boolean(targetPrice && bestOverall.brl <= targetPrice),
      bestOverall,
      verdict,
      alt: {
        enebaRaw: alt.enebaRaw || null,
        enebaFeePct,
        enebaFinal,
        nuuvemPrice,
      },
      storeUrls,
      isOwned: !!state.user.ownedGames[game.id],
      isWish: !!state.user.wishlist[game.id],
      isCompared: state.compareIds.includes(game.id),
      dlcsComputed: dlcsComputed.map((d) => ({ ...d, amazonUrl: withAmazonAffiliateTag(d.amazonUrl) })),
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
    if (savingsBrl < 0) return `<span class="discount discount--muted">BR menor</span>`;
    const pct = Math.round(savingsPct);
    if (pct >= 28) return `<span class="discount discount--error">-${pct}%</span>`;
    if (pct >= 18) return `<span class="discount discount--warning">-${pct}%</span>`;
    if (pct >= 1) return `<span class="discount discount--info">-${pct}%</span>`;
    return `<span class="discount discount--muted">Mesmo preço</span>`;
  }

  function langMetaHtml(lang) {
    if (lang === 'pt-br') return `<span class="meta-lang-pt">PT-BR</span>`;
    if (lang === 'en') return `<span class="meta-lang-en">Inglês</span>`;
    return `<span class="meta-lang-jp">Apenas JP</span>`;
  }

  function verdictTone(code) {
    if (code === 'buy_jp') return 'positive';
    if (code === 'buy_americas') return 'info';
    if (code === 'wait_br') return 'warning';
    return 'negative';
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
    return `<div style="display:flex;align-items:center;justify-content:center;width:100%;height:100%;color:var(--text-tertiary);">${icon('shopping-bag', { size: 22 })}</div>`;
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
    const per1000 = convertJpyToBrl(1000, r, state.fees);
    const activeProfile = getProfileById(matchCardPresetId(state.fees));
    const profileShort = activeProfile ? activeProfile.shortName : `Personalizado (${state.fees.spreadPct}% + ${state.fees.iofPct}%)`;
    dot.className = 'status-dot ' + (r.source === 'live' ? 'live' : r.error ? 'error' : '');
    lbl.textContent = `¥1.000 ${formatApproxBRL(per1000.totalBrl)}`;

    const src = r.source === 'live' ? 'Ao vivo' : r.source === 'cache' ? 'Cache' : 'Ref.';
    const comBadge = r.commercialSource && r.commercialSource !== 'fallback' ? ` · Com. JPY R$ ${r.commercialJpy.toFixed(4).replace('.', ',')}` : '';
    summary.innerHTML =
      `PTAX USD <strong>R$ ${r.ptaxUsd.toFixed(4).replace('.', ',')}</strong> · JPY <strong>R$ ${r.ptax.toFixed(4).replace('.', ',')}</strong> (${src})<br>` +
      `<span>${escapeHtml(profileShort)} · ¥1.000 ${formatApproxBRL(per1000.totalBrl)}${comBadge}</span>`;

    const noteEl = document.getElementById('top-profile-note');
    if (noteEl) {
      const pNote = activeProfile ? activeProfile.note : `Spread ${state.fees.spreadPct}% + IOF ${state.fees.iofPct}%.`;
      noteEl.textContent = `${pNote} Valores em ≈ R$ são estimativas (±1%).`;
    }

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
    const cAmericas = allGames.filter((g) => g.verdict.code === 'buy_americas').length;
    const cWait = allGames.filter((g) => g.verdict.code === 'wait_br').length;
    const cBr = allGames.filter((g) => g.verdict.code === 'buy_br').length;
    const cSales = allGames.filter((g) => g.brOnSaleLive || g.jpOnSaleLive || g.americasOnSaleLive).length;
    const sign = trend.deltaPct >= 0 ? '+' : '';
    const syncDate = window.LIVE_PRICES?.updatedAt
      ? new Date(window.LIVE_PRICES.updatedAt).toLocaleDateString('pt-BR') + ' ' + new Date(window.LIVE_PRICES.updatedAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
      : '';

    const moodDot = trend.mood === 'good' ? 'positive' : trend.mood === 'bad' ? 'negative' : 'info';
    const shortTrendLabel =
      trend.mood === 'good'
        ? 'Iene favorável hoje'
        : trend.mood === 'bad'
        ? 'Iene alto hoje'
        : 'Iene na média';
    const isSalesActive = Boolean(state.filters.liveSaleOnly);
    const isJpActive = state.filters.verdict === 'buy_jp';
    const isAmericasActive = state.filters.verdict === 'buy_americas';
    const isWaitActive = state.filters.verdict === 'wait_br';
    const isBrActive = state.filters.verdict === 'buy_br';

    bar.innerHTML = `
      <div class="pulse-left">
        <span class="pulse-fx-status">
          ${semDot(moodDot)}
          <span class="yen-mood--${trend.mood}">${shortTrendLabel}</span>
          <span>(${sign}${trend.deltaPct.toFixed(1)}% · 30d)</span>
        </span>
        ${syncDate ? `<span class="pulse-sep">·</span><span class="pulse-sync">${icon('refresh-cw', { size: 12 })} Nintendo API ${syncDate}</span>` : ''}
      </div>
      <div class="pulse-stats" role="group" aria-label="Filtros rápidos de decisão">
        <button type="button" class="pulse-stat-btn pulse-stat-btn--sale js-pulse-sales ${isSalesActive ? 'is-active' : ''}" data-preset="live_sales" aria-pressed="${isSalesActive}">${semDot('info')}<strong>${cSales}</strong> Em oferta</button>
        <button type="button" class="pulse-stat-btn pulse-stat-btn--jp js-pulse-verdict ${isJpActive ? 'is-active' : ''}" data-verdict="buy_jp" data-preset="buy_jp" aria-pressed="${isJpActive}">${semDot('positive')}<strong>${cJp}</strong> Melhor no JP</button>
        ${cAmericas > 0 ? `<button type="button" class="pulse-stat-btn pulse-stat-btn--americas js-pulse-verdict ${isAmericasActive ? 'is-active' : ''}" data-verdict="buy_americas" aria-pressed="${isAmericasActive}">${semDot('info')}<strong>${cAmericas}</strong> Américas</button>` : ''}
        <button type="button" class="pulse-stat-btn pulse-stat-btn--wait js-pulse-verdict ${isWaitActive ? 'is-active' : ''}" data-verdict="wait_br" aria-pressed="${isWaitActive}">${semDot('warning')}<strong>${cWait}</strong> Aguardar BR</button>
        <button type="button" class="pulse-stat-btn pulse-stat-btn--br js-pulse-verdict ${isBrActive ? 'is-active' : ''}" data-verdict="buy_br" aria-pressed="${isBrActive}">${semDot('negative')}<strong>${cBr}</strong> Melhor BR</button>
      </div>
    `;
  }

  function updateSpotlightNavState() {
    const grid = document.getElementById('spotlight-grid');
    const prevBtn = document.getElementById('btn-spot-prev');
    const nextBtn = document.getElementById('btn-spot-next');
    if (!grid || !prevBtn || !nextBtn) return;

    const maxScroll = Math.max(0, grid.scrollWidth - grid.clientWidth);
    const atStart = grid.scrollLeft <= 2;
    const atEnd = maxScroll <= 2 || grid.scrollLeft >= maxScroll - 2;

    prevBtn.disabled = atStart;
    prevBtn.classList.toggle('is-edge', atStart);
    nextBtn.disabled = atEnd;
    nextBtn.classList.toggle('is-edge', atEnd);
  }

  function renderSpotlight(allGames) {
    const sec = document.getElementById('spotlight-section');
    const wrap = document.getElementById('spotlight-carousel-wrap');
    const grid = document.getElementById('spotlight-grid');
    const toggleBtn = document.getElementById('btn-toggle-spotlight');

    // Mostra vitrine apenas na home "Jogos" sem busca ativa
    if (state.section !== 'games' || state.filters.search.trim() !== '') {
      sec.classList.add('hidden');
      return;
    }
    sec.classList.remove('hidden');
    toggleBtn.textContent = state.showSpotlight ? 'Ocultar' : 'Mostrar destaques';
    if (wrap) wrap.classList.toggle('hidden', !state.showSpotlight);
    grid.classList.toggle('hidden', !state.showSpotlight);
    if (!state.showSpotlight) return;

    // Seleciona até 10 melhores economias reais frente ao piso BR (Amazon JP + eShops Américas, até 2 por franquia)
    const ranked = allGames
      .filter((g) => !g.isOwned && (g.verdict.code === 'buy_jp' || g.verdict.code === 'buy_americas') && g.language !== 'jp-only')
      .sort((a, b) => b.insights.dealScore - a.insights.dealScore || b.bestOverall.savingsVsBr - a.bestOverall.savingsVsBr);

    const picks = [];
    const franchiseCount = {};
    for (const g of ranked) {
      if (picks.length >= 10) break;
      const f = g.franchise || g.title;
      if ((franchiseCount[f] || 0) >= 2 && ranked.length > 14) continue;
      franchiseCount[f] = (franchiseCount[f] || 0) + 1;
      picks.push(g);
    }

    grid.innerHTML = picks
      .map((g) => {
        const best = g.bestOverall;
        const bestPriceStr = best.isApprox ? formatApproxBRL(best.brl) : formatBRL(best.brl);
        return `
          <article class="spot-card" data-open-game="${g.id}">
            <div class="spot-cover-wrap">
              ${renderCoverImg(g)}
              <span class="spot-badge-tl">${platformText(g.platform)}</span>
              <span class="spot-badge-tr">${renderDiscountBadge(best.savingsPctVsBr, best.savingsVsBr)}</span>
            </div>
            <div class="spot-body">
              <div class="spot-title">${escapeHtml(g.title)}</div>
              <div class="spot-prices">
                <span class="spot-price-now">${bestPriceStr}</span>
                <span class="spot-price-old">${formatBRL(g.effectiveBr)}</span>
              </div>
              <div class="spot-save-line">${icon('check', { size: 12 })} ${escapeHtml(best.shortLabel)} · -${formatBRL(best.savingsVsBr)} (${escapeHtml(best.rawFormatted)})</div>
            </div>
          </article>
        `;
      })
      .join('');

    requestAnimationFrame(updateSpotlightNavState);
  }

  function updateQuickCalc() {
    const qInput = document.getElementById('quick-jpy');
    const out = document.getElementById('quick-brl-result');
    const sub = document.getElementById('quick-breakdown-result');
    if (!qInput || !out || !sub) return;
    const val = parseFloat(qInput.value);
    if (isNaN(val) || val <= 0) {
      out.textContent = 'R$ —';
      sub.textContent = 'Digite um valor em ¥';
      return;
    }
    const c = convertJpyToBrl(val, state.rate, state.fees);
    out.textContent = formatApproxBRL(c.totalBrl);
    const bridgeTxt = c.usedDoubleConversion ? `${formatUSD(c.usdAmount)} · ` : '';
    sub.textContent = `${bridgeTxt}Base ${formatBRL(c.baseBrl)} + Spread ${formatBRL(c.spreadBrl)} + IOF ${formatBRL(c.iofBrl)}`;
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
    state.filters.winningStore = 'all';
    state.filters.minDiscountPct = 0;
    state.filters.platform = 'all';
    state.filters.language = 'all';
    state.filters.franchise = 'all';
    state.filters.maxBudgetBrl = 420;
    state.filters.liveSaleOnly = false;
    state.filters.endingSoonOnly = false;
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
    const wsEl = document.getElementById('filter-winning-store');
    if (wsEl) wsEl.value = f.winningStore || 'all';
    const mdEl = document.getElementById('filter-min-discount');
    if (mdEl) mdEl.value = String(f.minDiscountPct || 0);
    document.getElementById('filter-platform').value = f.platform;
    document.getElementById('filter-language').value = f.language;
    document.getElementById('filter-genre').value = f.genre;
    document.getElementById('filter-franchise').value = f.franchise;
    document.getElementById('filter-budget').value = f.maxBudgetBrl;
    document.getElementById('budget-label').textContent =
      f.maxBudgetBrl >= 420 ? 'Sem limite' : `Até ${formatBRL(f.maxBudgetBrl)}`;
    document.getElementById('chk-live-sale').checked = f.liveSaleOnly;
    const esEl = document.getElementById('chk-ending-soon');
    if (esEl) esEl.checked = Boolean(f.endingSoonOnly);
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
      (f.winningStore && f.winningStore !== 'all') ||
      (f.minDiscountPct && f.minDiscountPct > 0) ||
      f.platform !== 'all' ||
      f.language !== 'all' ||
      f.genre !== 'all' ||
      f.franchise !== 'all' ||
      f.maxBudgetBrl < 420 ||
      f.liveSaleOnly ||
      f.endingSoonOnly ||
      f.amazonOnly ||
      f.worthItOnly ||
      f.hasDlcOnly ||
      f.hideOwned ||
      f.search.trim() !== ''
    );
  }

  // ---------- Motor de Pesquisa Inteligente (Normalização + Sinônimos + Operadores + Fuzzy) ----------
  const SEARCH_ALIASES = {
    botw: 'breath of the wild',
    totk: 'tears of the kingdom',
    oot: 'ocarina of time',
    mk8: 'mario kart 8',
    mk8d: 'mario kart 8',
    ssbu: 'super smash bros',
    smash: 'super smash bros',
    acnh: 'animal crossing',
    smbw: 'super mario bros wonder',
    sm3dw: 'super mario 3d world',
    smo: 'super mario odyssey',
    ttyd: 'thousand year door',
    p5r: 'persona 5 royal',
    p4g: 'persona 4 golden',
    p3r: 'persona 3 reload',
    p3p: 'persona 3 portable',
    smt: 'shin megami tensei',
    dq: 'dragon quest',
    ff: 'final fantasy',
    re4: 'resident evil 4',
    re5: 'resident evil 5',
    re6: 'resident evil 6',
    re7: 'resident evil 7',
    dmc: 'devil may cry',
    mhr: 'monster hunter rise',
    mhgu: 'monster hunter generations',
    fe: 'fire emblem',
    fe3h: 'fire emblem three houses',
    dk: 'donkey kong',
    dkc: 'donkey kong country',
    xc2: 'xenoblade chronicles 2',
    xc3: 'xenoblade chronicles 3',
    xcx: 'xenoblade chronicles x',
    pla: 'pokemon legends arceus',
    plza: 'pokemon legends z a',
  };

  function normSearch(s) {
    return String(s || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[™®©:'’\-_/]+/g, ' ')
      .replace(/[^a-z0-9\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function editDistanceMax2(a, b) {
    if (Math.abs(a.length - b.length) > 2) return 3;
    const m = a.length, n = b.length;
    let prev = new Array(n + 1);
    let curr = new Array(n + 1);
    for (let j = 0; j <= n; j++) prev[j] = j;
    for (let i = 1; i <= m; i++) {
      curr[0] = i;
      let minRow = i;
      for (let j = 1; j <= n; j++) {
        const cost = a[i - 1] === b[j - 1] ? 0 : 1;
        curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
        if (curr[j] < minRow) minRow = curr[j];
      }
      if (minRow > 2) return 3;
      const tmp = prev; prev = curr; curr = tmp;
    }
    return prev[n];
  }

  function scoreSearchMatch(g, queryTokens) {
    if (!queryTokens.length) return 1;
    const normTitle = normSearch(g.title);
    const titleWords = normTitle.split(' ');
    const dlcStr = g.dlcsComputed.map((d) => `${d.title} ${d.id}`).join(' ');
    const langStr = g.language === 'pt-br' ? 'pt br portugues' : g.language === 'en' ? 'ingles english' : 'japones jp';
    const fullHay = normSearch(`${g.title} ${g.jpTitle} ${g.franchise} ${g.publisher} ${g.genre} ${g.id} ${langStr} ${dlcStr}`);
    const hayWords = fullHay.split(' ');

    let totalScore = 0;
    for (const tok of queryTokens) {
      if (normTitle.startsWith(tok)) {
        totalScore += 100;
      } else if (titleWords.some((w) => w.startsWith(tok))) {
        totalScore += 75;
      } else if (normTitle.includes(tok)) {
        totalScore += 55;
      } else if (fullHay.includes(tok)) {
        totalScore += 30;
      } else if (tok.length >= 4) {
        const maxDist = tok.length >= 7 ? 2 : 1;
        const fuzzyTitle = titleWords.some((w) => Math.abs(w.length - tok.length) <= maxDist && editDistanceMax2(tok, w) <= maxDist);
        if (fuzzyTitle) {
          totalScore += 20;
        } else {
          const fuzzyAny = hayWords.some((w) => Math.abs(w.length - tok.length) <= maxDist && editDistanceMax2(tok, w) <= maxDist);
          if (fuzzyAny) totalScore += 10;
          else return 0;
        }
      } else {
        return 0;
      }
    }
    return totalScore;
  }

  function matchesWinningStore(g, storeCode) {
    if (!storeCode || storeCode === 'all') return true;
    const best = g.bestOverall;
    if (storeCode === 'amazon_jp') return best.storeId === 'amazon_jp';
    if (storeCode === 'eshop_jp') return best.storeId === 'eshop_jp';
    if (storeCode === 'eshop_br') return best.storeId === 'eshop_br';
    if (storeCode === 'eshop_americas') return best.storeId === 'eshop_americas';
    return best.storeId === 'eshop_americas' && best.country === storeCode;
  }

  function getFilteredGames(allGames) {
    const f = state.filters;
    const rawQ = f.search.trim().toLowerCase();

    // Operadores inteligentes na busca: "< 200", "> 40%", "amazon", "ptbr", "sw2", "co/cl/mx/pe/us"
    let smartMaxPrice = null;
    let smartMinDiscount = null;
    let smartStore = null;
    let smartSw2 = false;
    let smartPtBr = false;
    let textQ = rawQ;

    const priceMatch = textQ.match(/(?:<=?|ate|até)\s*r?\$?\s*(\d+)/i);
    if (priceMatch) {
      smartMaxPrice = parseFloat(priceMatch[1]);
      textQ = textQ.replace(priceMatch[0], ' ').trim();
    }
    const discMatch = textQ.match(/(?:>=?\s*(\d+)\s*%|(\d+)\s*%\+?)/i);
    if (discMatch) {
      smartMinDiscount = parseInt(discMatch[1] || discMatch[2], 10);
      textQ = textQ.replace(discMatch[0], ' ').trim();
    }

    const rawTokens = normSearch(textQ).split(' ').filter(Boolean);
    const expandedTokens = [];
    for (const t of rawTokens) {
      if (t === 'amazon') { smartStore = 'amazon_jp'; continue; }
      if (t === 'ptbr') { smartPtBr = true; continue; }
      if (t === 'sw2') { smartSw2 = true; continue; }
      if (['co', 'cl', 'mx', 'pe', 'us'].includes(t) && rawTokens.length <= 2) {
        smartStore = t.toUpperCase();
        continue;
      }
      if (SEARCH_ALIASES[t]) {
        expandedTokens.push(...SEARCH_ALIASES[t].split(' '));
      } else {
        expandedTokens.push(t);
      }
    }

    const scored = [];
    for (const g of allGames) {
      if (state.section === 'owned' && !g.isOwned) continue;
      if (state.section === 'wishlist' && !(g.isWish && !g.isOwned)) continue;

      if (smartMaxPrice != null && g.bestOverall.brl > smartMaxPrice) continue;
      if (smartMinDiscount != null && Math.max(g.savingsPct, g.bestOverall.savingsPctVsBr, g.brDiscountPctLive || 0) < smartMinDiscount) continue;
      if (smartStore && !matchesWinningStore(g, smartStore)) continue;
      if (smartSw2 && g.platform !== 'switch2' && g.platform !== 'switch2_edition') continue;
      if (smartPtBr && g.language !== 'pt-br') continue;

      const sScore = expandedTokens.length ? scoreSearchMatch(g, expandedTokens) : 0;
      if (expandedTokens.length && sScore === 0) continue;

      if (f.verdict !== 'all' && g.verdict.code !== f.verdict) continue;
      if (f.winningStore && f.winningStore !== 'all' && !matchesWinningStore(g, f.winningStore)) continue;

      if (f.minDiscountPct && f.minDiscountPct > 0) {
        const bestDisc = Math.max(g.bestOverall.savingsPctVsBr || 0, g.brDiscountPctLive || 0, g.jpDiscountPctLive || 0);
        if (bestDisc < f.minDiscountPct) continue;
      }

      if (f.platform !== 'all') {
        if (f.platform === 'switch2' && g.platform !== 'switch2' && g.platform !== 'switch2_edition') {
          continue;
        } else if (f.platform !== 'switch2' && g.platform !== f.platform) {
          continue;
        }
      }

      if (f.language === 'playable') {
        if (g.language === 'jp-only') continue;
      } else if (f.language !== 'all' && g.language !== f.language) {
        continue;
      }

      if (f.genre !== 'all' && g.genre !== f.genre) continue;
      if (f.franchise !== 'all' && g.franchise !== f.franchise) continue;
      if (f.maxBudgetBrl < 420 && g.bestOverall.brl > f.maxBudgetBrl) continue;
      if (f.liveSaleOnly && !(g.brOnSaleLive || g.jpOnSaleLive || g.americasOnSaleLive)) continue;
      if (f.endingSoonOnly && !g.isEndingSoon) continue;
      if (f.amazonOnly && !g.isAmazonDirect) continue;
      if (f.worthItOnly && Math.max(g.savingsPct, g.bestOverall.savingsPctVsBr) < 15) continue;
      if (f.hasDlcOnly && g.dlcsComputed.length === 0) continue;
      if (f.hideOwned && g.isOwned && state.section !== 'owned') continue;

      scored.push({ g, sScore });
    }

    scored.sort((A, B) => {
      // Quando há texto de busca, prioriza relevância antes do sort secundário
      if (expandedTokens.length && B.sScore !== A.sScore) return B.sScore - A.sScore;
      const a = A.g, b = B.g;
      switch (f.sort) {
        case 'deal_score':
          return b.insights.dealScore - a.insights.dealScore || b.bestOverall.savingsVsBr - a.bestOverall.savingsVsBr;
        case 'savings_brl':
          return b.bestOverall.savingsVsBr - a.bestOverall.savingsVsBr;
        case 'savings_vs_low':
          return (b.brLowest - b.bestOverall.brl) - (a.brLowest - a.bestOverall.brl);
        case 'savings_pct':
          return b.bestOverall.savingsPctVsBr - a.bestOverall.savingsPctVsBr;
        case 'ending_soon': {
          const ah = a.soonestSaleHours != null ? a.soonestSaleHours : 999999;
          const bh = b.soonestSaleHours != null ? b.soonestSaleHours : 999999;
          return ah - bh || b.bestOverall.savingsPctVsBr - a.bestOverall.savingsPctVsBr;
        }
        case 'price_asc':
          return a.bestOverall.brl - b.bestOverall.brl;
        case 'price_desc':
          return b.bestOverall.brl - a.bestOverall.brl;
        case 'rating':
          return (b.rating || 0) - (a.rating || 0) || (b.reviews || 0) - (a.reviews || 0);
        case 'alpha':
          return a.title.localeCompare(b.title, 'pt-BR');
        case 'rank':
        default:
          return (a.rankJp || 999) - (b.rankJp || 999);
      }
    });

    return scored.map((x) => x.g);
  }

  function renderActiveFilterChips() {
    const el = document.getElementById('active-filter-chips');
    if (!el) return;
    const f = state.filters;
    const chips = [];
    const storeNames = {
      amazon_jp: 'Amazon JP',
      eshop_jp: 'eShop JP',
      eshop_br: 'eShop BR',
      eshop_americas: 'eShop Américas',
      CO: 'Colômbia (CO)',
      CL: 'Chile (CL)',
      MX: 'México (MX)',
      PE: 'Peru (PE)',
      US: 'EUA (US)',
    };
    const verdictNames = {
      buy_jp: 'Melhor no JP',
      buy_americas: 'Melhor Américas',
      wait_br: 'Aguardar BR',
      buy_br: 'Melhor no BR',
    };
    if (f.search.trim()) chips.push({ key: 'search', label: `Busca: "${f.search.trim()}"` });
    if (f.verdict !== 'all') chips.push({ key: 'verdict', label: verdictNames[f.verdict] || f.verdict });
    if (f.winningStore && f.winningStore !== 'all') chips.push({ key: 'winningStore', label: `Loja: ${storeNames[f.winningStore] || f.winningStore}` });
    if (f.minDiscountPct > 0) chips.push({ key: 'minDiscountPct', label: `≥ ${f.minDiscountPct}% OFF` });
    if (f.platform !== 'all') chips.push({ key: 'platform', label: f.platform === 'switch2' ? 'Switch 2' : f.platform === 'switch2_edition' ? 'Switch 2 Edition' : 'Switch 1' });
    if (f.language !== 'all') chips.push({ key: 'language', label: `Idioma: ${f.language.toUpperCase()}` });
    if (f.genre !== 'all') chips.push({ key: 'genre', label: f.genre });
    if (f.franchise !== 'all') chips.push({ key: 'franchise', label: f.franchise });
    if (f.maxBudgetBrl < 420) chips.push({ key: 'maxBudgetBrl', label: `Até ${formatBRL(f.maxBudgetBrl)}` });
    if (f.liveSaleOnly) chips.push({ key: 'liveSaleOnly', label: 'Em oferta ativa' });
    if (f.endingSoonOnly) chips.push({ key: 'endingSoonOnly', label: 'Termina em ≤ 48h' });
    if (f.amazonOnly) chips.push({ key: 'amazonOnly', label: 'Código Amazon JP' });
    if (f.worthItOnly) chips.push({ key: 'worthItOnly', label: 'Economia > 15%' });
    if (f.hasDlcOnly) chips.push({ key: 'hasDlcOnly', label: 'Com DLCs' });
    if (f.hideOwned) chips.push({ key: 'hideOwned', label: 'Ocultar comprados' });

    if (!chips.length) {
      el.classList.add('hidden');
      el.innerHTML = '';
      return;
    }
    el.classList.remove('hidden');
    el.innerHTML =
      chips
        .map(
          (c) =>
            `<button type="button" class="filter-chip js-remove-chip" data-chip-key="${c.key}">${escapeHtml(c.label)} ${icon('x', { size: 11 })}</button>`
        )
        .join('') +
      `<button type="button" class="filter-chip filter-chip--clear js-reset-all-chips">Limpar todos</button>`;
  }

  function renderOpportunityAlertBanner(allGames) {
    const el = document.getElementById('opportunity-alert-banner');
    if (!el) return;
    const hits = allGames.filter((g) => g.hitTarget && !g.isOwned);
    const endingSoonWish = allGames.filter((g) => g.isWish && !g.isOwned && g.isEndingSoon);

    if (!hits.length && !endingSoonWish.length) {
      el.classList.add('hidden');
      el.innerHTML = '';
      return;
    }

    const parts = [];
    if (hits.length) {
      parts.push(`
        <aside class="as-banner as-banner--positive opportunity-banner">
          <span>${icon('bell', { size: 15 })}</span>
          <div class="opp-body">
            <strong>Meta de preço atingida (${hits.length}):</strong>
            <div class="opp-pills">
              ${hits
                .map(
                  (g) =>
                    `<button type="button" class="opp-game-pill" data-open-game="${g.id}"><strong>${escapeHtml(g.title)}</strong> · ${g.bestOverall.isApprox ? formatApproxBRL(g.bestOverall.brl) : formatBRL(g.bestOverall.brl)} <span class="opp-meta">(meta ${formatBRL(g.targetPrice)} · ${escapeHtml(g.bestOverall.shortLabel)})</span></button>`
                )
                .join('')}
            </div>
          </div>
        </aside>
      `);
    }
    if (endingSoonWish.length) {
      parts.push(`
        <aside class="as-banner as-banner--warning opportunity-banner">
          <span>${icon('clock', { size: 15 })}</span>
          <div class="opp-body">
            <strong>Oferta da Wishlist acabando em ≤ 48h:</strong>
            <div class="opp-pills">
              ${endingSoonWish
                .map(
                  (g) =>
                    `<button type="button" class="opp-game-pill" data-open-game="${g.id}"><strong>${escapeHtml(g.title)}</strong> · ${Math.max(1, Math.round(g.soonestSaleHours))}h restantes</button>`
                )
                .join('')}
            </div>
          </div>
        </aside>
      `);
    }
    el.classList.remove('hidden');
    el.innerHTML = parts.join('');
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
    renderOpportunityAlertBanner(allGames);
    renderActiveFilterChips();

    auditEl.classList.add('hidden');
    auditEl.innerHTML = '';

    if (state.section === 'passes') {
      pagEl.classList.add('hidden');
      controlsBar.classList.add('hidden');
      titleEl.textContent = 'Passes de upgrade e expansões';
      subEl.textContent = 'Códigos online da Amazon JP para quem já possui o jogo base.';
      subEl.classList.remove('hidden');
      pillEl.classList.add('hidden');
      emptyEl.classList.add('hidden');
      listWell.classList.remove('hidden');
      document.getElementById('results-counter').textContent = `${window.STANDALONE_PASSES.length} passes disponíveis`;
      renderStandalonePassesList(listEl);
      return;
    }

    controlsBar.classList.remove('hidden');
    const filtered = getFilteredGames(allGames);

    if (state.section === 'owned') {
      titleEl.textContent = 'Comprados';
      subEl.textContent = 'Resumo do investimento e economia acumulada frente à eShop Brasil.';
      subEl.classList.remove('hidden');
      const ownedGames = allGames.filter((g) => g.isOwned);
      let spent = 0, saved = 0, dlcCount = 0;
      ownedGames.forEach((g) => { spent += g.brl; saved += g.savingsBrl; });
      allGames.forEach((g) => g.dlcsComputed.forEach((d) => {
        if (d.isOwned) { dlcCount++; spent += d.brl; saved += d.savingsBrl; }
      }));
      window.STANDALONE_PASSES.forEach((p) => {
        if (state.user.ownedDlcs[p.id]) {
          dlcCount++;
          const c = convertJpyToBrl(p.priceJpy, state.rate, state.fees);
          spent += c.totalBrl;
          saved += p.priceBr - c.totalBrl;
        }
      });
      pillEl.classList.remove('hidden');
      pillEl.innerHTML = `<strong>${ownedGames.length} jogos${dlcCount ? ` + ${dlcCount} DLCs` : ''}</strong> · Total <strong>${formatApproxBRL(spent)}</strong> · Economia <strong style="color:var(--sem-positive)">${formatApproxBRL(saved)}</strong>`;
    } else if (state.section === 'wishlist') {
      titleEl.textContent = 'Wishlist';
      subEl.textContent = 'Simulador de carrinho na melhor loja hoje + auditoria contra o piso promocional BR.';
      subEl.classList.remove('hidden');
      const wish = allGames.filter((g) => g.isWish && !g.isOwned);
      const totBestBrl = wish.reduce((s, g) => s + g.bestOverall.brl, 0);
      const totBrBrl = wish.reduce((s, g) => s + g.effectiveBr, 0);
      const totSav = totBrBrl - totBestBrl;
      const totSavPct = totBrBrl > 0 ? Math.round((totSav / totBrBrl) * 100) : 0;
      pillEl.classList.remove('hidden');
      pillEl.innerHTML = `<strong>${wish.length} jogos</strong> · Melhor loja hoje <strong>${formatApproxBRL(totBestBrl)}</strong> <span class="muted-small">(BR ${formatBRL(totBrBrl)})</span> · Economia <strong style="color:var(--sem-positive)">${formatApproxBRL(totSav)}${totSavPct > 0 ? ` (-${totSavPct}%)` : ''}</strong>`;

      const risky = wish.filter((g) => g.verdict.code !== 'buy_jp');
      if (risky.length > 0) {
        const extraSaveWait = risky.reduce((s, g) => s + Math.max(0, g.brl - g.brLowest), 0);
        auditEl.classList.remove('hidden');
        auditEl.innerHTML = `
          <aside class="as-banner as-banner--warning">
            <span>${icon('info', { size: 15 })}</span>
            <div>
              <strong>Auditoria da Wishlist:</strong> ${risky.length} ${risky.length === 1 ? 'jogo costuma' : 'jogos costumam'} ficar mais baratos em promoções na eShop BR (<strong>${risky.map((r) => escapeHtml(r.title)).join(', ')}</strong>). Aguardar pode economizar até <strong>${formatBRL(extraSaveWait)}</strong>.
            </div>
          </aside>
        `;
      }
    } else {
      titleEl.textContent = 'Catálogo';
      subEl.textContent = '';
      subEl.classList.add('hidden');
      pillEl.classList.add('hidden');
    }

    const extraActive = hasExtraFilters();
    document.getElementById('active-filter-dot').classList.toggle('hidden', !extraActive);
    document.getElementById('btn-clear-filters').classList.toggle('hidden', !extraActive);

    if (filtered.length === 0) {
      document.getElementById('results-counter').textContent = `0 de ${allGames.length} jogos`;
      listWell.classList.add('hidden');
      pagEl.classList.add('hidden');
      emptyEl.classList.remove('hidden');
      document.getElementById('empty-title').textContent =
        state.section === 'owned'
          ? 'Nenhum jogo marcado como comprado'
          : state.section === 'wishlist'
          ? 'Sua Wishlist está vazia'
          : 'Nenhum jogo encontrado';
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
      `${startIdx + 1}–${endIdx} de ${filtered.length} jogos (${allGames.length} no catálogo)`;

    listEl.innerHTML = pageSlice
      .map((g) => {
        const isSw2 = g.platform === 'switch2' || g.platform === 'switch2_edition';
        const dlcLineHtml = g.dlcsComputed.length
          ? `<div class="row-dlc-line">
              ${icon('package-plus', { size: 13 })}
              <span><strong>${g.dlcsComputed.length === 1 ? '1 DLC/Upgrade' : `${g.dlcsComputed.length} DLCs/Upgrades`}:</strong>
                ${g.dlcsComputed.map((d) => `${escapeHtml(d.title)} (${formatApproxBRL(d.brl)}${d.isOwned ? ' · comprado' : ''})`).join(' · ')}
              </span>
              <a class="row-dlc-amazon js-stop-prop" href="${g.dlcsComputed[0].amazonUrl}" target="_blank" rel="noopener noreferrer">Amazon JP ${icon('external-link', { size: 11 })}</a>
            </div>`
          : '';

        const metaParts = [
          escapeHtml(g.publisher),
          platformText(g.platform),
          escapeHtml(g.genre),
          langMetaHtml(g.language),
        ];
        if (g.rating) metaParts.push(`<span class="game-score">${icon('star', { size: 11, filled: true })} ${g.rating.toFixed(1)}</span>`);
        if (g.rankJp && g.rankJp <= 77) metaParts.push(`#${g.rankJp} JP`);

        const brLowHint =
          g.verdict.code === 'buy_americas' && g.bestAmericas
            ? `<span class="br-low-hint">Cartão BR direto no Switch · JP ${formatApproxBRL(g.brl)}</span>`
            : g.verdict.code === 'wait_br'
            ? `<span class="br-low-hint">Piso BR: <strong>${formatBRL(g.brLowest)}</strong> (${saleFreqLabel(g.saleFreq)})</span>`
            : g.verdict.code === 'buy_jp' && g.savingsVsLow >= 0
            ? `<span class="br-low-hint">Abaixo do piso BR (${formatBRL(g.brLowest)})</span>`
            : `<span class="br-low-hint">eShop BR: ${formatBRL(g.effectiveBr)}</span>`;

        const liveBadges = [];
        if (g.brOnSaleLive) {
          liveBadges.push(`<span class="live-sale-badge">Oferta BR -${g.brDiscountPctLive}%${g.brSaleEndsFmt ? ` · até ${g.brSaleEndsFmt}` : ''}</span>`);
        }
        if (g.jpOnSaleLive && liveBadges.length < 2) {
          liveBadges.push(`<span class="live-sale-badge live-sale-badge--jp">Oferta JP -${g.jpDiscountPctLive}%${g.jpSaleEndsFmt ? ` · até ${g.jpSaleEndsFmt}` : ''}</span>`);
        }
        if (g.verdict.code === 'buy_americas' && g.bestAmericas?.onSale && liveBadges.length < 2) {
          liveBadges.push(`<span class="live-sale-badge">Oferta ${g.bestAmericas.code} -${g.bestAmericas.discountPct}%</span>`);
        }
        if (g.isEndingSoon) {
          const hrs = Math.max(1, Math.round(g.soonestSaleHours));
          liveBadges.push(`<span class="ending-soon-badge">${icon('clock', { size: 10 })} Acaba em ${hrs < 24 ? `${hrs}h` : `${Math.round(hrs / 24)}d`}</span>`);
        }
        if (g.hitTarget && !g.isOwned) {
          liveBadges.push(`<span class="target-hit-badge">${icon('bell', { size: 10 })} Bateu meta (${formatBRL(g.targetPrice)})</span>`);
        } else if (g.targetPrice && !g.isOwned) {
          liveBadges.push(`<span class="target-set-badge">Meta ${formatBRL(g.targetPrice)}</span>`);
        }

        const best = g.bestOverall;
        const mainPriceHtml = best.isApprox ? formatApproxBRL(best.brl) : formatBRL(best.brl);
        const topDiscountHtml =
          best.storeId === 'eshop_br'
            ? g.brOnSaleLive
              ? `<span class="discount discount--info">-${g.brDiscountPctLive}% BR</span>`
              : `<span class="discount discount--muted">Melhor BR</span>`
            : renderDiscountBadge(best.savingsPctVsBr, best.savingsVsBr);

        const subLineHtml =
          best.storeId === 'eshop_americas'
            ? `<span>${escapeHtml(best.rawFormatted)}</span><span>·</span><span>BR <del>${formatBRL(g.effectiveBr)}</del></span>`
            : best.storeId === 'eshop_br'
            ? `<span>eShop BR${g.brOnSaleLive ? ` <del>${formatBRL(g.brReg)}</del>` : ''}</span><span>·</span><span>JP ${formatApproxBRL(g.brl)}</span>`
            : `<span>${formatJPY(g.effectiveJpy)}</span><span>·</span><span>BR ${g.brOnSaleLive ? `<strong style="color:var(--sem-info)">${formatBRL(g.effectiveBr)}</strong>` : `<del>${formatBRL(g.effectiveBr)}</del>`}</span>`;

        const rowCtaHtml =
          best.storeId === 'eshop_americas'
            ? `<button type="button" class="amazon-pill-link js-open-buy-guide" data-game-id="${g.id}" title="Ver passo a passo para comprar na ${escapeHtml(best.label)}">${escapeHtml(best.shortLabel)} ${icon('book-open', { size: 12 })}</button>`
            : `<a class="amazon-pill-link js-stop-prop" href="${best.url}" target="_blank" rel="noopener noreferrer" title="Abrir melhor preço em ${escapeHtml(best.label)}">${escapeHtml(best.shortLabel)} ${icon('external-link', { size: 12 })}</a>`;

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
                ${g.isOwned ? `<span class="owned-tag">${icon('check', { size: 11 })} Comprado</span>` : ''}
                ${!g.isAmazonDirect ? '<span class="source-tag">eShop JP</span>' : ''}
                ${liveBadges.join('')}
              </div>

              <div class="row-meta-line">
                ${metaParts.join('<span class="meta-sep">·</span>')}
              </div>

              <div class="row-verdict-line">
                <span class="verdict-pill ${g.verdict.cls}" title="${escapeHtml(g.verdict.reason)}">${semDot(verdictTone(g.verdict.code))}${escapeHtml(g.verdict.shortLabel)}</span>
                ${brLowHint}
              </div>

              ${dlcLineHtml}
            </div>

            <!-- Zona 3: Melhor Preço & Ações -->
            <div class="row-price-col">
              <div class="row-price-top">
                ${best.savingsVsBr > 5 ? `<span class="savings-cash-tag">-${formatBRL(best.savingsVsBr)}</span>` : ''}
                ${topDiscountHtml}
              </div>

              <div class="row-price-main" title="Melhor preço hoje: ${escapeHtml(best.label)} (${escapeHtml(best.rawFormatted)}).">
                ${best.flag}
                <span class="row-brl-big">${mainPriceHtml}</span>
              </div>

              <div class="row-price-sub">
                ${subLineHtml}
              </div>

              <div class="row-actions-bar">
                <button class="mini-icon-btn js-toggle-owned ${g.isOwned ? 'is-active-owned' : ''}" data-game-id="${g.id}" title="${g.isOwned ? 'Desmarcar como comprado' : 'Marcar como comprado'}" aria-label="Marcar como comprado">${icon('check', { size: 14 })}</button>
                <button class="mini-icon-btn js-toggle-wish ${g.isWish ? 'is-active-wish' : ''}" data-game-id="${g.id}" title="${g.isWish ? 'Remover da Wishlist' : 'Adicionar à Wishlist'}" aria-label="Wishlist">${icon('heart', { size: 14, filled: g.isWish })}</button>
                <button class="mini-icon-btn js-toggle-compare ${g.isCompared ? 'is-active-compare' : ''}" data-game-id="${g.id}" title="Comparar lado a lado (até 3 jogos)" aria-label="Comparar">${icon('columns-2', { size: 14 })}</button>
                ${rowCtaHtml}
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
      html += `<button class="page-btn page-btn--nav js-page-go" data-page="${state.page - 1}" ${state.page <= 1 ? 'disabled' : ''}>${icon('chevron-left', { size: 14 })} Anterior</button>`;
      for (let p = 1; p <= totalPages; p++) {
        html += `<button class="page-btn js-page-go ${p === state.page ? 'active' : ''}" data-page="${p}">${p}</button>`;
      }
      html += `<button class="page-btn page-btn--nav js-page-go" data-page="${state.page + 1}" ${state.page >= totalPages ? 'disabled' : ''}>Próxima ${icon('chevron-right', { size: 14 })}</button>`;
      html += `<button class="page-btn page-btn--all js-toggle-page-size">Ver todos (${totalItems})</button>`;
    } else {
      html += `<button class="page-btn page-btn--all js-toggle-page-size">Paginar (25/pág)</button>`;
    }
    pagEl.innerHTML = html;
  }

  function renderStandalonePassesList(container) {
    container.innerHTML = window.STANDALONE_PASSES.map((p) => {
      const conv = convertJpyToBrl(p.priceJpy, state.rate, state.fees);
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
              ${isOwned ? `<span class="owned-tag">${icon('check', { size: 11 })} Comprado</span>` : ''}
            </div>
            <div class="row-meta-line">
              <span>Jogo base: <strong>${escapeHtml(p.parentGame)}</strong></span>
              <span class="meta-sep">·</span>
              <span>${escapeHtml(p.type)}</span>
              ${p.rating ? `<span class="meta-sep">·</span><span class="game-score">${icon('star', { size: 11, filled: true })} ${p.rating.toFixed(1)}</span>` : ''}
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
              <span class="row-brl-big">${formatApproxBRL(conv.totalBrl)}</span>
            </div>
            <div class="row-price-sub">
              <span>${formatJPY(p.priceJpy)}</span>
              <span>·</span>
              <del>BR ${formatBRL(p.priceBr)}</del>
            </div>
            <div class="row-actions-bar">
              <button class="mini-icon-btn js-toggle-dlc-owned ${isOwned ? 'is-active-owned' : ''}" data-dlc-id="${p.id}" title="Marcar como comprado" aria-label="Marcar como comprado">${icon('check', { size: 14 })}</button>
              <a class="amazon-pill-link" href="${withAmazonAffiliateTag(p.amazonUrl)}" target="_blank" rel="noopener noreferrer" data-amazon-title="${escapeHtml(p.title)}" data-amazon-jpy="${p.priceJpy}">Amazon JP ${icon('external-link', { size: 12 })}</a>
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
      val: isBrl ? convertJpyToBrl(h.jpy, state.rate, state.fees).totalBrl : h.jpy,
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

    const isNarrow = window.innerWidth <= 640;
    const W = isNarrow ? 360 : 620;
    const H = isNarrow ? 205 : 225;
    const padL = isNarrow ? 64 : 76;
    const padR = isNarrow ? 12 : 18;
    const padT = 16;
    const padB = 28;
    const axisFont = isNarrow ? 10.5 : 10.5;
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
      const lbl = isBrl ? (isNarrow ? `R$ ${Math.round(v)}` : formatBRL(v)) : formatJPY(v);
      grid += `
        <line x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}" stroke="var(--border-strong)" stroke-opacity="0.55" stroke-dasharray="3 4" stroke-width="1" />
        <text x="${padL - 8}" y="${(y + 4).toFixed(1)}" text-anchor="end" fill="var(--text-tertiary)" font-size="${axisFont}">${escapeHtml(lbl)}</text>
      `;
    }

    // Eixo X (4 datas distribuídas)
    let xAxis = '';
    const xTicks = isNarrow ? 2 : 3;
    for (let i = 0; i <= xTicks; i++) {
      const ts = minTs + (i / xTicks) * tsSpan;
      const d = new Date(ts);
      const lbl = `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getFullYear()).slice(2)}`;
      const x = toX(ts);
      xAxis += `<text x="${x.toFixed(1)}" y="${H - 8}" text-anchor="${i === 0 ? 'start' : i === xTicks ? 'end' : 'middle'}" fill="var(--text-tertiary)" font-size="${axisFont}">${lbl}</text>`;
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
    const upgBrl = convertJpyToBrl(combo.upgradeJpy, state.rate, state.fees).totalBrl;
    const comboJpy = sw1.effectiveJpy + combo.upgradeJpy;
    const comboBrl = sw1.brl + upgBrl;
    const diff = sw2.brl - comboBrl;
    if (diff <= 1 && !combo.freeWithNso) return '';

    const nsoExtra = combo.freeWithNso
      ? ` Assinantes NSO + Pacote Adicional recebem o Upgrade Pass grátis (total ${formatApproxBRL(sw1.brl)}, economia extra de ${formatApproxBRL(sw2.brl - sw1.brl)}).`
      : '';

    return `
      <aside class="as-banner as-banner--info">
        <span>${icon('arrow-left-right', { size: 15 })}</span>
        <div>
          <strong>Combo Switch 1 + Upgrade Pass:</strong>
          Switch 1 (${formatApproxBRL(sw1.brl)}) + Upgrade Pass (${formatApproxBRL(upgBrl)}) = <strong>${formatJPY(comboJpy)} (${formatApproxBRL(comboBrl)})</strong> — ${diff > 0 ? `<strong>${formatApproxBRL(diff)} mais barato</strong>` : 'similar'} que a Switch 2 Edition direto (${formatApproxBRL(sw2.brl)}).${nsoExtra}
        </div>
      </aside>
    `;
  }

  function buildPaymentCompareCard(g) {
    const activeId = matchCardPresetId(state.fees);
    const compareIds = ['revolut_jpy', 'spread_zero', 'wise_jpy', 'picpay_global', 'bb_nubank', 'picpay_card'];
    if (activeId !== 'custom' && !compareIds.includes(activeId)) {
      compareIds.push(activeId);
    }

    const rows = compareIds
      .map((id) => {
        const p = getProfileById(id);
        if (!p) return null;
        const c = convertJpyToBrl(g.effectiveJpy, state.rate, {
          profileId: p.id,
          mode: p.mode,
          brand: p.defaultBrand === 'direct' ? 'mastercard' : p.defaultBrand,
          spreadPct: p.spreadPct,
          iofPct: p.iofPct,
        });
        return {
          id: p.id,
          name: p.shortName,
          sub: p.mode === 'global_jpy_direct' ? 'Comercial JPY (sem dólar)' : p.mode === 'global_usd_commercial' ? 'Comercial USD + bandeira' : 'PTAX USD + bandeira',
          brl: c.totalBrl,
          isActive: p.id === activeId,
        };
      })
      .filter(Boolean)
      .sort((a, b) => a.brl - b.brl);

    const bestBrl = rows.length ? rows[0].brl : g.brl;
    const maxExtraSave = g.brl - bestBrl;

    return `
      <div class="well detail-well">
        <div class="simple-title">${icon('arrow-left-right', { size: 13 })} Economia por pagamento</div>
        <div class="muted-small" style="margin-top:4px;">
          ${maxExtraSave > 1.5 ? `Usando <strong>${escapeHtml(rows[0].name)}</strong>, você economiza até <strong style="color:var(--sem-positive)">${formatApproxBRL(maxExtraSave)}</strong> extras.` : 'Perfil atual entre as opções mais econômicas.'}
        </div>
        <div class="payment-compare-list">
          ${rows
            .map((r, idx) => {
              const diffVsActive = g.brl - r.brl;
              return `
                <div class="payment-compare-row ${r.isActive ? 'is-active' : idx === 0 ? 'is-best' : ''}">
                  <div class="pc-left">
                    <span class="pc-name">${escapeHtml(r.name)}</span>
                    <span class="pc-sub">${escapeHtml(r.sub)}</span>
                  </div>
                  <div class="pc-right">
                    <div style="text-align:right;">
                      <div class="pc-price">${formatApproxBRL(r.brl)}</div>
                      ${!r.isActive && diffVsActive > 0.5 ? `<div class="pc-save">-${formatBRL(diffVsActive)}</div>` : ''}
                    </div>
                    ${r.isActive ? '<span class="pc-active-tag">Ativo</span>' : `<button type="button" class="pc-use-btn js-use-payment-profile" data-profile-id="${r.id}">Usar</button>`}
                  </div>
                </div>
              `;
            })
            .join('')}
        </div>
      </div>
    `;
  }

  // ---------- Guia Contextual: Como Comprar Passo a Passo (Amazon JP / eShop Américas / eShop BR / eShop JP) ----------
  function buildBuyGuideCard(g) {
    const urls = g.storeUrls;
    const am = g.bestAmericas;
    const defaultTab = g.bestOverall.storeId; // 'amazon_jp' | 'eshop_americas' | 'eshop_br' | 'eshop_jp'
    const validTabs = ['amazon_jp', 'eshop_americas', 'eshop_br', 'eshop_jp'];
    const activeTab = validTabs.includes(state.buyGuideTab) ? state.buyGuideTab : defaultTab;

    const tabs = [];
    if (g.isAmazonDirect) {
      tabs.push({ id: 'amazon_jp', label: 'Amazon JP', flag: FLAG_JP, isWinner: defaultTab === 'amazon_jp' });
    }
    if (am) {
      tabs.push({ id: 'eshop_americas', label: `eShop ${am.label}`, flag: am.flag, isWinner: defaultTab === 'eshop_americas' });
    }
    tabs.push({ id: 'eshop_br', label: 'eShop Brasil', flag: FLAG_BR, isWinner: defaultTab === 'eshop_br' });
    if (!g.isAmazonDirect || g.jpOnSaleLive || defaultTab === 'eshop_jp') {
      tabs.push({ id: 'eshop_jp', label: 'eShop JP (Gift Card)', flag: FLAG_JP, isWinner: defaultTab === 'eshop_jp' });
    }

    const resolvedTab = tabs.some((t) => t.id === activeTab) ? activeTab : tabs[0].id;

    let bodyHtml = '';
    if (resolvedTab === 'amazon_jp') {
      bodyHtml = `
        <div class="buy-guide-meta-strip">
          <span>${icon('clock', { size: 13 })}<span>1ª compra: <strong>até 2h</strong> · próximas: quase imediato</span></span>
          <span class="meta-sep">·</span>
          <span>${icon('credit-card', { size: 13 })}<span>Cartão BR ou conta global (pague em <strong>JPY</strong>)</span></span>
        </div>
        <ol class="buy-guide-steps">
          <li><strong>Conta na Amazon JP:</strong> crie ou acesse sua conta em <code>amazon.co.jp</code> e cadastre um <strong>endereço japonês aleatório</strong> (ex.: CEP de Tóquio <code>100-0001</code>). Não precisa de VPN nem documento japonês.</li>
          <li><strong>Checkout em Ienes (JPY):</strong> pague com cartão internacional brasileiro ou conta global (Revolut, Wise, Nomad, PicPay, BB, Nubank). Na tela final, <strong>escolha sempre pagar em JPY</strong> — nunca aceite a conversão automática para BRL.</li>
          <li><strong>Liberação do código (1ª compra vs. conta verificada):</strong> na <strong>primeira compra em conta nova</strong>, a análise antifraude da Amazon JP pode levar <strong>até 2 horas</strong>. Nas <strong>demais compras com o mesmo cartão</strong>, sua conta fica verificada e o código costuma sair quase automaticamente em poucos minutos.</li>
          <li><strong>Onde pegar o código de 16 dígitos:</strong> ele chega no seu <strong>e-mail</strong> e também fica salvo na sua <a href="${AMAZON_JP_LIBRARY_URL}" target="_blank" rel="noopener noreferrer" data-direct-amazon="true">Biblioteca de Jogos e Softwares Digitais da Amazon JP</a>.</li>
          <li><strong>Resgatar no Switch e voltar ao Brasil:</strong> acesse <a href="${urls.nintendoAccount}" target="_blank" rel="noopener noreferrer">accounts.nintendo.com</a> → <em>Perfil → País/região</em> → altere para <strong>Japão</strong> <em>(saldo zerado na eShop)</em>. Abra a <strong>eShop</strong> no console → último menu lateral (<em>Inserir código / 番号の入力</em>) → digite os 16 dígitos. Depois, volte o país para <strong>Brasil</strong> normalmente.</li>
        </ol>
        <div class="buy-guide-actions">
          <a class="button button--brand button--sm" href="${urls.amazonJp}" target="_blank" rel="noopener noreferrer" data-amazon-title="${escapeHtml(g.title)}" data-amazon-jpy="${g.effectiveJpy}">Abrir na Amazon JP (${formatJPY(g.effectiveJpy)}) ${icon('external-link', { size: 12 })}</a>
          <a class="button button--sm" href="${AMAZON_JP_LIBRARY_URL}" target="_blank" rel="noopener noreferrer" data-direct-amazon="true">${icon('package-plus', { size: 12 })} Biblioteca Digital JP ${icon('external-link', { size: 11 })}</a>
          <a class="button button--sm" href="${urls.nintendoAccount}" target="_blank" rel="noopener noreferrer">${icon('map-pin', { size: 12 })} Trocar país na Nintendo ${icon('external-link', { size: 11 })}</a>
        </div>
      `;
    } else if (resolvedTab === 'eshop_americas' && am) {
      const zipTip =
        am.code === 'US'
          ? '<li><strong>ZIP Code sem imposto (EUA):</strong> quando a eShop pedir código postal, informe um estado sem imposto digital — como <code>99701</code> (Alasca) ou <code>19701</code> (Delaware) — para pagar 0% de sales tax.</li>'
          : '';
      const bankNote =
        am.code === 'CO' || am.code === 'CL' || am.code === 'PE'
          ? `A aprovação em <strong>${escapeHtml(am.label)}</strong> pode variar conforme o antifraude do banco emissor; caso recuse, tente outro cartão BR ou conta global.`
          : `Região com boa taxa de aprovação para cartões internacionais brasileiros e contas globais (Wise, Nomad, Revolut, ARQ).`;

      bodyHtml = `
        <div class="buy-guide-meta-strip">
          <span>${icon('map-pin', { size: 13 })} Compra direta no Switch · <strong>sem saldo preso</strong></span>
          <span class="meta-sep">·</span>
          <span>${icon('credit-card', { size: 13 })} ${escapeHtml(am.rawFormatted)} (${formatApproxBRL(am.brl)})</span>
        </div>
        <ol class="buy-guide-steps">
          <li><strong>Conferir pré-requisitos:</strong> sua Conta Nintendo precisa estar com <strong>saldo R$ 0,00</strong> na carteira e sem renovação automática do Nintendo Switch Online ativa.</li>
          <li><strong>Trocar país da conta:</strong> acesse <a href="${urls.nintendoAccount}" target="_blank" rel="noopener noreferrer">accounts.nintendo.com</a> → <em>Informações do usuário → Perfil → País/região</em> → mude para <strong>${escapeHtml(am.nintendoCountry)}</strong> e salve.</li>
          <li><strong>Comprar direto no Switch:</strong> abra a <strong>Nintendo eShop</strong> no próprio Switch (faça login novamente quando solicitado), busque por <strong>${escapeHtml(g.title)}</strong> e pague direto com seu cartão internacional BR ou conta global (<strong>${escapeHtml(am.rawFormatted)}</strong>).</li>
          ${zipTip}
          <li><strong>Voltar para o Brasil imediatamente:</strong> como o cartão cobra o valor exato (não sobra nenhum centavo preso na carteira), assim que iniciar o download você já pode retornar o país para <strong>Brasil</strong> em <code>accounts.nintendo.com</code>.</li>
        </ol>
        <div class="buy-guide-note">${icon('info', { size: 13 })}<span>${bankNote}</span></div>
        <div class="buy-guide-actions">
          <a class="button button--brand button--sm" href="${urls.nintendoAccount}" target="_blank" rel="noopener noreferrer">${icon('map-pin', { size: 12 })} Abrir accounts.nintendo.com ${icon('external-link', { size: 12 })}</a>
          <a class="button button--sm" href="${urls.eshopPrices}" target="_blank" rel="noopener noreferrer">Ver no eShop-Prices ${icon('external-link', { size: 11 })}</a>
        </div>
      `;
    } else if (resolvedTab === 'eshop_br') {
      bodyHtml = `
        <div class="buy-guide-meta-strip">
          <span>${icon('check-circle-2', { size: 13 })} <strong>0% IOF</strong> · sem trocar país da conta</span>
          <span class="meta-sep">·</span>
          <span>${icon('credit-card', { size: 13 })} PIX ou cartão nacional (${formatBRL(g.effectiveBr)})</span>
        </div>
        <ol class="buy-guide-steps">
          <li><strong>Compra direta oficial:</strong> abra a <strong>Nintendo eShop Brasil</strong> no Switch ou pelo navegador e finalize em reais via cartão nacional ou saldo da carteira.</li>
          <li><strong>Desconto extra com Gift Card BR (opcional):</strong> antes de pagar direto, verifique se há cupom (5%–10% OFF no PIX) para <strong>Gift Card oficial eShop Brasil</strong> na <strong>Nuuvem</strong> ou <strong>Hype Games</strong> — o desconto acumula com promoções ativas da eShop BR.</li>
        </ol>
        <div class="buy-guide-actions">
          <a class="button button--brand button--sm" href="${urls.eshopBr}" target="_blank" rel="noopener noreferrer">Abrir na eShop Brasil ${icon('external-link', { size: 12 })}</a>
          <a class="button button--sm" href="${urls.nuuvem}" target="_blank" rel="noopener noreferrer">Nuuvem BR ${icon('external-link', { size: 11 })}</a>
          <a class="button button--sm" href="${urls.hypeGames}" target="_blank" rel="noopener noreferrer">Hype Games ${icon('external-link', { size: 11 })}</a>
        </div>
      `;
    } else {
      bodyHtml = `
        <div class="buy-guide-meta-strip">
          <span>${icon('alert-triangle', { size: 13 })} eShop JP bloqueia cartão BR direto — use <strong>Gift Card em ¥</strong></span>
        </div>
        <ol class="buy-guide-steps">
          <li><strong>Crie um perfil secundário japonês:</strong> para evitar ficar com ienes sobrando presos na sua conta principal do Brasil, recomenda-se criar uma <strong>Conta Nintendo secundária no Japão</strong> e vinculá-la a um usuário extra no Switch.</li>
          <li><strong>Compre Gift Card eShop JP (em ¥):</strong> adquira o valor em ienes necessário em revendedores confiáveis de estoque próprio como <strong>Play-Asia</strong> (cartão internacional/PayPal) ou <strong>SEAGM</strong> (aceita PIX), ou confira na Eneba.</li>
          <li><strong>Resgate e jogue no perfil principal:</strong> resgate o Gift Card na conta JP, compre <strong>${escapeHtml(g.title)}</strong> (${formatJPY(g.effectiveJpy)}) e jogue normalmente no seu perfil brasileiro no mesmo console.</li>
        </ol>
        <div class="buy-guide-actions">
          <a class="button button--brand button--sm" href="${urls.eshopJp}" target="_blank" rel="noopener noreferrer">Ver na eShop JP ${icon('external-link', { size: 12 })}</a>
          <a class="button button--sm" href="${urls.playAsiaJp}" target="_blank" rel="noopener noreferrer">Gift Card JP (Play-Asia) ${icon('external-link', { size: 11 })}</a>
          <a class="button button--sm" href="${urls.seagmJp}" target="_blank" rel="noopener noreferrer">Gift Card JP (SEAGM/PIX) ${icon('external-link', { size: 11 })}</a>
        </div>
      `;
    }

    const isMobile = window.innerWidth <= 720;
    const openByDefault = !isMobile || Boolean(state.buyGuideTab);

    return `
      <div class="well detail-well" id="buy-guide-section">
        <details class="buy-guide-disclosure" id="buy-guide-disclosure" ${openByDefault ? 'open' : ''}>
          <summary class="buy-guide-summary">
            <div class="buy-guide-head" style="margin-bottom:0;flex:1;">
              <div class="simple-title">${icon('book-open', { size: 13 })} Como comprar passo a passo</div>
              <span class="buy-guide-best-hint">Melhor hoje: <strong>${escapeHtml(g.bestOverall.label)}</strong> (${g.bestOverall.isApprox ? formatApproxBRL(g.bestOverall.brl) : formatBRL(g.bestOverall.brl)})</span>
            </div>
            ${icon('chevron-down', { size: 15, className: 'nb-summary-caret' })}
          </summary>
          <div class="buy-guide-content">
            <div class="buy-guide-tabs" role="tablist" aria-label="Escolher guia por loja">
              ${tabs
                .map(
                  (t) => `
                    <button type="button" role="tab" aria-selected="${t.id === resolvedTab}" class="buy-guide-tab js-buy-guide-tab ${t.id === resolvedTab ? 'is-active' : ''}" data-guide-tab="${t.id}">
                      ${t.flag}
                      <span>${escapeHtml(t.label)}</span>
                      ${t.isWinner ? '<span class="buy-guide-win-dot" title="Menor preço hoje"></span>' : ''}
                    </button>
                  `
                )
                .join('')}
            </div>
            <div class="buy-guide-body">
              ${bodyHtml}
            </div>
          </div>
        </details>
      </div>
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
    const hasAltQuote = Boolean(g.alt.enebaRaw || g.alt.nuuvemPrice);
    const hasUserNote = Boolean((state.user.notes[g.id] || '').trim());

    // Tabela Multi-Loja ordenada (JP + BR + Melhor eShop Américas + Piso BR + Nuuvem/Hype + Eneba)
    const storeRows = [
      {
        icon: FLAG_JP,
        name: g.isAmazonDirect ? 'Amazon Japão (Código Online)' : 'Nintendo eShop Japão (Live API)',
        detail: g.jpOnSaleLive
          ? `Oferta ativa eShop JP (-${g.jpDiscountPctLive}%${g.jpSaleEndsFmt ? ` · até ${g.jpSaleEndsFmt}` : ''}) · ${formatJPY(g.effectiveJpy)}`
          : g.discountAmazonPct > 0
          ? `-${g.discountAmazonPct}% na Amazon JP · ${formatJPY(g.effectiveJpy)} (key até 2h)`
          : `Digital JP · ${formatJPY(g.effectiveJpy)}`,
        freshHtml: g.isAmazonDirect ? freshnessBadge(g) : '',
        price: g.brl,
        isApprox: true,
        oldPrice: g.listPriceJpy && g.listPriceJpy > g.effectiveJpy ? convertJpyToBrl(g.listPriceJpy, state.rate, state.fees).totalBrl : null,
        actionHtml: g.isAmazonDirect
          ? `<a class="button ${g.bestOverall.storeId === 'amazon_jp' ? 'button--brand' : ''} button--sm" href="${urls.amazonJp}" target="_blank" rel="noopener noreferrer">Amazon JP ${icon('external-link', { size: 12 })}</a>`
          : `<a class="button ${g.bestOverall.storeId === 'eshop_jp' ? 'button--brand' : ''} button--sm" href="${urls.eshopJp}" target="_blank" rel="noopener noreferrer">eShop JP ${icon('external-link', { size: 12 })}</a>`,
      },
      {
        icon: FLAG_BR,
        name: g.brOnSaleLive ? 'Nintendo eShop Brasil (Oferta ativa)' : 'Nintendo eShop Brasil (Live API)',
        detail: g.brOnSaleLive
          ? `-${g.brDiscountPctLive}% ao vivo${g.brSaleEndsFmt ? ` · até ${g.brSaleEndsFmt}` : ''} (tabela ${formatBRL(g.brReg)})`
          : g.priceBrNote,
        price: g.effectiveBr,
        oldPrice: g.brOnSaleLive ? g.brReg : null,
        actionHtml: `<a class="button ${g.bestOverall.storeId === 'eshop_br' ? 'button--brand' : ''} button--sm" href="${urls.eshopBr}" target="_blank" rel="noopener noreferrer">eShop BR ${icon('external-link', { size: 12 })}</a>`,
      },
    ];

    if (g.bestAmericas) {
      const am = g.bestAmericas;
      storeRows.push({
        icon: am.flag,
        name: `eShop ${am.label} (${am.code} · Live API)`,
        detail: `${am.rawFormatted}${am.onSale ? ` · -${am.discountPct}%${am.saleEndsFmt ? ` até ${am.saleEndsFmt}` : ''}` : ''} · Cartão BR direto no Switch`,
        price: am.brl,
        isApprox: true,
        oldPrice: am.regBrl,
        actionHtml: `<button type="button" class="button ${g.bestOverall.storeId === 'eshop_americas' ? 'button--brand' : ''} button--sm js-jump-buy-guide" data-guide-tab="eshop_americas">Como comprar</button>`,
      });
    }

    storeRows.push(
      {
        icon: ICON_PROMO,
        name: 'eShop Brasil (Piso histórico)',
        detail: `Freq.: ${saleFreqLabel(g.saleFreq)} · ${g.brLowestNote}`,
        price: g.brLowest,
        oldPrice: g.brLowest < g.brReg - 1 ? g.brReg : null,
        actionHtml: `<a class="button button--sm" href="${urls.eshopPrices}" target="_blank" rel="noopener noreferrer">eShop-Prices ${icon('external-link', { size: 12 })}</a>`,
      },
      {
        icon: ICON_NUUVEM,
        name: 'Nuuvem / Hype Games (BR)',
        detail: g.alt.nuuvemPrice ? 'Cotação salva · PIX ou parcelado (0% IOF)' : 'Gift Cards oficiais BR com PIX, parcelamento e cupons',
        price: g.alt.nuuvemPrice,
        oldPrice: null,
        actionHtml: `<div style="display:inline-flex;gap:4px;"><a class="button button--sm" href="${urls.nuuvem}" target="_blank" rel="noopener noreferrer">Nuuvem ${icon('external-link', { size: 11 })}</a><a class="button button--sm" href="${urls.hypeGames}" target="_blank" rel="noopener noreferrer">Hype ${icon('external-link', { size: 11 })}</a></div>`,
      },
      {
        icon: ICON_ENEBA,
        name: 'Eneba (Keys e Gift Cards)',
        detail: g.alt.enebaFinal ? `Vitrine ${formatBRL(g.alt.enebaRaw)} + ${g.alt.enebaFeePct}% checkout` : 'Marketplace P2P (~9% taxa; verifique reputação)',
        price: g.alt.enebaFinal,
        oldPrice: null,
        actionHtml: `<a class="button button--sm" href="${urls.enebaGame}" target="_blank" rel="noopener noreferrer">Eneba ${icon('external-link', { size: 12 })}</a>`,
      }
    );

    const americasAllHtml = g.americasDeals.length
      ? `
        <details class="detail-disclosure">
          <summary>
            <span class="detail-disclosure-title">${icon('globe', { size: 13 })} Comparar todas as ${g.americasDeals.length} eShops das Américas (CO, CL, MX, PE, US)</span>
            ${icon('chevron-down', { size: 14, className: 'nb-summary-caret' })}
          </summary>
          <div class="detail-disclosure-body">
            <div class="table-scroll-wrap">
            <table class="prices-table americas-mini-table">
              <thead>
                <tr>
                  <th>Região</th>
                  <th>Moeda local</th>
                  <th>Status</th>
                  <th class="col-right">Estimativa</th>
                </tr>
              </thead>
              <tbody>
                ${g.americasDeals
                  .map(
                    (d, idx) => `
                      <tr>
                        <td><div class="country-cell">${d.flag}<span>eShop ${escapeHtml(d.label)} (${d.code})</span></div></td>
                        <td class="muted-small" style="margin:0;font-variant-numeric:tabular-nums;">${escapeHtml(d.rawFormatted)}</td>
                        <td class="muted-small" style="margin:0;">${d.onSale ? `<span style="color:var(--sem-info);font-weight:600;">-${d.discountPct}%${d.saleEndsFmt ? ` · até ${d.saleEndsFmt}` : ''}</span>` : 'Tabela padrão'}</td>
                        <td class="col-right"><strong style="${idx === 0 ? 'color:var(--sem-positive);' : ''}">${formatApproxBRL(d.brl)}</strong></td>
                      </tr>
                    `
                  )
                  .join('')}
              </tbody>
            </table>
            </div>
          </div>
        </details>
      `
      : '';

    const priced = storeRows.filter((r) => r.price != null).sort((a, b) => a.price - b.price);
    const unpriced = storeRows.filter((r) => r.price == null);
    const comparisonRowsHtml = [...priced, ...unpriced]
      .map((r, i) => `
        <tr>
          <td class="medal-cell">${r.price != null ? `<span class="rank-num ${i === 0 ? 'rank-num--1' : ''}">${i + 1}</span>` : '<span class="meta-sep">–</span>'}</td>
          <td><div class="country-cell">${r.icon}<span>${escapeHtml(r.name)}</span></div></td>
          <td class="muted-small" style="margin:0;">${escapeHtml(r.detail)}${r.freshHtml ? ` ${r.freshHtml}` : ''}</td>
          <td class="col-right">
            ${r.price != null
              ? `<div class="price-cell-stack">${r.oldPrice ? `<del>${r.isApprox ? formatApproxBRL(r.oldPrice) : formatBRL(r.oldPrice)}</del>` : ''}<strong>${r.isApprox ? formatApproxBRL(r.price) : formatBRL(r.price)}</strong></div>`
              : `<span class="muted-small" style="margin:0;">Conferir</span>`}
          </td>
          <td class="col-right">${r.actionHtml}</td>
        </tr>
      `)
      .join('');

    const dlcsBlockHtml = g.dlcsComputed.length
      ? `
        <div class="well detail-well">
          <div class="simple-title" style="margin-bottom:12px;">${icon('package-plus', { size: 13 })} DLCs e upgrades na Amazon JP (${g.dlcsComputed.length})</div>
          <div class="table-scroll-wrap">
          <table class="prices-table">
            <thead>
              <tr>
                <th>Conteúdo</th>
                <th>Tipo</th>
                <th class="col-right">Amazon JP</th>
                <th class="col-right">eShop BR</th>
                <th class="col-right">Ações</th>
              </tr>
            </thead>
            <tbody>
              ${g.dlcsComputed
                .map((d) => `
                  <tr>
                    <td><strong>${escapeHtml(d.title)}</strong><div class="muted-small">${escapeHtml(d.note)}</div></td>
                    <td><span class="discount discount--info">${escapeHtml(d.type)}</span></td>
                    <td class="col-right"><div class="price-cell-stack"><span style="font-size:11px;color:var(--text-tertiary);">${formatJPY(d.priceJpy)}</span><strong>${formatApproxBRL(d.brl)}</strong></div></td>
                    <td class="col-right">${formatBRL(d.priceBr)}</td>
                    <td class="col-right">
                      <div style="display:inline-flex;gap:6px;">
                        <button class="button button--sm js-toggle-dlc-owned ${d.isOwned ? 'button--owned' : ''}" data-dlc-id="${d.id}">${icon('check', { size: 12 })} ${d.isOwned ? 'Comprado' : 'Marcar'}</button>
                        <a class="button button--brand button--sm" href="${d.amazonUrl}" target="_blank" rel="noopener noreferrer">JP ${icon('external-link', { size: 11 })}</a>
                      </div>
                    </td>
                  </tr>
                `)
                .join('')}
            </tbody>
          </table>
          </div>
        </div>
      `
      : '';

    const historyRowsHtml = [...g.history]
      .reverse()
      .map((h) => {
        const brl = convertJpyToBrl(h.jpy, state.rate, state.fees).totalBrl;
        return `
          <div class="history-list-row">
            <span class="muted-small" style="margin:0;">${h.date.split('-').reverse().join('/')} · ${escapeHtml(h.note)}</span>
            <span style="display:inline-flex;align-items:center;gap:6px;font-variant-numeric:tabular-nums;">
              <strong>${formatJPY(h.jpy)}</strong>
              <span class="muted-small" style="margin:0;">(${formatApproxBRL(brl)})</span>
              ${h.isCustom ? `<button class="history-del-btn js-delete-history" data-game-id="${g.id}" data-hist-id="${h.id}" title="Remover" aria-label="Remover">${icon('x', { size: 13 })}</button>` : ''}
            </span>
          </div>
        `;
      })
      .join('');

    const heroBgStyle = g.image
      ? `background-image: url('${escapeHtml(g.image)}');`
      : `background: var(--bg-surface);`;

    const actionDotTone = ins.actionTone === 'good' ? 'positive' : ins.actionTone === 'warn' ? 'warning' : 'negative';

    const best = g.bestOverall;
    const heroPrimaryCta =
      best.storeId === 'eshop_americas'
        ? `<button type="button" class="button button--brand js-jump-buy-guide" data-guide-tab="eshop_americas">${escapeHtml(best.label)} · ${formatApproxBRL(best.brl)} ${icon('book-open', { size: 13 })}</button>`
        : `<a class="button button--brand" href="${best.url}" target="_blank" rel="noopener noreferrer">${escapeHtml(best.label)} · ${best.isApprox ? formatApproxBRL(best.brl) : formatBRL(best.brl)} ${icon('external-link', { size: 13 })}</a>`;

    const heroSecondaryStoreCta =
      best.storeId !== 'amazon_jp' && g.isAmazonDirect
        ? `<a class="button" href="${urls.amazonJp}" target="_blank" rel="noopener noreferrer">Amazon JP · ${formatApproxBRL(g.brl)} ${icon('external-link', { size: 13 })}</a>`
        : best.storeId !== 'eshop_br' && g.brOnSaleLive
        ? `<a class="button" style="border-color:rgba(56,189,248,0.45);color:var(--sem-info);" href="${urls.eshopBr}" target="_blank" rel="noopener noreferrer">Oferta BR · ${formatBRL(g.effectiveBr)} ${icon('external-link', { size: 13 })}</a>`
        : '';

    const invoiceIsAmericas = best.storeId === 'eshop_americas' && g.bestAmericas;
    const invoiceConv = invoiceIsAmericas ? g.bestAmericas.conv : g.conv;
    const invoiceRawLabel = invoiceIsAmericas
      ? `Preço eShop ${g.bestAmericas.label}`
      : g.isAmazonDirect
      ? 'Preço Amazon JP'
      : 'Preço eShop JP';
    const invoiceRawVal = invoiceIsAmericas ? g.bestAmericas.rawFormatted : formatJPY(g.effectiveJpy);
    const invoiceTotalBrl = invoiceIsAmericas ? g.bestAmericas.brl : g.brl;

    document.getElementById('detail-view').innerHTML = `
      <div class="game-hero">
        <div class="hero-background" style="${heroBgStyle}"></div>
        <div class="wrapper hero-inner">
          <div class="hero-cover">
            ${isSw2 ? '<div class="switch2-ribbon">SWITCH 2</div>' : ''}
            <div class="picture-box">${renderCoverImg(g)}</div>
          </div>

          <div class="hero-meta">
            <a href="#games" class="hero-back-link" id="btn-back-to-list">${icon('arrow-left', { size: 14 })} Voltar para o catálogo</a>
            <h1>${escapeHtml(g.title)}</h1>
            <div class="hero-publisher">${escapeHtml(g.publisher)} · ${platformText(g.platform)} · ${escapeHtml(g.genre)} (${g.releaseYear})</div>
            <div class="hero-jp-line">${escapeHtml(g.jpTitle)}</div>
            <div class="hero-release">
              ${langMetaHtml(g.language)}
              ${g.rating ? `<span class="meta-sep">·</span><span class="game-score">${icon('star', { size: 12, filled: true })} ${g.rating.toFixed(1)} (${g.reviews} avaliações JP)</span>` : ''}
              ${g.rankJp && g.rankJp <= 77 ? `<span class="meta-sep">·</span><span>#${g.rankJp} JP</span>` : ''}
            </div>

            <div class="hero-actions">
              ${heroPrimaryCta}
              ${heroSecondaryStoreCta}
              <button class="button js-toggle-owned ${g.isOwned ? 'button--owned' : ''}" data-game-id="${g.id}">${icon('check', { size: 14 })} ${g.isOwned ? 'Comprado' : 'Marcar comprado'}</button>
              <button class="button js-toggle-wish ${g.isWish ? 'button--wishlist-active' : ''}" data-game-id="${g.id}">${icon('heart', { size: 14, filled: g.isWish })} ${g.isWish ? 'Na Wishlist' : 'Wishlist'}</button>
              ${g.isUserCustom ? `<button class="button button--sm js-delete-custom-game" data-game-id="${g.id}">${icon('trash-2', { size: 13 })} Remover</button>` : ''}
            </div>
          </div>
        </div>
      </div>

      <div class="wrapper main-wrapper">
        <!-- Coluna Principal (Prioridade: Lojas → Como Comprar → Diagnóstico → Histórico → DLCs) -->
        <div class="detail-primary-col">
          <!-- 1. Tabela Comparativa Multi-Loja -->
          <div class="well detail-well">
            <div class="simple-title" style="margin-bottom:12px;">${icon('shopping-bag', { size: 13 })} Comparativo de lojas</div>
            ${g.language === 'jp-only' ? `<aside class="as-banner as-banner--warning"><span>${icon('globe', { size: 15 })}</span><div><strong>Idioma:</strong> ${escapeHtml(g.languageNote)}</div></aside>` : ''}

            ${g.amazonPromoHint ? `<aside class="as-banner as-banner--info"><span>${icon('tag', { size: 15 })}</span><div><strong>Promoção na eShop JP (-${g.jpDiscountPctLive}%).</strong> A Amazon JP costuma acompanhar — confira o preço real antes de comprar${g.amazonStatus === 'estimated' ? ' (o valor abaixo é estimado)' : ''}.</div></aside>` : ''}
            ${g.isAmazonDirect && g.amazonStatus !== 'verified' ? `<div class="verify-inline"><span class="muted-small" style="margin:0;">Confirmar preço na Amazon JP:</span><form class="verify-inline-form js-verify-form" data-game-id="${g.id}"><input type="number" min="100" max="30000" step="1" placeholder="¥" aria-label="Preço em ienes" required /><button type="submit" class="button button--sm">Salvar ¥</button></form></div>` : ''}

            <div class="table-scroll-wrap">
            <table class="prices-table prices-table--stores">
              <thead>
                <tr>
                  <th></th>
                  <th>Loja</th>
                  <th>Detalhes</th>
                  <th class="col-right">Preço</th>
                  <th class="col-right">Acesso</th>
                </tr>
              </thead>
              <tbody>${comparisonRowsHtml}</tbody>
            </table>
            </div>

            ${americasAllHtml}

            <details class="detail-disclosure" ${hasAltQuote ? 'open' : ''}>
              <summary>
                <span class="detail-disclosure-title">${icon('plus', { size: 13 })} Registrar cotação Eneba ou Nuuvem</span>
                ${icon('chevron-down', { size: 14, className: 'nb-summary-caret' })}
              </summary>
              <div class="detail-disclosure-body">
                <form class="store-editor-grid" id="form-alt-stores" data-game-id="${g.id}">
                  <label class="mini-field">
                    <span>Eneba vitrine (R$)</span>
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
            </details>
          </div>

          <!-- 2. Guia Contextual Passo a Passo: Como Comprar -->
          ${buildBuyGuideCard(g)}

          ${buildComboBanner(g)}

          <!-- 2. Diagnóstico de Decisão (Flat, sem sub-cards aninhados) -->
          <div class="well detail-well">
            <div class="insight-header">
              <div class="insight-headline insight-headline--${ins.actionTone}">${semDot(actionDotTone)}<span>${escapeHtml(ins.actionHeadline)}</span></div>
              <span class="deal-score-pill">Índice <strong>${ins.dealScore}/100</strong></span>
            </div>

            <div class="insight-cards-grid">
              ${ins.cards
                .map(
                  (c) => `
                    <div class="insight-col-item sig-${c.signal}">
                      <div class="simple-title">${icon(c.icon, { size: 12 })} ${escapeHtml(c.label)}</div>
                      <h4>${escapeHtml(c.title)}</h4>
                      <p>${escapeHtml(c.body)}</p>
                    </div>
                  `
                )
                .join('')}
            </div>

            <div class="strategy-section">
              <div class="simple-title">Estratégia recomendada</div>
              <ol class="strategy-list">
                ${ins.strategySteps.map((s) => `<li>${escapeHtml(s)}</li>`).join('')}
              </ol>
            </div>
          </div>

          <!-- 3. Gráfico Multi-Plataforma -->
          <div class="well detail-well">
            <div class="history-card-head">
              <div class="simple-title">${icon('bar-chart-2', { size: 13 })} Histórico de preços (${state.chartCurrency})</div>
              <div class="mini-toggle">
                <button class="js-chart-curr ${state.chartCurrency === 'BRL' ? 'active' : ''}" data-curr="BRL">Multi-plataforma (R$)</button>
                <button class="js-chart-curr ${state.chartCurrency === 'JPY' ? 'active' : ''}" data-curr="JPY">Japão (¥)</button>
              </div>
            </div>

            ${buildMultiPlatformChart(g, state.chartCurrency)}

            ${(() => {
              const fmtObsDate = (iso) => (iso ? iso.split('-').reverse().join('/') : '');
              const jpLowBrl = g.jpLowestObserved ? convertJpyToBrl(g.jpLowestObserved, state.rate, state.fees).totalBrl : null;
              const lows = [];
              if (g.brLowestObserved) {
                lows.push(`<div class="history-low-pill"><span class="hlp-label">Menor visto · eShop BR</span><strong class="hlp-val">${formatBRL(g.brLowestObserved)}</strong>${g.brLowestDate ? `<span class="hlp-meta">${fmtObsDate(g.brLowestDate)}</span>` : ''}</div>`);
              }
              if (g.jpLowestObserved && jpLowBrl) {
                lows.push(`<div class="history-low-pill"><span class="hlp-label">Menor visto · eShop JP</span><strong class="hlp-val">${formatApproxBRL(jpLowBrl)}</strong><span class="hlp-meta">${formatJPY(g.jpLowestObserved)}${g.jpLowestDate ? ` · ${fmtObsDate(g.jpLowestDate)}` : ''}</span></div>`);
              }
              if (g.bestAmericasLow) {
                const am = g.bestAmericasLow;
                lows.push(`<div class="history-low-pill"><span class="hlp-label">Menor visto · Américas (${escapeHtml(am.code)})</span><strong class="hlp-val">${formatApproxBRL(am.lowBrl)}</strong><span class="hlp-meta">${escapeHtml(am.lowFormatted)}${am.lowPct > 0 ? ` · -${am.lowPct}%` : ''}${am.lowDate ? ` · ${fmtObsDate(am.lowDate)}` : ''}</span></div>`);
              }
              const q = encodeURIComponent(g.title);
              const dekuUrl = `https://www.dekudeals.com/search?q=${q}`;
              const eshopPricesUrl = `https://eshop-prices.com/games?q=${q}`;
              return `
                ${lows.length ? `<div class="history-lows-strip">${lows.join('')}</div>` : ''}
                <div class="history-external-bar">
                  <span class="history-external-label">Histórico completo (2017–2026):</span>
                  <div class="history-external-links">
                    <a href="${dekuUrl}" target="_blank" rel="noopener" class="button button--ghost button--sm">${icon('external-link', { size: 12 })} Deku Deals</a>
                    <a href="${eshopPricesUrl}" target="_blank" rel="noopener" class="button button--ghost button--sm">${icon('external-link', { size: 12 })} eShop-Prices</a>
                  </div>
                </div>
              `;
            })()}

            <div class="history-list">
              ${historyRowsHtml}
            </div>

            <details class="detail-disclosure">
              <summary>
                <span class="detail-disclosure-title">${icon('plus', { size: 13 })} Registrar preço manual no histórico</span>
                ${icon('chevron-down', { size: 14, className: 'nb-summary-caret' })}
              </summary>
              <div class="detail-disclosure-body">
                <form class="history-add-inline" id="form-add-history" data-game-id="${g.id}">
                  <input type="date" id="hist-date" value="${todayIso}" required />
                  <input type="number" id="hist-jpy" placeholder="Preço (¥)" min="1" required />
                  <input type="text" id="hist-note" placeholder="Nota (ex: Oferta Amazon JP)" />
                  <button type="submit" class="button button--brand button--sm" style="height:32px;">Registrar</button>
                </form>
              </div>
            </details>
          </div>

          ${dlcsBlockHtml}
        </div>

        <!-- Coluna Lateral (Fatura + Economia por Pagamento + Ficha/Ajustes/Notas recolhíveis) -->
        <aside class="detail-side-col">
          <div class="well detail-well">
            <div class="simple-title">${icon('credit-card', { size: 13 })} Fatura · ${escapeHtml(getProfileById(matchCardPresetId(state.fees))?.shortName || 'Personalizado')}</div>
            <div class="nubank-stack">
              <div class="nb-row"><span>${escapeHtml(invoiceRawLabel)}</span><strong>${escapeHtml(invoiceRawVal)}</strong></div>
              ${invoiceConv.usedDoubleConversion ? `<div class="nb-row"><span>Dupla conv. ${escapeHtml(invoiceConv.brandLabel)}</span><strong>${formatUSD(invoiceConv.usdAmount)}</strong></div>` : `<div class="nb-row"><span>Conversão direta</span><strong>${invoiceIsAmericas ? 'Direto USD' : 'Sem dólar'}</strong></div>`}
              <div class="nb-row"><span>${escapeHtml(invoiceConv.baseRateLabel)}</span><strong>${formatBRL(invoiceConv.baseBrl)}</strong></div>
              <div class="nb-row"><span>Spread (${String(state.fees.spreadPct).replace('.', ',')}%)</span><strong>+${formatBRL(invoiceConv.spreadBrl)}</strong></div>
              <div class="nb-row"><span>IOF (${state.fees.iofPct.toFixed(2).replace('.', ',')}%)</span><strong>+${formatBRL(invoiceConv.iofBrl)}</strong></div>
              <div class="nb-row nb-row--total"><span>Total estimado</span><span>${formatApproxBRL(invoiceTotalBrl)}</span></div>
            </div>
            <p class="fx-disclaimer-note">Valor garantido na loja em moeda local (${escapeHtml(invoiceRawVal)}). Estimativa em R$ (±1%) sujeita ao processamento.</p>
            <div class="dcc-tip-box">
              ${icon('alert-triangle', { size: 14 })}
              <span>${invoiceIsAmericas ? `<strong>eShop ${escapeHtml(g.bestAmericas.label)}:</strong> cobra o valor exato em ${escapeHtml(g.bestAmericas.currency)} direto no Switch, sem saldo preso.` : '<strong>Checkout Amazon JP:</strong> pague sempre em <strong>JPY</strong> (recuse a conversão automática para BRL).'}</span>
            </div>
          </div>

          ${buildPaymentCompareCard(g)}

          <div class="well detail-well target-alert-well">
            <div class="simple-title">${icon('bell', { size: 13 })} Alerta de preço-alvo</div>
            <p class="muted-small" style="margin:0 0 8px;">Defina o valor máximo que quer pagar em R$. Avisaremos no topo do SwitchRadar quando qualquer das 7 regiões atingir sua meta.</p>
            <form class="target-price-form" id="form-target-price" data-game-id="${g.id}">
              <input type="number" id="input-target-price" step="1" min="5" placeholder="Ex: ${Math.max(10, Math.round(g.bestOverall.brl * 0.85))}" value="${g.targetPrice ? g.targetPrice : ''}" />
              <button type="submit" class="button button--brand button--sm">Salvar</button>
              ${g.targetPrice ? `<button type="button" class="button button--ghost button--sm" id="btn-clear-target-price" data-game-id="${g.id}">Remover</button>` : ''}
            </form>
            ${g.hitTarget ? `<div class="target-status-hit">${icon('check', { size: 13 })} Meta atingida hoje (${g.bestOverall.isApprox ? formatApproxBRL(g.bestOverall.brl) : formatBRL(g.bestOverall.brl)} na ${escapeHtml(g.bestOverall.shortLabel)})</div>` : g.targetPrice ? `<div class="target-status-wait">Faltam ${formatBRL(Math.max(0, g.bestOverall.brl - g.targetPrice))} para atingir sua meta de ${formatBRL(g.targetPrice)}.</div>` : ''}
          </div>

          <div class="well detail-well">
            <div class="simple-title">${icon('info', { size: 13 })} Ficha e ajustes</div>
            <table class="side-table">
              <tr><td>${g.isAmazonDirect ? 'ASIN Amazon JP' : 'ID eShop (NSUID)'}</td><td>${escapeHtml(g.isAmazonDirect ? g.id : (g.nsuidJp || g.nsuidBr || g.id))}</td></tr>
              <tr><td>Idioma eShop JP</td><td>${langMetaHtml(g.language)}</td></tr>
              <tr><td>Promoções BR</td><td>${saleFreqLabel(g.saleFreq)}</td></tr>
              <tr><td>Piso histórico BR</td><td>${formatBRL(g.brLowest)}</td></tr>
            </table>
            <p class="muted-small" style="margin-top:8px;">${escapeHtml(g.languageNote)}</p>

            <details class="detail-disclosure">
              <summary>
                <span class="detail-disclosure-title">${icon('sliders-horizontal', { size: 13 })} Ajustar preço cheio e piso BR</span>
                ${icon('chevron-down', { size: 14, className: 'nb-summary-caret' })}
              </summary>
              <div class="detail-disclosure-body">
                <div class="history-add-row">
                  <input type="number" id="input-override-br" value="${g.brReg.toFixed(2)}" step="0.10" min="1" title="Preço cheio eShop BR" />
                  <input type="number" id="input-override-br-low" value="${g.brLowest.toFixed(2)}" step="0.10" min="1" title="Piso histórico BR" />
                </div>
                <button class="button button--sm" id="btn-save-override-br" data-game-id="${g.id}" style="width:100%;margin-top:8px;">Atualizar valores BR</button>
              </div>
            </details>

            <details class="detail-disclosure" ${hasUserNote ? 'open' : ''}>
              <summary>
                <span class="detail-disclosure-title">Anotações pessoais${hasUserNote ? ' (salva)' : ''}</span>
                ${icon('chevron-down', { size: 14, className: 'nb-summary-caret' })}
              </summary>
              <div class="detail-disclosure-body">
                <textarea class="notes-textarea" id="detail-notes" data-game-id="${g.id}" placeholder="Ex: aguardar promoção BR, finalizar jogo anterior...">${escapeHtml(state.user.notes[g.id] || '')}</textarea>
              </div>
            </details>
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
      state.buyGuideTab = null;
      syncUrlHash();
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

    const targetForm = document.getElementById('form-target-price');
    if (targetForm) {
      targetForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const val = parseFloat(document.getElementById('input-target-price').value);
        if (isNaN(val) || val <= 0) return;
        if (!state.user.targetPrices) state.user.targetPrices = {};
        state.user.targetPrices[game.id] = val;
        // Adiciona à Wishlist automaticamente se ainda não estiver e não for comprado
        if (!state.user.ownedGames[game.id]) state.user.wishlist[game.id] = true;
        saveUserState();
        renderApp();
        showToast(`Alerta salvo: avisar abaixo de ${formatBRL(val)}.`);
      });
    }
    const btnClearTarget = document.getElementById('btn-clear-target-price');
    if (btnClearTarget) {
      btnClearTarget.addEventListener('click', () => {
        if (state.user.targetPrices) delete state.user.targetPrices[game.id];
        saveUserState();
        renderApp();
        showToast('Alerta de preço-alvo removido.');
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
        return `<span class="compare-chip">${escapeHtml(g.title)} <button class="js-toggle-compare" data-game-id="${id}" title="Remover" aria-label="Remover">${icon('x', { size: 12 })}</button></span>`;
      })
      .join('');
    document.getElementById('btn-open-compare').innerHTML = `${icon('columns-2', { size: 13 })}<span>Comparar (${state.compareIds.length}/4)</span>`;
  }

  function openCompareModal() {
    const all = getAllGames();
    const games = state.compareIds.map((id) => all.find((g) => g.id === id)).filter(Boolean);
    if (games.length < 2) {
      showToast('Selecione pelo menos 2 jogos para comparar.');
      return;
    }

    const minBestBrl = Math.min(...games.map((g) => g.bestOverall.brl));
    const maxScore = Math.max(...games.map((g) => g.insights.dealScore));
    const maxSavBrl = Math.max(...games.map((g) => g.bestOverall.savingsVsBr));
    const minBrLow = Math.min(...games.map((g) => g.brLowest));
    const maxRating = Math.max(...games.map((g) => g.rating || 0));

    // Simulador de Carrinho do Comparador
    const cartBestBrl = games.reduce((s, g) => s + g.bestOverall.brl, 0);
    const cartBrBrl = games.reduce((s, g) => s + g.effectiveBr, 0);
    const cartSavBrl = cartBrBrl - cartBestBrl;
    const cartSavPct = cartBrBrl > 0 ? Math.round((cartSavBrl / cartBrBrl) * 100) : 0;

    const revolutProfile = getProfileById('revolut_jpy');
    const getRevolutBrl = (g) =>
      revolutProfile
        ? convertJpyToBrl(g.effectiveJpy, state.rate, {
            profileId: revolutProfile.id,
            mode: revolutProfile.mode,
            brand: 'direct',
            spreadPct: revolutProfile.spreadPct,
            iofPct: revolutProfile.iofPct,
          }).totalBrl
        : g.brl;

    const rows = [
      {
        label: 'Melhor loja hoje',
        isBest: (g) => g.bestOverall.brl === minBestBrl,
        fn: (g) => `<div class="country-cell">${g.bestOverall.flag}<strong>${escapeHtml(g.bestOverall.shortLabel)} · ${g.bestOverall.isApprox ? formatApproxBRL(g.bestOverall.brl) : formatBRL(g.bestOverall.brl)}</strong></div>`,
      },
      {
        label: 'Índice de oportunidade',
        isBest: (g) => g.insights.dealScore === maxScore,
        fn: (g) => `<strong>${g.insights.dealScore}/100</strong>`,
      },
      {
        label: 'Veredito',
        fn: (g) => `<span class="verdict-pill ${g.verdict.cls}">${semDot(verdictTone(g.verdict.code))}${escapeHtml(g.verdict.shortLabel)}</span>`,
      },
      {
        label: 'Japão (seu cartão)',
        fn: (g) => `<strong>${formatJPY(g.effectiveJpy)}</strong> <small class="muted-small">(${formatApproxBRL(g.brl)})</small>`,
      },
      {
        label: 'Japão (Revolut JPY 0%)',
        fn: (g) => `<strong>${formatApproxBRL(getRevolutBrl(g))}</strong>`,
      },
      {
        label: 'eShop BR',
        fn: (g) => formatBRL(g.effectiveBr),
      },
      {
        label: 'Melhor Américas',
        fn: (g) => (g.bestAmericas ? `<strong>${escapeHtml(g.bestAmericas.code)} ${formatApproxBRL(g.bestAmericas.brl)}</strong> <small class="muted-small">(${escapeHtml(g.bestAmericas.rawFormatted)})</small>` : '—'),
      },
      {
        label: 'Piso histórico BR',
        isBest: (g) => g.brLowest === minBrLow,
        fn: (g) => `<strong>${formatBRL(g.brLowest)}</strong> <small class="muted-small">(${saleFreqLabel(g.saleFreq)})</small>`,
      },
      {
        label: 'Economia vs BR',
        isBest: (g) => maxSavBrl > 0 && g.bestOverall.savingsVsBr === maxSavBrl,
        fn: (g) => renderDiscountBadge(g.bestOverall.savingsPctVsBr, g.bestOverall.savingsVsBr) + ` <small>(${formatApproxBRL(g.bestOverall.savingsVsBr)})</small>`,
      },
      {
        label: 'Avaliação',
        isBest: (g) => maxRating > 0 && (g.rating || 0) === maxRating,
        fn: (g) => (g.rating ? `<strong>${g.rating.toFixed(1)}</strong> <small class="muted-small">(${g.reviews || 0})</small>` : '—'),
      },
      { label: 'Idioma eShop JP', fn: (g) => langMetaHtml(g.language) },
      { label: 'Plataforma', fn: (g) => platformText(g.platform) },
      { label: 'DLCs / Upgrades', fn: (g) => (g.dlcsComputed.length ? `${g.dlcsComputed.length} disponível(is)` : 'Nenhum') },
      {
        label: 'Ações',
        fn: (g) =>
          `<div style="display:flex;gap:6px;flex-wrap:wrap;">
            <a class="button button--brand button--sm" href="${g.isAmazonDirect ? g.amazonUrl : g.storeUrls.eshopJp}" target="_blank" rel="noopener noreferrer">${g.isAmazonDirect ? 'Amazon JP' : 'eShop JP'} ${icon('external-link', { size: 11 })}</a>
            <a class="button button--sm" href="https://www.dekudeals.com/search?q=${encodeURIComponent(g.title)}" target="_blank" rel="noopener noreferrer">Deku Deals ${icon('external-link', { size: 11 })}</a>
          </div>`,
      },
    ];

    document.getElementById('compare-modal-body').innerHTML = `
      <div class="compare-cart-summary">
        <div class="ccs-item">
          <span class="ccs-label">Carrinho na melhor loja (${games.length} jogos)</span>
          <strong class="ccs-val">${formatApproxBRL(cartBestBrl)}</strong>
        </div>
        <div class="ccs-item">
          <span class="ccs-label">Tudo na eShop BR</span>
          <strong class="ccs-val ccs-val--muted">${formatBRL(cartBrBrl)}</strong>
        </div>
        <div class="ccs-item">
          <span class="ccs-label">Economia total do carrinho</span>
          <strong class="ccs-val ${cartSavBrl > 0 ? 'ccs-val--positive' : ''}">${cartSavBrl > 0 ? `${formatApproxBRL(cartSavBrl)} (-${cartSavPct}%)` : 'R$ 0,00'}</strong>
        </div>
      </div>
      <div class="compare-table-scroll">
        <table class="compare-table">
          <thead>
            <tr>
              <th>CRITÉRIO</th>
              ${games.map((g) => `<th style="color:var(--color-text);font-size:14px;text-transform:none;letter-spacing:0;">${escapeHtml(g.title)}</th>`).join('')}
            </tr>
          </thead>
          <tbody>
            ${rows
              .map(
                (r) =>
                  `<tr><th>${r.label}</th>${games
                    .map((g) => `<td class="${r.isBest && r.isBest(g) ? 'compare-cell-best' : ''}">${r.fn(g)}</td>`)
                    .join('')}</tr>`
              )
              .join('')}
          </tbody>
        </table>
      </div>
    `;
    document.getElementById('compare-modal').classList.remove('hidden');
  }

  // ---------- Modal: Guia de Compra e Redirecionamento Seguro para Amazon JP ----------
  function openAmazonRedirectModal(rawUrl, opts = {}) {
    const modal = document.getElementById('amazon-redirect-modal');
    const body = document.getElementById('amazon-redirect-body');
    if (!modal || !body) {
      window.open(withAmazonAffiliateTag(rawUrl), '_blank', 'noopener,noreferrer');
      return;
    }

    const taggedUrl = withAmazonAffiliateTag(rawUrl);
    const asinMatch = taggedUrl.match(/\/dp\/([A-Z0-9]{10})/i);
    const asin = asinMatch ? asinMatch[1].toUpperCase() : null;
    const all = getAllGames();
    const matchedGame = asin ? all.find((x) => x.id === asin) : null;

    const title = opts.title || matchedGame?.title || 'Código Online · Amazon Japão';
    const jpy = opts.jpy || matchedGame?.effectiveJpy || null;
    const estBrl = jpy ? convertJpyToBrl(jpy, state.rate, state.fees).totalBrl : null;
    const brPrice = matchedGame?.effectiveBr || null;
    const saveBrl = brPrice && estBrl ? brPrice - estBrl : null;
    const profileName = getProfileById(matchCardPresetId(state.fees))?.shortName || 'Seu cartão';

    body.innerHTML = `
      <div class="az-redir-summary">
        <div class="az-redir-item">
          <span class="az-redir-kicker">Produto selecionado (Código Online)</span>
          <strong class="az-redir-name">${escapeHtml(title)}</strong>
          ${asin ? `<span class="az-redir-asin">ASIN: <code>${escapeHtml(asin)}</code> · Abre em nova guia mantendo o SwitchRadar aberto</span>` : `<span class="az-redir-asin">Abre em nova guia mantendo o SwitchRadar aberto</span>`}
        </div>
        ${jpy ? `
        <div class="az-redir-price-box">
          <strong class="az-redir-brl">${formatApproxBRL(estBrl)}</strong>
          <span class="az-redir-jpy">${formatJPY(jpy)} · ${escapeHtml(profileName)}</span>
          ${saveBrl && saveBrl > 5 ? `<span class="az-redir-save">Economia de ${formatApproxBRL(saveBrl)} vs. eShop BR</span>` : ''}
        </div>` : ''}
      </div>

      <div class="az-redir-callout">
        ${icon('clock', { size: 15 })}
        <div>
          <strong>Prazo de liberação do código:</strong> na <strong>1ª compra em uma conta nova</strong> na Amazon JP, a validação antifraude pode levar <strong>até 2 horas</strong>. Nas <strong>demais compras com o mesmo cartão</strong>, sua conta já fica verificada e o código costuma ser liberado quase automaticamente em poucos minutos.
        </div>
      </div>

      <ol class="az-redir-steps">
        <li>
          <strong>1. Conta Amazon JP + endereço japonês:</strong> faça login (ou crie sua conta) na <code>amazon.co.jp</code>. Se for a 1ª vez, cadastre qualquer endereço residencial do Japão como faturamento digital (ex.: CEP <code>100-0001</code>, Tóquio). Não precisa de VPN nem documento japonês.
        </li>
        <li>
          <strong>2. Pague SEMPRE em Ienes (JPY):</strong> use cartão internacional BR ou conta global (Revolut, Wise, Nomad, PicPay, Nubank, BB). No checkout, <strong>recuse a conversão automática da Amazon para Reais (BRL)</strong> — pagar em <strong>JPY</strong> economiza de 5% a 8%.
        </li>
        <li>
          <strong>3. Onde receber o código de 16 dígitos:</strong> a chave chega no seu <strong>e-mail</strong> e também fica salva na sua <a href="${AMAZON_JP_LIBRARY_URL}" target="_blank" rel="noopener noreferrer" data-direct-amazon="true">Biblioteca de Jogos e Softwares Digitais da Amazon JP</a>.
        </li>
        <li>
          <strong>4. Como resgatar no Switch / Switch 2:</strong> acesse <a href="${NINTENDO_ACCOUNT_URL}" target="_blank" rel="noopener noreferrer">accounts.nintendo.com</a> → <em>Perfil</em> → mude <em>País/Região</em> para <strong>Japão</strong> <em>(a eShop precisa estar com saldo R$ 0,00)</em> → abra a eShop no console → último menu lateral (<em>Resgatar código / 番号の入力</em>) → digite o código e baixe. Depois pode voltar sua conta para <strong>Brasil</strong> normalmente!
        </li>
      </ol>

      <div class="az-redir-actions">
        <a href="${taggedUrl}" target="_blank" rel="noopener noreferrer" data-direct-amazon="true" class="button button--brand az-redir-primary" id="btn-confirm-amazon-go">
          <span>Ir para a Amazon JP (nova guia)</span>
          ${icon('external-link', { size: 14 })}
        </a>
        <div class="az-redir-utils">
          <a href="${AMAZON_JP_LIBRARY_URL}" target="_blank" rel="noopener noreferrer" data-direct-amazon="true" class="button button--ghost button--sm">${icon('package-plus', { size: 12 })} Biblioteca Digital Amazon JP ${icon('external-link', { size: 11 })}</a>
          <a href="${NINTENDO_ACCOUNT_URL}" target="_blank" rel="noopener noreferrer" class="button button--ghost button--sm">${icon('map-pin', { size: 12 })} Trocar País na Conta Nintendo ${icon('external-link', { size: 11 })}</a>
        </div>
      </div>

      <div class="az-redir-footer">
        <label class="az-redir-skip">
          <input type="checkbox" id="chk-skip-amazon-guide" ${state.user.skipAmazonGuide ? 'checked' : ''} />
          <span>Não mostrar este guia automaticamente nas próximas vezes</span>
        </label>
        <span class="az-redir-aff-note">Link de associado SwitchRadar (${AMAZON_JP_TAG}) · mesmo preço oficial para você.</span>
      </div>
    `;

    const skipChk = document.getElementById('chk-skip-amazon-guide');
    if (skipChk) {
      skipChk.addEventListener('change', (e) => {
        state.user.skipAmazonGuide = e.target.checked;
        saveUserState();
      });
    }
    const goBtn = document.getElementById('btn-confirm-amazon-go');
    if (goBtn) {
      goBtn.addEventListener('click', () => {
        setTimeout(closeAmazonRedirectModal, 150);
      });
    }

    modal.classList.remove('hidden');
  }

  function closeAmazonRedirectModal() {
    const modal = document.getElementById('amazon-redirect-modal');
    if (modal) modal.classList.add('hidden');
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
    document.getElementById('btn-theme-toggle').innerHTML = icon(saved === 'light' ? 'moon' : 'sun', { size: 15 });
  }

  function toggleTheme() {
    const isLight = document.documentElement.classList.contains('light-mode');
    const next = isLight ? 'dark' : 'light';
    document.documentElement.className = next === 'light' ? 'light-mode' : 'dark-mode';
    localStorage.setItem(STORAGE_KEY_THEME, next);
    document.getElementById('btn-theme-toggle').innerHTML = icon(next === 'light' ? 'moon' : 'sun', { size: 15 });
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

  function syncUrlHash() {
    const targetHash = state.detailGameId
      ? `#game=${encodeURIComponent(state.detailGameId)}`
      : `#${state.section || 'games'}`;
    if (window.location.hash !== targetHash) {
      try {
        window.history.pushState(null, '', targetHash);
      } catch (_) {
        window.location.hash = targetHash;
      }
    }
  }

  function applyHashFromLocation() {
    const h = (window.location.hash || '').replace(/^#/, '');
    if (h.startsWith('capture=')) {
      const capturedId = handleCaptureHash(h.slice(8));
      if (capturedId) {
        state.detailGameId = capturedId;
        state.buyGuideTab = null;
        syncUrlHash();
        return;
      }
      state.detailGameId = null;
      state.section = 'games';
      syncUrlHash();
      return;
    }
    if (h.startsWith('game=')) {
      const id = decodeURIComponent(h.slice(5));
      if (getRawCatalog().some((x) => x.id === id)) {
        state.detailGameId = id;
        state.buyGuideTab = null;
        return;
      }
    }
    state.detailGameId = null;
    state.buyGuideTab = null;
    if (['games', 'passes', 'owned', 'wishlist'].includes(h)) {
      state.section = h;
    } else {
      state.section = 'games';
    }
  }

  function openGameDetail(gameId, guideTab = null, scrollToGuide = false) {
    state.detailGameId = gameId;
    state.buyGuideTab = guideTab;
    syncUrlHash();
    renderApp();
    if (scrollToGuide) {
      requestAnimationFrame(() => {
        const el = document.getElementById('buy-guide-section');
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        else window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  function resetAllFilters() {
    state.section = 'games';
    state.preset = 'popular';
    state.detailGameId = null;
    state.buyGuideTab = null;
    state.page = 1;
    state.filters = {
      search: '',
      sort: 'rank',
      verdict: 'all',
      winningStore: 'all',
      minDiscountPct: 0,
      platform: 'all',
      language: 'all',
      genre: 'all',
      franchise: 'all',
      maxBudgetBrl: 420,
      liveSaleOnly: false,
      endingSoonOnly: false,
      amazonOnly: false,
      worthItOnly: false,
      hasDlcOnly: false,
      hideOwned: false,
    };
    syncUrlHash();
    syncFilterInputs();
    renderApp();
  }

  // ---------- Eventos ----------
  function bindEvents() {
    function closePopovers() {
      const mp = document.getElementById('menu-popover');
      const mb = document.getElementById('btn-toggle-menu');
      if (mp) mp.classList.add('hidden');
      if (mb) mb.setAttribute('aria-expanded', 'false');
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
        state.buyGuideTab = null;
        state.page = 1;
        closePopovers();
        syncUrlHash();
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

    // Navegação do carrossel de Destaques de hoje (setas flat + scroll/resize)
    const spotGrid = document.getElementById('spotlight-grid');
    const spotPrev = document.getElementById('btn-spot-prev');
    const spotNext = document.getElementById('btn-spot-next');
    if (spotGrid) {
      spotGrid.addEventListener('scroll', updateSpotlightNavState, { passive: true });
      window.addEventListener('resize', updateSpotlightNavState);
    }
    if (spotPrev && spotGrid) {
      spotPrev.addEventListener('click', () => {
        const step = Math.max(260, Math.round(spotGrid.clientWidth * 0.65));
        spotGrid.scrollBy({ left: -step, behavior: 'smooth' });
      });
    }
    if (spotNext && spotGrid) {
      spotNext.addEventListener('click', () => {
        const step = Math.max(260, Math.round(spotGrid.clientWidth * 0.65));
        spotGrid.scrollBy({ left: step, behavior: 'smooth' });
      });
    }

    document.getElementById('btn-toggle-calc').addEventListener('click', () => {
      closePopovers();
      toggleNbCalcWidget();
    });

    document.getElementById('btn-toggle-menu').addEventListener('click', () => {
      closeNbCalcWidget();
      const mp = document.getElementById('menu-popover');
      const isOpen = mp.classList.toggle('hidden') === false;
      document.getElementById('btn-toggle-menu').setAttribute('aria-expanded', String(isOpen));
    });

    document.getElementById('btn-theme-toggle').addEventListener('click', toggleTheme);

    // Câmbio & Perfis de Cartão Internacional / Contas Globais (unificado)
    syncCardPresetUI();
    const quickJpyEl = document.getElementById('quick-jpy');
    if (quickJpyEl) quickJpyEl.addEventListener('input', updateQuickCalc);
    const refreshBtn = document.getElementById('btn-refresh-rate');
    if (refreshBtn) refreshBtn.addEventListener('click', () => refreshLiveRate(false));

    const topPresetEl = document.getElementById('select-card-preset');
    if (topPresetEl) {
      topPresetEl.addEventListener('change', (e) => {
        if (e.target.value !== 'custom') applyCardPresetById(e.target.value);
      });
    }

    const topBrandEl = document.getElementById('select-card-brand');
    if (topBrandEl) {
      topBrandEl.addEventListener('change', (e) => {
        state.fees = { ...state.fees, brand: e.target.value };
        saveFees(state.fees);
        syncCardPresetUI();
        renderApp();
        showToast(`Bandeira atualizada: ${getBrandInfo(e.target.value).label}`);
      });
    }

    document.getElementById('btn-apply-fees').addEventListener('click', () => {
      const sp = parseFloat(document.getElementById('input-spread').value);
      const iof = parseFloat(document.getElementById('input-iof').value);
      if (isNaN(sp) || isNaN(iof) || sp < 0 || iof < 0) return;
      state.fees = {
        ...state.fees,
        profileId: 'custom',
        spreadPct: sp,
        iofPct: iof,
      };
      state.fees.profileId = matchCardPresetId(state.fees);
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
      showToast('Restaurado para Cartão Padrão (4% + 3,50% IOF · Mastercard).');
    });

    document.getElementById('btn-open-verify').addEventListener('click', () => {
      closePopovers();
      openVerifyModal();
    });
    document.getElementById('btn-close-verify').addEventListener('click', closeVerifyModal);
    document.getElementById('verify-modal').addEventListener('click', (e) => {
      if (e.target.id === 'verify-modal') closeVerifyModal();
    });
    document.addEventListener('submit', (e) => {
      const form = e.target.closest('.js-verify-form');
      if (!form) return;
      e.preventDefault();
      const price = parseInt(form.querySelector('input').value, 10);
      if (!(price >= 100 && price <= 30000)) { showToast('Informe um preço em ¥ entre 100 e 30.000.'); return; }
      saveAmazonCapture(form.dataset.gameId, price, null);
      const g = getRawCatalog().find((x) => x.id === form.dataset.gameId);
      showToast(`${g ? g.title : 'Jogo'}: ${formatJPY(price)} verificado hoje.`);
      renderApp();
      if (!document.getElementById('verify-modal').classList.contains('hidden')) renderVerifyQueue();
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
    document.getElementById('add-game-modal').addEventListener('click', (e) => {
      if (e.target.id === 'add-game-modal') document.getElementById('add-game-modal').classList.add('hidden');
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
    const fWinningStore = document.getElementById('filter-winning-store');
    if (fWinningStore) fWinningStore.addEventListener('change', (e) => { state.filters.winningStore = e.target.value; state.preset = ''; state.page = 1; renderApp(); });
    const fMinDisc = document.getElementById('filter-min-discount');
    if (fMinDisc) fMinDisc.addEventListener('change', (e) => { state.filters.minDiscountPct = parseInt(e.target.value, 10) || 0; state.preset = ''; state.page = 1; renderApp(); });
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
    const chkEndingSoon = document.getElementById('chk-ending-soon');
    if (chkEndingSoon) chkEndingSoon.addEventListener('change', (e) => { state.filters.endingSoonOnly = e.target.checked; state.page = 1; renderApp(); });
    document.getElementById('chk-amazon-only').addEventListener('change', (e) => { state.filters.amazonOnly = e.target.checked; state.page = 1; renderApp(); });
    document.getElementById('chk-worth-it').addEventListener('change', (e) => { state.filters.worthItOnly = e.target.checked; state.page = 1; renderApp(); });
    document.getElementById('chk-has-dlc').addEventListener('change', (e) => { state.filters.hasDlcOnly = e.target.checked; state.page = 1; renderApp(); });
    document.getElementById('chk-hide-owned').addEventListener('change', (e) => { state.filters.hideOwned = e.target.checked; state.page = 1; renderApp(); });

    // Delegação global
    document.addEventListener('click', (e) => {
      // Intercepta cliques em links de produto/busca da Amazon JP para abrir o guia + redirecionar em nova guia com tag switchradar-22
      const azLink = e.target.closest('a[href*="amazon.co.jp"]');
      if (azLink && azLink.dataset.directAmazon !== 'true') {
        const tagged = withAmazonAffiliateTag(azLink.href);
        azLink.href = tagged;
        if (!state.user.skipAmazonGuide) {
          e.preventDefault();
          e.stopPropagation();
          openAmazonRedirectModal(tagged, {
            title: azLink.dataset.amazonTitle || '',
            jpy: azLink.dataset.amazonJpy ? parseInt(azLink.dataset.amazonJpy, 10) : null,
          });
          return;
        }
      }

      if (e.target.closest('.js-stop-prop')) return;

      const usePayProfile = e.target.closest('.js-use-payment-profile');
      if (usePayProfile) {
        e.stopPropagation();
        applyCardPresetById(usePayProfile.dataset.profileId, true);
        return;
      }

      const pulseSales = e.target.closest('.js-pulse-sales');
      if (pulseSales) {
        if (state.filters.liveSaleOnly) {
          resetAllFilters();
        } else {
          applyPreset('live_sales');
        }
        return;
      }

      const pulseBtn = e.target.closest('.js-pulse-verdict');
      if (pulseBtn) {
        const v = pulseBtn.dataset.verdict;
        const nextVerdict = state.filters.verdict === v ? 'all' : v;
        state.filters.verdict = nextVerdict;
        state.filters.liveSaleOnly = false;
        state.preset = nextVerdict === 'all' ? 'popular' : nextVerdict === 'buy_jp' ? 'buy_jp' : '';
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
        showToast(next ? 'Marcado como comprado.' : 'Removido de comprados.');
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
        showToast(next ? 'Adicionado à Wishlist.' : 'Removido da Wishlist.');
        return;
      }

      const rmChip = e.target.closest('.js-remove-chip');
      if (rmChip) {
        const key = rmChip.dataset.chipKey;
        if (key === 'search') state.filters.search = '';
        else if (key === 'maxBudgetBrl') state.filters.maxBudgetBrl = 420;
        else if (key === 'minDiscountPct') state.filters.minDiscountPct = 0;
        else if (['liveSaleOnly', 'endingSoonOnly', 'amazonOnly', 'worthItOnly', 'hasDlcOnly', 'hideOwned'].includes(key)) state.filters[key] = false;
        else state.filters[key] = 'all';
        state.page = 1;
        syncFilterInputs();
        renderApp();
        return;
      }

      if (e.target.closest('.js-reset-all-chips')) {
        resetAllFilters();
        return;
      }

      const cmpBtn = e.target.closest('.js-toggle-compare');
      if (cmpBtn) {
        e.stopPropagation();
        const id = cmpBtn.dataset.gameId;
        if (state.compareIds.includes(id)) {
          state.compareIds = state.compareIds.filter((x) => x !== id);
        } else {
          if (state.compareIds.length >= 4) { showToast('Você pode comparar até 4 jogos por vez.'); return; }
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
        showToast(next ? 'DLC/Upgrade marcada como comprada.' : 'DLC desmarcada.');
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

      const buyGuideTabBtn = e.target.closest('.js-buy-guide-tab');
      if (buyGuideTabBtn) {
        e.stopPropagation();
        state.buyGuideTab = buyGuideTabBtn.dataset.guideTab;
        renderApp();
        return;
      }

      const jumpGuideBtn = e.target.closest('.js-jump-buy-guide');
      if (jumpGuideBtn) {
        e.stopPropagation();
        if (jumpGuideBtn.dataset.guideTab) {
          state.buyGuideTab = jumpGuideBtn.dataset.guideTab;
          renderApp();
        }
        requestAnimationFrame(() => {
          const disc = document.getElementById('buy-guide-disclosure');
          if (disc) disc.open = true;
          const el = document.getElementById('buy-guide-section');
          if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
        return;
      }

      const openBuyGuideBtn = e.target.closest('.js-open-buy-guide');
      if (openBuyGuideBtn) {
        e.stopPropagation();
        closePopovers();
        openGameDetail(openBuyGuideBtn.dataset.gameId, 'eshop_americas', true);
        return;
      }

      const gameRow = e.target.closest('[data-open-game]');
      if (gameRow) {
        closePopovers();
        openGameDetail(gameRow.dataset.openGame, null, false);
      }
    });

    window.addEventListener('hashchange', () => {
      applyHashFromLocation();
      renderApp();
    });

    // Modal guia Amazon JP
    const btnCloseAzRedir = document.getElementById('btn-close-amazon-redirect');
    if (btnCloseAzRedir) btnCloseAzRedir.addEventListener('click', closeAmazonRedirectModal);
    const azRedirModal = document.getElementById('amazon-redirect-modal');
    if (azRedirModal) {
      azRedirModal.addEventListener('click', (e) => {
        if (e.target === e.currentTarget) closeAmazonRedirectModal();
      });
    }

    document.addEventListener('keydown', (e) => {
      const tag = (e.target && e.target.tagName) || '';
      const isTyping = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.target?.isContentEditable;

      if (e.key === '/' && !isTyping && !state.detailGameId && state.section !== 'passes') {
        e.preventDefault();
        const si = document.getElementById('search-input');
        if (si) { si.focus(); si.select(); }
        return;
      }

      if (e.key === 'Escape') {
        const cmpModal = document.getElementById('compare-modal');
        const addModal = document.getElementById('add-game-modal');
        const verifyModal = document.getElementById('verify-modal');
        const azModal = document.getElementById('amazon-redirect-modal');
        const menuPop = document.getElementById('menu-popover');
        const calcWid = document.getElementById('nb-calc-widget');

        // Fecha em camadas: primeiro modais/popovers/calculadora; só sai da página do jogo se nenhum overlay estiver aberto
        if (azModal && !azModal.classList.contains('hidden')) {
          closeAmazonRedirectModal();
          return;
        }
        if (verifyModal && !verifyModal.classList.contains('hidden')) {
          closeVerifyModal();
          return;
        }
        if (cmpModal && !cmpModal.classList.contains('hidden')) {
          cmpModal.classList.add('hidden');
          return;
        }
        if (addModal && !addModal.classList.contains('hidden')) {
          addModal.classList.add('hidden');
          return;
        }
        if (menuPop && !menuPop.classList.contains('hidden')) {
          closePopovers();
          return;
        }
        if (calcWid && !calcWid.classList.contains('hidden')) {
          closeNbCalcWidget();
          return;
        }
        if (state.detailGameId) {
          state.detailGameId = null;
          state.buyGuideTab = null;
          syncUrlHash();
          renderApp();
        }
      }
    });

    bindNbCalcWidget();
  }

  // ---------- Helpers de Perfis de Pagamento & Bandeiras (escopo do módulo) ----------
  function populatePaymentSelects() {
    const groups = new Map();
    for (const p of PAYMENT_PROFILES) {
      if (!groups.has(p.group)) groups.set(p.group, []);
      groups.get(p.group).push(p);
    }
    let profileHtml = '';
    for (const [grpLabel, list] of groups.entries()) {
      profileHtml += `<optgroup label="${escapeHtml(grpLabel)}">`;
      for (const p of list) {
        profileHtml += `<option value="${p.id}">${escapeHtml(p.name)}</option>`;
      }
      profileHtml += `</optgroup>`;
    }
    profileHtml += `<option value="custom">Personalizado (definir Spread/IOF manuais)</option>`;

    const brandHtml = CARD_BRANDS.map((b) => `<option value="${b.id}">${escapeHtml(b.label)}</option>`).join('');

    ['select-card-preset', 'nb-calc-preset'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.innerHTML = profileHtml;
    });
    ['select-card-brand', 'nb-calc-brand'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.innerHTML = brandHtml;
    });
  }

  function syncCardPresetUI() {
    const presetId = matchCardPresetId(state.fees);
    const isDirectJpy = state.fees.mode === 'global_jpy_direct';
    const topPreset = document.getElementById('select-card-preset');
    const widPreset = document.getElementById('nb-calc-preset');
    const topBrand = document.getElementById('select-card-brand');
    const widBrand = document.getElementById('nb-calc-brand');
    const wrapTopBrand = document.getElementById('wrap-top-brand');
    const wrapNbBrand = document.getElementById('wrap-nb-brand');

    if (topPreset) topPreset.value = presetId;
    if (widPreset) widPreset.value = presetId;
    if (topBrand) {
      topBrand.value = state.fees.brand || 'mastercard';
      topBrand.disabled = isDirectJpy;
    }
    if (widBrand) {
      widBrand.value = state.fees.brand || 'mastercard';
      widBrand.disabled = isDirectJpy;
    }
    if (wrapTopBrand) wrapTopBrand.classList.toggle('is-disabled', isDirectJpy);
    if (wrapNbBrand) wrapNbBrand.classList.toggle('is-disabled', isDirectJpy);

    const inSp = document.getElementById('input-spread');
    const inIof = document.getElementById('input-iof');
    if (inSp) inSp.value = state.fees.spreadPct;
    if (inIof) inIof.value = state.fees.iofPct;

    const spreadLbl = document.getElementById('nb-spread-label');
    const iofLbl = document.getElementById('nb-iof-label');
    if (spreadLbl) spreadLbl.textContent = `${String(state.fees.spreadPct).replace('.', ',')}%`;
    if (iofLbl) iofLbl.textContent = `${state.fees.iofPct.toFixed(2).replace('.', ',')}%`;
  }

  function applyCardPresetById(presetId, triggerToast = true) {
    const preset = getProfileById(presetId);
    if (!preset) return;
    state.fees = {
      profileId: preset.id,
      mode: preset.mode,
      brand: preset.defaultBrand === 'direct' ? (state.fees.brand || 'mastercard') : preset.defaultBrand,
      spreadPct: preset.spreadPct,
      iofPct: preset.iofPct,
    };
    saveFees(state.fees);
    syncCardPresetUI();
    renderApp();
    if (triggerToast) {
      showToast(`Forma de pagamento: ${preset.shortName} (IOF ${preset.iofPct.toFixed(2).replace('.', ',')}%)`);
    }
  }

  // ---------- Widget Flutuante: Calculadora de Câmbio (PTAX + Comercial — 6 moedas) ----------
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
    chip.innerHTML = `${icon('arrow-left-right', { size: 13 })}<span>Usar preço de ${escapeHtml(g.title)} (${formatJPY(g.effectiveJpy)})</span>`;
  }

  function openNbCalcWidget() {
    const widget = document.getElementById('nb-calc-widget');
    const fab = document.getElementById('nb-calc-fab');
    const topTrigger = document.getElementById('btn-toggle-calc');
    if (!widget || !fab) return;
    const menuPop = document.getElementById('menu-popover');
    const menuBtn = document.getElementById('btn-toggle-menu');
    if (menuPop) menuPop.classList.add('hidden');
    if (menuBtn) menuBtn.setAttribute('aria-expanded', 'false');
    widget.classList.remove('hidden');
    fab.setAttribute('aria-expanded', 'true');
    fab.classList.add('is-open');
    if (topTrigger) {
      topTrigger.setAttribute('aria-expanded', 'true');
      topTrigger.classList.add('is-open');
    }
    syncCardPresetUI();
    const input = document.getElementById('nb-calc-valor');
    if (input) setTimeout(() => input.focus(), 60);
  }

  function closeNbCalcWidget() {
    const widget = document.getElementById('nb-calc-widget');
    const fab = document.getElementById('nb-calc-fab');
    const topTrigger = document.getElementById('btn-toggle-calc');
    if (!widget || !fab) return;
    widget.classList.add('hidden');
    fab.setAttribute('aria-expanded', 'false');
    fab.classList.remove('is-open');
    if (topTrigger) {
      topTrigger.setAttribute('aria-expanded', 'false');
      topTrigger.classList.remove('is-open');
    }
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
    const rowBridge = document.getElementById('nb-row-usd-bridge');
    const rowBridgeLabel = document.getElementById('nb-row-usd-bridge-label');
    const spanBridge = document.getElementById('nb-usd-bridge');
    const baseLabel = document.getElementById('nb-base-label');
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
      if (moeda === 'JPY') {
        // Motor Duplo completo para Ienes (PTAX USD + Bandeira ou Câmbio Comercial JPY/USD)
        state.rate = await fetchLivePTAX();
        const conv = convertJpyToBrl(valor, state.rate, state.fees);
        if (rowBridge && spanBridge) {
          if (conv.usedDoubleConversion) {
            rowBridge.classList.remove('hidden');
            if (rowBridgeLabel) rowBridgeLabel.textContent = 'Dupla conv. (JPY→USD)';
            spanBridge.textContent = `${formatUSD(conv.usdAmount)} (${conv.brandLabel})`;
          } else {
            rowBridge.classList.add('hidden');
          }
        }
        if (baseLabel) {
          baseLabel.textContent =
            conv.mode === 'global_jpy_direct'
              ? 'Comercial JPY (ao vivo):'
              : conv.mode === 'global_usd_commercial'
              ? 'Comercial USD (ao vivo):'
              : 'PTAX Oficial USD (Venda):';
        }
        spanCotacao.textContent = conv.ptax.toFixed(4).replace('.', ',');
        spanData.textContent =
          conv.mode === 'card_usd_ptax' ? state.rate.ptaxDate : (state.rate.commercialDate || state.rate.ptaxDate);
        spanTotal.textContent = conv.totalBrl.toFixed(2).replace('.', ',');
      } else if (['CLP', 'COP', 'MXN', 'PEN'].includes(moeda)) {
        // Moedas das eShops das Américas: motor multi-moeda (moeda -> USD via OpenER + bandeira -> PTAX/Comercial USD + Spread + IOF)
        state.rate = await fetchLivePTAX();
        const conv = convertCurrencyToBrl(valor, moeda, state.rate, state.fees);
        if (rowBridge && spanBridge) {
          rowBridge.classList.remove('hidden');
          if (rowBridgeLabel) rowBridgeLabel.textContent = `Dupla conv. (${moeda}→USD)`;
          spanBridge.textContent = `${formatUSD(conv.usdAmount)} (${conv.brandLabel})`;
        }
        if (baseLabel) baseLabel.textContent = `${conv.baseRateLabel}:`;
        spanCotacao.textContent = conv.ptax.toFixed(4).replace('.', ',');
        spanData.textContent = state.rate.ptaxDate;
        spanTotal.textContent = conv.totalBrl.toFixed(2).replace('.', ',');
      } else {
        // Outras moedas (USD, EUR, GBP, CAD): busca PTAX oficial do Banco Central do dia
        if (rowBridge) rowBridge.classList.add('hidden');
        if (baseLabel) baseLabel.textContent = `PTAX Oficial ${moeda} (Venda):`;
        const live = await fetchLatestCurrencyPTAX(moeda);
        const totalComTaxas = valor * live.ptax * spreadMult * iofMult;
        spanData.textContent = live.ptaxDate;
        spanCotacao.textContent = live.ptax.toFixed(4).replace('.', ',');
        spanTotal.textContent = totalComTaxas.toFixed(2).replace('.', ',');
      }
    } catch (err) {
      if (moeda === 'JPY' && state.rate) {
        const conv = convertJpyToBrl(valor, state.rate, state.fees);
        spanData.textContent = `${state.rate.ptaxDate} (cache)`;
        spanCotacao.textContent = conv.ptax.toFixed(4).replace('.', ',');
        spanTotal.textContent = conv.totalBrl.toFixed(2).replace('.', ',');
      } else {
        spanCotacao.textContent = 'Erro de conexão';
        spanData.textContent = 'Tente novamente';
        spanTotal.textContent = 'Erro';
      }
      console.error('[SwitchRadar FX Widget]', err);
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
    const selectBrand = document.getElementById('nb-calc-brand');
    const gameChip = document.getElementById('nb-calc-game-chip');

    if (fab) fab.addEventListener('click', toggleNbCalcWidget);
    if (topBtn) topBtn.addEventListener('click', toggleNbCalcWidget);
    if (closeBtn) closeBtn.addEventListener('click', closeNbCalcWidget);
    if (calcBtn) calcBtn.addEventListener('click', runNbCalcQuery);

    // Fechar painel unificado e menu popover ao clicar fora
    document.addEventListener('click', (e) => {
      const widget = document.getElementById('nb-calc-widget');
      if (widget && !widget.classList.contains('hidden')) {
        if (!e.target.closest('#nb-calc-dock') && !e.target.closest('#btn-toggle-calc')) {
          closeNbCalcWidget();
        }
      }
      const mp = document.getElementById('menu-popover');
      if (mp && !mp.classList.contains('hidden')) {
        if (!e.target.closest('#menu-popover') && !e.target.closest('#btn-toggle-menu')) {
          mp.classList.add('hidden');
          const mb = document.getElementById('btn-toggle-menu');
          if (mb) mb.setAttribute('aria-expanded', 'false');
        }
      }
    });

    if (selectPreset) {
      selectPreset.addEventListener('change', (e) => {
        if (e.target.value === 'custom') return;
        applyCardPresetById(e.target.value, true);
        if (inputValor && parseFloat(inputValor.value) > 0) runNbCalcQuery();
      });
    }

    if (selectBrand) {
      selectBrand.addEventListener('change', (e) => {
        state.fees = { ...state.fees, brand: e.target.value };
        saveFees(state.fees);
        syncCardPresetUI();
        renderApp();
        showToast(`Bandeira: ${getBrandInfo(e.target.value).label}`);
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
        const cur = selectMoeda.value;
        const brandLbl = document.querySelector('label[for="nb-calc-brand"]');
        if (brandLbl) {
          brandLbl.textContent = ['JPY', 'CLP', 'COP', 'MXN', 'PEN'].includes(cur)
            ? `Bandeira (${cur}→USD)`
            : 'Bandeira';
        }
        const placeholders = {
          JPY: 'Ex: 7182',
          USD: 'Ex: 59.99',
          CLP: 'Ex: 61990',
          COP: 'Ex: 239900',
          MXN: 'Ex: 1229',
          PEN: 'Ex: 239',
          EUR: 'Ex: 59.99',
          GBP: 'Ex: 49.99',
          CAD: 'Ex: 79.99',
        };
        if (inputValor) inputValor.placeholder = placeholders[cur] || 'Ex: 100';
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

  // ---------- Captura e Verificação de Preços da Amazon JP ----------
  function saveAmazonCapture(gameId, price, asin) {
    state.user.amazonCaptures[gameId] = { price, ts: Date.now(), asin: asin || null };
    if (asin) state.user.amazonAsin[gameId] = asin;
    saveUserState();
  }

  function normCjk(s) {
    return String(s || '')
      .toLowerCase()
      .replace(/【.*?】|\[.*?\]|\(.*?\)|（.*?）/g, '')
      .replace(/オンラインコード版|ダウンロード版|nintendo switch 2|nintendo switch|switch 2|ニンテンドースイッチ|\|/g, '')
      .replace(/[\s\-–—:：!！?？・,.'’"“”&＆+™®]/g, '');
  }

  function matchGameByAmazon(payload) {
    const raw = getRawCatalog();
    const byId = raw.find((g) => g.id === payload.asin || state.user.amazonAsin[g.id] === payload.asin);
    if (byId) return byId;
    const nt = normCjk(payload.title);
    const wantSw2 = /switch 2|スイッチ ?2/i.test(payload.title || '');
    const scored = [];
    for (const g of raw) {
      const jt = normCjk((g.jpTitle || '').split('|')[0]);
      const et = normCjk(g.title);
      let s = 0;
      if (jt.length >= 3 && nt.includes(jt)) s = jt.length;
      else if (et.length >= 5 && nt.includes(et)) s = et.length * 0.9;
      if (!s) continue;
      const isSw2 = g.platform === 'switch2' || g.platform === 'switch2_edition';
      if (wantSw2 === isSw2) s += 0.5;
      scored.push({ g, s });
    }
    scored.sort((a, b) => b.s - a.s);
    if (!scored.length) return null;
    if (scored[1] && scored[1].s >= scored[0].s * 0.95) return null;
    return scored[0].g;
  }

  function handleCaptureHash(b64) {
    try {
      const payload = JSON.parse(decodeURIComponent(escape(atob(b64))));
      const price = Number(payload.price);
      if (!payload.asin || !(price >= 100 && price <= 30000)) throw new Error('payload');
      const game = matchGameByAmazon(payload);
      if (!game) {
        showToast(`ASIN ${payload.asin} não encontrado no catálogo. Adicione em Menu → Adicionar jogo.`);
        return null;
      }
      saveAmazonCapture(game.id, price, payload.asin);
      const catalogPrice = game.priceJpy || price;
      const drift = Math.abs(price - catalogPrice) / catalogPrice;
      showToast(`${game.title}: ${formatJPY(price)} salvo${drift > 0.5 ? ' (confira: difere muito do catálogo)' : ''}.`);
      return game.id;
    } catch (_) {
      showToast('Captura inválida. Gere novamente pelo botão na página da Amazon JP.');
      return null;
    }
  }

  function openVerifyModal() {
    document.getElementById('verify-modal').classList.remove('hidden');
    renderVerifyQueue();
  }

  function closeVerifyModal() {
    document.getElementById('verify-modal').classList.add('hidden');
  }

  function renderVerifyQueue() {
    const body = document.getElementById('verify-modal-body');
    if (!body) return;
    const games = getAllGames();
    const counts = { verified: 0, estimated: 0, stale: 0, unlinked: 0 };
    games.forEach((g) => {
      if (!g.isAmazonDirect) counts.unlinked++;
      else counts[g.amazonStatus || 'stale']++;
    });

    const scored = games
      .filter((g) => !g.isOwned && g.amazonStatus !== 'verified')
      .map((g) => {
        let s = 0;
        if (g.isWish) s += 60;
        if (g.jpOnSaleLive) s += 40;
        if (g.verdict.code === 'buy_jp') s += 20;
        if (g.verdict.code === 'buy_br' && !g.jpOnSaleLive) s -= 25;
        s += 10 + (g.amazonAgeDays == null ? 30 : Math.min(30, g.amazonAgeDays));
        if (!g.isAmazonDirect) s += 8;
        if (g.rankJp && g.rankJp <= 50) s += 10;
        return { g, s };
      })
      .sort((a, b) => b.s - a.s)
      .slice(0, 15);

    const rows = scored
      .map(({ g }) => {
        const reason = g.isWish ? 'Wishlist' : g.jpOnSaleLive ? `eShop JP -${g.jpDiscountPctLive}%` : g.verdict.code === 'buy_jp' ? 'Perto de ser a melhor compra' : !g.isAmazonDirect ? 'Sem vínculo Amazon' : 'Preço antigo';
        const current = g.isAmazonDirect ? `${formatJPY(g.effectiveJpy)} ${freshnessBadge(g)}` : `<span class="fresh-badge fresh-badge--stale">Sem preço Amazon</span>`;
        return `
          <div class="verify-row">
            <div class="verify-row-main">
              <strong>${escapeHtml(g.title)}</strong>
              <span class="muted-small" style="margin:0;">${escapeHtml(reason)} · ${current}</span>
            </div>
            <div class="verify-row-actions">
              <a class="button button--sm" href="${withAmazonAffiliateTag(g.amazonUrl)}" target="_blank" rel="noopener noreferrer" data-direct-amazon="true">Abrir ${icon('external-link', { size: 11 })}</a>
              <form class="verify-inline-form js-verify-form" data-game-id="${g.id}">
                <input type="number" min="100" max="30000" step="1" placeholder="¥" aria-label="Preço em ienes de ${escapeHtml(g.title)}" required />
                <button type="submit" class="button button--sm button--brand">Salvar</button>
              </form>
            </div>
          </div>`;
      })
      .join('');

    body.innerHTML = `
      <div class="verify-summary">
        <span><strong>${counts.verified}</strong> verificados</span>
        <span><strong>${counts.estimated}</strong> estimados</span>
        <span><strong>${counts.stale}</strong> desatualizados</span>
        <span><strong>${counts.unlinked}</strong> sem vínculo Amazon</span>
      </div>
      <div class="as-banner as-banner--info" style="margin-bottom:12px;">
        <span>${icon('info', { size: 15 })}</span>
        <div>Abra o jogo na Amazon JP e use o botão <strong>Enviar preço ao SwitchRadar</strong> do script (<a href="tools/switchradar-amazon-capture.user.js" target="_blank" rel="noopener noreferrer">instalar no Tampermonkey</a>), ou digite o preço em ¥ ao lado.</div>
      </div>
      <div class="verify-list">${rows || '<p class="muted-small">Tudo verificado nos últimos 7 dias.</p>'}</div>
    `;
  }

  function init() {
    initTheme();
    populatePaymentSelects();
    populateFilterOptions();
    applyHashFromLocation();
    bindEvents();
    renderApp();
    refreshLiveRate(true);
  }

  document.addEventListener('DOMContentLoaded', init);
})();
