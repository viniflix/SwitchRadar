# SwitchRadar — Comparador Inteligente Switch 2 & 1 (Japão × Brasil)

Aplicação web estática focada em encontrar o melhor preço para jogos digitais (**Código Online / eShop**) de **Nintendo Switch 2** e **Nintendo Switch**, comparando **Amazon Japão**, **eShop Japão**, **eShop Brasil**, **Menor Histórico de Promoções no Brasil**, **Nuuvem** e **Eneba** com conversão automática usando a cotação **PTAX oficial do Banco Central** + taxas configuráveis do seu **cartão internacional** (BB, PicPay, Nubank, Inter, Itaú, Bradesco, Santander, Spread Zero, Wise/Nomad ou taxas personalizadas).

🌐 **Acesse online:** [https://viniflix.github.io/SwitchRadar/](https://viniflix.github.io/SwitchRadar/)

---

## Principais Recursos

- **Catálogo curado com 196 jogos digitais** (100% com capas oficiais): exclusivos Nintendo de Switch 2 e Switch 1, grandes third-parties AAA e indies, além de **DLCs e Upgrade Passes** aninhados dentro de cada jogo base.
- **Rastreador automático a cada 12 horas (APIs oficiais da Nintendo):** consulta `api.ec.nintendo.com/v1/price` (Brasil e Japão) e a PTAX do Banco Central, detectando promoções ativas ao vivo (`🇧🇷 Promo BR` e `🇯🇵 Promo JP`), data de término e acumulando histórico real de preços em `data/live-prices.json` e `data/live-prices.js`.
- **Veredito inteligente de compra:** compara o valor final em reais no Japão (já com Spread + IOF do seu cartão) contra o preço atual da eShop Brasil e o menor histórico promocional no Brasil (`Comprar no JP`, `Esperar Promo BR` ou `Melhor no Brasil`).
- **Motor Duplo de Câmbio ao vivo (`≈ R$`):** combina **PTAX USD/JPY oficial do Banco Central** + **Câmbio Comercial ao vivo (AwesomeAPI / OpenER)** com **11 perfis de pagamento** (BB, Nubank, PicPay Card, Inter, Bradesco, Itaú, Santander, Spread Zero, Wise JPY, Revolut JPY, PicPay Global, Nomad/Inter Global/ARQ), seletor de **bandeira (Mastercard/Visa/Elo)** para dupla conversão `JPY → USD → BRL`, IOF unificado em `3,50%` (Decreto 12.499/2025) e mini-comparativo **Economia por Forma de Pagamento + alerta anti-DCC** na página de cada jogo.
- **Calculadora de Câmbio PTAX acoplada:** widget flutuante no canto inferior direito + botão rápido na barra superior com busca diária ao vivo para **6 moedas** (`JPY`, `USD`, `EUR`, `GBP`, `CAD`, `ARS`) e atalho de 1 clique para preencher o preço do jogo aberto.
- **Gráfico multi-plataforma + Controle pessoal:** histórico visual comparando Japão × ciclos promocionais da eShop Brasil, marcação de **Já Comprado** (incluindo DLCs), **Wishlist**, **Comparador lado a lado (até 3 jogos)**, notas pessoais e **Exportar / Importar Backup JSON**.

---

## Como funciona a atualização automática (12h)

O workflow [.github/workflows/update-prices.yml](.github/workflows/update-prices.yml) executa automaticamente pelo **GitHub Actions** a cada **12 horas** (`08:00` e `20:00` UTC — ou manualmente via *Actions → Run workflow*):

1. Roda `node scripts/update-prices.mjs` (Node.js 20+, zero dependências externas).
2. Busca preços regulares e promoções ativas na API oficial da Nintendo para Brasil (`BR`) e Japão (`JP`) em lotes de 50 NSUIDs.
3. Registra o snapshot da PTAX JPY no Banco Central e grava `data/live-prices.json` e `data/live-prices.js`.
4. Faz commit e push automático se houver alteração de preço, atualizando o GitHub Pages sem intervenção manual.

### Rodar localmente

```bash
# Atualizar preços ao vivo agora (APIs oficiais da Nintendo + BCB)
npm run update-prices

# Abrir localmente em http://localhost:8765
npm run serve
```

No Windows, você também pode dar duplo clique em `scripts/atualizar-precos.bat`.
