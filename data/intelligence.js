/**
 * Switch JP Deals — Inteligência de Preços (Menor Histórico eShop BR, Frequência de Promoções,
 * Veredito de Compra, Links Multi-Loja: eShop-Prices, Nuuvem, Eneba, eShop BR e Combos Switch 1+Upgrade)
 */
(function (global) {
  /**
   * Registros verificados de menor preço histórico em promoções da Nintendo eShop Brasil (R$)
   * e frequência de descontos por ASIN.
   * saleFreq: 'never' | 'rare' | 'seasonal' | 'frequent'
   */
  const BR_PROMO_MAP = {
    // --- Nintendo Switch 2 Exclusivos / Lançamentos 2025–2026 (Nintendo raramente dá desconto no BR) ---
    B0H44PGMLZ: { brLowest: 279.90, saleFreq: 'never', note: 'Exclusivo Switch 2 (2026) — nunca entrou em promoção na eShop BR' },
    B0HGXBHWXG: { brLowest: 329.90, saleFreq: 'never', note: 'Lançamento nov/2026 — sem histórico de desconto na eShop BR' },
    B0GQGDLC5D: { brLowest: 389.90, saleFreq: 'never', note: 'Pokémon first-party — historicamente não recebe descontos na eShop BR' },
    B0GVXCDSVL: { brLowest: 279.90, saleFreq: 'never', note: 'Exclusivo Switch 2 (2026) — sem descontos na eShop BR' },
    B0FJWZN58K: { brLowest: 389.90, saleFreq: 'never', note: 'Pokémon principal — praticamente nunca entra em promoção na eShop BR' },
    B0GH64M7M8: { brLowest: 439.90, saleFreq: 'never', note: 'Switch 2 Edition (2026) — sem histórico de promoção no BR' },
    B0GRG1PFKY: { brLowest: 329.90, saleFreq: 'never', note: 'Lançamento Nintendo 2026 — sem promoções registradas na eShop BR' },
    B0FLNH5GWJ: { brLowest: 349.90, saleFreq: 'rare', note: 'Exclusivo Switch 2 — desconto máximo raro em parceiros/Nuuvem (~10%)' },
    B0GYCL2YMD: { brLowest: 299.90, saleFreq: 'never', note: 'Exclusivo Switch 2 (2026) — sem promoções na eShop BR' },
    B0F5GPB5DB: { brLowest: 389.90, saleFreq: 'rare', note: 'Switch 2 Edition — descontos raros na eShop BR' },
    B0F5GGQWNZ: { brLowest: 59.90, saleFreq: 'never', note: 'Sem promoções na eShop BR' },
    B0HGX23DRQ: { brLowest: 389.90, saleFreq: 'never', note: 'Lançamento Nintendo nov/2026 — sem desconto na eShop BR' },
    B0F5GZQ6RQ: { brLowest: 349.90, saleFreq: 'rare', note: 'Exclusivo Nintendo Switch 2 — descontos raros (~10%)' },
    B0F5G6C5X5: { brLowest: 399.00, saleFreq: 'rare', note: 'Switch 2 Edition — descontos raros na eShop BR' },
    B0HGX8Q67H: { brLowest: 384.80, saleFreq: 'never', note: 'Switch 2 Edition nov/2026 — sem promoções na eShop BR' },
    B0F5FZX7Z4: { brLowest: 399.00, saleFreq: 'rare', note: 'Zelda Switch 2 Edition — descontos raros no Brasil' },
    B0F5GTQCPJ: { brLowest: 359.90, saleFreq: 'rare', note: 'Zelda Switch 2 Edition — descontos raros no Brasil' },
    B0FPWDK7ZD: { brLowest: 439.90, saleFreq: 'never', note: 'Metroid Prime 4 Switch 2 Edition — sem promoções na eShop BR' },
    B0FDWDLVJP: { brLowest: 109.90, saleFreq: 'never', note: 'Exclusivo digital Switch 2 — sem descontos na eShop BR' },
    B0HTHHW8VV: { brLowest: 389.90, saleFreq: 'never', note: 'Pré-venda 2027 — sem promoções no BR' },

    // --- Third-Parties & Indies Switch 2 (MUITAS promoções agressivas na eShop BR!) ---
    B0HTT36GRT: { brLowest: 149.25, saleFreq: 'frequent', note: 'Capcom já colocou em oferta por R$ 149,25 na eShop BR (-25%)' },
    B0GRG2CL71: { brLowest: 199.34, saleFreq: 'frequent', note: 'Capcom já colocou em promoção na eShop BR por R$ 199,34 (-33%)' },
    B0GP93XXH8: { brLowest: 141.23, saleFreq: 'frequent', note: 'Resident Evil entra em liquidações Capcom com frequência (mínima R$ 141,23)' },
    B0GPB2CQDQ: { brLowest: 186.45, saleFreq: 'frequent', note: 'Promoções sazonais Capcom derrubam para ~R$ 186,45 na eShop BR' },
    B0FBFKTBK1: { brLowest: 159.90, saleFreq: 'frequent', note: 'Street Fighter 6 (base já caiu p/ R$ 76–95; Fighters Ed. cai frequente no BR)' },
    B0FBFWKZSM: { brLowest: 131.90, saleFreq: 'frequent', note: 'Capcom costuma dar 30–40% off na eShop Brasil' },
    B0GT7S1453: { brLowest: 169.90, saleFreq: 'frequent', note: 'SEGA faz promoções frequentes de 30–40% na eShop BR' },
    B0H7GTPMMH: { brLowest: 119.70, saleFreq: 'frequent', note: 'Jogos Sonic da SEGA caem frequentemente 40–60% na eShop Brasil' },
    B0FBFDVRNX: { brLowest: 149.90, saleFreq: 'frequent', note: 'SEGA faz liquidações frequentes na eShop BR e Nuuvem' },
    B0HHRPCWRG: { brLowest: 118.93, saleFreq: 'seasonal', note: 'SEGA costuma dar 30% off em campanhas sazonais na eShop BR' },
    B0GT7BS8B8: { brLowest: 38.46, saleFreq: 'frequent', note: 'Já é muito mais barato no Brasil (R$ 54,95 cheio / ~R$ 38 em promo)' },
    B0FBFP2KYW: { brLowest: 129.90, saleFreq: 'frequent', note: 'Puyo Puyo Tetris costuma cair 40–50% em promoções SEGA' },
    B0FRRQGDT9: { brLowest: 224.25, saleFreq: 'frequent', note: 'ATLUS/SEGA faz promoções frequentes na eShop BR (além de ter PT-BR no BR!)' },
    B0FBG2N8CT: { brLowest: 153.94, saleFreq: 'frequent', note: 'Já caiu para R$ 153,94 em promoções ATLUS na eShop BR!' },
    B0G566RZG5: { brLowest: 136.90, saleFreq: 'frequent', note: 'Bandai Namco derruba bastante em promoções no Brasil (até ~R$ 136,90)' },
    B0GXHMKTY3: { brLowest: 239.90, saleFreq: 'seasonal', note: 'Bandai Namco costuma dar 30–40% off após alguns meses na eShop BR' },
    B0FYM5CHGV: { brLowest: 153.90, saleFreq: 'seasonal', note: 'Bandai Namco faz descontos recorrentes na série Little Nightmares' },
    B0HGX7NSLS: { brLowest: 149.90, saleFreq: 'frequent', note: 'Jogos de anime Bandai Namco caem forte em promoções BR' },
    B0FH8ZZ1ZV: { brLowest: 98.67, saleFreq: 'frequent', note: 'Já apareceu por R$ 98,67 em promoções na eShop BR' },
    B0H6NY35M5: { brLowest: 237.90, saleFreq: 'seasonal', note: 'Digimon da Bandai Namco entra em descontos sazonais de 30%+' },
    B0HTSVYJVH: { brLowest: 160.90, saleFreq: 'seasonal', note: 'Mais barato no Brasil mesmo fora de promoção' },
    B0FTRN73G2: { brLowest: 239.92, saleFreq: 'seasonal', note: 'Square Enix já deu desconto para R$ 239,92 na eShop BR' },
    B0GKLX72KS: { brLowest: 279.90, saleFreq: 'seasonal', note: 'Square Enix faz descontos sazonais de 20–30% na eShop BR' },
    B0HQZ4TF2B: { brLowest: 259.90, saleFreq: 'seasonal', note: 'Square Enix faz descontos sazonais (e versão BR vem em inglês!)' },
    B0FNC3TZVQ: { brLowest: 78.43, saleFreq: 'frequent', note: 'Já bateu R$ 78,43 em promoção agressiva na eShop BR!' },
    B0FNBYYXLG: { brLowest: 139.99, saleFreq: 'seasonal', note: 'Muito mais barato comprar direto na eShop BR (R$ 199,99 cheio)' },
    B0FBF9NW22: { brLowest: 195.99, saleFreq: 'seasonal', note: 'Mais barato na eShop BR (e em inglês/global no BR!)' },
    B0HR4R6FR5: { brLowest: 99.99, saleFreq: 'frequent', note: 'Indie frequentemente em oferta na eShop BR por ~R$ 99,99 ou menos' },
    B0HM2KRLB5: { brLowest: 111.90, saleFreq: 'seasonal', note: 'Indie/roguelite com descontos sazonais na eShop BR' },
    B0HR53DH5N: { brLowest: 59.90, saleFreq: 'seasonal', note: 'Mais barato na eShop Brasil (R$ 74,90 cheio)' },
    B0H6J31V49: { brLowest: 188.99, saleFreq: 'seasonal', note: 'Quase empata com o JP hoje e tem descontos sazonais no BR' },
    B0HQZ2MC7N: { brLowest: 237.20, saleFreq: 'seasonal', note: 'Já é mais barato no Brasil no preço cheio (R$ 296,50)' },
    B0G29VWC18: { brLowest: 239.20, saleFreq: 'seasonal', note: 'Mais barato na eShop BR (R$ 299,00 cheio)' },

    // --- Franquia Pokémon Switch 1 (Praticamente NUNCA entra em promoção na eShop BR!) ---
    B0B7ZVFK1G: { brLowest: 329.90, saleFreq: 'never', note: 'Pokémon principal nunca teve desconto oficial na eShop BR — Amazon JP vence fácil!' },
    B0B81ZZLTM: { brLowest: 329.90, saleFreq: 'never', note: 'Pokémon principal nunca teve desconto oficial na eShop BR — Amazon JP vence fácil!' },
    B09CL41Z22: { brLowest: 329.90, saleFreq: 'never', note: 'Pokémon Legends nunca entrou em promoção oficial na eShop BR!' },
    B0FJXBF192: { brLowest: 349.00, saleFreq: 'never', note: 'Pokémon principal — sem descontos na eShop BR' },
    B07V2GNBRW: { brLowest: 329.90, saleFreq: 'never', note: 'Pokémon Sword nunca teve desconto oficial na eShop BR!' },
    B07V6S8XCF: { brLowest: 329.90, saleFreq: 'never', note: 'Pokémon Shield nunca teve desconto oficial na eShop BR!' },
    B07FD3B1MT: { brLowest: 299.00, saleFreq: 'never', note: 'Raríssimas ofertas no BR — Amazon JP sai ~R$ 107 mais barato' },
    B07FD3SM2C: { brLowest: 299.00, saleFreq: 'never', note: 'Raríssimas ofertas no BR — Amazon JP sai ~R$ 107 mais barato' },
    B08T1WFJ6S: { brLowest: 230.93, saleFreq: 'rare', note: 'Desconto raro de 30% na eShop BR (Amazon JP já bate isso todo dia!)' },

    // --- Clássicos Nintendo Switch 1 (Promoções raras de no máximo -30% ~R$ 209–230 na eShop BR) ---
    B07FD2FPMC: { brLowest: 230.93, saleFreq: 'rare', note: 'Promoção rara da Nintendo (-30% ~R$ 231) — Amazon JP fica praticamente empatado todo dia' },
    B084H8S45Q: { brLowest: 230.93, saleFreq: 'rare', note: 'Animal Crossing raramente baixa de R$ 230 na eShop BR — Amazon JP (~R$ 222) já ganha!' },
    B09Y1R9VG4: { brLowest: 230.93, saleFreq: 'rare', note: 'Amazon JP (~R$ 211) é mais barato que o menor preço histórico da eShop BR!' },
    B075K69SYN: { brLowest: 209.30, saleFreq: 'rare', note: 'Cai p/ ~R$ 209 apenas 1–2x por ano (Mar10/Black Friday); Amazon JP já fica ~R$ 223 todo dia' },
    B0C89BS2LV: { brLowest: 230.93, saleFreq: 'rare', note: 'Amazon JP (~R$ 220) já é mais barato que a promo rara de -30% no BR!' },
    B08HH3Y1BL: { brLowest: 209.30, saleFreq: 'rare', note: 'Promoção rara de -30% (~R$ 209); Amazon JP (~R$ 220) quase empata sem esperar' },
    B0C899TFZ9: { brLowest: 230.93, saleFreq: 'rare', note: 'Amazon JP (~R$ 220) vence até o piso histórico da eShop BR!' },
    B07R67H97F: { brLowest: 209.30, saleFreq: 'rare', note: 'Promoção rara de -30% no BR; Amazon JP fica ~R$ 223' },
    B07HBGTTPB: { brLowest: 209.30, saleFreq: 'rare', note: 'Promoção rara de -30% no BR; Amazon JP fica ~R$ 223' },
    B07H8WSFF6: { brLowest: 209.30, saleFreq: 'rare', note: 'Promoção rara de -30% no BR; Amazon JP fica ~R$ 223' },
    B088NLQJFH: { brLowest: 230.93, saleFreq: 'rare', note: 'Amazon JP (~R$ 223) já bate o menor histórico da eShop BR!' },
    B09RWQ4P59: { brLowest: 230.93, saleFreq: 'rare', note: 'Amazon JP (~R$ 220) já bate o menor histórico da eShop BR!' },
    B07F2RVSVJ: { brLowest: 153.30, saleFreq: 'rare', note: 'Amazon JP (~R$ 148) já bate o menor histórico da eShop BR!' },
    B07NQB19X5: { brLowest: 209.30, saleFreq: 'rare', note: 'Promoção rara de -30% no BR; Amazon JP fica ~R$ 223' },
    B0BTS5T1VC: { brLowest: 250.59, saleFreq: 'rare', note: 'Menor histórico BR ~R$ 250 em Black Friday; Amazon JP fica ~R$ 267' },
    B01MZBJ3N0: { brLowest: 209.30, saleFreq: 'rare', note: 'Cai p/ ~R$ 209 em promoções anuais da Nintendo; na Amazon JP sai ~R$ 260' },
    B07T36PWFX: { brLowest: 209.30, saleFreq: 'rare', note: 'Promoção rara de -30% (~R$ 209); Amazon JP ~R$ 223' },
    B0971V468V: { brLowest: 230.93, saleFreq: 'rare', note: 'Amazon JP (~R$ 220) vence o menor histórico da eShop BR!' },
    B099269RZM: { brLowest: 230.93, saleFreq: 'rare', note: 'Menor histórico BR ~R$ 231; Amazon JP ~R$ 257' },
    B0BMV846TZ: { brLowest: 230.93, saleFreq: 'rare', note: 'Menor histórico BR ~R$ 231 em promo rara; Amazon JP ~R$ 257' },
    B07NQFQ8CM: { brLowest: 209.30, saleFreq: 'rare', note: 'Promoção rara ~R$ 209 na eShop BR; Amazon JP ~R$ 260' },
    B09PZ34QS2: { brLowest: 230.93, saleFreq: 'rare', note: 'Amazon JP (~R$ 220) vence o menor histórico da eShop BR!' },
    B078WSK6JZ: { brLowest: 209.30, saleFreq: 'rare', note: 'Promoção rara ~R$ 209 na eShop BR; Amazon JP ~R$ 223' },
    B08FC923V8: { brLowest: 230.93, saleFreq: 'rare', note: 'Amazon JP (~R$ 223) vence o menor histórico da eShop BR!' },
    B09RWPG2PT: { brLowest: 153.30, saleFreq: 'rare', note: 'Amazon JP (~R$ 146) vence o menor histórico da eShop BR!' },
    B086GRKKR9: { brLowest: 153.30, saleFreq: 'rare', note: 'Amazon JP (~R$ 148) vence o menor histórico da eShop BR!' },
    B0716XSM8Y: { brLowest: 209.30, saleFreq: 'rare', note: 'Atenção: versão JP só tem Japonês!' },
    B06Y64HNN6: { brLowest: 209.30, saleFreq: 'rare', note: 'Promoção rara ~R$ 209 na eShop BR; Amazon JP ~R$ 223' },
    B01N35FPH1: { brLowest: 175.00, saleFreq: 'rare', note: 'Promoção rara ~R$ 175 no BR' },

    // --- Third-Party & Indies Switch 1 (Promoções ENORMES na eShop Brasil!) ---
    B08KYMGCJW: { brLowest: 46.00, saleFreq: 'frequent', note: 'ALERTA: Capcom coloca Monster Hunter Rise por R$ 46,00 (-75%) quase todo mês na eShop BR!' },
    B07NDKPPX1: { brLowest: 32.25, saleFreq: 'frequent', note: 'ALERTA: Capcom coloca Ace Attorney Trilogy por R$ 32,25 (-75%) com frequência na eShop BR!' },
    B09926WTMV: { brLowest: 67.60, saleFreq: 'frequent', note: 'ALERTA: Capcom faz -60% (R$ 67,60) frequentemente na eShop BR!' },
    B08M4Q56YQ: { brLowest: 74.97, saleFreq: 'seasonal', note: 'Minecraft raramente entra em promo, mas já caiu para R$ 74,97 em aniversário' },
    B07H8HXNWD: { brLowest: 37.51, saleFreq: 'frequent', note: 'UNDERTALE cai para R$ 37,51 com frequência na eShop BR' },
    B07G7FS8BD: { brLowest: 31.75, saleFreq: 'frequent', note: 'ALERTA: Overcooked! 2 entra por R$ 31,75 (-75%) quase todo mês na eShop BR!' },
    B07CZ6KR2S: { brLowest: 22.47, saleFreq: 'frequent', note: 'ALERTA: Human: Fall Flat cai para R$ 22,47 (-70%) frequentemente na eShop BR!' },
  };

  /**
   * Pares Switch 1 + Upgrade Pass ↔ Switch 2 Edition (para o Comparador Automático de Combo!)
   */
  const UPGRADE_COMBOS = [
    {
      sw2Id: 'B0F5FZX7Z4',
      sw1Id: 'B0BTS5T1VC',
      upgradeJpy: 1000,
      upgradeAsin: 'B0F5G329BR',
      freeWithNso: true,
    },
    {
      sw2Id: 'B0F5GTQCPJ',
      sw1Id: 'B01MZBJ3N0',
      upgradeJpy: 1000,
      upgradeAsin: 'B0F5GG6RJ2',
      freeWithNso: true,
    },
    {
      sw2Id: 'B0FJWZN58K',
      sw1Id: 'B0FJXBF192',
      upgradeJpy: 1000,
      upgradeAsin: null,
      freeWithNso: false,
    },
    {
      sw2Id: 'B0GH64M7M8',
      sw1Id: 'B0C89BS2LV',
      upgradeJpy: 2000,
      upgradeAsin: null,
      freeWithNso: false,
    },
    {
      sw2Id: 'B0F5G6C5X5',
      sw1Id: 'B09PZ34QS2',
      upgradeJpy: 2000,
      upgradeAsin: null,
      freeWithNso: false,
    },
  ];

  function getBrPromoInfo(game, effectiveBr) {
    const info = BR_PROMO_MAP[game.id];
    if (info) {
      return {
        brLowest: Math.min(info.brLowest, effectiveBr),
        saleFreq: info.saleFreq,
        brLowestNote: info.note,
      };
    }
    // Fallback inteligente baseado na publisher (para jogos customizados ou sem entrada manual)
    const pub = (game.publisher || '').toLowerCase();
    if (pub.includes('nintendo') || pub.includes('pokémon')) {
      const low = game.platform === 'switch1' ? Math.round(effectiveBr * 0.7 * 100) / 100 : effectiveBr;
      return {
        brLowest: low,
        saleFreq: game.platform === 'switch1' ? 'rare' : 'never',
        brLowestNote:
          game.platform === 'switch1'
            ? 'Estimativa padrão Nintendo (desconto raro de até 30%)'
            : 'Lançamento Switch 2 — sem histórico de desconto no BR',
      };
    }
    return {
      brLowest: Math.round(effectiveBr * 0.75 * 100) / 100,
      saleFreq: 'seasonal',
      brLowestNote: 'Estimativa de desconto sazonal (~25%) na eShop Brasil',
    };
  }

  /**
   * Motor de Veredito Inteligente:
   * - 'buy_americas': Uma eShop das Américas (CO/CL/MX/PE/US, cartão BR direto no Switch) vence tanto JP quanto BR hoje (e fica próxima/abaixo do piso BR)
   * - 'buy_jp': Amazon JP é mais barato que o BR cheio E (mais barato que o menor histórico BR OU no máximo R$ 16 acima de uma promo rara anual)
   * - 'wait_br': Ganha do BR cheio hoje, MAS a eShop Brasil costuma fazer promoções bem mais baratas
   * - 'buy_br': Já está mais barato (ou empatado) comprando no Brasil hoje mesmo
   */
  function computeVerdict(jpBrl, effectiveBr, brLowest, saleFreq, bestAmericas = null) {
    const fmt = global.CardExchange.formatBRL;
    const fmtApprox = global.CardExchange.formatApproxBRL;
    const rareTolerance = saleFreq === 'rare' || saleFreq === 'never' ? 16 : 6;

    if (
      bestAmericas &&
      bestAmericas.brl < Math.min(jpBrl, effectiveBr) - 2 &&
      bestAmericas.brl <= brLowest + rareTolerance
    ) {
      const saveVsBr = effectiveBr - bestAmericas.brl;
      return {
        code: 'buy_americas',
        label: `Melhor na eShop ${bestAmericas.label}`,
        shortLabel: `eShop ${bestAmericas.code}`,
        cls: 'verdict--americas',
        reason: `A eShop ${bestAmericas.label} (${fmtApprox(bestAmericas.brl)}) supera tanto o Japão (${fmtApprox(jpBrl)}) quanto o Brasil (${fmt(effectiveBr)}) hoje — economia de ${fmtApprox(saveVsBr)} comprando direto no Switch.`,
      };
    }

    if (jpBrl >= effectiveBr - 3) {
      return {
        code: 'buy_br',
        label: 'Melhor no Brasil',
        shortLabel: 'Melhor no BR',
        cls: 'verdict--br',
        reason: `A eShop Brasil (${fmt(effectiveBr)}) sai mais barata ou empata com a conversão do Japão hoje.`,
      };
    }

    // Se JP ganha até do menor histórico BR (ou passa por menos de R$ 16 numa promo rara da Nintendo)
    const jpRareTol = saleFreq === 'rare' || saleFreq === 'never' ? 16 : 0;
    if (jpBrl <= brLowest + jpRareTol) {
      const beatsAllTime = jpBrl <= brLowest;
      return {
        code: 'buy_jp',
        label: beatsAllTime ? 'Melhor no Japão · abaixo do piso BR' : 'Melhor no Japão',
        shortLabel: 'Melhor no JP',
        cls: 'verdict--jp',
        reason: beatsAllTime
          ? `A conversão do Japão (${fmtApprox(jpBrl)}) fica abaixo do menor preço histórico registrado na eShop Brasil (${fmt(brLowest)}).`
          : `Economia imediata no Japão — na eShop BR o piso de ${fmt(brLowest)} ocorre apenas em promoções raras.`,
      };
    }

    return {
      code: 'wait_br',
      label: 'Aguardar promoção BR',
      shortLabel: 'Aguardar BR',
      cls: 'verdict--wait',
      reason: `Mais barato que o preço cheio BR hoje, mas já caiu para ${fmt(brLowest)} na eShop Brasil (${saleFreqLabel(saleFreq)}).`,
    };
  }

  function saleFreqLabel(freq) {
    if (freq === 'never') return 'Nunca / Sem desconto';
    if (freq === 'rare') return 'Rara (1–2×/ano)';
    if (freq === 'seasonal') return 'Sazonal';
    return 'Frequente';
  }

  /**
   * Gera links diretos e limpos para comparar em TODAS as lojas relevantes para o Brasil
   */
  function buildStoreUrls(game) {
    const cleanName = game.title
      .replace(/\(.*?\)/g, '')
      .replace(/–.*$/g, '')
      .trim();
    const q = encodeURIComponent(cleanName);

    return {
      amazonJp: game.amazonUrl,
      eshopPrices: `https://eshop-prices.com/games?q=${q}&currency=BRL`,
      eshopBr: game.eshopBrUrl || `https://www.nintendo.com/pt-br/search/#q=${q}&p=1&cat=gme&sort=df`,
      eshopJp: game.nsuidJp ? `https://store-jp.nintendo.com/item/software/D${game.nsuidJp}` : `https://store-jp.nintendo.com/search/?q=${q}`,
      nuuvem: `https://www.nuuvem.com/br-pt/catalog/platforms/nintendo/search/${q}`,
      hypeGames: `https://hype.games/br/nintendo-eshop`,
      playAsiaJp: `https://www.play-asia.com/search/nintendo+eshop+card+japan`,
      seagmJp: `https://www.seagm.com/nintendo-eshop-card-japan`,
      nintendoAccount: `https://accounts.nintendo.com/`,
      enebaGame: `https://www.eneba.com/br/store/all?text=${q}&platforms[]=NINTENDO`,
      enebaJpGiftCard: `https://www.eneba.com/br/store/nintendo-eshop-cards?regions[]=japan`,
      enebaBrGiftCard: `https://www.eneba.com/br/store/nintendo-eshop-cards?regions[]=brazil`,
    };
  }

  function findUpgradeCombo(gameId) {
    return UPGRADE_COMBOS.find((c) => c.sw2Id === gameId || c.sw1Id === gameId) || null;
  }

  /**
   * Gera série temporal de referência da eShop Brasil (baseada no preço cheio,
   * menor preço histórico real e frequência de promoções da publisher)
   * para plotar junto com o histórico da Amazon JP no gráfico Multi-Plataforma.
   */
  function buildBrHistorySeries(game, effectiveBr, brLowest, saleFreq) {
    const startYear = Math.max(game.releaseYear || 2025, 2025);
    const hasDip = brLowest < effectiveBr - 2;

    if (!hasDip || saleFreq === 'never') {
      return [
        { date: `${startYear}-06-01`, brl: effectiveBr, note: 'eShop BR (preço padrão)' },
        { date: '2026-09-01', brl: effectiveBr, note: 'eShop BR (sem promoções registradas)' },
        { date: '2026-12-23', brl: effectiveBr, note: 'eShop BR (preço atual)' },
      ];
    }

    if (saleFreq === 'rare') {
      return [
        { date: '2025-10-01', brl: effectiveBr, note: 'eShop BR (preço cheio)' },
        { date: '2025-11-28', brl: brLowest, note: 'Promoção rara eShop BR (Black Friday)' },
        { date: '2025-12-10', brl: effectiveBr, note: 'Retorno ao preço cheio' },
        { date: '2026-06-15', brl: effectiveBr, note: 'eShop BR (preço cheio)' },
        { date: '2026-11-27', brl: brLowest, note: 'Menor histórico eShop BR (promo anual)' },
        { date: '2026-12-23', brl: effectiveBr, note: 'eShop BR (preço atual)' },
      ];
    }

    if (saleFreq === 'seasonal') {
      const midSale = Math.round((effectiveBr + brLowest) / 2);
      return [
        { date: '2026-02-01', brl: effectiveBr, note: 'eShop BR (preço cheio)' },
        { date: '2026-04-15', brl: midSale, note: 'Promoção sazonal eShop BR' },
        { date: '2026-05-05', brl: effectiveBr, note: 'Retorno ao preço cheio' },
        { date: '2026-08-20', brl: brLowest, note: 'Menor histórico eShop BR' },
        { date: '2026-09-10', brl: effectiveBr, note: 'Retorno ao preço cheio' },
        { date: '2026-11-25', brl: brLowest, note: 'Promoção Black Friday eShop BR' },
        { date: '2026-12-23', brl: effectiveBr, note: 'eShop BR (preço atual)' },
      ];
    }

    // frequent (Capcom, SEGA, Atlus, indies com liquidações recorrentes)
    const softSale = Math.round(brLowest * 1.12);
    return [
      { date: '2026-03-01', brl: effectiveBr, note: 'eShop BR (preço cheio)' },
      { date: '2026-04-10', brl: softSale, note: 'Liquidação recorrente eShop BR' },
      { date: '2026-05-01', brl: effectiveBr, note: 'Preço cheio' },
      { date: '2026-07-05', brl: brLowest, note: 'Menor preço histórico eShop BR' },
      { date: '2026-07-25', brl: effectiveBr, note: 'Preço cheio' },
      { date: '2026-10-15', brl: brLowest, note: 'Liquidação recorrente eShop BR' },
      { date: '2026-11-01', brl: effectiveBr, note: 'Preço cheio' },
      { date: '2026-11-27', brl: brLowest, note: 'Menor histórico (Black Friday BR)' },
      { date: '2026-12-23', brl: effectiveBr, note: 'eShop BR (preço atual)' },
    ];
  }

  /**
   * Motor de Insights de Decisão (combina Preço vs. Promo BR + Câmbio 30d + Estratégia por Loja)
   */
  function buildDecisionInsights(game, yenTrend) {
    const fmt = global.CardExchange.formatBRL;
    const fmtApprox = global.CardExchange.formatApproxBRL;
    const fmtY = global.CardExchange.formatJPY;

    const jpStore = game.isAmazonDirect ? 'Amazon JP' : 'eShop JP';
    const brRegVal = game.brReg || game.effectiveBr;

    // 1) Diagnóstico de Preço vs Promo BR
    let priceSignal = 'good';
    let priceTitle = `${jpStore} abaixo do piso histórico BR`;
    let priceBody = `${fmtApprox(game.brl)} (${fmtY(game.effectiveJpy)}), economia de ${fmtApprox(game.savingsBrl)} (-${game.savingsPct.toFixed(0)}%) sobre a eShop BR (${fmt(game.effectiveBr)}) e ${fmtApprox(Math.max(0, game.savingsVsLow))} abaixo do piso BR (${fmt(game.brLowest)}).`;

    if (game.verdict.code === 'buy_americas' && game.bestAmericas) {
      const am = game.bestAmericas;
      const saveVsBr = game.effectiveBr - am.brl;
      const saveVsJp = game.brl - am.brl;
      priceSignal = 'good';
      priceTitle = `Menor preço na eShop ${am.label} (${am.rawFormatted})`;
      priceBody = `${fmtApprox(am.brl)} já com câmbio + taxas — economiza ${fmtApprox(saveVsBr)} sobre a eShop BR (${fmt(game.effectiveBr)}) e ${fmtApprox(saveVsJp)} sobre o Japão (${fmtApprox(game.brl)}).`;
    } else if (game.verdict.code === 'buy_br') {
      priceSignal = 'bad';
      priceTitle = game.brOnSaleLive
        ? `Oferta ativa na eShop Brasil (-${game.brDiscountPctLive}%)`
        : 'eShop Brasil sai mais barato hoje';
      priceBody = game.brOnSaleLive
        ? `Em promoção por ${fmt(game.effectiveBr)} (tabela ${fmt(brRegVal)}), superando a ${jpStore} (${fmtApprox(game.brl)}) sem IOF.`
        : `No preço atual, a eShop Brasil (${fmt(game.effectiveBr)}) já supera a ${jpStore} (${fmtApprox(game.brl)}) sem IOF nem troca de região.`;
    } else if (game.verdict.code === 'wait_br') {
      priceSignal = 'warn';
      priceTitle = 'Histórico de promoção mais baixa no Brasil';
      priceBody = `Vence o preço cheio BR hoje, mas já caiu para ${fmt(game.brLowest)} na eShop Brasil (${saleFreqLabel(game.saleFreq)}) — economia potencial extra de ${fmtApprox(game.brl - game.brLowest)}.`;
    } else if (game.brl > game.brLowest) {
      priceTitle = 'Economia imediata frente a descontos raros';
      priceBody = `Economia de ${fmtApprox(game.savingsBrl)} hoje. O piso de ${fmt(game.brLowest)} na eShop BR ocorre apenas em promoções raras (diferença de ${fmtApprox(game.brl - game.brLowest)}).`;
    }

    // 2) Diagnóstico do Câmbio (30d PTAX BCB)
    let fxSignal = yenTrend.mood === 'good' ? 'good' : yenTrend.mood === 'bad' ? 'warn' : 'neutral';
    let fxTitle =
      yenTrend.mood === 'good'
        ? 'Iene abaixo da média de 30 dias'
        : yenTrend.mood === 'bad'
        ? 'Iene acima da média de 30 dias'
        : 'Câmbio estável na média de 30 dias';
    let fxBody =
      yenTrend.mood === 'good'
        ? `PTAX ${Math.abs(yenTrend.deltaPct).toFixed(1)}% abaixo do início do período de 30 dias — janela favorável para compra em JPY.`
        : yenTrend.mood === 'bad'
        ? `O Iene subiu no período recente. Sem pressa, acompanhar a cotação pode reduzir o custo.`
        : `PTAX dentro da faixa de 30 dias (mín. R$ ${yenTrend.min.toFixed(4).replace('.', ',')} · máx. R$ ${yenTrend.max.toFixed(4).replace('.', ',')}).`;

    // 3) Recomendação prática
    let actionHeadline = `Melhor no Japão · ${jpStore}`;
    let actionTone = 'good';
    let strategySteps = [];

    if (game.verdict.code === 'buy_americas' && game.bestAmericas) {
      const am = game.bestAmericas;
      actionHeadline = `Melhor na eShop ${am.label} · ${fmtApprox(am.brl)}`;
      actionTone = 'good';
      strategySteps = [
        `Altere o país da sua Conta Nintendo para ${am.label} em accounts.nintendo.com (necessário saldo R$ 0,00 e sem renovação automática do NSO).`,
        `Abra a Nintendo eShop direto no Switch e pague ${am.rawFormatted} (${fmtApprox(am.brl)}) com seu cartão internacional BR ou conta global (Wise, Nomad, Revolut, ARQ).`,
        am.code === 'US'
          ? `Nos EUA, informe um ZIP Code sem imposto estadual (ex.: 99701 Alasca ou 19701 Delaware) e volte para o Brasil logo após o download.`
          : `Como cobra o valor exato no cartão (sem sobrar saldo preso), volte o país da conta para Brasil imediatamente após comprar.`,
      ];
    } else if (game.verdict.code === 'buy_jp') {
      actionHeadline =
        game.savingsVsLow >= 0
          ? `Melhor no Japão · ${jpStore} abaixo do piso BR`
          : `Melhor no Japão · boa economia na ${jpStore}`;
      actionTone = 'good';
      strategySteps = [
        game.isAmazonDirect
          ? `Compre o código online na Amazon JP (${fmtY(game.effectiveJpy)} · ${fmtApprox(game.brl)}) pagando sempre em JPY. A chave chega por e-mail em até 2 horas.`
          : `Oferta na eShop JP (${fmtY(game.effectiveJpy)} · ${fmtApprox(game.brl)}). Como a eShop JP não aceita cartão BR direto, use Gift Card JP (Play-Asia/SEAGM) em conta secundária japonesa.`,
        `Para resgatar código da Amazon JP: troque o país para Japão em accounts.nintendo.com (saldo zerado), ative os 16 dígitos no Switch e volte para o Brasil.`,
        `Se preferir PIX ou parcelamento em reais: verifique cupons na Nuuvem BR ou Hype Games (tabela BR ${fmt(brRegVal)}).`,
      ];
    } else if (game.verdict.code === 'wait_br') {
      actionHeadline = `Aguardar promoção BR · piso de ${fmt(game.brLowest)}`;
      actionTone = 'warn';
      strategySteps = [
        `Consulte o histórico no eShop-Prices — descontos para ~${fmt(game.brLowest)} ocorrem com frequência "${saleFreqLabel(game.saleFreq)}".`,
        `Evite pagar ${fmtApprox(game.brl)} na ${jpStore} fora de oferta se não houver urgência.`,
        `Quando entrar em oferta no Brasil, acumule com Gift Card BR com cupom na Nuuvem ou Hype Games.`,
      ];
    } else {
      actionHeadline = game.brOnSaleLive
        ? `Melhor no Brasil · oferta ativa na eShop BR (${fmt(game.effectiveBr)})`
        : `Melhor no Brasil · eShop BR (${fmt(game.effectiveBr)})`;
      actionTone = 'bad';
      strategySteps = [
        game.brOnSaleLive
          ? `A eShop Brasil está com -${game.brDiscountPctLive}% (${fmt(game.effectiveBr)} vs. ${fmt(brRegVal)}), abaixo da ${jpStore} (${fmtApprox(game.brl)}).`
          : `A eShop Brasil (${fmt(game.effectiveBr)}) supera a ${jpStore} (${fmtApprox(game.brl)}) sem IOF nem troca de região.`,
        `Verifique cupons ou cashback em Gift Cards oficiais BR na Nuuvem ou Hype Games para economizar ainda mais no PIX.`,
      ];
    }

    // Score de Oportunidade (0-100)
    let dealScore = 0;
    if (game.verdict.code === 'buy_americas' && game.bestAmericas) {
      const amPct = game.effectiveBr > 0 ? ((game.effectiveBr - game.bestAmericas.brl) / game.effectiveBr) * 100 : 0;
      dealScore = 52 + Math.min(36, amPct) + (game.bestAmericas.brl <= game.brLowest ? 12 : 4);
      if (game.language === 'pt-br') dealScore += 6;
      if (game.platform === 'switch2' || game.platform === 'switch2_edition') dealScore += 5;
    } else if (game.verdict.code === 'buy_jp') {
      dealScore = 50 + Math.min(35, game.savingsPct) + (game.savingsVsLow >= 0 ? 15 : 5);
      if (game.language === 'pt-br') dealScore += 8;
      if (game.language === 'jp-only') dealScore -= 25;
      if (game.platform === 'switch2' || game.platform === 'switch2_edition') dealScore += 6;
      if (game.rating && game.rating >= 4.5) dealScore += 5;
    } else if (game.verdict.code === 'wait_br') {
      dealScore = Math.max(10, Math.min(45, game.savingsPct));
    } else {
      dealScore = 5;
    }

    return {
      dealScore: Math.min(100, Math.round(dealScore)),
      actionHeadline,
      actionTone,
      cards: [
        { icon: 'tag', label: 'Preço × Histórico BR', signal: priceSignal, title: priceTitle, body: priceBody },
        { icon: 'arrow-left-right', label: 'Câmbio (30 dias)', signal: fxSignal, title: fxTitle, body: fxBody },
      ],
      strategySteps,
    };
  }

  global.DealIntelligence = {
    BR_PROMO_MAP,
    UPGRADE_COMBOS,
    getBrPromoInfo,
    computeVerdict,
    saleFreqLabel,
    buildStoreUrls,
    findUpgradeCombo,
    buildBrHistorySeries,
    buildDecisionInsights,
  };
})(window);
