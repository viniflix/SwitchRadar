// ==UserScript==
// @name         SwitchRadar — Captura de preço da Amazon JP
// @namespace    https://viniflix.github.io/SwitchRadar/
// @version      1.0.0
// @description  Lê o preço do código online na página da Amazon JP que você está vendo e envia para o SwitchRadar com 1 clique.
// @match        https://www.amazon.co.jp/dp/*
// @match        https://www.amazon.co.jp/*/dp/*
// @match        https://www.amazon.co.jp/gp/product/*
// @run-at       document-idle
// @grant        none
// ==/UserScript==

(function () {
  'use strict';

  // Endereço do SwitchRadar (troque por http://localhost:8765/ se estiver testando localmente)
  const SWITCHRADAR_URL = 'https://viniflix.github.io/SwitchRadar/';

  function getAsin() {
    const m = location.pathname.match(/\/(?:dp|gp\/product)\/([A-Z0-9]{10})/i);
    return m ? m[1].toUpperCase() : null;
  }

  function parsePrice(text) {
    if (!text) return null;
    const n = Number(String(text).replace(/[^\d]/g, ''));
    return n > 0 ? n : null;
  }

  function readPrice() {
    const selectors = [
      '#corePriceDisplay_desktop_feature_div .priceToPay .a-offscreen',
      '#corePrice_feature_div .a-price .a-offscreen',
      '#apex_desktop .a-price .a-offscreen',
      '#priceblock_ourprice',
      '#price_inside_buybox',
      '.a-price .a-offscreen',
    ];
    for (const sel of selectors) {
      const el = document.querySelector(sel);
      const p = parsePrice(el && (el.textContent || el.innerText));
      if (p) return p;
    }
    return null;
  }

  function readTitle() {
    const el = document.querySelector('#productTitle');
    return el ? el.textContent.trim() : document.title;
  }

  function buildPayload() {
    const asin = getAsin();
    const price = readPrice();
    const title = readTitle();
    const isCode = /オンラインコード|ダウンロード版|Online Code|ダウンロード/i.test(title + ' ' + document.body.innerText.slice(0, 4000));
    return { asin, price, title, isCode, ts: Date.now() };
  }

  function sendToSwitchRadar() {
    const payload = buildPayload();
    if (!payload.asin || !payload.price) {
      alert('SwitchRadar: não consegui ler o preço desta página. Confirme que é a página de um código online e tente de novo.');
      return;
    }
    const encoded = btoa(unescape(encodeURIComponent(JSON.stringify(payload))));
    window.open(SWITCHRADAR_URL + '#capture=' + encoded, '_blank');
  }

  function injectButton() {
    if (document.getElementById('switchradar-capture-btn') || !getAsin()) return;
    const btn = document.createElement('button');
    btn.id = 'switchradar-capture-btn';
    btn.type = 'button';
    btn.textContent = 'Enviar preço ao SwitchRadar';
    btn.style.cssText = [
      'position:fixed', 'right:16px', 'bottom:16px', 'z-index:2147483647',
      'padding:10px 14px', 'border-radius:8px', 'border:1px solid rgba(0,0,0,.25)',
      'background:#F78018', 'color:#0B0C0F', 'font:600 13px/1 Inter,system-ui,sans-serif',
      'cursor:pointer', 'box-shadow:0 6px 18px rgba(0,0,0,.25)',
    ].join(';');
    btn.addEventListener('click', sendToSwitchRadar);
    document.body.appendChild(btn);
  }

  injectButton();
})();
