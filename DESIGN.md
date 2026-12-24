# SwitchRadar — Design System & Product Craft Guide (`DESIGN.md`)

> Documento vivo de direção visual, UX, tokens e microcopy do **SwitchRadar**.
> Baseado em referências de engenharia e design de produto: **Linear**, **Stripe**, **Vercel Geist**, **Radix UI Colors**, **Refactoring UI** e **Lucide Icons**.
>
> **Regra de ouro:** manter integralmente a arquitetura funcional e a estrutura de layout do SwitchRadar (Header sticky, Destaques, Barra de busca/filtros, Lista 3-zonas, Página do Jogo em 2 colunas e Widget PTAX flutuante), elevando acabamento, sobriedade, contraste e escaneabilidade.

---

## 1. Princípios Visuais

1. **Dados primeiro, cromo por último:** o olho do usuário deve encontrar em menos de 1 segundo o **título**, o **preço estimado (`≈ R$`)**, o **desconto** e o **veredito**. Superfícies, bordas e ícones existem para organizar os dados, nunca para competir com eles.
2. **Hierarquia por contraste e peso — não por caixas:** evitar "box-soup" (cards dentro de cards). Preferir divisores hairline `1px`, espaçamento consistente e variação tipográfica (tamanho, peso e opacidade) antes de criar um novo container com borda.
3. **Cor é semântica e escassa:** 90% da interface vive em neutros grafite/ardósia (ou gelo no modo claro). Cor saturada só aparece em **um acento de marca** (`#F78018` para CTA principal e estado ativo) e em **3 sinais semânticos** (verde = melhor no Japão/economia, âmbar = esperar promoção BR, vermelho = melhor no Brasil / alerta).
4. **Revelação progressiva:** controles de uso eventual (registrar preço manual no histórico, informar cotação Eneba/Nuuvem, editar preço cheio BR, notas pessoais, ajustar spread/IOF manual) ficam **recolhidos por padrão** e expandem sob clique.
5. **Honestidade financeira explícita:** o valor garantido na loja é sempre em **Ienes (`¥`)**. Todo valor convertido para reais exibe **`≈ R$`** em números tabulares (`tabular-nums`), distinguindo visualmente estimativas de câmbio dos preços fixos em `R$` da eShop Brasil.

---

## 2. Tokens de Cor (Escala Neutra Técnica · Dark-First + Light Refinado)

Inspirado em **Linear**, **Vercel Geist** e escalas perceptuais do **Radix UI Colors**.

### Dark Mode (Padrão)
| Token | Valor | Uso |
|---|---|---|
| `--bg-canvas` | `#0B0C0F` | Fundo principal da página |
| `--bg-surface` | `#12141A` | Cards principais, header sticky, painéis |
| `--bg-surface-elevated` | `#181B23` | Hover de linha, inputs, botões secundários, popover/widget |
| `--bg-surface-subtle` | `#0F1116` | Fundos internos de tabela, gráfico, blocos recolhidos |
| `--border-hairline` | `rgba(255, 255, 255, 0.08)` | Bordas padrão de cards, inputs e divisores |
| `--border-strong` | `rgba(255, 255, 255, 0.14)` | Hover de bordas, separadores de seção, focus sutil |
| `--text-primary` | `#F3F4F6` | Títulos, preços principais, ações ativas |
| `--text-secondary` | `#9CA3AF` | Metadados, labels, subtítulos, colunas secundárias |
| `--text-tertiary` | `#6B7280` | Placeholders, timestamps, disclaimers, texto riscado |
| `--accent` | `#F78018` | Marca SwitchRadar, CTA primário, indicador de aba ativa |
| `--accent-hover` | `#FF9233` | Hover de CTA primário |
| `--accent-subtle` | `rgba(247, 128, 24, 0.12)` | Fundo sutil de destaque/seleção |
| `--on-accent` | `#0B0C0F` | Texto/ícone escuro sobre `--accent` (`#F78018`) para alto contraste |
| `--sem-positive` | `#34D399` | Veredito "Melhor no JP", economia, PTAX favorável |
| `--sem-positive-bg` | `rgba(52, 211, 153, 0.10)` | Fundo discreto de pill positiva |
| `--sem-warning` | `#FBBF24` | Veredito "Aguardar BR", alertas de atenção (anti-DCC) |
| `--sem-warning-bg` | `rgba(251, 191, 36, 0.10)` | Fundo discreto de aviso |
| `--sem-negative` | `#F87171` | Veredito "Melhor no BR", ações destrutivas |
| `--sem-negative-bg` | `rgba(248, 113, 113, 0.10)` | Fundo discreto negativo |
| `--sem-info` | `#38BDF8` | Promoção ativa eShop BR, linha comparativa no gráfico |
| `--sem-info-bg` | `rgba(56, 189, 248, 0.10)` | Fundo discreto de promoção ao vivo |

### Light Mode (Editorial Neutro)
| Token | Valor | Uso |
|---|---|---|
| `--bg-canvas` | `#F7F8FA` | Fundo principal |
| `--bg-surface` | `#FFFFFF` | Cards, header, painéis |
| `--bg-surface-elevated` | `#F1F3F6` | Hover, inputs, botões secundários |
| `--bg-surface-subtle` | `#F9FAFB` | Área interna de gráfico e seções secundárias |
| `--border-hairline` | `rgba(15, 23, 42, 0.09)` | Bordas padrão |
| `--border-strong` | `rgba(15, 23, 42, 0.16)` | Bordas em hover/foco |
| `--text-primary` | `#111827` | Texto principal |
| `--text-secondary` | `#4B5563` | Texto secundário |
| `--text-tertiary` | `#6B7280` | Texto auxiliar |
| `--accent` | `#F78018` | Acento da marca (sempre com texto `#0B0C0F` quando preenchido) |
| `--on-accent` | `#0B0C0F` | Texto/ícone escuro sobre `--accent` em ambos os temas |

---

## 3. Tipografia

- **Família principal:** `'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif` (carregada via Google Fonts nos pesos `400`, `500`, `600`, `700`).
- **Números tabulares obrigatórios:** `font-variant-numeric: tabular-nums;` em todo preço (`≈ R$`, `R$`, `¥`, `US$`), percentual (`-28%`), nota (`4.8`), contador e data.

| Papel | Tamanho | Peso | Line-height | Tracking |
|---|---:|---:|---:|---:|
| Display / Título na página do jogo (`h1`) | `26px` | `600` | `1.2` | `-0.025em` |
| Título de seção (`h2`) | `18px` | `600` | `1.3` | `-0.015em` |
| Título de jogo na lista (`h3`) | `15px` | `600` | `1.35` | `-0.01em` |
| Corpo / tabelas / inputs | `14px` | `400` / `500` | `1.45` | `0` |
| Metadados / labels secundários | `12.5px` | `500` | `1.4` | `0` |
| Overline / cabeçalho de tabela | `11px` | `600` | `1.2` | `+0.06em` (uppercase) |
| Preço principal (lista) | `18px` | `700` | `1.15` | `-0.02em` |
| Preço principal (destaques / total fatura) | `16px` | `700` | `1.2` | `-0.015em` |

---

## 4. Espaçamento, Grid e Elevação

- **Escala rígida de 4px / 8px:** usar exclusivamente múltiplos de `4px`: `4, 8, 12, 16, 20, 24, 32, 40, 48px`.
- **Container central:** `max-width: 1080px`, padding lateral `20px` (`16px` no mobile).
- **Raios de borda (contidos e consistentes):**
  - Inputs, botões, tags quadradas: `6px`
  - Cards, painéis, popovers, widget PTAX: `10px`
  - Capas de jogos: `6px`
  - Pills / filtros / status dot: `9999px` (somente para chips de filtro e pontos de status)
- **Superfícies Flat + Elevação sutil:**
  - Cards na página: `border: 1px solid var(--border-hairline); box-shadow: none;` (sem sombra pesada no repouso).
  - Hover de linha/card clicável: mudança sutil de fundo (`--bg-surface-elevated`) e borda (`--border-strong`).
  - Sombras **exclusivamente** para camadas flutuantes (Widget PTAX, Modais, Toasts): `0 16px 40px rgba(0, 0, 0, 0.45)`.
  - **Botões flat limpos:** altura padrão `34px` (`28px` em `--sm`), borda `1px`, **sem sombra 3D de bloco (`0 3px 0`)** e **sem gradientes**.

---

## 5. Iconografia (`Lucide Icons` — Zero Emojis)

Todos os 90 emojis atuais serão substituídos por SVGs inline limpos da família **Lucide Icons** (via helper central `icon(name, size)` em JS, sem dependência externa pesada ou via sprite inline):

- **Padrão técnico:** `stroke="currentColor"`, `fill="none"`, `stroke-width="1.75"`, `stroke-linecap="round"`, `stroke-linejoin="round"`.
- **Tamanhos padrão:** `14px` (inline em texto/badges/botões sm), `16px` (botões padrão, inputs, nav), `18px` (cabeçalho de widget/modais).
- **Mapeamento de substituição:**
  - `🔥` Ofertas / Destaques → `flame` (monocromático ou `--accent`)
  - `🏷️` Em oferta / Promoção → `tag`
  - `🟢 / 🟡 / 🔴` Vereditos → ponto vetorial sólido de `6px` (`<span class="status-dot">`) em `--sem-positive` / `--sem-warning` / `--sem-negative`
  - `🧮` Calculadora PTAX → `calculator`
  - `💳` Cartão / Fatura → `credit-card`
  - `💱` Câmbio / Tendência → `arrow-left-right` / `trending-down` / `trending-up`
  - `🔄` Sincronização API → `refresh-cw`
  - `🎁` DLCs / Upgrades → `package-plus`
  - `⚖️` Comparar → `columns-2`
  - `🛒` Comprar / Loja externa → `external-link` (ou `shopping-bag`)
  - `✓ / ○` Já Comprado → `check` / `check-circle-2`
  - `♥ / ♡` Wishlist → `heart` (fill apenas quando ativo)
  - `☀ / 🌙` Tema → `sun` / `moon`
  - `☰` Menu → `menu` (ou `sliders-horizontal`)
  - `★` Avaliação → `star`
  - `⚠️` Alerta / Anti-DCC → `alert-triangle`
  - `💡` Dica / Economia → `sparkles` ou `info`
  - `🥇 🥈 🥉` Ranking na tabela de lojas → algarismos limpos `1`, `2`, `3` em badge circular discreto (`20px × 20px`)
  - `🇧🇷 / 🇯🇵` Bandeiras → manter **apenas** os mini-ícones vetoriais SVG circulares limpos (`14px`) nas linhas de loja e preço, removendo emojis de bandeira no texto corrido (`PT-BR`, `EN`, `JP`).

---

## 6. Guia de Microcopy (Direto, Humano e Sem "Tom de IA")

Regras de redação para toda a interface:
- **Zero exclamações gratuitas** e zero adjetivos inflados ("imperdível", "sinal verde!", "ALERTA:").
- **Substituir frases explicativas óbvias por rótulos objetivos.**
- **Usar o padrão `Veredito · Fato numérico`** sempre que possível.

| Onde | Antes (Tom de IA / Verboso) | Depois (Sênior / Direto) |
|---|---|---|
| Destaques Home | `🔥 OFERTAS IMPERDÍVEIS AGORA — Os maiores descontos na Amazon JP que batem até o menor preço histórico da eShop Brasil.` | `Destaques de hoje` · `Maiores economias reais frente ao histórico BR` |
| Título Catálogo | `Catálogo de Códigos Online (Amazon JP × Brasil)` + subtítulo de 2 linhas | `Catálogo` (com contador ao lado: `196 jogos`) |
| Linha de dica acima da lista | `💡 Dica: passe o mouse ou clique em um jogo para ver...` | *(Removida — a linha clicável + nota `≈ R$` discreta já comunicam tudo)* |
| Veredito JP | `🟢 Sinal Verde: Compre agora na Amazon JP!` | `Melhor no Japão` · `Abaixo do menor histórico BR` |
| Veredito Esperar | `🟡 Aguarde promoção na eShop Brasil (ou cheque eShop-Prices hoje)` | `Aguardar promoção BR` · `Costuma cair para R\$ 46,00` |
| Veredito BR | `🔴 Não importe — compre direto no Brasil` | `Melhor no Brasil` · `eShop BR sai mais barato hoje` |
| Badge de Promo | `🇧🇷 Promo BR -61% até 04/01` | `Oferta BR -61% · até 04/01` |
| Aviso Anti-DCC | `⚠️ Atenção no checkout da Amazon JP: escolha sempre pagar em Ienes (JPY). Nunca aceite...` | `Checkout Amazon JP: pague sempre em JPY (recuse a conversão automática para BRL).` |
| Botão CTA Hero | `🛒 Comprar na Amazon JP (≈ R\$ 271,01) ↗` | `Amazon JP · ≈ R\$ 271,01` + ícone `external-link` |

---

## 7. Arquitetura de Componentes & Telas (Refinamento Mantendo o Layout)

### 7.1 Header & Controle Unificado de Câmbio
- **Esquerda:** marca **SwitchRadar** (SVG radar limpo `28px`) + 4 abas (`Jogos`, `Passes`, `Comprados`, `Wishlist`) com contadores sutis.
- **Direita:**
  1. **Botão único de Câmbio/Cartão** (`¥1.000 ≈ R$ 37,74` + indicador de status `6px` + chevron): abre/foca o **Painel Unificado de Câmbio & Calculadora PTAX** (eliminando o popover duplicado do topo).
  2. Botão de tema (`sun`/`moon`) + Menu de dados (`+ Jogo` e Backup JSON).
- **Widget Flutuante (canto inferior direito):**
  - FAB discreto em superfície elevada (`--bg-surface-elevated` + borda `--border-strong` + ícone `calculator` + `Câmbio PTAX`), **sem gradiente neon**.
  - Ao abrir, concentra tudo em um único lugar organizado:
    - **Seletor de Banco / Conta Global** + **Bandeira**
    - **Calculadora PTAX (6 moedas)** com atalho de 1 clique para o preço do jogo aberto
    - **Tendência PTAX 30d (sparkline)** + link colapsável `Ajustar Spread/IOF manualmente`

### 7.2 Home (Catálogo)
- **Faixa de status (1 linha compacta):** à esquerda `PTAX favorável (-5,2% · 30d)` · `Nintendo API 23/12 22:45`; à direita filtros rápidos textuais clicáveis (`79 em oferta` · `94 melhor no JP` · `38 aguardar BR`).
- **Destaques (4 cards compactos):** borda hairline, sem sombra pesada, título em 2 linhas max, preço `≈ R$` vs `R$` riscado, badge de desconto sóbrio.
- **Toolbar de busca + filtros:** busca limpa com ícone `search`, select de ordenação, botão `Filtros` (`sliders-horizontal`) e linha enxuta de pílulas sem emojis (`Todos`, `Em oferta`, `Melhor no JP`, `Até R$ 200`, `PT-BR`, `Pokémon`, `Mario`, `Zelda`, `Switch 2`, `Com DLCs`).
- **Linha de jogo (3 zonas):** mantida, com menos badges simultâneos (no máximo 2 indicadores na linha do título), mais respiro vertical (`14px 16px`), preço alinhado à direita em `tabular-nums` e ícones Lucide sutis nas ações.

### 7.3 Página Interna do Jogo (Onde a UX mais evolui)
- **Hero contido:** menos sobreposição negativa (`margin-top: -64px` em vez de `-115px`), capa `168px × 168px` nítida, título, metadados em 1 linha, **barra de veredito direta** (1 linha clara com nota/economia) e botões de ação limpos (`Amazon JP / eShop JP`, `Promo BR` se ativa, `Comprado`, `Wishlist`).
- **Coluna Principal (ordem por prioridade real de compra):**
  1. **Comparativo de Lojas** no topo (tabela estilo *Stripe*: ranking `1`, `2`, `3`, loja, detalhe conciso, preço alinhado à direita, ação direta). Botão discreto `+ Registrar cotação Eneba / Nuuvem` que abre o mini-form **sob demanda**.
  2. **Histórico Multi-Plataforma:** gráfico SVG limpo (grade mais sutil, tooltip nítido) + toggle `R$ / ¥` + link discreto `+ Registrar preço` (recolhido por padrão) + últimos 4 registros com botão `Ver todos`.
  3. **DLCs & Upgrades** (se houver) no mesmo padrão de tabela limpa.
- **Coluna Lateral (`320px`, 3 blocos enxutos):**
  1. **Detalhamento da Fatura:** tabela chave-valor minimalista (`Preço JPY`, `Dupla conv. / Direto JPY`, `Base PTAX/Comercial`, `Spread`, `IOF`, `Total estimado ≈ R$`) + nota discreta de `±1%` + 1 linha anti-DCC (*"Checkout Amazon JP: pague sempre em JPY"*).
  2. **Economia por Pagamento:** lista compacta das 4 opções principais (perfil ativo + Revolut JPY + Spread Zero + Wise JPY + PicPay Global) com botão `Usar` discreto.
  3. **Detalhes, Ajustes BR & Anotações:** accordion limpo (`<details>`) recolhido por padrão para manter a coluna lateral leve e escaneável.

---

## 8. O que NÃO fazer (Checklist Anti-"Cara de IA")

- **NÃO** usar emojis em nenhum lugar da interface (títulos, botões, filtros, alertas, toasts, tabela, empty states).
- **NÃO** usar gradientes coloridos (roxo/azul/teal neon) em botões, cabeçalhos de widgets ou banners.
- **NÃO** usar sombras 3D em botões (`box-shadow: 0 3px 0`) nem sombras coloridas difusas em cards estáticos.
- **NÃO** aninhar cards com borda e fundo diferente dentro de outros cards ("box-soup"); usar divisores hairline `1px` e espaço em branco.
- **NÃO** deixar formulários de edição esporádica abertos permanentemente competindo com a leitura principal.
- **NÃO** empilhar mais de 2 badges coloridos na mesma linha de título de jogo.
- **NÃO** usar valores de espaçamento fora da escala de `4px/8px` (evitar `7px`, `9px`, `11px`, `13.5px`, `15.5px`).
- **NÃO** escrever microcopy entusiasmado com `!` ou frases que explicam o óbvio (*"Clique aqui para ver..."*).
- **NÃO** misturar valores convertidos (`≈ R$`) sem o símbolo `≈` com preços fixos em reais (`R$`).
- **NÃO** duplicar controles de câmbio em múltiplos popovers independentes.
