/**
 * SwitchRadar — Engine de Câmbio para Cartão Internacional (PTAX Banco Central) + Histórico 30 dias
 * Suporta múltiplos perfis de cartões internacionais (BB, PicPay, Nubank, Inter, Itaú, Spread Zero, Wise/Nomad e personalizado).
 */
(function (global) {
  const STORAGE_KEY_RATE = 'switch_jp_deals_ptax_cache_v2';
  const STORAGE_KEY_FEES = 'switch_jp_deals_fees_v1';

  const CARD_PRESETS = [
    { id: 'padrao_4', label: 'BB / PicPay / Nubank / Inter (4% + 3,50%)', spreadPct: 4.0, iofPct: 3.5 },
    { id: 'spread_zero', label: 'Spread Zero — Sicredi / Sicoob / Unicred (0% + 3,50%)', spreadPct: 0.0, iofPct: 3.5 },
    { id: 'bancos_trad', label: 'Itaú / Bradesco / Santander (5,5% + 3,50%)', spreadPct: 5.5, iofPct: 3.5 },
    { id: 'conta_global', label: 'Conta Global — Wise / Nomad / Inter Global (1,1% + 1,10%)', spreadPct: 1.1, iofPct: 1.1 },
  ];

  const DEFAULT_FEES = {
    spreadPct: 4.0, // 4% Spread padrão de bancos digitais / BB / PicPay
    iofPct: 3.5,    // 3,50% IOF cartão de crédito internacional
  };

  // Fallback verificado em 23/12/2026 13:09:22
  const FALLBACK_RATE = {
    ptax: 0.03493965,
    ptaxDate: '23/12/2026 13:09:22',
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
          return parsed;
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
        if (parsed && typeof parsed.ptax === 'number' && parsed.ptax > 0) {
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

  /**
   * Busca os últimos 35 dias de PTAX de venda do JPY na API Olinda do Banco Central
   * em uma única chamada (pega a cotação mais recente + série diária de 30 dias para sparkline!)
   */
  async function fetchLivePTAX(moeda = 'JPY') {
    const hoje = new Date();
    const inicio = new Date();
    inicio.setDate(hoje.getDate() - 38);

    const url =
      `https://olinda.bcb.gov.br/olinda/servico/PTAX/versao/v1/odata/CotacaoMoedaPeriodo` +
      `(moeda=@moeda,dataInicial=@dataInicial,dataFinalCotacao=@dataFinalCotacao)` +
      `?@moeda='${moeda}'` +
      `&@dataInicial=${formatDateForBacen(inicio)}` +
      `&@dataFinalCotacao=${formatDateForBacen(hoje)}` +
      `&$orderby=dataHoraCotacao%20desc&$format=json&$select=cotacaoVenda,dataHoraCotacao`;

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 9500);

    try {
      const resp = await fetch(url, { signal: controller.signal });
      clearTimeout(timeoutId);
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const dados = await resp.json();

      if (dados.value && dados.value.length > 0) {
        const latest = dados.value[0];
        const ptaxAtual = Number(latest.cotacaoVenda);
        const dataDaTaxa = new Date(latest.dataHoraCotacao);
        const dataFormatada =
          dataDaTaxa.toLocaleDateString('pt-BR') +
          ' ' +
          dataDaTaxa.toLocaleTimeString('pt-BR');

        // Agrupa 1 fechamento (última cotação do dia) por data YYYY-MM-DD
        const byDay = new Map();
        for (const item of dados.value) {
          const dayKey = String(item.dataHoraCotacao).slice(0, 10);
          if (!byDay.has(dayKey)) {
            byDay.set(dayKey, Number(item.cotacaoVenda));
          }
        }
        const series30d = [...byDay.entries()]
          .map(([date, ptax]) => ({ date, ptax }))
          .sort((a, b) => a.date.localeCompare(b.date))
          .slice(-24);

        const result = {
          ptax: ptaxAtual,
          ptaxDate: dataFormatada,
          source: 'live',
          fetchedAt: new Date().toISOString(),
          series30d: series30d.length >= 2 ? series30d : FALLBACK_RATE.series30d,
        };
        saveCachedRate(result);
        return result;
      }
      throw new Error('Sem dados retornados pelo Bacen');
    } catch (err) {
      clearTimeout(timeoutId);
      const cached = loadCachedRate();
      return {
        ...cached,
        error: err.message || 'Erro de conexão com o Banco Central',
      };
    }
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

  function convertJpyToBrl(jpyValue, ptax, fees = DEFAULT_FEES) {
    const spreadMult = 1 + (Number(fees.spreadPct) || 0) / 100;
    const iofMult = 1 + (Number(fees.iofPct) || 0) / 100;

    const baseBrl = jpyValue * ptax;
    const afterSpread = baseBrl * spreadMult;
    const spreadBrl = afterSpread - baseBrl;
    const totalBrl = afterSpread * iofMult;
    const iofBrl = totalBrl - afterSpread;

    return {
      jpy: jpyValue,
      ptax,
      baseBrl,
      spreadBrl,
      iofBrl,
      totalBrl,
      effectiveRate: ptax * spreadMult * iofMult,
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

  function formatJPY(value) {
    if (value == null || isNaN(value)) return '—';
    return '¥' + Math.round(value).toLocaleString('ja-JP');
  }

  /**
   * Busca a cotação PTAX mais recente (últimos 7 dias, $top=1) para qualquer moeda
   * Exatamente como em https://viniflix.github.io/Calculadora-Cambio-Nubank/
   */
  async function fetchLatestCurrencyPTAX(moeda = 'JPY') {
    const hoje = new Date();
    const semanaPassada = new Date();
    semanaPassada.setDate(hoje.getDate() - 7);

    const url =
      `https://olinda.bcb.gov.br/olinda/servico/PTAX/versao/v1/odata/CotacaoMoedaPeriodo` +
      `(moeda=@moeda,dataInicial=@dataInicial,dataFinalCotacao=@dataFinalCotacao)` +
      `?@moeda='${moeda}'` +
      `&@dataInicial=${formatDateForBacen(semanaPassada)}` +
      `&@dataFinalCotacao=${formatDateForBacen(hoje)}` +
      `&$top=1&$orderby=dataHoraCotacao%20desc&$format=json&$select=cotacaoVenda,dataHoraCotacao`;

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 9500);
    try {
      const resp = await fetch(url, { signal: controller.signal });
      clearTimeout(timeoutId);
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const dados = await resp.json();
      if (dados.value && dados.value.length > 0) {
        const ptaxAtual = Number(dados.value[0].cotacaoVenda);
        const dataDaTaxa = new Date(dados.value[0].dataHoraCotacao);
        const dataFormatada =
          dataDaTaxa.toLocaleDateString('pt-BR') +
          ' ' +
          dataDaTaxa.toLocaleTimeString('pt-BR');
        return { moeda, ptax: ptaxAtual, ptaxDate: dataFormatada, source: 'live' };
      }
      throw new Error('Sem dados do Bacen');
    } catch (err) {
      clearTimeout(timeoutId);
      throw err;
    }
  }

  function matchCardPresetId(fees) {
    const sp = Number(fees?.spreadPct);
    const iof = Number(fees?.iofPct);
    const found = CARD_PRESETS.find((p) => Math.abs(p.spreadPct - sp) < 0.001 && Math.abs(p.iofPct - iof) < 0.001);
    return found ? found.id : 'custom';
  }

  const ExchangeApi = {
    CARD_PRESETS,
    DEFAULT_FEES,
    FALLBACK_RATE,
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
  };

  global.CardExchange = ExchangeApi;
  global.NubankExchange = ExchangeApi;
})(window);
