/**
 * SwitchRadar — Rastreador Automático de Preços (12h) via APIs Oficiais da Nintendo + Banco Central
 *
 * Como funciona (mesma técnica usada pelo eShop-Prices e Deku Deals):
 *  1. Lê todos os jogos de data/games.js que possuem nsuidBr e/ou nsuidJp.
 *  2. Consulta a API oficial de preços da Nintendo (api.ec.nintendo.com/v1/price) em lotes de 50 NSUIDs:
 *     - country=BR&lang=pt -> preço regular BR + promoção ativa BR + % desconto + data de término!
 *     - country=JP&lang=ja -> preço regular JP + promoção ativa JP + % desconto + data de término!
 *  3. Consulta a PTAX JPY do Banco Central (olinda.bcb.gov.br) para registro.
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
        headers: { 'User-Agent': 'SwitchJPDeals-PriceTracker/2.0' },
      });
      if (!resp.ok) {
        console.warn(`[WARN] Nintendo Price API (${country}) HTTP ${resp.status} no lote ${i}`);
        continue;
      }
      const data = await resp.json();
      for (const p of data.prices || []) {
        const reg = p.regular_price ? Number(p.regular_price.raw_value) : null;
        const disc = p.discount_price ? Number(p.discount_price.raw_value) : null;
        const activePrice = disc != null && disc > 0 ? disc : reg;
        const discountPct =
          reg && disc && disc < reg ? Math.round(((reg - disc) / reg) * 100) : 0;

        map[String(p.title_id)] = {
          status: p.sales_status || 'unknown',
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
    // Pausa gentil de 180ms entre lotes
    await new Promise((r) => setTimeout(r, 180));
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

function appendHistoryPoint(arr, date, price, note) {
  const list = Array.isArray(arr) ? [...arr] : [];
  const last = list[list.length - 1];
  // Evita duplicar o mesmo preço consecutivo na mesma data ou sem alteração
  if (last && last.date === date) {
    last.price = price;
    last.note = note;
    return list;
  }
  if (last && last.price === price) {
    return list;
  }
  list.push({ date, price, note });
  // Mantém até os últimos 90 registros de mudança de preço por jogo
  return list.slice(-90);
}

async function main() {
  const games = loadCatalog();
  const prev = loadPreviousLive();
  const today = new Date().toISOString().slice(0, 10);

  const brIds = [...new Set(games.map((g) => g.nsuidBr).filter((id) => id && !String(id).startsWith('7005')).map(String))];
  const jpIds = [...new Set(games.map((g) => g.nsuidJp).filter((id) => id && !String(id).startsWith('7005')).map(String))];

  console.log(`🔄 Iniciando sincronização oficial Nintendo Price API...`);
  console.log(`   Jogos no catálogo: ${games.length} | NSUIDs BR: ${brIds.length} | NSUIDs JP: ${jpIds.length}`);

  const [brMap, jpMap, ptax] = await Promise.all([
    fetchNintendoPriceBatch('BR', 'pt', brIds),
    fetchNintendoPriceBatch('JP', 'ja', jpIds),
    fetchPtaxSnapshot(),
  ]);

  let brActiveSales = 0;
  let jpActiveSales = 0;
  let brMatched = 0;
  let jpMatched = 0;

  const items = {};
  for (const g of games) {
    const oldItem = prev.items?.[g.id] || {};
    const br = g.nsuidBr ? brMap[String(g.nsuidBr)] : null;
    const jp = g.nsuidJp ? jpMap[String(g.nsuidJp)] : null;

    if (br && br.currentPrice != null) brMatched++;
    if (jp && jp.currentPrice != null) jpMatched++;
    if (br?.onSale) brActiveSales++;
    if (jp?.onSale) jpActiveSales++;

    let brLowestObserved = oldItem.brLowestObserved || null;
    if (br?.currentPrice != null) {
      brLowestObserved =
        brLowestObserved == null
          ? br.currentPrice
          : Math.min(brLowestObserved, br.currentPrice);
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

    items[g.id] = {
      brReg: g.nsuidBr ? (br?.regPrice ?? oldItem.brReg ?? null) : null,
      brCurrent: g.nsuidBr ? (br?.currentPrice ?? oldItem.brCurrent ?? null) : null,
      brOnSale: Boolean(g.nsuidBr && br?.onSale),
      brDiscountPct: g.nsuidBr ? (br?.discountPct || 0) : 0,
      brSaleEnds: g.nsuidBr ? (br?.saleEnds || null) : null,
      brLowestObserved: g.nsuidBr ? brLowestObserved : null,
      jpReg: g.nsuidJp ? (jp?.regPrice ?? oldItem.jpReg ?? null) : null,
      jpCurrent: g.nsuidJp ? (jp?.currentPrice ?? oldItem.jpCurrent ?? null) : null,
      jpOnSale: Boolean(g.nsuidJp && jp?.onSale),
      jpDiscountPct: g.nsuidJp ? (jp?.discountPct || 0) : 0,
      jpSaleEnds: g.nsuidJp ? (jp?.saleEnds || null) : null,
      brHistory: g.nsuidBr ? brHistory : [],
      jpHistory: g.nsuidJp ? jpHistory : [],
    };
  }

  const output = {
    updatedAt: new Date().toISOString(),
    ptaxSnapshot: ptax,
    stats: {
      totalGames: games.length,
      brSynced: brMatched,
      jpSynced: jpMatched,
      brActiveSales,
      jpActiveSales,
    },
    items,
  };

  fs.writeFileSync(LIVE_JSON, JSON.stringify(output, null, 2), 'utf8');
  fs.writeFileSync(
    LIVE_JS,
    `/**\n * Gerado automaticamente por scripts/update-prices.mjs em ${output.updatedAt}\n * Nao editar manualmente — atualizado a cada 12h via GitHub Actions / npm run update-prices\n */\nwindow.LIVE_PRICES = ${JSON.stringify(output)};\n`,
    'utf8'
  );

  console.log(`✅ Sincronização concluída!`);
  console.log(`   BR sincronizados: ${brMatched} (${brActiveSales} em promoção ativa!)`);
  console.log(`   JP sincronizados: ${jpMatched} (${jpActiveSales} em promoção ativa!)`);
  console.log(`   Arquivos atualizados: data/live-prices.json e data/live-prices.js`);
}

main().catch((err) => {
  console.error('❌ Erro no rastreador de preços:', err);
  process.exit(1);
});
