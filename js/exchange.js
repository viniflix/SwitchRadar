/**
 * SwitchRadar — Motor Duplo de Câmbio para Cartões Internacionais & Contas Globais
 *
 * Fontes ao vivo (100% gratuitas e sem API key):
 *  1. Banco Central do Brasil (API Olinda PTAX): PTAX Venda oficial de USD e JPY + histórico 30d.
 *  2. AwesomeAPI (economia.awesomeapi.com.br): Câmbio Comercial ao vivo (USD-BRL, JPY-BRL, USD-JPY).
 *  3. Open Exchange Rates (open.er-api.com): Fallback comercial automático caso a AwesomeAPI oscile.
 *
 * Modos de conversão (refletem a mecânica real de fatura no Brasil após o Decreto 12.499/2025):
 *  - card_usd_ptax:         JPY -> USD (taxa da bandeira Mastercard/Visa/Elo) -> BRL (PTAX USD + Spread + IOF 3,5%)
 *  - global_jpy_direct:     JPY -> BRL direto no Câmbio Comercial + Spread da conta + IOF 3,5% (Wise / Revolut)
 *  - global_usd_commercial: JPY -> USD (taxa da bandeira) -> BRL no Câmbio Comercial + Spread + IOF 3,5% (PicPay Global / Nomad / Inter Global / ARQ)
 */
(function (global) {
  const STORAGE_KEY_RATE = 'switchradar_fx_cache_v3';
  const STORAGE_KEY_FEES = 'switchradar_payment_config_v3';

  // Micro-spread típico aplicado pela bandeira na conversão cruzada JPY -> USD
  const CARD_BRANDS = [
    { id: 'mastercard', label: 'Mastercard (~0,25%)', markupPct: 0.25 },
    { id: 'visa', label: 'Visa (~0,30%)', markupPct: 0.30 },
    { id: 'elo', label: 'Elo (~0,45%)', markupPct: 0.45 },
  ];

  // Perfis reais de bancos e contas globais (IOF unificado em 3,50% — Decreto 12.499/2025)
  const PAYMENT_PROFILES = [
    // Cartões de Crédito BR (PTAX USD + Bandeira + Spread + IOF 3,50%)
    {
      id: 'bb_nubank',
      group: 'Cartão de Crédito Internacional (PTAX USD + Bandeira)',
      name: 'BB / Nubank (Padrão 4%)',
      shortName: 'Cartão 4% (BB/Nubank)',
      mode: 'card_usd_ptax',
      defaultBrand: 'mastercard',
      spreadPct: 4.0,
      iofPct: 3.5,
      note: 'PTAX USD Venda + 4% spread + 3,50% IOF (dupla conv. JPY→USD pela bandeira).',
    },
    {
      id: 'picpay_card',
      group: 'Cartão de Crédito Internacional (PTAX USD + Bandeira)',
      name: 'PicPay Card Crédito (5%)',
      shortName: 'PicPay Card (5%)',
      mode: 'card_usd_ptax',
      defaultBrand: 'mastercard',
      spreadPct: 5.0,
      iofPct: 3.5,
      note: 'PTAX USD Venda do dia da compra + ~5% spread + 3,50% IOF (Mastercard).',
    },
    {
      id: 'inter_card',
      group: 'Cartão de Crédito Internacional (PTAX USD + Bandeira)',
      name: 'Banco Inter Crédito (4,99%)',
      shortName: 'Inter Crédito (4,99%)',
      mode: 'card_usd_ptax',
      defaultBrand: 'mastercard',
      spreadPct: 4.99,
      iofPct: 3.5,
      note: 'PTAX USD Venda + 4,99% spread + 3,50% IOF (Mastercard).',
    },
    {
      id: 'bradesco_card',
      group: 'Cartão de Crédito Internacional (PTAX USD + Bandeira)',
      name: 'Bradesco Crédito (5,3%)',
      shortName: 'Bradesco (5,3%)',
      mode: 'card_usd_ptax',
      defaultBrand: 'visa',
      spreadPct: 5.3,
      iofPct: 3.5,
      note: 'PTAX USD Venda + 5,3% spread + 3,50% IOF.',
    },
    {
      id: 'itau_card',
      group: 'Cartão de Crédito Internacional (PTAX USD + Bandeira)',
      name: 'Itaú / Credicard (5,5%)',
      shortName: 'Itaú (5,5%)',
      mode: 'card_usd_ptax',
      defaultBrand: 'visa',
      spreadPct: 5.5,
      iofPct: 3.5,
      note: 'PTAX USD Venda + 5,5% spread + 3,50% IOF.',
    },
    {
      id: 'santander_card',
      group: 'Cartão de Crédito Internacional (PTAX USD + Bandeira)',
      name: 'Santander Crédito (6,0%)',
      shortName: 'Santander (6%)',
      mode: 'card_usd_ptax',
      defaultBrand: 'mastercard',
      spreadPct: 6.0,
      iofPct: 3.5,
      note: 'PTAX USD Venda + 6% spread + 3,50% IOF.',
    },
    {
      id: 'spread_zero',
      group: 'Cartão de Crédito Internacional (PTAX USD + Bandeira)',
      name: 'Spread Zero — Sicredi / Sicoob / Unicred (0%)',
      shortName: 'Spread Zero (0%)',
      mode: 'card_usd_ptax',
      defaultBrand: 'mastercard',
      spreadPct: 0.0,
      iofPct: 3.5,
      note: 'PTAX USD Venda sem spread (0%) + 3,50% IOF.',
    },
    // Contas Globais (Câmbio Comercial ao vivo + IOF 3,50%)
    {
      id: 'wise_jpy',
      group: 'Contas Globais (Câmbio Comercial + IOF 3,50%)',
      name: 'Wise — Saldo direto em JPY (~1,1%)',
      shortName: 'Wise JPY (1,1%)',
      mode: 'global_jpy_direct',
      defaultBrand: 'direct',
      spreadPct: 1.1,
      iofPct: 3.5,
      note: 'Conversão direta BRL→JPY no câmbio comercial (sem passar pelo dólar!) + ~1,1% tarifa + 3,50% IOF.',
    },
    {
      id: 'revolut_jpy',
      group: 'Contas Globais (Câmbio Comercial + IOF 3,50%)',
      name: 'Revolut — Saldo JPY dia útil (0%)',
      shortName: 'Revolut JPY (0%)',
      mode: 'global_jpy_direct',
      defaultBrand: 'direct',
      spreadPct: 0.0,
      iofPct: 3.5,
      note: 'Câmbio comercial direto em JPY sem spread em dias úteis (dentro do limite do plano; +1% aos finais de semana) + 3,50% IOF.',
    },
    {
      id: 'picpay_global',
      group: 'Contas Globais (Câmbio Comercial + IOF 3,50%)',
      name: 'PicPay Conta Global — USD (0,9%)',
      shortName: 'PicPay Global (0,9%)',
      mode: 'global_usd_commercial',
      defaultBrand: 'mastercard',
      spreadPct: 0.9,
      iofPct: 3.5,
      note: 'Câmbio comercial USD + 0,9% spread (0% no Mais/Epic) + 3,50% IOF + conv. JPY→USD Mastercard.',
    },
    {
      id: 'nomad_inter_arq',
      group: 'Contas Globais (Câmbio Comercial + IOF 3,50%)',
      name: 'Nomad / Inter Global / ARQ — USD (~1,5%)',
      shortName: 'Nomad/Inter/ARQ (1,5%)',
      mode: 'global_usd_commercial',
      defaultBrand: 'visa',
      spreadPct: 1.5,
      iofPct: 3.5,
      note: 'Câmbio comercial USD + ~1,5% spread + 3,50% IOF + conv. JPY→USD pela bandeira.',
    },
  ];

  const DEFAULT_FEES = {
    profileId: 'bb_nubank',
    mode: 'card_usd_ptax',
    brand: 'mastercard',
    spreadPct: 4.0,
    iofPct: 3.5,
  };

  // Fallback real verificado em 23/12/2026
  const FALLBACK_RATE = {
    ptax: 0.03493965,          // PTAX JPY Venda (usado para sparkline 30d e referência)
    ptaxUsd: 5.6568,           // PTAX USD Venda (usado para cartões de crédito BR)
    commercialJpy: 0.034921,   // Comercial JPY-BRL ao vivo (Wise / Revolut)
    commercialUsd: 5.6458,     // Comercial USD-BRL ao vivo (PicPay Global / Nomad / ARQ)
    usdPerJpy: 1 / 161.754,    // Paridade comercial JPY -> USD
    jpyPerUsd: 161.754,        // Paridade comercial USD -> JPY
    ptaxDate: '23/12/2026 13:09:22',
    commercialDate: '23/12/2026 19:06:17',
    commercialSource: 'fallback',
    source: 'fallback',
    fetchedAt: null,
    series30d: [
      { date: '2026-11-25', ptax: 0.0361 },
      { date: '2026-12-02', ptax: 0.0357 },
      { date: '2026-12-09', ptax: 0.0354 },
      { date: '2026-12-16', ptax: 0.0351 },
      { date: '2026-12-23', ptax: 0.03493965 },
    ],
  };

  function formatDateForBacen(date) {
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    const year = date.getFullYear();
    return `'${month}-${day}-${year}'`;
  }

  function getProfileById(id) {
    return PAYMENT_PROFILES.find((p) => p.id === id) || null;
  }

  function getBrandInfo(brandId) {
    return CARD_BRANDS.find((b) => b.id === brandId) || CARD_BRANDS[0];
  }

  function matchCardPresetId(fees) {
    if (fees?.profileId && getProfileById(fees.profileId)) {
      const p = getProfileById(fees.profileId);
      if (
        Math.abs(p.spreadPct - Number(fees.spreadPct)) < 0.001 &&
        Math.abs(p.iofPct - Number(fees.iofPct)) < 0.001 &&
        p.mode === (fees.mode || p.mode)
      ) {
        return p.id;
      }
    }
    const sp = Number(fees?.spreadPct);
    const iof = Number(fees?.iofPct);
    const mode = fees?.mode || 'card_usd_ptax';
    const found = PAYMENT_PROFILES.find(
      (p) =>
        p.mode === mode &&
        Math.abs(p.spreadPct - sp) < 0.001 &&
        Math.abs(p.iofPct - iof) < 0.001
    );
    return found ? found.id : 'custom';
  }

  function loadFees() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_FEES);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (
          typeof parsed.spreadPct === 'number' &&
          typeof parsed.iofPct === 'number' &&
          parsed.spreadPct >= 0 &&
          parsed.iofPct >= 0
        ) {
          return {
            ...DEFAULT_FEES,
            ...parsed,
          };
        }
      }
      // Migração suave de versões anteriores
      const legacy = localStorage.getItem('switch_jp_deals_fees_v1');
      if (legacy) {
        const p = JSON.parse(legacy);
        if (typeof p.spreadPct === 'number' && typeof p.iofPct === 'number') {
          const migrated = {
            ...DEFAULT_FEES,
            spreadPct: p.spreadPct,
            iofPct: p.iofPct,
          };
          migrated.profileId = matchCardPresetId(migrated);
          return migrated;
        }
      }
    } catch (_) {}
    return { ...DEFAULT_FEES };
  }

  function saveFees(fees) {
    try {
      localStorage.setItem(STORAGE_KEY_FEES, JSON.stringify(fees));
    } catch (_) {}
  }

  function loadCachedRate() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_RATE);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed.ptax === 'number' && parsed.ptax > 0 && parsed.ptaxUsd > 0) {
          return {
            ...FALLBACK_RATE,
            ...parsed,
            source: 'cache',
          };
        }
      }
    } catch (_) {}
    return { ...FALLBACK_RATE };
  }

  function saveCachedRate(rateObj) {
    try {
      localStorage.setItem(STORAGE_KEY_RATE, JSON.stringify(rateObj));
    } catch (_) {}
  }

  async function fetchBacenSeries(moeda, daysBack = 38) {
    const hoje = new Date();
    const inicio = new Date();
    inicio.setDate(hoje.getDate() - daysBack);

    const url =
      `https://olinda.bcb.gov.br/olinda/servico/PTAX/versao/v1/odata/CotacaoMoedaPeriodo` +
      `(moeda=@moeda,dataInicial=@dataInicial,dataFinalCotacao=@dataFinalCotacao)` +
      `?@moeda='${moeda}'` +
      `&@dataInicial=${formatDateForBacen(inicio)}` +
      `&@dataFinalCotacao=${formatDateForBacen(hoje)}` +
      `&$orderby=dataHoraCotacao%20desc&$format=json&$select=cotacaoVenda,dataHoraCotacao`;

    const controller = new AbortController();
    const tid = setTimeout(() => controller.abort(), 9000);
    try {
      const resp = await fetch(url, { signal: controller.signal });
      clearTimeout(tid);
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const dados = await resp.json();
      if (!dados.value || !dados.value.length) throw new Error('Sem dados Bacen');
      // Ordena no client por dataHoraCotacao desc por segurança absoluta
      const sorted = [...dados.value].sort((a, b) =>
        String(b.dataHoraCotacao).localeCompare(String(a.dataHoraCotacao))
      );
      return sorted;
    } catch (err) {
      clearTimeout(tid);
      throw err;
    }
  }

  async function fetchCommercialLive() {
    // 1) AwesomeAPI (tempo real minuto a minuto com CORS liberado)
    try {
      const controller = new AbortController();
      const tid = setTimeout(() => controller.abort(), 7000);
      const resp = await fetch('https://economia.awesomeapi.com.br/json/last/USD-BRL,JPY-BRL,USD-JPY', {
        signal: controller.signal,
      });
      clearTimeout(tid);
      if (resp.ok) {
        const d = await resp.json();
        const usdBrl = Number(d.USDBRL?.ask || d.USDBRL?.bid);
        const jpyBrl = Number(d.JPYBRL?.ask || d.JPYBRL?.bid);
        const usdJpy = Number(d.USDJPY?.bid || d.USDJPY?.ask);
        if (usdBrl > 0 && jpyBrl > 0 && usdJpy > 0) {
          const dtRaw = d.USDBRL?.create_date || '';
          const dtFmt = dtRaw
            ? dtRaw.replace(/^(\d{4})-(\d{2})-(\d{2})\s+(.*)$/, '$3/$2/$1 $4')
            : new Date().toLocaleString('pt-BR');
          return {
            commercialUsd: usdBrl,
            commercialJpy: jpyBrl,
            jpyPerUsd: usdJpy,
            usdPerJpy: 1 / usdJpy,
            commercialDate: dtFmt,
            commercialSource: 'AwesomeAPI',
          };
        }
      }
    } catch (_) {}

    // 2) Fallback: Open Exchange Rates (open.er-api.com com CORS *)
    try {
      const controller = new AbortController();
      const tid = setTimeout(() => controller.abort(), 7000);
      const resp = await fetch('https://open.er-api.com/v6/latest/JPY', { signal: controller.signal });
      clearTimeout(tid);
      if (resp.ok) {
        const d = await resp.json();
        const jpyBrl = Number(d.rates?.BRL);
        const usdPerJpy = Number(d.rates?.USD);
        if (jpyBrl > 0 && usdPerJpy > 0) {
          return {
            commercialUsd: jpyBrl / usdPerJpy,
            commercialJpy: jpyBrl,
            jpyPerUsd: 1 / usdPerJpy,
            usdPerJpy,
            commercialDate: new Date().toLocaleString('pt-BR'),
            commercialSource: 'OpenER',
          };
        }
      }
    } catch (_) {}

    return null;
  }

  /**
   * Busca simultaneamente:
   *  - PTAX JPY 38d (Bacen) -> sparkline + referência JPY
   *  - PTAX USD 10d (Bacen) -> base real dos cartões de crédito brasileiros
   *  - Câmbio Comercial ao vivo (AwesomeAPI / OpenER) -> base real para Contas Globais e conversão JPY→USD da bandeira
   */
  async function fetchLivePTAX() {
    const cached = loadCachedRate();
    const [jpyRes, usdRes, comRes] = await Promise.allSettled([
      fetchBacenSeries('JPY', 38),
      fetchBacenSeries('USD', 12),
      fetchCommercialLive(),
    ]);

    let ptax = cached.ptax;
    let ptaxDate = cached.ptaxDate;
    let series30d = cached.series30d;
    let gotBacen = false;

    if (jpyRes.status === 'fulfilled' && jpyRes.value.length) {
      const latest = jpyRes.value[0];
      ptax = Number(latest.cotacaoVenda);
      const dt = new Date(latest.dataHoraCotacao);
      ptaxDate = dt.toLocaleDateString('pt-BR') + ' ' + dt.toLocaleTimeString('pt-BR');
      const byDay = new Map();
      for (const item of jpyRes.value) {
        const dayKey = String(item.dataHoraCotacao).slice(0, 10);
        if (!byDay.has(dayKey)) byDay.set(dayKey, Number(item.cotacaoVenda));
      }
      const s = [...byDay.entries()]
        .map(([date, v]) => ({ date, ptax: v }))
        .sort((a, b) => a.date.localeCompare(b.date))
        .slice(-24);
      if (s.length >= 2) series30d = s;
      gotBacen = true;
    }

    let ptaxUsd = cached.ptaxUsd;
    if (usdRes.status === 'fulfilled' && usdRes.value.length) {
      ptaxUsd = Number(usdRes.value[0].cotacaoVenda);
      gotBacen = true;
    }

    let commercialUsd = cached.commercialUsd;
    let commercialJpy = cached.commercialJpy;
    let jpyPerUsd = cached.jpyPerUsd;
    let usdPerJpy = cached.usdPerJpy;
    let commercialDate = cached.commercialDate;
    let commercialSource = cached.commercialSource;

    if (comRes.status === 'fulfilled' && comRes.value) {
      commercialUsd = comRes.value.commercialUsd;
      commercialJpy = comRes.value.commercialJpy;
      jpyPerUsd = comRes.value.jpyPerUsd;
      usdPerJpy = comRes.value.usdPerJpy;
      commercialDate = comRes.value.commercialDate;
      commercialSource = comRes.value.commercialSource;
    } else if (ptaxUsd > 0 && ptax > 0) {
      // Se AwesomeAPI estiver offline, deriva paridade diretamente da PTAX
      jpyPerUsd = ptaxUsd / ptax;
      usdPerJpy = ptax / ptaxUsd;
      commercialUsd = ptaxUsd;
      commercialJpy = ptax;
    }

    const result = {
      ptax,
      ptaxUsd,
      commercialJpy,
      commercialUsd,
      jpyPerUsd,
      usdPerJpy,
      ptaxDate,
      commercialDate,
      commercialSource,
      source: gotBacen || comRes.value ? 'live' : cached.source,
      fetchedAt: new Date().toISOString(),
      series30d,
    };

    if (gotBacen || comRes.value) saveCachedRate(result);
    return result;
  }

  /**
   * Busca a cotação PTAX mais recente para qualquer moeda (usado na Calculadora PTAX para USD/EUR/GBP/CAD/ARS)
   */
  async function fetchLatestCurrencyPTAX(moeda = 'JPY') {
    const rows = await fetchBacenSeries(moeda, 10);
    const latest = rows[0];
    const ptaxAtual = Number(latest.cotacaoVenda);
    const dt = new Date(latest.dataHoraCotacao);
    const dataFormatada = dt.toLocaleDateString('pt-BR') + ' ' + dt.toLocaleTimeString('pt-BR');
    return { moeda, ptax: ptaxAtual, ptaxDate: dataFormatada, source: 'live' };
  }

  function analyzeYenTrend(rateObj) {
    const series = rateObj.series30d || FALLBACK_RATE.series30d;
    const vals = series.map((s) => s.ptax);
    const min = Math.min(...vals);
    const max = Math.max(...vals);
    const avg = vals.reduce((a, b) => a + b, 0) / vals.length;
    const first = vals[0];
    const last = rateObj.ptax;
    const deltaPct = first > 0 ? ((last - first) / first) * 100 : 0;

    let label = 'Iene na média (30d)';
    let mood = 'neutral';
    if (last <= avg * 0.992) {
      label = 'Iene favorável hoje (abaixo da média 30d)';
      mood = 'good';
    } else if (last >= avg * 1.012) {
      label = 'Iene caro hoje (acima da média 30d)';
      mood = 'bad';
    }
    return { min, max, avg, deltaPct, label, mood, series };
  }

  /**
   * Converte JPY -> BRL usando o Motor Duplo (aceita tanto rateObj completo quanto número ptax legado).
   */
  function convertJpyToBrl(jpyValue, rateOrPtax, fees = DEFAULT_FEES) {
    const rate =
      typeof rateOrPtax === 'object' && rateOrPtax !== null
        ? rateOrPtax
        : {
            ...FALLBACK_RATE,
            ptax: Number(rateOrPtax) || FALLBACK_RATE.ptax,
            commercialJpy: Number(rateOrPtax) || FALLBACK_RATE.ptax,
          };

    const mode = fees.mode || 'card_usd_ptax';
    const spreadPct = Number(fees.spreadPct) || 0;
    const iofPct = Number(fees.iofPct) || 0;
    const spreadMult = 1 + spreadPct / 100;
    const iofMult = 1 + iofPct / 100;

    if (mode === 'global_jpy_direct') {
      // Wise / Revolut: conversão direta BRL -> JPY no câmbio comercial (sem dupla conversão!)
      const jpyRate = rate.commercialJpy || rate.ptax;
      const baseBrl = jpyValue * jpyRate;
      const afterSpread = baseBrl * spreadMult;
      const spreadBrl = afterSpread - baseBrl;
      const totalBrl = afterSpread * iofMult;
      const iofBrl = totalBrl - afterSpread;
      return {
        jpy: jpyValue,
        mode,
        usedDoubleConversion: false,
        usdAmount: null,
        brandMarkupPct: 0,
        brandLabel: 'Direto JPY (sem dólar)',
        baseRateLabel: `Comercial JPY (${jpyRate.toFixed(4).replace('.', ',')})`,
        ptax: jpyRate,
        baseBrl,
        spreadBrl,
        iofBrl,
        totalBrl,
        effectiveRate: totalBrl / Math.max(jpyValue, 1),
      };
    }

    // Modos que passam por USD via Bandeira (Cartão BR via PTAX USD ou Conta Global USD via Comercial USD)
    const brand = getBrandInfo(fees.brand || 'mastercard');
    const jpyPerUsd = rate.jpyPerUsd || (rate.ptaxUsd && rate.ptax ? rate.ptaxUsd / rate.ptax : 161.75);
    const brandMult = 1 + brand.markupPct / 100;
    const usdAmount = (jpyValue / jpyPerUsd) * brandMult;

    const isGlobalUsd = mode === 'global_usd_commercial';
    const usdRate = isGlobalUsd ? (rate.commercialUsd || rate.ptaxUsd) : (rate.ptaxUsd || rate.commercialUsd);

    const baseBrl = usdAmount * usdRate;
    const afterSpread = baseBrl * spreadMult;
    const spreadBrl = afterSpread - baseBrl;
    const totalBrl = afterSpread * iofMult;
    const iofBrl = totalBrl - afterSpread;

    return {
      jpy: jpyValue,
      mode,
      usedDoubleConversion: true,
      usdAmount,
      jpyPerUsd,
      brandMarkupPct: brand.markupPct,
      brandLabel: brand.label,
      baseRateLabel: isGlobalUsd
        ? `Comercial USD (R$ ${usdRate.toFixed(4).replace('.', ',')})`
        : `PTAX USD (R$ ${usdRate.toFixed(4).replace('.', ',')})`,
      ptax: usdRate,
      baseBrl,
      spreadBrl,
      iofBrl,
      totalBrl,
      effectiveRate: totalBrl / Math.max(jpyValue, 1),
    };
  }

  function formatBRL(value) {
    if (value == null || isNaN(value)) return '—';
    return value.toLocaleString('pt-BR', {
      style: 'currency',
      currency: 'BRL',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  }

  function formatApproxBRL(value) {
    if (value == null || isNaN(value)) return '—';
    return `≈ ${formatBRL(value)}`;
  }

  function formatUSD(value) {
    if (value == null || isNaN(value)) return '—';
    return 'US$ ' + value.toFixed(2).replace('.', ',');
  }

  function formatJPY(value) {
    if (value == null || isNaN(value)) return '—';
    return '¥' + Math.round(value).toLocaleString('ja-JP');
  }

  const ExchangeApi = {
    CARD_BRANDS,
    PAYMENT_PROFILES,
    CARD_PRESETS: PAYMENT_PROFILES,
    DEFAULT_FEES,
    FALLBACK_RATE,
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
    formatBRL,
    formatApproxBRL,
    formatUSD,
    formatJPY,
  };

  global.CardExchange = ExchangeApi;
  global.NubankExchange = ExchangeApi;
})(window);
