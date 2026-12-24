/**
 * SwitchRadar — Expansão de Catálogo em Lotes (padrão: 50 jogos por execução)
 *
 * Como funciona:
 *  1. Lê a lista de jogos da eShop Brasil (Algolia oficial da Nintendo) ordenada por popularidade
 *     (popularityRank) e ignora DLCs, upgrades, demos e jogos já presentes no catálogo.
 *  2. Para cada candidato, procura a versão japonesa na busca oficial da Nintendo JP e só aceita o par
 *     se o título bater com alta confiança (jogos sem par confiável vão para "rejeitados" e não são repetidos).
 *  3. Adiciona o lote ao data/games.js (sourceType "eshop_jp": preço JP/BR/Américas ao vivo desde o primeiro dia;
 *     o link da Amazon JP vira uma busca e o ASIN é vinculado depois pela captura de preço no navegador).
 *
 * Uso:
 *   node scripts/expand-catalog.mjs              -> adiciona até 50 jogos
 *   node scripts/expand-catalog.mjs --batch 25   -> tamanho do lote
 *   node scripts/expand-catalog.mjs --dry        -> só mostra o que entraria
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const GAMES_FILE = path.join(ROOT, 'data', 'games.js');
const STATE_FILE = path.join(__dirname, 'expansion-state.json');

const args = process.argv.slice(2);
const DRY = args.includes('--dry');
const BATCH = Number(args[args.indexOf('--batch') + 1]) || 50;

const ALGOLIA_URL = 'https://u3b6gr4ua3-dsn.algolia.net/1/indexes/store_game_pt_br/query';
const ALGOLIA_HEADERS = {
  'X-Algolia-API-Key': 'a29c6927638bfd8cee23993e51e721c9',
  'X-Algolia-Application-Id': 'U3B6GR4UA3',
  'Content-Type': 'application/json',
};

const STOP = new Set(['the', 'a', 'an', 'of', 'and', 'for', 'edition', 'switch', '2', 'nintendo', 'digital', 'version']);

function norm(s) {
  return String(s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[™®©]/g, '')
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}
function tokens(s) {
  return norm(s).split(' ').filter((w) => w && !STOP.has(w));
}
function similarity(a, b) {
  const A = new Set(tokens(a));
  const B = new Set(tokens(b));
  if (!A.size || !B.size) return 0;
  let inter = 0;
  for (const t of A) if (B.has(t)) inter++;
  return inter / Math.max(A.size, B.size);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function loadCatalog() {
  const win = {};
  new Function('window', fs.readFileSync(GAMES_FILE, 'utf8'))(win);
  return { games: win.CATALOG_GAMES || [], passes: win.STANDALONE_PASSES || [] };
}

function loadState() {
  try {
    return JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
  } catch (_) {
    return { rejected: {}, lastRank: 0, runs: 0 };
  }
}

async function brPage(minRank, maxRank, page) {
  const r = await fetch(ALGOLIA_URL, {
    method: 'POST',
    headers: ALGOLIA_HEADERS,
    body: JSON.stringify({
      query: '',
      hitsPerPage: 100,
      page,
      numericFilters: [`popularityRank>${minRank}`, `popularityRank<=${maxRank}`],
    }),
  });
  if (!r.ok) throw new Error(`Algolia HTTP ${r.status}`);
  return r.json();
}

async function jpSearch(q) {
  const url = `https://search.nintendo.jp/nintendo_soft/search.json?q=${encodeURIComponent(q)}&limit=12&page=1`;
  const r = await fetch(url, { headers: { 'User-Agent': 'SwitchRadar-CatalogBuilder/1.0' } });
  if (!r.ok) return [];
  const d = await r.json();
  return d.result?.items || [];
}

function isDownloadSoft(it) {
  return /DL|DOWNLOAD/i.test(String(it.sform || '')) && !/DLC/i.test(String(it.sform || '')) && it.nsuid;
}

async function findJpMatch(hit) {
  const title = String(hit.title || '').replace(/[™®©]/g, '').trim();
  const brReg = Number(hit.price?.regPrice || 0);
  const wantSw2 = (hit.corePlatforms || []).some((p) => /Switch 2/i.test(p));
  const queries = [title, title.split(':')[0]].filter((q, i, a) => q && a.indexOf(q) === i);
  let best = null;
  let bestScore = 0;
  for (const q of queries) {
    const items = await jpSearch(q);
    for (const it of items) {
      if (!isDownloadSoft(it) || it.ssitu !== 'onsale') continue;
      if (/体験版|追加コンテンツ|アップグレード|パス|DLC|Demo/i.test(it.title || '')) continue;
      const isSw2 = String(it.hard || '').includes('BEE');
      if (wantSw2 !== isSw2) continue;
      const price = Number(it.current_price || it.price || 0);
      if (!(price > 0)) continue;
      // Sanity check de preço: evita cruzar um AAA (R$ 285) com clássico antigo (¥986)
      const approxBrl = price * 0.035;
      if (brReg > 0 && (approxBrl < brReg * 0.22 || approxBrl > brReg * 3.2)) continue;
      let s = similarity(title, it.title || '');
      if (norm(title) === norm(it.title)) s = 1;
      // Evita casar jogo base com sequência numerada diferente (ex.: Minecraft vs Minecraft Dungeons II)
      const brNums = new Set((norm(title).match(/\b(\d+|ii|iii|iv|v|vi|vii|viii|ix|x)\b/g) || []));
      const jpNums = new Set((norm(it.title).match(/\b(\d+|ii|iii|iv|v|vi|vii|viii|ix|x)\b/g) || []));
      let numMismatch = false;
      for (const n of brNums) if (!jpNums.has(n)) numMismatch = true;
      for (const n of jpNums) if (!brNums.has(n)) numMismatch = true;
      if (numMismatch) s -= 0.35;
      const pubA = norm(hit.softwarePublisher || '');
      const pubB = norm(it.maker || '');
      if (pubA && pubB && (pubA.includes(pubB) || pubB.includes(pubA))) s += 0.05;
      if (s > bestScore) {
        bestScore = s;
        best = it;
      }
    }
    if (bestScore >= 0.95) break;
    await sleep(60);
  }
  return bestScore >= 0.85 ? { item: best, score: bestScore } : null;
}

function mapGenre(labels) {
  const t = (labels || []).join(' ').toLowerCase();
  if (/rpg|role/.test(t)) return 'RPG';
  if (/corrida|esporte|race|sport/.test(t)) return 'Corrida / Esportes';
  if (/plataforma|platform/.test(t)) return 'Plataforma';
  if (/estrat/.test(t)) return 'Estratégia / Aventura';
  if (/quebra|puzzle|simula/.test(t)) return 'Simulação / Puzzle';
  if (/festa|party|famil|música|musica|ritmo/.test(t)) return 'Party / Família';
  if (/terror|horror/.test(t)) return 'Terror / Ação';
  return 'Ação / Aventura';
}

function detectLang(jpLangs) {
  const arr = (Array.isArray(jpLangs) ? jpLangs : []).map((x) => String(x).toLowerCase());
  if (arr.includes('pt') || arr.includes('pt_br')) return 'pt-br';
  if (arr.some((x) => x.startsWith('en'))) return 'en';
  if (arr.length) return 'jp-only';
  return 'en';
}

async function main() {
  const { games, passes } = loadCatalog();
  const state = loadState();
  const today = new Date().toISOString().slice(0, 10);

  const haveBr = new Set(games.map((g) => String(g.nsuidBr || '')).filter(Boolean));
  const haveJp = new Set(games.map((g) => String(g.nsuidJp || '')).filter(Boolean));
  const haveTitles = new Set(games.map((g) => norm(g.title)));

  console.log(`Catálogo atual: ${games.length} jogos | lote: ${BATCH} | modo: ${DRY ? 'dry-run' : 'gravação'}`);

  const added = [];
  let rankFrom = state.lastRank || 0;
  const WINDOW = 300;
  let safety = 0;

  while (added.length < BATCH && safety++ < 40) {
    const rankTo = rankFrom + WINDOW;
    let page = 0;
    let pageHits = [];
    while (true) {
      const d = await brPage(rankFrom, rankTo, page);
      pageHits.push(...(d.hits || []));
      if (page + 1 >= (d.nbPages || 1)) break;
      page++;
    }
    pageHits.sort((a, b) => (a.popularityRank || 1e9) - (b.popularityRank || 1e9));
    console.log(`  ranks ${rankFrom + 1}–${rankTo}: ${pageHits.length} itens`);
    if (!pageHits.length && rankFrom > 40000) break;

    const candidates = [];
    for (const h of pageHits) {
      const nsBr = String(h.nsuid || '');
      if (!nsBr || haveBr.has(nsBr) || state.rejected[nsBr]) continue;
      if (h.isOnlyDlc || h.isUpgrade || h.dlcType) continue;
      if (!(h.topLevelCategoryCode === 'GAMES') || !h.price?.regPrice || h.price.regPrice < 5) continue;
      if (/demo|trial|bundle|pack\b|season pass|upgrade|dlc/i.test(h.title)) { state.rejected[nsBr] = 'tipo'; continue; }
      if (h.releaseDate && new Date(h.releaseDate) > new Date()) continue;
      if (haveTitles.has(norm(h.title))) { state.rejected[nsBr] = 'duplicado'; continue; }
      if (!(h.productImageSquare || h.productImage)) { state.rejected[nsBr] = 'sem_capa'; continue; }
      candidates.push(h);
    }

    const CONC = 6;
    for (let i = 0; i < candidates.length && added.length < BATCH; i += CONC) {
      const slice = candidates.slice(i, i + CONC);
      const results = await Promise.all(
        slice.map(async (h) => {
          try {
            const match = await findJpMatch(h);
            return { h, match };
          } catch (e) {
            console.warn('   [WARN] JP search falhou:', e.message);
            return { h, match: null, transient: true };
          }
        })
      );

      for (const { h, match, transient } of results) {
        if (added.length >= BATCH) break;
        const nsBr = String(h.nsuid || '');
        state.lastRank = Math.max(state.lastRank || 0, h.popularityRank || 0);
        if (!match) {
          if (!transient) state.rejected[nsBr] = 'sem_par_jp';
          continue;
        }
        const jp = match.item;
        const nsJp = String(jp.nsuid);
        if (haveJp.has(nsJp) || haveBr.has(nsBr) || haveTitles.has(norm(h.title))) {
          state.rejected[nsBr] = 'jp_duplicado';
          continue;
        }

        const isSw2 = (h.corePlatforms || []).some((p) => /Switch 2/i.test(p));
        const platform = isSw2 ? (/Switch 2 Edition/i.test(h.title) ? 'switch2_edition' : 'switch2') : 'switch1';
        const cleanTitle = String(h.title).replace(/[™®©]/g, '').trim();
        const jpPrice = Number(jp.current_price || jp.price);
        const lang = detectLang(jp.lang);
        const publisher = h.softwarePublisher || jp.maker || 'Outros';
        const entry = {
          id: `NS${nsJp}`,
          nsuidBr: nsBr,
          nsuidJp: nsJp,
          eshopBrUrl: h.url ? `https://www.nintendo.com${h.url}` : null,
          sourceType: 'eshop_jp',
          title: cleanTitle,
          jpTitle: jp.title || cleanTitle,
          platform,
          rankJp: null,
          publisher,
          genre: mapGenre(h.gameGenreLabels),
          franchise: (h.franchises && h.franchises[0]) || publisher,
          language: lang,
          languageNote:
            lang === 'pt-br'
              ? 'Suporte a Português do Brasil confirmado (verifique sempre na página da eShop JP)'
              : lang === 'en'
              ? 'Inclui Inglês na versão japonesa (confirmado via catálogo Nintendo JP)'
              : 'Atenção: listado apenas em Japonês na eShop JP — verifique antes de comprar',
          releaseYear: h.releaseDate ? Number(String(h.releaseDate).slice(0, 4)) : 2025,
          priceJpy: jpPrice,
          listPriceJpy: Number(jp.price || jpPrice),
          discountAmazonPct: 0,
          priceBr: Number(h.price.regPrice),
          priceBrNote: 'Preço oficial sincronizado da Nintendo eShop Brasil',
          rating: null,
          reviews: 0,
          image: h.productImageSquare || h.productImage || '',
          amazonUrl: `https://www.amazon.co.jp/s?k=${encodeURIComponent((jp.title || cleanTitle) + ' オンラインコード版')}`,
          priceHistory: [{ date: today, jpy: jpPrice, note: 'eShop Japão (API Oficial Nintendo)' }],
          dlcs: [],
          popularityRankBr: h.popularityRank || null,
        };

        added.push(entry);
        haveBr.add(nsBr);
        haveJp.add(nsJp);
        haveTitles.add(norm(cleanTitle));
        console.log(`  + [${String(added.length).padStart(3)}] #${h.popularityRank} ${cleanTitle} (JP ${jpPrice}¥ / BR R$ ${entry.priceBr})`);
      }
      await sleep(100);
    }
    rankFrom = rankTo;
    state.lastRank = Math.max(state.lastRank, Math.min(rankTo, state.lastRank));
  }

  const rejectedCount = Object.keys(state.rejected).length;
  console.log(`\nNovos jogos neste lote: ${added.length} | rejeitados acumulados: ${rejectedCount}`);
  if (DRY || !added.length) return;

  const all = [...games, ...added];
  const out = `/**
 * SwitchRadar — Catálogo (${all.length} jogos + ${passes.length} passes avulsos)
 * Combina códigos online da Amazon.co.jp + eShops oficiais com NSUIDs BR/JP para rastreio automático a cada 12h.
 * Novos lotes são adicionados por scripts/expand-catalog.mjs (50 jogos por execução).
 */
window.CATALOG_GAMES = ${JSON.stringify(all, null, 2)};

window.STANDALONE_PASSES = ${JSON.stringify(passes, null, 2)};
`;
  fs.writeFileSync(GAMES_FILE, out, 'utf8');
  state.runs = (state.runs || 0) + 1;
  state.lastRun = new Date().toISOString();
  fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 1), 'utf8');
  console.log(`Gravado: data/games.js agora com ${all.length} jogos.`);
}

main().catch((e) => {
  console.error('Erro na expansão:', e);
  process.exit(1);
});
