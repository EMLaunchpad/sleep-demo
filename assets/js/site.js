/* 2-Sleep voorbeeldshop · kern-JS (bouwer 1).
   window.TS is de gedeelde laag waar de andere scripts (mand.js, zoeken.js, slaapwijzer.js, ... van bouwer 2) op inhaken.
   Geen externe bibliotheken; alles werkt via file://, localhost en een subpad. Enige fetch: de live gegevens uit Shopify
   (TS.shopify en assets/js/shopify-live.js), alleen als LIVE_ACTIEF aan staat; anders gaat er niets naar buiten. */
(function () {
  'use strict';
  var TS = window.TS = window.TS || {};
  var doc = document;
  var body = doc.body;
  var ROOT = body.getAttribute('data-root') || '';
  TS.root = ROOT;
  /* Interne links (12/12/2026). Live (DOEL = "live" in _bron/inhoud.py, body data-links="schoon") zonder .html, zoals
     Cloudflare ze serveert: collectie/boxsprings, blog/, en "./" voor de startpagina. Op de preview en via file:// met
     .html. TS.url(rel) geeft de link vanaf de root (ROOT ervoor); gebruik hem voor elke interne link in JS. */
  var SCHOON = body.getAttribute('data-links') === 'schoon';
  TS.url = function (rel) {
    var u = ROOT + String(rel || '');
    if (!SCHOON) return u;
    var m = /^([^?#]*)(.*)$/.exec(u), pad = m[1];
    if (/(^|\/)index\.html$/.test(pad)) pad = pad.slice(0, -10);
    else if (/\.html$/.test(pad)) pad = pad.slice(0, -5);
    return (pad || './') + m[2];
  };
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  TS.reduce = reduce;

  /* ---------------------------------------------------------------- hulpjes */
  function $(s, c) { return (c || doc).querySelector(s); }
  function $$(s, c) { return Array.prototype.slice.call((c || doc).querySelectorAll(s)); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  TS.$ = $; TS.$$ = $$; TS.esc = esc;

  TS.emit = function (naam, detail, cancelable) {
    var ev = new CustomEvent('ts:' + naam, { detail: detail, cancelable: !!cancelable });
    doc.dispatchEvent(ev);
    return ev;
  };
  TS.on = function (naam, fn) { doc.addEventListener('ts:' + naam, fn); };

  /* Een lijst opnieuw tekenen (live gegevens, een product minder) zonder dat wie met het toetsenbord bladert zijn plaats kwijt
     is: de focus gaat terug naar dezelfde link of knop. Is die weg, dan naar wat er nu op die plek staat. */
  TS.metFocus = function (vak, teken) {
    function alle() { return $$('a, button, [tabindex]', vak); }
    function wie(el) { return [el.classList[0], el.tabIndex, el.getAttribute('href'), JSON.stringify(el.dataset)].join(); }
    var a = doc.activeElement, i = alle().indexOf(a), w = i > -1 && wie(a);
    teken();
    if (!w || vak.contains(a)) return;
    var l = alle(), doel = l.filter(function (el) { return wie(el) === w; })[0] || l[Math.min(i, l.length - 1)];
    if (doel) doel.focus({ preventScroll: true });
  };

  /* Dubbelklik op "In winkelmand" of "Verwijder" telt als één klik. Zo'n knop roept TS.eenKlik() aan; een tweede klik op
     dezelfde plek binnen een halve seconde doet dan niets. Anders gaat er een tweede stuk in de mand, of verdwijnt ook
     de regel die intussen onder de muis schoof. Voor SCHUIFT gebeurt dat vanzelf: die knoppen openen, sluiten of verwijderen
     iets, dus de tweede tik zou treffen wat er dan ligt. Een nieuwe knop van die soort hoort daar ook in. */
  var SCHUIFT = '[data-cookie] button, [data-cookie-instellingen], [data-gsm-open], [data-gsm-sluit], [data-gsm-naar], [data-gsm-terug], ' +
    '[data-open-cart], [data-lade-sluit], .lade-scrim, [data-open-search], [data-zoek-sluit], .zoek-scrim, [data-zp-meer], .scrim, ' +
    '[data-fpaneel-open], [data-fpaneel-sluit], [data-pop], [data-chip], [data-f="wis"], [data-wis-alles], [data-meer], ' +
    '[data-zoom], [data-lichtbak], [data-lb-sluit], [data-alle-kleuren], [data-bewaar], [data-bw-weg], ' +
    '[data-w-form] [type="submit"], [data-w-meer], [data-w-opnieuw]';
  var klik = null, eenKlik = null;
  TS.eenKlik = function () { eenKlik = klik && { x: klik.clientX, y: klik.clientY, el: klik.target, t: Date.now() }; };
  window.addEventListener('click', function (e) {
    var k = eenKlik && Date.now() - eenKlik.t < 500 ? eenKlik : null;
    /* detail 0 = toetsenbord: geen plek, dan telt de knop */
    if (k && (e.detail ? Math.abs(e.clientX - k.x) < 25 && Math.abs(e.clientY - k.y) < 25 : e.target === k.el)) {
      e.preventDefault(); e.stopImmediatePropagation();
      return;
    }
    klik = e;
    if (e.detail && e.target.closest(SCHUIFT)) TS.eenKlik();
  }, true);

  /* Niets opnieuw tekenen terwijl de muisknop ingedrukt is: dan wordt de link of knop onder de muis vervangen en gaat de klik
     verloren. TS.naKlik(fn) doet fn meteen, of zodra de muisknop los is. */
  var muis = false, uitgesteld = [];
  TS.naKlik = function (fn) { if (muis) uitgesteld.push(fn); else fn(); };
  doc.addEventListener('mousedown', function (e) { muis = e.button === 0; }, true);
  ['mouseup', 'dragend'].forEach(function (naam) {
    doc.addEventListener(naam, function () {
      muis = false;
      setTimeout(function () { uitgesteld.splice(0).forEach(TS.naKlik); }, 0);   /* eerst de klik zelf */
    }, true);
  });

  /* geen hoofdkussen: niet in de slaapwijzer en zonder Testkussenprogramma (zelfde woorden als in bouw_paginas.py) */
  TS.GEEN_HOOFDKUSSEN = /kussensloop|kussenslopen|dekbedovertrek|sierkussen|zitkussen|zit support|reiskussen|beenkussen|bedrugsteun|lendenkussen|multi kussen/i;

  /* prijs zoals Intl nl-BE: € 11.869 of € 69,95 */
  TS.prijs = function (x) {
    if (x == null || isNaN(x)) return '';
    var r = Math.round(Number(x) * 100) / 100;
    var heel = Math.floor(r);
    var cent = Math.round((r - heel) * 100);
    var s = String(heel).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    if (cent) s += ',' + (cent < 10 ? '0' : '') + cent;
    return '€ ' + s;
  };

  /* live-regio voor schermlezers */
  TS.meld = function (tekst) {
    var l = $('[data-live]');
    if (!l) return;
    l.textContent = '';
    setTimeout(function () { l.textContent = tekst; }, 30);
  };

  /* ---------------------------------------------------------------- bewaren in de browser (alleen gemak) */
  TS.store = {
    get: function (k, def) {
      try { var v = window.localStorage.getItem(k); return v == null ? def : JSON.parse(v); } catch (e) { return def; }
    },
    set: function (k, v) {
      try { window.localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; }
    }
  };

  /* bewaard (verlanglijst): lijst van handles, sleutel 2s.bewaard */
  TS.bewaard = {
    list: function () { var l = TS.store.get('2s.bewaard', []); return Array.isArray(l) ? l : []; },
    has: function (h) { return TS.bewaard.list().indexOf(h) > -1; },
    /* antwoord: false als de browser niets mag bewaren */
    set: function (l) {
      var ok = TS.store.set('2s.bewaard', l);
      TS.emit('bewaard', { list: l });
      if (!ok) window.alert('Je browser kan niets bewaren. Sta cookies toe voor deze site.');
      return ok;
    },
    toggle: function (h) {
      var l = TS.bewaard.list(); var i = l.indexOf(h); var aan = i === -1;
      if (aan) l.unshift(h); else l.splice(i, 1);
      if (!TS.bewaard.set(l)) return !aan;
      TS.meld(aan ? 'Bewaard' : 'Niet meer bewaard');
      return aan;
    }
  };

  /* winkelmand: sleutel 2s.mand. Regel: {key, handle, variantId, name, brand, variant, price, qty, thumb, bg, isBed, gratisLev, uniek}
     uniek = showroommodel: daarvan is er één, dus geen keuze van het aantal.
     De lade en de kassa bouwt bouwer 2 bovenop deze functies (event ts:mand na elke wijziging). */
  TS.mand = {
    items: function () { var l = TS.store.get('2s.mand', []); return Array.isArray(l) ? l : []; },
    /* antwoord: false als de browser niets mag bewaren */
    save: function (l) { var ok = TS.store.set('2s.mand', l); if (!l.length) { TS.mand.zetNotitie(''); TS.mand.zetKassa([]); } TS.emit('mand', { items: l }); return ok; },
    /* notitie bij de bestelling (sleutel 2s.notitie), gaat mee in de kassalink */
    notitie: function () { return String(TS.store.get('2s.notitie', '') || ''); },
    zetNotitie: function (tekst) { TS.store.set('2s.notitie', tekst); },
    /* waarmee de klant naar de kassa van Shopify ging (sleutel 2s.kassa: {key: aantal, notitie}). Of hij daar ook bestelde, weet onze site
       niet: de winkelmand vraagt het als hij terugkomt (mand.js). naKassa() = wat daarvan nu nog in de mand ligt. */
    zetKassa: function (items) { var k = { notitie: TS.mand.notitie() }; items.forEach(function (x) { k[x.key] = x.qty || 1; }); TS.store.set('2s.kassa', k); },
    naKassa: function () { var k = TS.store.get('2s.kassa', {}); return TS.mand.items().filter(function (x) { return k[x.key]; }); },
    /* besteld: uit de mand, behalve wat er sindsdien bij kwam. Ook een notitie die hij sindsdien wijzigde, blijft: die hoort bij de rest. */
    besteld: function () {
      var k = TS.store.get('2s.kassa', {}), l = TS.mand.items();
      l.forEach(function (x) { x.qty = (x.qty || 1) - (k[x.key] || 0); });
      if (TS.mand.notitie() === k.notitie) TS.mand.zetNotitie('');
      TS.mand.zetKassa([]);
      TS.mand.save(l.filter(function (x) { return x.qty > 0; }));
    },
    /* antwoord: '' of, als niet alles in de mand kon, een zin voor de klant (die staat ook in de lade) */
    add: function (item) {
      TS.eenKlik();
      var l = TS.mand.items(), tel = (window.SITE || {}).phone;
      item.key = item.key || (item.handle + '|' + (item.variantId || ''));
      var bestaand = l.filter(function (x) { return x.key === item.key; })[0];
      var n = Math.max(1, parseInt(item.qty, 10) || 1) + (bestaand ? bestaand.qty : 0);
      if (bestaand) bestaand.uniek = item.uniek; else l.push(item);   /* de titel in Shopify kan intussen gewijzigd zijn */
      var max = item.uniek ? 1 : 99;
      (bestaand || item).qty = Math.min(max, n);
      var fout = !TS.mand.save(l) ? 'Je browser kan je winkelmand niet onthouden. Sta cookies toe voor deze site' + (tel ? ', of bel ons op ' + tel : '') + '.' :
        n <= max ? '' : item.uniek ? 'Dit showroommodel ligt al in je winkelmand. Je kunt er één bestellen.' : 'Er liggen nu 99 stuks in je winkelmand. Dat is het maximum.';
      TS.emit('toegevoegd', { item: bestaand || item, fout: fout });
      TS.meld(fout || 'Toegevoegd aan je winkelmand');
      return fout;
    },
    setQty: function (key, qty) {
      var l = TS.mand.items();
      l.forEach(function (x) { if (x.key === key) x.qty = Math.max(1, Math.min(99, qty)); });
      TS.mand.save(l);
    },
    remove: function (key) { TS.mand.save(TS.mand.items().filter(function (x) { return x.key !== key; })); },
    clear: function () { TS.mand.save([]); },
    count: function () { return TS.mand.items().reduce(function (s, x) { return s + (x.qty || 1); }, 0); },
    subtotal: function () { return TS.mand.items().reduce(function (s, x) { return s + (x.price || 0) * (x.qty || 1); }, 0); },
    heeftBed: function () { return TS.mand.items().some(function (x) { return x.isBed; }); }
  };

  /* recent bekeken: laatste 8 handles, sleutel 2s.recent */
  TS.recent = {
    list: function () { var l = TS.store.get('2s.recent', []); return Array.isArray(l) ? l : []; },
    add: function (h) {
      var l = TS.recent.list().filter(function (x) { return x !== h; });
      l.unshift(h); TS.store.set('2s.recent', l.slice(0, 8));
    }
  };

  /* catalogus pas laden als het nodig is (zoekpaneel, lade): voegt assets/js/data.js toe. Staat data.js al in de html
     (na site.js, mand.js en zoeken.js, zie scripts() in bouw.py), dan wachten we op die tag: één download. */
  var catLaden = null;
  TS.loadCatalog = function () {
    if (window.CATALOG) return Promise.resolve(window.CATALOG);
    if (catLaden) return catLaden;
    var tag = doc.querySelector('script[src*="assets/js/data.js"]');
    if (tag) {
      catLaden = new Promise(function (ok, nok) {
        tag.addEventListener('load', function () { window.CATALOG ? ok(window.CATALOG) : nok(); });
        tag.addEventListener('error', nok);
      });
      return catLaden;
    }
    catLaden = new Promise(function (ok, nok) {
      var s = doc.createElement('script');
      s.src = ROOT + 'assets/js/data.js?v=' + TS.shopify.versie;   /* zelfde adres als in de html: één keer downloaden */
      s.onload = function () { ok(window.CATALOG); };
      s.onerror = nok;
      doc.head.appendChild(s);
    });
    return catLaden;
  };
  TS.product = function (h) {
    if (!window.CATALOG) return null;
    if (!TS._idx) { TS._idx = {}; window.CATALOG.products.forEach(function (p) { TS._idx[p.handle] = p; }); }
    return TS._idx[h] || null;
  };
  TS.herIndex = function () { TS._idx = null; };
  /* een nieuw product uit Shopify (niet in de bouw) heeft geen eigen pagina: product/index.html?p=<handle in Shopify> */
  TS.productUrl = function (h) {
    var p = TS.product(h);
    if (p && p.shopifyHandle) return TS.url('product/index.html?p=' + encodeURIComponent(p.shopifyHandle));
    return TS.url('product/' + h + '.html');
  };
  /* beeldpad: eigen beelden relatief tegenover de root, beelden van Shopify (https://cdn.shopify.com/...) zoals ze zijn */
  TS.src = function (u) { return /^(https?:)?\/\//.test(String(u || '')) ? u : ROOT + u; };
  /* ander beeld in een bestaande img (megamenu, merktabs, merkindex): de srcset uit de bouw zou anders winnen van src */
  function wisselBeeld(im, src) { im.removeAttribute('srcset'); im.removeAttribute('sizes'); im.src = src; }

  /* ---------------------------------------------------------------- koppeling met Shopify (28/11/2026)
     Producten, prijzen, voorraad, kassa, betalingen en klantenaccounts blijven in Shopify; deze site is de voorkant.
     INSTELLINGEN (de enige plaats):
       WINKEL        domein van de Shopify-winkel, zonder https://. Komt uit de bouw (body data-winkel, WINKEL_PREVIEW en
                     WINKEL_LIVE in _bron/inhoud.py, volgt DOEL). Preview: 2-sleep.be; live bv. winkel.2-sleep.be of
                     <naam>.myshopify.com. Wijst het naar deze site zelf, dan gaan kassa en live gegevens uit.
       KASSA_ACTIEF  false = "Afrekenen" toont de voorbeeldkassa met de voorbeeldmelding.
                     true  = "Afrekenen" stuurt door naar de kassa van Shopify met de kassalink
                             https://<WINKEL>/cart/<variantId>:<aantal>,<variantId>:<aantal>
       LIVE_ACTIEF   true  = alles live uit Shopify (publiek, zonder token, CORS werkt): prijs, voorraad, titels,
                             beschrijvingen, foto's, varianten, nieuwe en verdwenen producten. De gebouwde html blijft de
                             basis (Google, zonder JavaScript); alleen wat sinds de bouw in Shopify veranderde, wordt
                             vervangen (vingerafdruk in assets/js/shopify-bronnen.js). Lukt Shopify niet: de bouw blijft staan.
                     false = de inhoud van de laatste bouw.
     Bronnen in Shopify:
       - de hele productlijst: https://<WINKEL>/products.json?limit=250&page=N (3 pagina's voor 569 producten,
         samen ongeveer 190 KB over de lijn), 10 minuten bewaard in de browser (localStorage 2s.feed.v1);
       - één product: https://<WINKEL>/products/<handle>.js (op een productpagina met hooguit 3 bronnen, zolang de
         lijst nog niet in de browser zit).
     Lokaal testen zonder deze regels te wijzigen (alleen op localhost, 127.0.0.1 of via file://):
       ?shopify=aan zet KASSA_ACTIEF en LIVE_ACTIEF aan voor dit tabblad, ?shopify=uit zet ze weer uit. */
  var SHOPIFY = { WINKEL: body.getAttribute('data-winkel') || '2-sleep.be', KASSA_ACTIEF: true, LIVE_ACTIEF: true };
  (function () {   /* vangnet: de winkel mag niet deze site zelf zijn (anders een kassa die op de 404 of een lus uitkomt) */
    var w = String(SHOPIFY.WINKEL).replace(/^https?:\/\//, '').replace(/\/.*$/, '').toLowerCase();
    var h = location.hostname.toLowerCase();
    if (w && (w === h || 'www.' + w === h || w === 'www.' + h)) {
      SHOPIFY.KASSA_ACTIEF = SHOPIFY.LIVE_ACTIEF = false;
      if (window.console) console.error('2-Sleep: WINKEL (' + w + ') is deze site zelf. Zet WINKEL_LIVE in _bron/inhoud.py op het domein van de Shopify-winkel en bouw opnieuw.');
    }
  })();

  (function () {
    var lokaal = location.protocol === 'file:' || /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
    var test = null;
    if (lokaal) {
      try {
        var m = /[?&]shopify=(aan|uit)\b/.exec(location.search);
        if (m) window.sessionStorage.setItem('2s.shopify.test', m[1]);
        test = window.sessionStorage.getItem('2s.shopify.test');
      } catch (e) { test = null; }
    }
    var aan = test === 'aan', uit = test === 'uit';
    var W = String(SHOPIFY.WINKEL).replace(/^https?:\/\//, '').replace(/\/+$/, '');
    var basis = 'https://' + W;
    var BEWAAR = 10 * 60 * 1000;   /* live gegevens 10 minuten bewaren in de browser */
    var FEED = '2s.feed.v1';
    /* nog niet verlopen? Een tijdstip in de toekomst (de klok van het toestel stond vooruit) telt als verlopen */
    function geldig(t) { var oud = Date.now() - t; return oud >= 0 && oud < BEWAAR; }
    var PAUZE = 3 * 60 * 1000, DRUK = '2s.druk';   /* zoveel rust krijgt de winkel als ze twee keer na elkaar weigert */
    var VERSIE_LIVE = '20261212g'; /* versie van shopify-bronnen.js en shopify-live.js (die laden we zelf) */

    var S = TS.shopify = {
      winkel: W,
      kassa: !uit && (!!SHOPIFY.KASSA_ACTIEF || aan),
      live: !uit && (!!SHOPIFY.LIVE_ACTIEF || aan) && !!window.fetch,
      test: aan
    };

    /* kassalink: dezelfde variant twee keer telt samen; regels zonder variantId gaan niet mee.
       De notitie van de klant gaat mee als ?note= (Shopify zet ze bij de bestelling onder Notes). */
    S.kassaLink = function (items) {
      var som = {}, volgorde = [];
      (items || []).forEach(function (x) {
        var id = String(x.variantId || '').replace(/\D/g, '');
        if (!id) return;
        if (!(id in som)) { som[id] = 0; volgorde.push(id); }
        som[id] += Math.max(1, parseInt(x.qty, 10) || 1);
      });
      if (!volgorde.length) return null;
      var notitie = TS.mand.notitie().trim();
      return basis + '/cart/' + volgorde.map(function (id) { return id + ':' + Math.min(99, som[id]); }).join(',') +
        (notitie ? '?' + String(new URLSearchParams({ note: notitie })).replace(/\+/g, '%20') : '');
    };

    /* ---- vingerafdruk (zelfde berekening als _bron/scripts/shopify-bronnen.mjs) */
    function fnv(s) {
      var h = 0x811c9dc5;
      s = String(s == null ? '' : s);
      for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
      return h.toString(36);
    }
    function kaal(u) { return String(u || '').replace(/^(https?:)?\/\//, '').replace(/\?.*$/, ''); }
    function leeg(x) { return x == null ? '' : String(x); }
    S.kaal = kaal;
    /* x = product in onze compacte vorm (zie compact()) -> "titel.beschr.beelden.varianten" */
    S.vinger = function (x) {
      return [fnv(x.t), fnv(x.b), fnv(x.im.map(function (i) { return kaal(i[1]); }).join('|')),
        fnv(x.on.join('|') + '#' + x.vs.map(function (v) { return v[0] + ':' + v[1].map(leeg).join('/'); }).join('|'))].join('.');
    };

    /* 2-Sleep zet "VERKOCHT!" in de titel van een verkocht model en laat de voorraad soms staan */
    S.verkocht = function (titel) { return /verk+ocht/i.test(titel || ''); };

    /* ---- compacte vorm van een Shopify-product, uit products.json of uit /products/<handle>.js
       beschikbaar = te koop op onze site: op voorraad in Shopify, met een prijs, en niet "VERKOCHT" in de titel
       {h, t, b, vd, pt, tg, pa, on: [optienamen], vs: [[id, [o1, o2, o3], prijs, oudePrijs|null, beschikbaar 0/1, beeldIndex|-1]],
        im: [[id, src, breedte, hoogte]]} */
    function geld(x, cent) {
      if (x == null || x === '') return null;
      var n = cent ? Number(x) / 100 : parseFloat(x);
      return isNaN(n) ? null : Math.round(n * 100) / 100;
    }
    function beeldIndex(im, src) {
      if (!src) return -1;
      var k = kaal(src);
      for (var i = 0; i < im.length; i++) if (kaal(im[i][1]) === k) return i;
      return -1;
    }
    function compact(p, isJs) {
      var im;
      if (isJs) {
        var media = (p.media || []).filter(function (m) { return m.media_type === 'image'; });
        im = (p.images || []).map(function (src, i) {
          var md = media[i] || {};
          return [md.id || 0, /^\/\//.test(src) ? 'https:' + src : src, md.width || 0, md.height || 0];
        });
      } else {
        im = (p.images || []).map(function (i) { return [i.id, i.src, i.width || 0, i.height || 0]; });
      }
      return {
        h: p.handle, t: p.title || '', b: (isJs ? p.description : p.body_html) || '', vd: p.vendor || '',
        pt: (isJs ? p.type : p.product_type) || '', tg: Array.isArray(p.tags) ? p.tags : String(p.tags || '').split(/\s*,\s*/).filter(Boolean),
        pa: p.published_at || p.created_at || '',
        on: (p.options || []).map(function (o) { return o.name; }),
        vs: (p.variants || []).map(function (v) {
          var c = geld(v.compare_at_price, isJs), pr = geld(v.price, isJs);
          return [v.id, [v.option1, v.option2, v.option3], pr, c && pr != null && c > pr ? c : null, v.available && pr > 0 && !S.verkocht(p.title) ? 1 : 0,
            beeldIndex(im, v.featured_image && v.featured_image.src)];
        }),
        im: im
      };
    }
    S.compact = compact;

    function wacht(ms) { return new Promise(function (ok) { setTimeout(ok, ms); }); }
    /* antwoord: {ok, status, j: de gegevens}. De tijdslimiet geldt tot het hele antwoord binnen is, niet enkel het begin.
       Vindt de winkel het te druk (429) of is er een storing, dan vragen we het na even wachten nog één keer. Een geweigerd
       verzoek komt soms binnen als netwerkfout, zonder status (0). Lukt het weer niet, dan vraagt deze bezoeker PAUZE lang
       niets meer (pauze()). Enkel als het al te lang duurde, proberen we niet opnieuw. */
    function haal(url, ms) {
      function geweigerd(r) { return !r.status || r.status === 429 || r.status >= 500; }
      return haalEens(url, ms).then(function (r) {
        return !geweigerd(r) ? r : wacht(1500).then(function () { return haalEens(url, ms); }).then(function (r2) {
          if (geweigerd(r2)) TS.store.set(DRUK, Date.now());
          return r2;
        });
      });
    }
    function pauze() { return Math.abs(Date.now() - TS.store.get(DRUK, 0)) < PAUZE; }
    function haalEens(url, ms) {
      var ctl = window.AbortController ? new AbortController() : null;
      return new Promise(function (ok, nok) {
        var klok = setTimeout(function () { nok(new Error('te traag')); if (ctl) ctl.abort(); }, ms);
        fetch(url, { credentials: 'omit', signal: ctl ? ctl.signal : undefined })
          .then(function (r) { return r.ok ? r.json().then(function (j) { return { ok: true, status: r.status, j: j }; }) : { ok: false, status: r.status }; })
          .catch(function () { return { ok: false, status: 0 }; })
          .then(function (x) { clearTimeout(klok); ok(x); });
      });
    }

    /* ---- de hele productlijst (alle pagina's). Mislukt één pagina, dan telt de hele lijst als mislukt:
       een halve lijst zou producten ten onrechte als "verdwenen" tonen. */
    var feedLaden = null, feedNu = null;
    function feedUitOpslag() {
      if (feedNu && geldig(feedNu.t)) return feedNu;
      try {
        var x = JSON.parse(window.localStorage.getItem(FEED) || 'null');
        if (x && x.w === W && x.l && geldig(x.t)) return maakIdx(x);
      } catch (e) { /* geen opslag */ }
      return null;
    }
    function maakIdx(d) {
      if (d.idx) return d;
      d.idx = {};
      d.l.forEach(function (p) { d.idx[p.h] = p; });
      return (feedNu = d);
    }
    /* Kreeg een product in Shopify een nieuw adres (handle), dan herkennen we het aan zijn varianten: voor onze site houdt het
       zijn oude adres (verhuisd = true). */
    function oudeAdressen(l) {
      var basis = (window.SHOPIFY_BASIS || {}).h || {}, er = {}, weg = {};
      l.forEach(function (x) { er[x.h] = 1; });
      Object.keys(basis).forEach(function (h) { if (!er[h]) weg[basis[h].split('.')[3]] = h; });
      l.forEach(function (x) {
        var oud = !basis[x.h] && weg[S.vinger(x).split('.')[3]];
        if (oud) { x.h = oud; x.verhuisd = true; }
      });
    }
    function haalPagina(n) {
      return haal(basis + '/products.json?limit=250&page=' + n, 12000).then(function (r) {
        if (!r.ok) throw new Error('status ' + r.status);
        return r.j.products.map(function (p) { return compact(p, false); });
      });
    }
    function haalAllePaginas() {
      var paginas = [];
      function verder(van) {
        return Promise.all([van, van + 1, van + 2].map(function (n) { return haalPagina(n); })).then(function (res) {
          paginas = paginas.concat(res);
          if (res[2].length === 250 && van < 13) return verder(van + 3);
          return paginas;
        });
      }
      return verder(1);
    }
    /* Een lege of duidelijk te korte lijst is geen lijst: dan blijft de gebouwde site staan. Dat is zo als er een bijna lege
       pagina staat vóór een pagina met producten, als de lijst stopt op een volle pagina en korter is dan bij de bouw (het
       einde ontbreekt), of als er minder dan de helft van de producten van de bouw in staat. */
    function onvolledig(paginas, n) {
      var bouw = Object.keys((window.SHOPIFY_BASIS || {}).h || {}).length;
      return !n || n < bouw / 2 || (n < bouw && n % 250 === 0) ||
        paginas.some(function (r, i) { return r.length < 200 && paginas[i + 1] && paginas[i + 1].length; });
    }
    S.feedVers = function () { return !!feedUitOpslag(); };
    /* Promise met {t, l: [compact], idx: {handle: compact}} of null. vers = niet de bewaarde lijst, altijd aan de winkel vragen. */
    S.feed = function (vers) {
      if (!S.live) return Promise.resolve(null);
      var c = !vers && feedUitOpslag();
      if (c) return Promise.resolve(c);
      if (feedLaden) return feedLaden;
      if (!vers && pauze()) return Promise.resolve(null);
      feedLaden = Promise.all([haalAllePaginas(), S.laadBronnen()]).then(function (res) {
        var gezien = {}, uniek = [].concat.apply([], res[0]).filter(function (p) { if (gezien[p.h]) return false; gezien[p.h] = 1; return true; });
        if (onvolledig(res[0], uniek.length)) throw new Error('onvolledige lijst');
        oudeAdressen(uniek);
        var d = { w: W, t: Date.now(), l: uniek };
        try { window.localStorage.setItem(FEED, JSON.stringify(d)); } catch (e) { vergeetLijst(); /* vol of geblokkeerd: alleen in dit tabblad */ }
        feedLaden = null;
        return maakIdx(d);
      }).catch(function () { feedLaden = null; return feedUitOpslag(); });
      return feedLaden;
    };
    function vergeetLijst() { feedNu = null; try { window.localStorage.removeItem(FEED); } catch (e) { /* geen opslag */ } }

    /* ---- één Shopify-product: compact, {weg: true} (bestaat niet meer) of null (mislukt).
       Staat het niet in de productlijst, dan vragen we het apart. Bij een 404 beslist de lijst: staat het daar ook niet in (ook
       niet onder een nieuw adres), dan bestaat het echt niet meer. Lukt de lijst niet, dan weten we het niet (null).
       vers = altijd aan de winkel vragen, ook tijdens een pauze. */
    var losGeheugen = {}, bezig = 0, rij = [];
    /* hooguit 6 losse producten tegelijk (volle winkelmand): de rest wacht op zijn beurt */
    function haalProduct(h) {
      return new Promise(function (ok) { if (bezig < 6) { bezig++; ok(); } else rij.push(ok); })
        .then(function () { return haal(basis + '/products/' + encodeURIComponent(h) + '.js', 8000); })
        .finally(function () { if (rij.length) rij.shift()(); else bezig--; });
    }
    S.bron = function (h, vers) {
      var f = feedUitOpslag(), x = (f && f.idx[h]) || null, sleutel = '2s.live.' + h;
      /* Stond het product bij de bouw in de productlijst (SHOPIFY_BASIS) en kent een geldige, volledige lijst het nu niet meer
         (ook niet onder een nieuw adres, zie oudeAdressen), dan bestaat het niet meer. Geen apart verzoek: dat gaf alleen een
         404 in de console (functional-08). vers: alleen met een lijst van de laatste minuut. Een onbekend adres (product/index.html?p=)
         vragen we wel apart. */
      var bijBouw = ((window.SHOPIFY_BASIS || {}).h || {})[h];
      if (f && !x && bijBouw && (!vers || Date.now() - f.t < 60000)) return Promise.resolve({ weg: true });
      if (!vers) {
        if (x) return Promise.resolve(x);
        if (losGeheugen[h]) return losGeheugen[h];
        try {
          var oud = JSON.parse(window.sessionStorage.getItem(sleutel) || 'null');
          /* kent een nieuwere lijst het product niet meer, dan kijken we het opnieuw na */
          if (oud && oud.w === W && geldig(oud.t) && !(f && f.t > oud.t)) return (losGeheugen[h] = Promise.resolve(oud.d));
        } catch (e) { /* gewoon ophalen */ }
        if (pauze()) return Promise.resolve(null);
      }
      losGeheugen[h] = haalProduct(h)
        .then(function (r) {
          if (r.status === 404) return S.feed(vers).then(function (l) {
            if (!l) throw new Error('geen lijst');
            return l.idx[h] || { weg: true };
          });
          if (!r.ok || !r.j.variants.length) throw new Error('status ' + r.status);
          return compact(r.j, true);
        })
        .then(function (d) {
          try { window.sessionStorage.setItem(sleutel, JSON.stringify({ w: W, t: Date.now(), d: d })); } catch (e) { /* vol */ }
          return d;
        })
        .catch(function () { delete losGeheugen[h]; return x; });
      return losGeheugen[h];
    };

    /* ---- welke Shopify-producten horen bij een product van onze site (assets/js/shopify-bronnen.js) */
    var bronLaden = null;
    S.laadBronnen = function () {
      if (!bronLaden) {
        /* correcties.js: de verbeteringen van _bron/correcties.py voor teksten uit Shopify (shopify-live.js, corrBeschr());
           ontbreekt het, dan toont de live laag de tekst van Shopify zoals hij is */
        var laadJs = function (naam, klaar) {
          return klaar() ? Promise.resolve(true) : new Promise(function (ok) {
            var s = doc.createElement('script');
            s.src = ROOT + 'assets/js/' + naam + '?v=' + VERSIE_LIVE;
            s.onload = function () { ok(!!klaar()); };
            s.onerror = function () { ok(false); };
            doc.head.appendChild(s);
          });
        };
        bronLaden = Promise.all([laadJs('shopify-bronnen.js', function () { return window.SHOPIFY_BRONNEN; }),
          laadJs('correcties.js', function () { return window.CORRECTIES; })]).then(function (r) { return r[0]; });
      }
      return bronLaden;
    };
    S.bronnen = function (handle) {
      return S.laadBronnen().then(function (ok) {
        if (!ok) return [];
        var m = window.SHOPIFY_BRONNEN[handle];
        if (m) return m;
        /* een nieuw product uit Shopify (niet in de bouw): zijn handle in Shopify */
        var p = TS.product(handle);
        return p && p.shopifyHandle ? [p.shopifyHandle] : [];
      });
    };

    /* ---- de Shopify-producten van een product van onze site.
       Antwoord: {ok, mislukt, weg, varianten: {variantId: {p, c, a, bron}}, gekend: {bron: true}, prods: {bron: compact|null}}.
       Een variant die niet in "varianten" staat terwijl haar bron wel gekend is, bestaat niet meer in Shopify.
       weg = alle bronnen bestaan niet meer. Hooguit 3 bronnen en de lijst zit nog niet in de browser: één klein verzoek
       per bron; anders de hele lijst (3 verzoeken, ook goed voor de volgende pagina's). vers = niets uit de browser. */
    S.liveProduct = function (handle, alleen, vers) {
      if (!S.live) return Promise.resolve(null);
      return (alleen && alleen.length ? Promise.resolve(alleen) : S.bronnen(handle)).then(function (lijst) {
        if (!lijst.length) return null;
        var uit = { ok: 0, mislukt: 0, weg: false, varianten: {}, gekend: {}, prods: {} };
        function verwerk(h, d) {
          if (!d) { uit.mislukt++; return; }
          uit.ok++; uit.gekend[h] = true;
          if (d.weg) { uit.prods[h] = null; return; }
          uit.prods[h] = d;
          zetVarianten(uit, d, h);
        }
        var perStuk = lijst.length <= 3 || (!vers && S.feedVers());
        return (perStuk ? Promise.resolve(true) : S.feed(vers)).then(function (f) {
          return Promise.all(lijst.map(function (h) { return f ? S.bron(h, vers && perStuk) : null; }));
        }).then(function (res) {
          res.forEach(function (d, i) { verwerk(lijst[i], d); });
          uit.weg = !uit.mislukt && uit.ok > 0 && lijst.every(function (h) { return uit.prods[h] === null; });
          return uit;
        });
      });
    };

    /* een product dat niet meer op onze site staat: zijn varianten zoeken we in de hele productlijst (zelfde vorm als liveProduct) */
    function uitLijst(f) {
      var uit = f && { ok: 1, mislukt: 0, varianten: {}, gekend: {} };
      if (f) f.l.forEach(function (d) { zetVarianten(uit, d, d.h); });
      return uit;
    }
    function zetVarianten(uit, d, bron) { d.vs.forEach(function (v) { uit.varianten[v[0]] = { p: v[2], c: v[3], a: !!v[4], bron: bron }; }); }

    /* winkelmand nakijken: uitverkochte of verdwenen varianten gaan eruit, prijzen worden bijgewerkt.
       vers = met de stand van nu in plaats van de bewaarde gegevens (bij het afrekenen).
       Antwoord: {nagekeken: bool, wijzigingen: [{soort: 'uitverkocht'|'weg'|'prijs', item, oud, nieuw}]} */
    S.controleerMand = function (vers) {
      var items = TS.mand.items();
      if (!S.live || !items.length) return Promise.resolve({ nagekeken: false, wijzigingen: [] });
      var perHandle = {};
      items.forEach(function (x) { (perHandle[x.handle] = perHandle[x.handle] || []).push(x); });
      /* meer dan 6 producten: één keer de hele lijst (3 verzoeken) in plaats van elk product apart */
      var handles = Object.keys(perHandle), veel = handles.length > 6;
      return (veel ? S.feed(vers) : Promise.resolve()).then(function () {
        return Promise.all(handles.map(function (h) {
          var bron = perHandle[h].map(function (x) { return x.bron; });
          var alleBekend = bron.every(Boolean);
          return S.liveProduct(h, alleBekend ? bron.filter(function (b, i) { return bron.indexOf(b) === i; }) : null, vers && !veel)
            .then(function (live) { return live || S.feed(vers && !veel).then(uitLijst); });
        }));
      }).then(function (res) {
        var wijz = [], nagekeken = false, l = TS.mand.items();
        var weg = {};
        handles.forEach(function (h, i) {
          var live = res[i];
          if (!live || !live.ok) return;
          nagekeken = true;
          perHandle[h].forEach(function (x) {
            var v = live.varianten[x.variantId];
            if (!v) {
              /* alleen "weg" als de bron van deze variant echt opgehaald is */
              if (live.mislukt && !(x.bron && live.gekend[x.bron])) return;
              weg[x.key] = 1; wijz.push({ soort: 'weg', item: x });
              return;
            }
            if (!v.a) { weg[x.key] = 1; wijz.push({ soort: 'uitverkocht', item: x }); return; }
            if (Math.abs(v.p - x.price) > 0.004) {
              wijz.push({ soort: 'prijs', item: x, oud: x.price, nieuw: v.p });
              l.forEach(function (y) { if (y.key === x.key) y.price = v.p; });
            }
            l.forEach(function (y) { if (y.key === x.key && !y.bron) y.bron = v.bron; });
          });
        });
        if (nagekeken) TS.mand.save(l.filter(function (y) { return !weg[y.key]; }));
        if (vers && wijz.length) vergeetLijst();   /* de bewaarde lijst klopt niet meer */
        return { nagekeken: nagekeken, wijzigingen: wijz };
      }).catch(function () { return { nagekeken: false, wijzigingen: [] }; });
    };

    /* zin voor de klant per wijziging (zonder de naam van de winkelsoftware) */
    S.wijzigingTekst = function (w) {
      var naam = w.item.name + (w.item.variant ? ' (' + w.item.variant + ')' : '');
      if (w.soort === 'uitverkocht') return naam + ' is intussen uitverkocht en is uit je winkelmand gehaald.';
      if (w.soort === 'weg') return naam + ' is niet meer online te koop en is uit je winkelmand gehaald.';
      return 'De prijs van ' + naam + ' is nu ' + TS.prijs(w.nieuw) + ' (was ' + TS.prijs(w.oud) + ').';
    };

    /* ---- de live laag (assets/js/shopify-live.js): titels, beschrijvingen, foto's, varianten, nieuwe en verdwenen
       producten, lijsten, tellers. Pas laden als het nodig is; TS.live.klaar is een Promise. */
    var laagLaden = null;
    S.laadLaag = function () {
      if (!S.live) return Promise.resolve(null);
      if (!laagLaden) {
        laagLaden = new Promise(function (ok) {
          if (TS.live) return ok(TS.live);
          var s = doc.createElement('script');
          s.src = ROOT + 'assets/js/shopify-live.js?v=' + VERSIE_LIVE;
          s.onload = function () { ok(TS.live || null); };
          s.onerror = function () { ok(null); };
          doc.head.appendChild(s);
        });
      }
      return laagLaden;
    };
    S.versie = VERSIE_LIVE;
  })();

  /* iconen (zelfde als in bouw.py) */
  var IC = {
    hart: '<path d="M12 20.2s-7.6-4.6-7.6-10.2A4.2 4.2 0 0 1 12 7.4a4.2 4.2 0 0 1 7.6 2.6c0 5.6-7.6 10.2-7.6 10.2z"/>',
    sluiten: '<path d="M6 6l12 12M18 6L6 18"/>',
    pijl: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    'pijl-links': '<path d="M19 12H5M11 6l-6 6 6 6"/>',
    neer: '<path d="M6 9l6 6 6-6"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    min: '<path d="M5 12h14"/>',
    vergroten: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5M11 8.5v5M8.5 11h5"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>'
  };
  TS.icoon = function (n) {
    return '<svg class="ic" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' + (IC[n] || '') + '</svg>';
  };

  /* productkaart: zelfde opmaak als kaart() in _bron/bouw.py */
  TS.prijsHtml = function (p) {
    var hoofd = p.priceMin === p.priceMax ? TS.prijs(p.priceMin) : 'Vanaf ' + TS.prijs(p.priceMin);
    var oud = p.compareAt ? ' <s class="prijs__oud"><span class="vh">was </span>' + TS.prijs(p.compareAt) + '</s>' : '';
    return '<span class="prijs__nu">' + hoofd + '</span>' + oud;
  };
  TS.plaat = function (p, sizes) {
    var c = p.card;
    if (!c) return '<div class="plaat plaat--leeg"><span class="plaat__merk">' + esc(p.brand) + '</span><span class="plaat__naam">' + esc(p.nameShort) + '</span></div>';
    var cls = 'plaat plaat--' + (c.bg === 'white' ? 'wit' : 'foto') + (c.small ? ' plaat--klein' : '');
    var stijl = c.small ? ' style="--nw:' + c.nw + 'px;--nh:' + c.nh + 'px"' : '';
    /* -s (600), -l (900, c.mid) en het volle beeld: zelfde srcset als product_srcset() in bouw.py */
    var ss = c.lw && c.lw > c.w ? ' srcset="' + TS.src(c.thumb) + ' ' + c.w + 'w, ' + (c.mid ? TS.src(c.mid) + ' ' + c.mw + 'w, ' : '') +
      TS.src(c.src) + ' ' + c.lw + 'w" sizes="' + (sizes || '50vw') + '"' : '';
    var a = '<img class="plaat__a" src="' + TS.src(c.thumb) + '"' + ss + ' width="' + c.w + '" height="' + c.h + '" alt="" loading="lazy" decoding="async">';
    var b = '';
    if (p.hover) b = '<img class="plaat__b plaat__b--' + (p.hover.bg === 'white' ? 'wit' : 'foto') + '" src="' + TS.src(p.hover.thumb) + '" width="' + p.hover.w + '" height="' + p.hover.h + '" alt="" loading="lazy" decoding="async">';
    return '<div class="' + cls + '"' + stijl + '>' + a + b + '</div>';
  };
  TS.kaart = function (p, opts) {
    opts = opts || {};
    var stalen = '';
    if (p.colorCount > 1) {
      stalen = '<ul class="stalen" aria-label="' + p.colorCount + ' kleuren">' + (p.colors || []).slice(0, 5).map(function (c) {
        return '<li style="--staal:' + esc(c.hex) + '"></li>';
      }).join('') + (p.colorCount > 5 ? '<li class="stalen__meer">+' + (p.colorCount - 5) + '</li>' : '') + '</ul><p class="stalen__tekst">' + p.colorCount + ' kleuren</p>';
    }
    var aan = TS.bewaard.has(p.handle);
    return '<article class="kaart" data-h="' + p.handle + '"><a class="kaart__link" href="' + TS.productUrl(p.handle) + '">' +
      TS.plaat(p, opts.sizes) + (p.label ? '<span class="kaart__label">' + esc(p.label) + '</span>' : '') +
      '<h3 class="kaart__kop"><span class="kaart__merk">' + esc(p.brand) + '</span> <span class="kaart__naam">' + esc(p.name) + '</span></h3>' +
      '<p class="kaart__prijs prijs">' + TS.prijsHtml(p) + '</p>' + stalen + '</a>' +
      '<button class="hart" type="button" data-bewaar="' + p.handle + '" aria-pressed="' + aan + '" aria-label="Bewaar ' + esc(p.brand + ' ' + p.nameShort) + '">' + TS.icoon('hart') + '</button></article>';
  };

  /* ---------------------------------------------------------------- tellers en hartjes */
  function tellers() {
    /* een bewaard product dat intussen verdween, staat niet meer op de pagina Bewaard en telt dus niet mee
       (pas als we weten of de winkel antwoordt: een nieuw product staat alleen in de live lijst) */
    var klaar = window.CATALOG && doc.documentElement.hasAttribute('data-shopify-lijst');
    var nm = TS.mand.count(), nb = TS.bewaard.list().filter(function (h) { return !klaar || TS.product(h); }).length;
    $$('[data-count="mand"]').forEach(function (el) { el.textContent = nm ? '(' + nm + ')' : ''; });
    $$('[data-count="bewaard"]').forEach(function (el) { el.textContent = nb ? '(' + nb + ')' : ''; });
  }
  function hartjes() {
    var l = TS.bewaard.list();
    $$('[data-bewaar]').forEach(function (b) {
      var aan = l.indexOf(b.getAttribute('data-bewaar')) > -1;
      b.setAttribute('aria-pressed', aan ? 'true' : 'false');
      var t = b.querySelector('[data-bewaar-tekst]');
      if (t) t.textContent = aan ? 'Bewaard' : 'Bewaar';
    });
  }
  TS.hartjes = hartjes;
  TS.on('mand', tellers);
  TS.on('catalogus', tellers);
  TS.on('bewaard', function () { tellers(); hartjes(); });
  window.addEventListener('storage', function () { tellers(); hartjes(); });
  doc.addEventListener('click', function (e) {
    var b = e.target.closest('[data-bewaar]');
    if (!b) return;
    e.preventDefault();
    TS.bewaard.toggle(b.getAttribute('data-bewaar'));
    if (!reduce) { b.classList.remove('is-tik'); void b.offsetWidth; b.classList.add('is-tik'); }
  });
  /* zoeken en mand: bouwer 2 vangt ts:open-search / ts:open-cart op (preventDefault); anders volgt de link */
  doc.addEventListener('click', function (e) {
    var a = e.target.closest('[data-open-search],[data-open-cart]');
    if (!a) return;
    var ev = TS.emit(a.hasAttribute('data-open-search') ? 'open-search' : 'open-cart', { opener: a }, true);
    if (ev.defaultPrevented) e.preventDefault();
  });

  /* ---------------------------------------------------------------- openingsuren van vandaag */
  var DAGEN = ['maandag', 'dinsdag', 'woensdag', 'donderdag', 'vrijdag', 'zaterdag', 'zondag'];
  TS.vandaag = function (nu) {
    nu = nu || new Date();
    var d = (nu.getDay() + 6) % 7;
    var uren = (window.SITE && window.SITE.hours) || null;
    var open = function (i) { return i === 2 ? null : (i === 6 ? 'afspraak' : '10u00'); };
    if (uren) open = function (i) { return uren[i].open ? uren[i].open : (uren[i].note === 'op afspraak' ? 'afspraak' : null); };
    var o = open(d);
    var min = nu.getHours() * 60 + nu.getMinutes();
    if (o === 'afspraak') return 'Zondag: op afspraak';
    if (!o) return 'Vandaag gesloten';
    if (min < 18 * 60) return min < 10 * 60 ? 'Vandaag open van 10u00 tot 18u00' : 'Vandaag open tot 18u00';
    for (var k = 1; k < 7; k++) {
      var j = (d + k) % 7, oj = open(j);
      if (oj && oj !== 'afspraak') return 'Nu gesloten, ' + (k === 1 ? 'morgen' : DAGEN[j]) + ' open vanaf 10u00';
    }
    return 'Nu gesloten';
  };
  function uren() {
    var t = TS.vandaag();
    $$('[data-vandaag]').forEach(function (el) { el.textContent = t; });
    $$('[data-vandaag-lang]').forEach(function (el) { el.textContent = t + '.'; });
    var d = (new Date().getDay() + 6) % 7;
    $$('[data-uren] tr[data-dag="' + d + '"]').forEach(function (tr) { tr.classList.add('is-vandaag'); });
  }

  /* ---------------------------------------------------------------- kop: verbergen bij omlaag scrollen, megamenu */
  var kop = $('[data-kop]');
  function kopScroll() {
    if (!kop) return;
    var vorige = window.scrollY, tik = false;
    window.addEventListener('scroll', function () {
      if (tik) return; tik = true;
      requestAnimationFrame(function () {
        var y = window.scrollY;
        var open = kop.querySelector('.mega.is-open');
        if (!open) {
          if (y > vorige + 6 && y > 240) kop.classList.add('kop--weg');
          else if (y < vorige - 6 || y < 80) kop.classList.remove('kop--weg');
        }
        vorige = y; tik = false;
      });
    }, { passive: true });
    if (body.classList.contains('is-home')) {
      var rij = $('.hero__rij');
      if (rij && 'IntersectionObserver' in window) {
        new IntersectionObserver(function (es) {
          es.forEach(function (en) { kop.classList.toggle('kop--toon', !en.isIntersecting); });
        }, { threshold: 0 }).observe(rij);
      } else kop.classList.add('kop--toon');
    }
  }

  function megamenu() {
    if (!kop) return;
    var knoppen = $$('[data-mega]', kop);
    var open = null, timer = null, sluitTimer = null, viaMuis = false;   /* viaMuis: open omdat de muis erop staat, nog niet geklikt */
    var desktop = window.matchMedia('(min-width: 1024px)');
    function paneel(k) { return $('#mega-' + k); }
    function sluit(focus) {
      if (!open) return;
      var k = open, p = paneel(k), b = kop.querySelector('[data-mega="' + k + '"]');
      p.classList.remove('is-open'); p.inert = true;   /* tijdens het uitfaden kom je er met Tab niet meer in */
      b.setAttribute('aria-expanded', 'false');
      setTimeout(function () { if (!p.classList.contains('is-open')) p.hidden = true; }, 170);
      open = null;
      if (focus) b.focus();
    }
    function openen(k) {
      if (open === k) return;
      if (open) { var oud = paneel(open); oud.classList.remove('is-open'); oud.hidden = true; kop.querySelector('[data-mega="' + open + '"]').setAttribute('aria-expanded', 'false'); }
      var p = paneel(k);
      p.hidden = p.inert = false;
      requestAnimationFrame(function () { p.classList.add('is-open'); });
      kop.querySelector('[data-mega="' + k + '"]').setAttribute('aria-expanded', 'true');
      kop.classList.remove('kop--weg');
      open = k;
    }
    TS.sluitMega = sluit;
    /* zoals het gsm-menu: niet meer open na de terugknop (met een vinger sluit het niet vanzelf) */
    window.addEventListener('pagehide', function () { if (open) { var p = paneel(open); sluit(); p.hidden = true; } });
    knoppen.forEach(function (b) {
      var k = b.getAttribute('data-mega');
      b.addEventListener('click', function (e) {
        if (e.detail > 1) return;   /* dubbelklik = één klik */
        if (open === k && !viaMuis) sluit(); else openen(k);
        viaMuis = false;
      });
      b.addEventListener('mouseenter', function () {
        if (!desktop.matches) return;
        clearTimeout(timer); clearTimeout(sluitTimer);
        timer = setTimeout(function () { if (open !== k) { openen(k); viaMuis = true; } }, 120);
      });
      b.addEventListener('mouseleave', function () { clearTimeout(timer); });
      b.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowDown' && open === k) { e.preventDefault(); var a = paneel(k).querySelector('a'); if (a) a.focus(); }
      });
    });
    kop.addEventListener('mouseleave', function () { if (desktop.matches) sluitTimer = setTimeout(function () { sluit(); }, 220); });
    kop.addEventListener('mouseenter', function () { clearTimeout(sluitTimer); });
    doc.addEventListener('keydown', function (e) { if (e.key === 'Escape' && open) sluit(true); });
    doc.addEventListener('click', function (e) { if (open && !kop.contains(e.target)) sluit(); });
    /* het paneel staat bij zijn knop (zelfde li): ga je daar met Tab voorbij, dan sluit het */
    kop.addEventListener('focusout', function (e) { if (open && e.relatedTarget && !paneel(open).parentNode.contains(e.relatedTarget)) sluit(); });
    /* foto in het megamenu wisselt mee met de afdeling waarover je gaat */
    $$('[data-mega-foto]', kop).forEach(function (a) {
      function zet() {
        var p = a.closest('.mega'); var im = p && p.querySelector('.mega__img'); var zin = p && p.querySelector('.mega__foto .mega__zin');
        if (!im || im.getAttribute('src') === a.getAttribute('data-mega-foto')) return;
        im.style.opacity = '0';
        setTimeout(function () { wisselBeeld(im, a.getAttribute('data-mega-foto')); im.alt = ''; im.onload = function () { im.style.opacity = '1'; }; }, 120);
        if (zin) zin.textContent = a.getAttribute('data-mega-zin');
      }
      a.addEventListener('mouseenter', zet); a.addEventListener('focus', zet);
    });
  }

  /* ---------------------------------------------------------------- focusval voor modale lagen
     Elke laag (menu, filters, winkelmand, zoeken, lichtbak, melding) heeft zelf tabindex="-1": na een klik op tekst blijft
     de focus zo in de laag, en blijven Escape en Tab werken. */
  TS.focusVal = function (laag, e) {
    if (e.key !== 'Tab') return;
    var f = $$('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]', laag)
      .filter(function (x) { return x.getAttribute('tabindex') !== '-1' && (x.offsetParent !== null || x === doc.activeElement); });
    if (!f.length) return;
    var eerste = f[0], laatste = f[f.length - 1];
    if (f.indexOf(doc.activeElement) === -1) { e.preventDefault(); (e.shiftKey ? laatste : eerste).focus(); return; }
    if (e.shiftKey && doc.activeElement === eerste) { e.preventDefault(); laatste.focus(); }
    else if (!e.shiftKey && doc.activeElement === laatste) { e.preventDefault(); eerste.focus(); }
  };

  /* ---------------------------------------------------------------- gsm-menu */
  function gsmMenu() {
    var m = $('#gsm-menu'), opener = $('[data-gsm-open]');
    if (!m || !opener) return;
    function toonPaneel(k) {
      $$('[data-gsm-paneel]', m).forEach(function (p) { p.hidden = p.getAttribute('data-gsm-paneel') !== k; });
      $$('[data-gsm-naar]', m).forEach(function (b) { b.setAttribute('aria-expanded', b.getAttribute('data-gsm-naar') === k ? 'true' : 'false'); });
    }
    function open() {
      m.hidden = false; toonPaneel('1');
      requestAnimationFrame(function () { m.classList.add('is-open'); });
      body.classList.add('is-gsm-open');
      opener.setAttribute('aria-expanded', 'true');
      $('[data-gsm-sluit]', m).focus();
    }
    function sluit() {
      m.classList.remove('is-open');
      body.classList.remove('is-gsm-open');
      opener.setAttribute('aria-expanded', 'false');
      setTimeout(function () { if (!m.classList.contains('is-open')) m.hidden = true; }, reduce ? 0 : 300);
      opener.focus({ preventScroll: true });
    }
    /* de browser bewaart de pagina zoals ze was: sluit het menu bij het weggaan, anders staat het nog open na de terugknop */
    window.addEventListener('pagehide', function () { if (!m.hidden) { sluit(); m.hidden = true; } });
    opener.addEventListener('click', open);
    $('[data-gsm-sluit]', m).addEventListener('click', sluit);
    m.addEventListener('click', function (e) {
      var n = e.target.closest('[data-gsm-naar]');
      if (n) { var k = n.getAttribute('data-gsm-naar'); toonPaneel(k); var t = $('#gsm-' + k + ' [data-gsm-terug]'); if (t) t.focus(); return; }
      var t2 = e.target.closest('[data-gsm-terug]');
      if (t2) { var k2 = t2.closest('[data-gsm-paneel]').getAttribute('data-gsm-paneel'); toonPaneel('1'); var b = $('[data-gsm-naar="' + k2 + '"]', m); if (b) b.focus(); }
    });
    m.addEventListener('keydown', function (e) { if (e.key === 'Escape') sluit(); TS.focusVal(m, e); });
  }

  /* ---------------------------------------------------------------- home: wandel door de showroom
     De sectie is een paar schermen hoog en haar binnenkant kleeft; de gewone scroll van de pagina bepaalt hoe ver het
     spoor met foto's naar links schuift. Bij reduced motion of zonder JS toont de CSS de gewone versie (foto's onder
     elkaar) en doet dit niets. Foto's laden lazy: pas als de sectie in beeld schuift de eerste twee, daarna telkens de
     huidige plus twee vooruit (pakket 5-perf: vroeger kwamen alle 8 bij het openen mee en vertraagden ze de herofoto). */
  function wandel() {
    var s = $('[data-wandel]');
    if (!s || reduce) return;
    var plak = $('.wandel__plak', s), spoor = $('[data-wandel-spoor]', s), balk = $('[data-wandel-balk]', s);
    var beelden = $$('.wandel__beeld img', s);
    var n = beelden.length, breed = 0, tik = false, geladen = 0;
    if (!plak || !spoor || n < 2) return;
    function laad(tot) {
      for (; geladen <= Math.min(tot, n - 1); geladen++) beelden[geladen].loading = 'eager';
    }
    /* elke foto blijft even staan (rust), daarna schuift de volgende vloeiend binnen: de tekst is leesbaar terwijl
       ze stilstaat. Blijft gewoon de scroll volgen, zonder sprongen. */
    var RUST = 0.3;
    function glij(x) {
      var i = Math.floor(x), f = x - i;
      if (i >= n - 1) return n - 1;
      f = Math.min(1, Math.max(0, (f - RUST / 2) / (1 - RUST)));
      return i + f * f * (3 - 2 * f);
    }
    /* soepel (26/11): de scroll bepaalt het doel, de foto's glijden er met wat naloop naartoe. Zo wordt elke tik van
       een muiswiel of een schok van een touchpad een vloeiende beweging in plaats van een sprong. */
    var nu = null, vorige = 0, TAU = 140;
    function doel() {
      var r = s.getBoundingClientRect();
      var lengte = s.offsetHeight - plak.offsetHeight;
      var h = window.innerHeight;
      var p = lengte > 0 ? Math.min(1, Math.max(0, -r.top / lengte)) : 0;
      if (r.top < h * 0.5 && r.bottom > 0) laad(Math.ceil(glij(p * (n - 1))) + 2);   // in beeld: huidige foto en twee vooruit
      else if (r.top < h * 0.9 && r.bottom > 0) laad(1);                              // komt in beeld: de eerste twee
      return p;
    }
    function teken(p) {
      var pos = glij(p * (n - 1));
      spoor.style.transform = 'translate3d(' + (-pos * breed).toFixed(2) + 'px,0,0)';
      if (balk) balk.style.transform = 'scaleX(' + p.toFixed(4) + ')';
      /* het beeld schuift iets trager dan zijn dia: een lichte diepte, nooit verder dan de rand van de vergroting */
      for (var i = 0; i < n; i++) {
        var d = i - pos;
        if (d > -1.2 && d < 1.2) beelden[i].style.transform = 'translate3d(' + (-d * 4.5).toFixed(3) + '%,0,0) scale(1.1)';
      }
    }
    function zet(t) {
      var p = doel();
      var dt = vorige ? Math.min(64, t - vorige) : 16;
      vorige = t;
      if (nu === null || Math.abs(p - nu) > 0.5) nu = p; // eerste keer of grote sprong (anker, toets Home): meteen
      else nu += (p - nu) * (1 - Math.exp(-dt / TAU));
      if (Math.abs(p - nu) < 0.00005) nu = p;
      teken(nu);
      if (nu !== p) requestAnimationFrame(zet);
      else { tik = false; vorige = 0; }
    }
    function vraag() { if (!tik) { tik = true; vorige = 0; requestAnimationFrame(zet); } }
    function maat() { breed = plak.clientWidth; nu = doel(); teken(nu); }
    window.addEventListener('scroll', vraag, { passive: true });
    window.addEventListener('resize', maat);
    maat();
  }

  function merkTabs() {
    var tabs = $$('[data-merk-tab]');
    if (!tabs.length) return;
    var foto = $('[data-merk-foto] img');
    function kies(t, focus) {
      var s = t.getAttribute('data-merk-tab');
      tabs.forEach(function (x) { var aan = x === t; x.setAttribute('aria-selected', aan); x.tabIndex = aan ? 0 : -1; });
      $$('[data-merk-paneel]').forEach(function (p) { p.hidden = p.getAttribute('data-merk-paneel') !== s; });
      var p = $('[data-merk-paneel="' + s + '"]');
      if (foto && p) {
        foto.style.opacity = '0';
        setTimeout(function () { wisselBeeld(foto, p.getAttribute('data-foto')); foto.alt = p.getAttribute('data-foto-alt'); foto.onload = function () { foto.style.opacity = '1'; }; }, reduce ? 0 : 200);
      }
      if (focus) t.focus();
    }
    tabs.forEach(function (t, n) {
      t.addEventListener('click', function () { kies(t); });
      t.addEventListener('keydown', function (e) {
        var j = null;
        if (e.key === 'ArrowRight') j = (n + 1) % tabs.length;
        if (e.key === 'ArrowLeft') j = (n - 1 + tabs.length) % tabs.length;
        if (e.key === 'Home') j = 0;
        if (e.key === 'End') j = tabs.length - 1;
        if (j !== null) { e.preventDefault(); kies(tabs[j], true); }
      });
    });
  }

  function prijslijst() {
    var vel = $('.prijslijst__vel');
    if (!vel) return;
    var mini = doc.createElement('img');
    mini.className = 'pl__mini'; mini.alt = ''; mini.hidden = true; mini.decoding = 'async';
    vel.insertBefore(mini, vel.firstChild);
    $$('.pl__rij[data-mini]').forEach(function (r) {
      function toon() {
        mini.hidden = false; mini.src = r.getAttribute('data-mini');
        var y = r.getBoundingClientRect().top - vel.getBoundingClientRect().top + r.offsetHeight / 2 - 60;
        mini.style.top = y + 'px';
        requestAnimationFrame(function () { mini.classList.add('is-aan'); });
      }
      function weg() { mini.classList.remove('is-aan'); }
      r.addEventListener('mouseenter', toon); r.addEventListener('focus', toon);
      r.addEventListener('mouseleave', weg); r.addEventListener('blur', weg);
    });
  }

  function strook() {
    var s = $('[data-strook]');
    if (!s) return;
    /* pauzeknop (WCAG 2.2.2): de strook loopt eindeloos; met aanraken of het toetsenbord stop je hem hiermee */
    var knop = $('[data-strook-pauze]');
    if (knop) knop.addEventListener('click', function () {
      var stil = s.classList.toggle('is-gestopt');
      knop.textContent = stil ? "Speel de foto's af" : "Pauzeer de foto's";
    });
    if (!('IntersectionObserver' in window)) return;
    new IntersectionObserver(function (es) { es.forEach(function (en) { s.classList.toggle('is-pauze', !en.isIntersecting); }); }).observe(s);
    s.addEventListener('focusin', function () { s.classList.add('is-pauze'); });
  }

  /* ---------------------------------------------------------------- binnenkomst per sectie
     De html is meteen zichtbaar, ook als een script traag is of niet laadt. Alleen wat nu nog onder het scherm staat,
     wacht (is-straks) en komt binnen als je erheen scrolt. */
  function reveal() {
    var els = $$('[data-reveal]');
    if (!els.length) return;
    if (reduce || !('IntersectionObserver' in window)) { els.forEach(function (el) { el.classList.add('is-in'); }); return; }
    var perSectie = new Map();
    els.forEach(function (el) {
      var s = el.closest('section, header, main') || body;
      var n = perSectie.get(s) || 0;
      el.style.setProperty('--vertraging', Math.min(n, 4) * 70 + 'ms');
      perSectie.set(s, n + 1);
    });
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (en) { if (en.isIntersecting) { en.target.classList.replace('is-straks', 'is-in'); io.unobserve(en.target); } });
    }, { rootMargin: '0px 0px -12% 0px' });
    var onder = els.filter(function (el) { return el.getBoundingClientRect().top >= window.innerHeight; });
    els.forEach(function (el) {
      if (onder.indexOf(el) === -1) el.classList.add('is-in'); else { el.classList.add('is-straks'); io.observe(el); }
    });
  }

  /* ---------------------------------------------------------------- melding dat er niets verstuurd is (één component) */
  var TEKST = {
    bestelling: ['Online bestellen staat nog uit', 'Er is niets besteld, betaald of verstuurd.'],
    afspraak: ['Je aanvraag is niet verstuurd', 'Dit formulier is nog niet aangesloten.']
  };
  /* TS.voorbeeld(soort, {form (wordt daarna leeggemaakt), tekst (HTML), samenvatting (HTML), onClose}) */
  TS.voorbeeld = function (soort, opts) {
    opts = opts || {};
    TS.eenKlik();   /* een late dubbelklik treft anders de achtergrond en sluit de melding */
    var opener = doc.activeElement;
    var scrim = doc.createElement('div');
    scrim.className = 'scrim';
    var mand = soort === 'bestelling';
    scrim.innerHTML = '<div class="melding vel" role="dialog" aria-modal="true" aria-labelledby="melding-kop" tabindex="-1">' +
      '<img class="melding__mono" src="' + ROOT + 'assets/img/ui/monogram-2sleep.png" alt="" width="56" height="56">' +
      '<h2 id="melding-kop" tabindex="-1">' + TEKST[soort][0] + '</h2><p>' + (opts.tekst || TEKST[soort][1]) + '</p>' +
      (opts.samenvatting ? '<div class="melding__samenvatting">' + opts.samenvatting + '</div>' : '') +
      '<div class="melding__knoppen"><button type="button" class="knop knop--vol" data-terug>Terug naar de shop</button>' +
      (mand ? '<button type="button" class="tlink" data-leeg>Mand leegmaken</button>' : '') + '</div></div>';
    body.appendChild(scrim);
    body.style.overflow = 'hidden';
    requestAnimationFrame(function () { scrim.classList.add('is-open'); $('#melding-kop', scrim).focus(); });
    function sluit() {
      scrim.classList.remove('is-open');
      body.style.overflow = '';
      if (opts.form) opts.form.reset();
      setTimeout(function () { scrim.remove(); }, reduce ? 0 : 240);
      if (opts.onClose) opts.onClose();
      if (opener && opener.focus) opener.focus();
    }
    scrim.addEventListener('click', function (e) {
      if (e.target === scrim || e.target.closest('[data-terug]')) sluit();
      if (e.target.closest('[data-leeg]')) { TS.mand.clear(); sluit(); }
    });
    scrim.addEventListener('keydown', function (e) { if (e.key === 'Escape') sluit(); TS.focusVal(scrim, e); });
    return { sluit: sluit };
  };

  /* e-mailadres nakijken (afrekenen.js). Het contactformulier komt uit ons platform en valideert zelf. */
  TS.mailOk = function (w) { return /^[^\s@.,;:<>()"]+(\.[^\s@.,;:<>()"]+)*@([\p{L}\d-]+\.)+\p{L}{2,}$/u.test(w); };

  /* ---------------------------------------------------------------- lichtbak: TS.lichtbak([{src, alt}], start) */
  TS.lichtbak = function (items, start) {
    if (!items || !items.length) return;
    var opener = doc.activeElement;
    var i = start || 0;
    var lb = doc.createElement('div');
    lb.className = 'lichtbak';
    lb.tabIndex = -1; lb.setAttribute('role', 'dialog');lb.setAttribute('aria-modal', 'true'); lb.setAttribute('aria-label', 'Foto vergroot');
    lb.innerHTML = '<div class="lichtbak__kop"><p class="lichtbak__tel" aria-live="polite"></p><div class="lichtbak__knoppen">' +
      '<button type="button" data-lb-zoom>Vergroot</button><button type="button" data-lb-sluit aria-label="Sluiten">' + TS.icoon('sluiten') + '</button></div></div>' +
      '<div class="lichtbak__vlak" data-lb-vlak><img alt=""></div>' +
      (items.length > 1 ? '<div class="lichtbak__voet"><button type="button" data-lb-vorig aria-label="Vorige foto">' + TS.icoon('pijl-links') + '</button><button type="button" data-lb-volg aria-label="Volgende foto">' + TS.icoon('pijl') + '</button></div>' : '');
    body.appendChild(lb);
    body.style.overflow = 'hidden';
    var im = $('img', lb), vlak = $('[data-lb-vlak]', lb), zk = $('[data-lb-zoom]', lb);
    var px = 50, py = 50;   /* het punt van de foto (in %) van waaruit ze vergroot */
    function punt(x, y) {
      px = Math.max(0, Math.min(100, x)); py = Math.max(0, Math.min(100, y));
      im.style.transformOrigin = px + '% ' + py + '%';
    }
    function toon() {
      vlak.classList.remove('is-zoom'); zk.textContent = 'Vergroot'; punt(50, 50);
      im.src = items[i].src; im.alt = items[i].alt || '';
      $('.lichtbak__tel', lb).textContent = items.length > 1 ? (i + 1) + ' van ' + items.length : '';
    }
    function zoom() {
      var aan = !vlak.classList.contains('is-zoom');
      vlak.classList.toggle('is-zoom', aan); zk.textContent = aan ? 'Verklein' : 'Vergroot';
      if (!aan) punt(50, 50);
    }
    function sluit() {
      lb.remove(); body.style.overflow = '';
      if (!doc.contains(opener)) opener = $('[data-zoom][tabindex="0"]');   /* de galerij is intussen opnieuw gemaakt (live uit Shopify) */
      if (opener && opener.focus) opener.focus({ preventScroll: true });
    }
    toon();
    zk.addEventListener('click', zoom);
    function richt(e) {
      var r = im.getBoundingClientRect();
      punt(((e.clientX - r.left) / r.width) * 100, ((e.clientY - r.top) / r.height) * 100);
    }
    /* vergroot waar je klikt of tikt */
    im.addEventListener('click', function (e) { if (!vlak.classList.contains('is-zoom')) richt(e); zoom(); });
    /* vergroot: de muis wijst aan wat je ziet, een vinger verschuift de foto */
    var vinger = null;
    vlak.addEventListener('pointerdown', function (e) { if (e.isPrimary) vinger = e; });
    vlak.addEventListener('pointermove', function (e) {
      if (!vlak.classList.contains('is-zoom') || !e.isPrimary) return;
      if (e.pointerType === 'mouse') { richt(e); return; }
      if (vinger) punt(px - (e.clientX - vinger.clientX) / im.offsetWidth * 100, py - (e.clientY - vinger.clientY) / im.offsetHeight * 100);
      vinger = e;
    });
    $('[data-lb-sluit]', lb).addEventListener('click', sluit);
    var v = $('[data-lb-vorig]', lb), n = $('[data-lb-volg]', lb);
    if (v) v.addEventListener('click', function () { i = (i - 1 + items.length) % items.length; toon(); });
    if (n) n.addEventListener('click', function () { i = (i + 1) % items.length; toon(); });
    lb.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') sluit();
      if (e.key === 'ArrowLeft' && items.length > 1) { i = (i - 1 + items.length) % items.length; toon(); }
      if (e.key === 'ArrowRight' && items.length > 1) { i = (i + 1) % items.length; toon(); }
      TS.focusVal(lb, e);
    });
    $('[data-lb-sluit]', lb).focus();
  };
  function wanden() {
    $$('[data-wand]').forEach(function (w) {
      var knoppen = $$('[data-lichtbak]', w);
      var items = knoppen.map(function (b) { var im = b.querySelector('img'); return { src: b.getAttribute('data-groot'), alt: im ? im.alt : '' }; });
      knoppen.forEach(function (b, n) { b.addEventListener('click', function () { TS.lichtbak(items, n); }); });
    });
  }

  /* ---------------------------------------------------------------- Katsu-schuif */
  function schuif() {
    $$('[data-schuif]').forEach(function (s) {
      var greep = $('[data-greep]', s), pos = 50, slepen = false;
      function zet(p) {
        pos = Math.max(0, Math.min(100, p));
        s.style.setProperty('--pos', pos + '%');
        greep.setAttribute('aria-valuenow', Math.round(pos));
        greep.setAttribute('aria-valuetext', Math.round(pos) + '% voor, ' + Math.round(100 - pos) + '% na');
      }
      function uitX(x) { var r = s.getBoundingClientRect(); zet(((x - r.left) / r.width) * 100); }
      s.addEventListener('pointerdown', function (e) { slepen = true; s.setPointerCapture(e.pointerId); uitX(e.clientX); });
      s.addEventListener('pointermove', function (e) { if (slepen) uitX(e.clientX); });
      s.addEventListener('pointerup', function () { slepen = false; });
      s.addEventListener('pointercancel', function () { slepen = false; });
      greep.addEventListener('keydown', function (e) {
        var d = { ArrowLeft: -5, ArrowDown: -5, ArrowRight: 5, ArrowUp: 5, PageDown: -20, PageUp: 20 }[e.key];
        if (e.key === 'Home') { e.preventDefault(); zet(0); }
        else if (e.key === 'End') { e.preventDefault(); zet(100); }
        else if (d) { e.preventDefault(); zet(pos + d); }
      });
    });
  }

  /* ---------------------------------------------------------------- split stage: foto per hoofdstuk */
  function stage() {
    var vak = $('[data-stage-foto]');
    var hs = $$('[data-hoofdstuk]');
    if (!vak || !hs.length || !('IntersectionObserver' in window)) return;
    var huidig = vak.querySelector('.is-aan');
    function toon(src, alt) {
      if (huidig && huidig.getAttribute('src') === src) return;
      var l = $$('img', vak).filter(function (x) { return x.getAttribute('src') === src; })[0];
      if (!l) { l = doc.createElement('img'); l.className = 'stage__img'; l.src = src; l.alt = alt || ''; vak.appendChild(l); }
      var zet = function () { if (huidig) huidig.classList.remove('is-aan'); l.classList.add('is-aan'); huidig = l; };
      if (l.complete) zet(); else l.addEventListener('load', zet, { once: true });
    }
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (en) { if (en.isIntersecting) toon(en.target.getAttribute('data-foto'), en.target.getAttribute('data-foto-alt')); });
    }, { rootMargin: '-45% 0px -45% 0px' });
    hs.forEach(function (h) { io.observe(h); });
  }

  function merkIndex() {
    var l = $('[data-index]'); var im = $('.index__img');
    if (!l || !im) return;
    $$('[data-voorbeeld]', l).forEach(function (a) {
      function zet() {
        if (im.getAttribute('src') === a.getAttribute('data-voorbeeld')) return;
        im.style.opacity = '0';
        setTimeout(function () { wisselBeeld(im, a.getAttribute('data-voorbeeld')); im.onload = function () { im.style.opacity = '1'; }; }, 120);
      }
      a.addEventListener('mouseenter', zet); a.addEventListener('focus', zet);
    });
  }

  /* horizontale rijen met pijlen */
  TS.rijen = function (ctx) {
    $$('[data-rij]', ctx).forEach(function (r) {
      if (r._ts) return; r._ts = true;
      var sp = $('[data-rij-spoor]', r);
      var v = $('[data-rij-vorig]', r), n = $('[data-rij-volg]', r);
      function stap(d) { sp.scrollBy({ left: d * sp.clientWidth * 0.8, behavior: reduce ? 'auto' : 'smooth' }); }
      if (v) v.addEventListener('click', function () { stap(-1); });
      if (n) n.addEventListener('click', function () { stap(1); });
      /* met Tab naar een kaart die half naast het scherm staat: de rij schuift tot ze helemaal te zien is (WCAG 2.4.11).
         Zelf naar het begin van de kaart, anders klikt scroll-snap de rij terug naar de vorige kaart. */
      if (sp) sp.addEventListener('focusin', function (e) {
        var li = e.target.closest('li'); if (!li || li.parentNode !== sp) return;
        var a = li.getBoundingClientRect(), s = sp.getBoundingClientRect();
        if (a.left < s.left - 1 || a.right > s.right + 1) sp.scrollTo({ left: sp.scrollLeft + a.left - s.left, behavior: 'auto' });
      });
    });
  };

  /* ---------------------------------------------------------------- toestemming (cookiebanner)
     Sleutel 2s.toestemming = {v: 1, extern: true|false, datum: "JJJJ-MM-DD"}. Zolang er geen keuze is, laadt de site niets
     van andere diensten. "extern" = inhoud van andere diensten (kaart van Google Maps, later het formulier of een video).
     Noodzakelijk (mand, bewaard, recent, deze keuze) blijft altijd in de eigen browser.
     Oude sleutel 2s.toestemming.kaart ("ja", van 24/11) wordt één keer omgezet. */
  var TOEST = '2s.toestemming';
  TS.toestemming = {
    lees: function () {
      var t = TS.store.get(TOEST, null);
      if (!t) {
        try {
          if (localStorage.getItem(TOEST + '.kaart') === 'ja') {
            localStorage.removeItem(TOEST + '.kaart');
            t = { v: 1, extern: true, datum: new Date().toISOString().slice(0, 10) };
            TS.store.set(TOEST, t);
          }
        } catch (e) { /* opslag geblokkeerd */ }
      }
      return t && t.v === 1 ? t : null;
    },
    gekozen: function () { return !!TS.toestemming.lees(); },
    mag: function (soort) { var t = TS.toestemming.lees(); return !!(t && t[soort || 'extern']); },
    zet: function (keuze) {
      var t = { v: 1, extern: !!keuze.extern, datum: new Date().toISOString().slice(0, 10) };
      var ok = TS.store.set(TOEST, t);
      TS.emit('toestemming', t);
      return ok;
    }
  };

  /* externe inhoud: [data-extern] met data-extern-src en data-extern-titel. Laadt meteen als er toestemming is,
     anders pas na een klik op [data-extern-toon] (eenmalig, of "voortaan" met het vinkje [data-extern-onthoud]). */
  function extern() {
    $$('[data-extern]').forEach(function (v) {
      if (v._ts) return; v._ts = true;
      var leeg = v.innerHTML, intrek = null;
      function open(metIntrekken) {
        if (v.classList.contains('is-open')) return;
        var f = doc.createElement('iframe');
        f.src = v.getAttribute('data-extern-src');
        f.title = v.getAttribute('data-extern-titel') || '';
        f.loading = 'lazy';
        f.referrerPolicy = 'no-referrer-when-downgrade';
        var formulier = v.getAttribute('data-extern') === 'formulier';
        f.className = 'extern__frame' + (formulier ? ' extern__frame--formulier' : '');
        if (formulier) {   /* embed van ons platform: form_embed.js zet de hoogte van het iframe juist */
          var id = f.src.split('?')[0].split('/').pop();
          f.id = 'inline-' + id;
          f.setAttribute('data-layout', "{'id':'INLINE'}");
          f.setAttribute('data-trigger-type', 'alwaysShow');
          f.setAttribute('data-form-id', id);
          f.loading = 'eager';
        }
        v.innerHTML = '';
        v.appendChild(f);
        v.classList.add('is-open');
        if (formulier && !doc.querySelector('script[data-form-embed]')) {
          var sc = doc.createElement('script');
          sc.src = 'https://link.msgsndr.com/js/form_embed.js';
          sc.async = true;
          sc.setAttribute('data-form-embed', '');
          doc.body.appendChild(sc);
        }
        if (metIntrekken && !intrek) {
          intrek = doc.createElement('p'); intrek.className = 'extern__intrekken';
          var b = doc.createElement('button'); b.type = 'button'; b.className = 'tlink'; b.setAttribute('data-cookie-instellingen', '');
          b.textContent = 'Cookie-instellingen';
          intrek.appendChild(b);
          v.insertAdjacentElement('afterend', intrek);
        }
      }
      function dicht() {
        if (!v.classList.contains('is-open')) return;
        v.classList.remove('is-open');
        v.innerHTML = leeg;
        if (intrek) { intrek.remove(); intrek = null; }
      }
      v.addEventListener('click', function (e) {
        if (!e.target.closest('[data-extern-toon]')) return;
        var vink = $('[data-extern-onthoud]', v);
        if (vink && vink.checked) TS.toestemming.zet({ extern: true }); /* het event opent alle vakken */
        else open(false);
      });
      TS.on('toestemming', function (e) { if (e.detail.extern) open(true); else dicht(); });
      if (TS.toestemming.mag('extern')) open(true);
    });
  }

  /* cookiebanner: [data-cookie] vooraan in elke pagina. Verschijnt zolang er geen keuze is; elk element met
     [data-cookie-instellingen] opent hem opnieuw, met de keuzes open. Weigeren is even makkelijk als toestaan. */
  /* ---------------------------------------------------------------- vaste lagen en focus (WCAG 2.4.11)
     De cookiebanner en de koopbalk (gsm) staan vast in beeld. html krijgt hun echte hoogte als --onder (onderaan) of
     --boven (bovenaan: de cookiebanner op een staande tablet); scroll-padding in site.css houdt een element met focus
     daardoor vrij. Oproepen na elke wissel (cookiebanner hier, koopbalk in product.js).
     --onder-cookie = alleen de open cookiebanner onderaan: zoveel extra ruimte krijgen de voet (de laatste link, Cookie-
     instellingen, kan anders niet boven de banner scrollen) en de hero op gsm en tablet (de knoppen blijven vrij). */
  TS.vasteLagen = function () {
    var onder = 0, boven = 0, cookie = 0, H = window.innerHeight;
    $$('[data-cookie], .koopbalk.is-aan').forEach(function (el) {
      if (el.hidden || !el.offsetHeight) return;
      var r = el.getBoundingClientRect();
      if (r.top > H / 3) {
        onder = Math.max(onder, el.offsetHeight + 16);   /* offsetHeight: de schuifanimatie van de koopbalk telt niet */
        if (el.hasAttribute('data-cookie')) cookie = Math.max(0, H - Math.round(r.top));
      } else boven = Math.max(boven, Math.round(r.bottom) + 16);
    });
    var st = doc.documentElement.style;
    st.setProperty('--onder', onder + 'px');
    st.setProperty('--boven', boven + 'px');
    st.setProperty('--onder-cookie', cookie + 'px');
  };

  function cookiebanner() {
    var c = $('[data-cookie]');
    if (!c) return;
    var keuzes = $('[data-cookie-keuzes]', c), vink = $('[data-cookie-extern]', c);
    var bewaar = $('[data-cookie-bewaar]', c), kies = $('[data-cookie-kies]', c);
    var terug = null;
    if ('ResizeObserver' in window) new ResizeObserver(function () { TS.vasteLagen(); }).observe(c);
    window.addEventListener('resize', TS.vasteLagen);
    function toon(metKeuzes) {
      vink.checked = TS.toestemming.mag('extern');
      keuzes.hidden = !metKeuzes; bewaar.hidden = !metKeuzes; kies.hidden = !!metKeuzes;
      c.classList.toggle('is-kies', !!metKeuzes);   /* op gsm compact, behalve als je zelf kiest (site.css) */
      c.hidden = false;
      TS.vasteLagen();
    }
    /* Banner dicht: de focus terug naar wat hem opende. Anders (eerste bezoek) nooit verloren op body (WCAG 2.4.3):
       met het toetsenbord naar de skiplink, de volgende stap na de banner; met muis of aanraken stil naar de inhoud. */
    function focusTerug(toets) {
      var t = terug; terug = null;
      if (t && doc.contains(t)) { t.focus(); return; }
      var doel = toets ? $('.skip') || $('#inhoud') : $('#inhoud');
      if (!doel) return;
      if (doel.tagName === 'MAIN' && !doel.hasAttribute('tabindex')) doel.tabIndex = -1;
      doel.focus({ preventScroll: true });
    }
    function klaar(extern, toets) {
      TS.toestemming.zet({ extern: extern });   /* het event sluit de banner */
      TS.meld(extern ? 'Je keuze is bewaard: externe inhoud mag laden.' : 'Je keuze is bewaard: alleen wat nodig is.');
      focusTerug(toets);
    }
    c.addEventListener('click', function (e) {
      var k = e.target.closest('button');
      if (!k) return;
      var toets = !e.detail;   /* detail 0 = Enter of spatie */
      if (k.hasAttribute('data-cookie-alles')) klaar(true, toets);
      else if (k.hasAttribute('data-cookie-nodig')) klaar(false, toets);
      else if (k.hasAttribute('data-cookie-bewaar')) klaar(vink.checked, toets);
      else if (k.hasAttribute('data-cookie-kies')) { toon(true); vink.focus(); }
    });
    /* Escape sluit zonder te kiezen: er verandert niets, en zonder eerdere keuze komt de vraag terug op de volgende pagina */
    c.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      c.hidden = true;
      TS.vasteLagen();
      focusTerug(true);
    });
    doc.addEventListener('click', function (e) {
      var k = e.target.closest('[data-cookie-instellingen]');
      if (!k) return;
      e.preventDefault();
      terug = k;
      toon(true);
      var h = $('.cookie__kop', c); if (h) h.focus();
    });
    if (!TS.toestemming.gekozen()) toon(false);
    /* zodra er een keuze is, verdwijnt de banner. Ze kan ook bij de kaart gemaakt zijn, in een ander tabblad, of op een
       andere pagina waarna de klant met de terugknop terugkeert. */
    var stand = JSON.stringify(TS.toestemming.lees());
    TS.on('toestemming', function (e) { stand = JSON.stringify(e.detail); c.hidden = true; TS.vasteLagen(); cookiestatus(); });
    function elders() {
      var t = TS.toestemming.lees();
      if (t && JSON.stringify(t) !== stand) TS.emit('toestemming', t);
    }
    window.addEventListener('storage', function (e) { if (e.key === TOEST) elders(); });
    window.addEventListener('pageshow', function (e) { if (e.persisted) elders(); });
  }

  /* cookiepagina: toont de huidige keuze ([data-cookie-status]) */
  function cookiestatus() {
    var s = $('[data-cookie-status]');
    if (!s) return;
    var t = TS.toestemming.lees();
    var datum = t ? t.datum.split('-').reverse().join('/') : '';
    s.textContent = !t ? 'Je hebt nog geen keuze gemaakt.'
      : (t.extern ? 'Je keuze van ' + datum + ': externe inhoud (zoals de kaart van Google Maps) mag laden.'
        : 'Je keuze van ' + datum + ': alleen wat nodig is. Externe inhoud laadt pas als je erop klikt.');
  }

  /* ---------------------------------------------------------------- start */
  function start() {
    tellers(); hartjes(); uren();
    /* data.js komt na site.js (scripts() in bouw.py): openingsuren (SITE.hours) en tellers nog eens als hij er is */
    if (!window.CATALOG && doc.querySelector('script[src*="assets/js/data.js"]')) TS.loadCatalog().then(function () { uren(); tellers(); }, function () {});
    kopScroll(); megamenu(); gsmMenu();
    wandel(); merkTabs(); prijslijst(); strook();
    wanden(); schuif(); stage(); merkIndex(); TS.rijen(); extern(); cookiebanner(); cookiestatus();
    reveal();
    TS.emit('klaar', {});
    liveLaag();
  }

  /* alles live uit Shopify: de live laag werkt lijsten, tellers in het menu, tegels en kaarten bij als de browser even
     niets te doen heeft (de pagina zelf staat er dan al). Op de productpagina start product.js ze zelf, na prijs en voorraad.
     Niet op de kassa (die stuurt meteen door). */
  function liveLaag() {
    var S = TS.shopify;
    var dyn = $('main[data-dynamisch]');
    if (dyn) {   /* product/index.html?p=...: een product dat niet in de bouw zit, meteen uit Shopify */
      var mis = function () {
        dyn.removeAttribute('aria-busy');
        dyn.innerHTML = '<div class="pd pd--melding"><div class="pd__kolom"><h1 class="pd__h1">Dit product kunnen we nu niet tonen</h1>' +
          '<p>Probeer het zo meteen opnieuw, of bekijk <a href="' + TS.url('index.html') + '#afdelingen">onze afdelingen</a>.</p></div></div>';
      };
      if (!S || !S.live) { mis(); return; }
      S.laadLaag().then(function (L) { if (L) { L.dynamisch(); L.start(); } else mis(); });
      return;
    }
    if (!S || !S.live || body.classList.contains('p-afrekenen') || body.classList.contains('p-product')) return;
    /* de productfeed (3 x products.json, ongeveer 230 KB) alleen waar producten, prijzen of aantallen staan:
       kaarten, lijsten, tellers per afdeling of merk, zoeken, bewaard, mand, slaapwijzer. Niet op faq, beleid, blog,
       advies of 404 (pakket 5-perf). De bewaard-teller in het menu telt daar gewoon wat in je browser staat. */
    if (!$('.kaart[data-h], [data-raster], [data-mount], [data-wijzer-mount], .tegel__n, .index__meta, .pl__rij')) return;
    var go = function () { S.laadLaag().then(function (L) { if (L) L.start(); }); };
    if (window.requestIdleCallback) requestIdleCallback(go, { timeout: 1500 }); else setTimeout(go, 200);
  }
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', start); else start();
})();
