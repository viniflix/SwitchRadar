/**
 * SwitchRadar — Rastreador Automático de Preços (12h) via APIs Oficiais da Nintendo + Banco Central + OpenER
 *
 * Como funciona (mesma técnica usada pelo eShop-Prices e Deku Deals):
 *  1. Lê todos os jogos de data/games.js que possuem nsuidBr e/ou nsuidJp.
 *  2. Consulta a API oficial de preços da Nintendo (api.ec.nintendo.com/v1/price) em lotes de 50 NSUIDs:
 *     - BR (Brasil, BRL) + JP (Japão, JPY)
 *     - Américas com cartão BR direto: CO (Colômbia, COP), CL (Chile, CLP), MX (México, MXN), PE (Peru, PEN), US (EUA, USD)
 *       (todas compartilham exatamente os mesmos NSUIDs do bloco Nintendo of America!)
 *  3. Consulta PTAX JPY (Banco Central Olinda) e taxas de câmbio USD-base (OpenER) para referência estática.
 *  4. Acumula histórico real em data/live-prices.json e gera data/live-prices.js para o frontend estático.
 *
 * Uso local:   node scripts/update-prices.mjs
 * Automação:   .github/workflows/update-prices.yml (roda automaticamente a cada 12h no GitHub Actions!)
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const GAMES_FILE = path.join(ROOT, 'data', 'games.js');
const LIVE_JSON = path.join(ROOT, 'data', 'live-prices.json');
const LIVE_JS = path.join(ROOT, 'data', 'live-prices.js');

const AMERICAS_REGIONS = [
  { code: 'CO', lang: 'es', currency: 'COP', label: 'Colômbia' },
  { code: 'CL', lang: 'es', currency: 'CLP', label: 'Chile' },
  { code: 'MX', lang: 'es', currency: 'MXN', label: 'México' },
  { code: 'PE', lang: 'es', currency: 'PEN', label: 'Peru' },
  { code: 'US', lang: 'en', currency: 'USD', label: 'EUA' },
];

function loadCatalog() {
  const code = fs.readFileSync(GAMES_FILE, 'utf8');
  const win = {};
  new Function('window', code)(win);
  return win.CATALOG_GAMES || [];
}

function loadPreviousLive() {
  try {
    if (fs.existsSync(LIVE_JSON)) {
      return JSON.parse(fs.readFileSync(LIVE_JSON, 'utf8'));
    }
  } catch (_) {}
  return { updatedAt: null, items: {} };
}

async function fetchNintendoPriceBatch(country, lang, ids) {
  if (!ids.length) return {};
  const map = {};
  const BATCH = 50;

  for (let i = 0; i < ids.length; i += BATCH) {
    const chunk = ids.slice(i, i + BATCH);
    const url = `https://api.ec.nintendo.com/v1/price?country=${country}&lang=${lang}&ids=${chunk.join(',')}`;
    try {
      const resp = await fetch(url, {
        headers: { 'User-Agent': 'SwitchRadar-PriceTracker/3.0' },
      });
      if (!resp.ok) {
        console.warn(`[WARN] Nintendo Price API (${country}) HTTP ${resp.status} no lote ${i}`);
        continue;
      }
      const data = await resp.json();
      for (const p of data.prices || []) {
        const reg = p.regular_price ? Number(p.regular_price.raw_value) : null;
        const disc = p.discount_price ? Number(p.discount_price.raw_value) : null;
        const currency = p.regular_price?.currency || p.discount_price?.currency || null;
        const activePrice = disc != null && disc > 0 ? disc : reg;
        const discountPct =
          reg && disc && disc < reg ? Math.round(((reg - disc) / reg) * 100) : 0;

        map[String(p.title_id)] = {
          status: p.sales_status || 'unknown',
          currency,
          regPrice: reg,
          salePrice: disc,
          currentPrice: activePrice,
          onSale: Boolean(disc != null && reg != null && disc < reg),
          discountPct,
          saleEnds: p.discount_price?.end_datetime || null,
        };
      }
    } catch (err) {
      console.warn(`[WARN] Falha ao consultar lote ${country} (${i}):`, err.message);
    }
    await new Promise((r) => setTimeout(r, 140));
  }
  return map;
}

async function fetchPtaxSnapshot() {
  try {
    const hoje = new Date();
    const inicio = new Date();
    inicio.setDate(hoje.getDate() - 10);
    const fmt = (d) =>
      `'${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}-${d.getFullYear()}'`;
    const url =
      `https://olinda.bcb.gov.br/olinda/servico/PTAX/versao/v1/odata/CotacaoMoedaPeriodo` +
      `(moeda=@moeda,dataInicial=@dataInicial,dataFinalCotacao=@dataFinalCotacao)` +
      `?@moeda='JPY'&@dataInicial=${fmt(inicio)}&@dataFinalCotacao=${fmt(hoje)}` +
      `&$top=1&$orderby=dataHoraCotacao%20desc&$format=json&$select=cotacaoVenda,dataHoraCotacao`;
    const r = await fetch(url);
    if (!r.ok) return null;
    const d = await r.json();
    if (d.value && d.value.length > 0) {
      return {
        ptax: Number(d.value[0].cotacaoVenda),
        ptaxDate: d.value[0].dataHoraCotacao,
      };
    }
  } catch (_) {}
  return null;
}

async function fetchFxSnapshot() {
  try {
    const r = await fetch('https://open.er-api.com/v6/latest/USD');
    if (!r.ok) return null;
    const d = await r.json();
    if (!d?.rates?.BRL) return null;
    return {
      updatedAt: d.time_last_update_utc || new Date().toISOString(),
      ratesPerUsd: {
        USD: 1,
        BRL: Number(d.rates.BRL),
        JPY: Number(d.rates.JPY),
        COP: Number(d.rates.COP),
        CLP: Number(d.rates.CLP),
        MXN: Number(d.rates.MXN),
        PEN: Number(d.rates.PEN),
        EUR: Number(d.rates.EUR),
        GBP: Number(d.rates.GBP),
        CAD: Number(d.rates.CAD),
      },
    };
  } catch (_) {}
  return null;
}

function appendHistoryPoint(arr, date, price, note) {
  const list = Array.isArray(arr) ? [...arr] : [];
  const last = list[list.length - 1];
  if (last && last.date === date) {
    last.price = price;
    last.note = note;
    return list;
  }
  if (last && last.price === price) {
    return list;
  }
  list.push({ date, price, note });
  return list.slice(-90);
}

async function main() {
  const games = loadCatalog();
  const prev = loadPreviousLive();
  const today = new Date().toISOString().slice(0, 10);

  const brIds = [...new Set(games.map((g) => g.nsuidBr).filter((id) => id && !String(id).startsWith('7005')).map(String))];
  const jpIds = [...new Set(games.map((g) => g.nsuidJp).filter((id) => id && !String(id).startsWith('7005')).map(String))];

  console.log(`Iniciando sincronização oficial Nintendo Price API (BR, JP + Américas: CO, CL, MX, PE, US)...`);
  console.log(`   Jogos no catálogo: ${games.length} | NSUIDs Américas/BR: ${brIds.length} | NSUIDs JP: ${jpIds.length}`);

  const [brMap, jpMap, ptax, fxSnapshot, ...americasResults] = await Promise.all([
    fetchNintendoPriceBatch('BR', 'pt', brIds),
    fetchNintendoPriceBatch('JP', 'ja', jpIds),
    fetchPtaxSnapshot(),
    fetchFxSnapshot(),
    ...AMERICAS_REGIONS.map((reg) => fetchNintendoPriceBatch(reg.code, reg.lang, brIds)),
  ]);

  const americasMaps = {};
  const americasStats = {};
  AMERICAS_REGIONS.forEach((reg, idx) => {
    americasMaps[reg.code] = americasResults[idx] || {};
    americasStats[reg.code] = { synced: 0, activeSales: 0 };
  });

  let brActiveSales = 0;
  let jpActiveSales = 0;
  let brMatched = 0;
  let jpMatched = 0;

  const items = {};
  for (const g of games) {
    const oldItem = prev.items?.[g.id] || {};
    const validBrId = g.nsuidBr && !String(g.nsuidBr).startsWith('7005') ? String(g.nsuidBr) : null;
    const validJpId = g.nsuidJp && !String(g.nsuidJp).startsWith('7005') ? String(g.nsuidJp) : null;

    const br = validBrId ? brMap[validBrId] : null;
    const jp = validJpId ? jpMap[validJpId] : null;

    if (br && br.currentPrice != null) brMatched++;
    if (jp && jp.currentPrice != null) jpMatched++;
    if (br?.onSale) brActiveSales++;
    if (jp?.onSale) jpActiveSales++;

    let brLowestObserved = oldItem.brLowestObserved || null;
    let brLowestDate = oldItem.brLowestDate || null;
    if (br?.currentPrice != null && br.currentPrice > 0) {
      if (brLowestObserved == null || br.currentPrice < brLowestObserved) {
        brLowestObserved = br.currentPrice;
        brLowestDate = today;
      } else if (!brLowestDate) {
        brLowestDate = today;
      }
    }

    let jpLowestObserved = oldItem.jpLowestObserved || null;
    let jpLowestDate = oldItem.jpLowestDate || null;
    if (jp?.currentPrice != null && jp.currentPrice > 0) {
      if (jpLowestObserved == null || jp.currentPrice < jpLowestObserved) {
        jpLowestObserved = jp.currentPrice;
        jpLowestDate = today;
      } else if (!jpLowestDate) {
        jpLowestDate = today;
      }
    }

    const brHistory =
      br?.currentPrice != null
        ? appendHistoryPoint(
            oldItem.brHistory,
            today,
            br.currentPrice,
            br.onSale ? `Promoção ativa eShop BR (-${br.discountPct}%)` : 'eShop BR (API Oficial)'
          )
        : oldItem.brHistory || [];

    const jpHistory =
      jp?.currentPrice != null
        ? appendHistoryPoint(
            oldItem.jpHistory,
            today,
            jp.currentPrice,
            jp.onSale ? `Promoção ativa eShop JP (-${jp.discountPct}%)` : 'eShop JP (API Oficial)'
          )
        : oldItem.jpHistory || [];

    // Preços + menor preço histórico observado das eShops das Américas (CO, CL, MX, PE, US)
    const americas = {};
    if (validBrId) {
      for (const reg of AMERICAS_REGIONS) {
        const entry = americasMaps[reg.code][validBrId];
        const prevReg = oldItem.americas?.[reg.code] || null;
        if (entry && entry.currentPrice != null && entry.currentPrice > 0) {
          americasStats[reg.code].synced++;
          if (entry.onSale) americasStats[reg.code].activeSales++;

          let low = prevReg?.low != null && prevReg.low > 0 ? prevReg.low : null;
          let lowDate = prevReg?.lowDate || null;
          let lowPct = prevReg?.lowPct || 0;
          if (low == null || entry.currentPrice < low) {
            low = entry.currentPrice;
            lowDate = today;
            lowPct = entry.discountPct || 0;
          } else if (!lowDate) {
            lowDate = today;
            lowPct = Math.max(lowPct, entry.discountPct || 0);
          }

          americas[reg.code] = {
            cur: entry.currency || reg.currency,
            reg: entry.regPrice,
            curP: entry.currentPrice,
            sale: entry.onSale,
            pct: entry.discountPct || 0,
            ends: entry.saleEnds || null,
            low,
            lowDate,
            lowPct,
          };
        } else if (prevReg) {
          americas[reg.code] = prevReg;
        }
      }
    }

    items[g.id] = {
      brReg: validBrId ? (br?.regPrice ?? oldItem.brReg ?? null) : null,
      brCurrent: validBrId ? (br?.currentPrice ?? oldItem.brCurrent ?? null) : null,
      brOnSale: Boolean(validBrId && br?.onSale),
      brDiscountPct: validBrId ? (br?.discountPct || 0) : 0,
      brSaleEnds: validBrId ? (br?.saleEnds || null) : null,
      brLowestObserved: validBrId ? brLowestObserved : null,
      brLowestDate: validBrId ? brLowestDate : null,
      jpReg: validJpId ? (jp?.regPrice ?? oldItem.jpReg ?? null) : null,
      jpCurrent: validJpId ? (jp?.currentPrice ?? oldItem.jpCurrent ?? null) : null,
      jpOnSale: Boolean(validJpId && jp?.onSale),
      jpDiscountPct: validJpId ? (jp?.discountPct || 0) : 0,
      jpSaleEnds: validJpId ? (jp?.saleEnds || null) : null,
      jpLowestObserved: validJpId ? jpLowestObserved : null,
      jpLowestDate: validJpId ? jpLowestDate : null,
      americas,
      brHistory: validBrId ? brHistory : [],
      jpHistory: validJpId ? jpHistory : [],
    };
  }

  const output = {
    updatedAt: new Date().toISOString(),
    ptaxSnapshot: ptax,
    fxSnapshot: fxSnapshot || prev.fxSnapshot || null,
    stats: {
      totalGames: games.length,
      brSynced: brMatched,
      jpSynced: jpMatched,
      brActiveSales,
      jpActiveSales,
      americas: americasStats,
    },
    items,
  };

  fs.writeFileSync(LIVE_JSON, JSON.stringify(output, null, 2), 'utf8');
  fs.writeFileSync(
    LIVE_JS,
    `/**\n * Gerado automaticamente por scripts/update-prices.mjs em ${output.updatedAt}\n * Nao editar manualmente — atualizado a cada 12h via GitHub Actions / npm run update-prices\n */\nwindow.LIVE_PRICES = ${JSON.stringify(output)};\n`,
    'utf8'
  );

  console.log(`Sincronização concluída.`);
  console.log(`   BR: ${brMatched} (${brActiveSales} em oferta) | JP: ${jpMatched} (${jpActiveSales} em oferta)`);
  for (const reg of AMERICAS_REGIONS) {
    const st = americasStats[reg.code];
    console.log(`   ${reg.code} (${reg.label}): ${st.synced} sincronizados (${st.activeSales} em oferta)`);
  }
  console.log(`   Arquivos atualizados: data/live-prices.json e data/live-prices.js`);
}

main().catch((err) => {
  console.error('Erro no rastreador de preços:', err);
  process.exit(1);
});
