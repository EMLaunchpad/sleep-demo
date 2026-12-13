/* 2-Sleep voorbeeldshop · alles live uit Shopify (28/11/2026).
   Wordt door site.js geladen (TS.shopify.laadLaag) als LIVE_ACTIEF aan staat. De gebouwde html blijft de basis; dit script
   vervangt alleen wat sinds de bouw in Shopify veranderde (vingerafdruk per Shopify-product in SHOPIFY_BASIS,
   assets/js/shopify-bronnen.js) en voegt toe wat nieuw is:
     - TS.live.start()            hele productlijst + catalogus: prijzen, "vanaf"-prijzen en aantallen in het menu, de tegels
                                  op home en de merkenlijst; kaarten van verdwenen producten weg, gewijzigde kaarten vervangen;
                                  nieuwe producten in de catalogus (afdelingen, merken, zoeken). Daarna het event ts:catalogus.
     - TS.live.productPagina()    op een gebouwde productpagina: titel, beschrijving, foto's en varianten als die in Shopify
                                  veranderd zijn; bestaat het product niet meer, dan een melding en niet meer bestelbaar.
     - TS.live.dynamisch()        product/index.html?p=<handle in Shopify>: een product dat niet in de bouw zit, in dezelfde
                                  opmaak als de gebouwde productpagina's.
   Samengevoegde producten blijven samengevoegd zoals in de bouw (SHOPIFY_BRONNEN). Een nieuw product dat daar niet in staat,
   is een apart product. Lukt Shopify niet, dan blijft alles van de bouw staan. Geen bibliotheken. */
(function () {
  'use strict';
  var TS = window.TS;
  if (!TS || !TS.shopify || TS.live) return;
  var S = TS.shopify, $ = TS.$, $$ = TS.$$, esc = TS.esc, doc = document, R = TS.root || '';
  var L = TS.live = {};

  /* ---------------------------------------------------------------- vaste lijsten (zoals _bron/scripts/build_catalog.py) */
  var CAT_VOLG = ['boxsprings', 'luxe-boxsprings', 'matrassen', 'toppers', 'bedkaders', 'waterbedden', 'dekbedden', 'kussens',
    'dekbedovertrekken', 'hoeslakens', 'matrasbeschermers', 'nachtkledij', 'badtextiel', 'meubilair', 'verzorging', 'divers'];
  var BEDDEN = ['boxsprings', 'luxe-boxsprings', 'matrassen', 'toppers', 'bedkaders', 'waterbedden'];
  var TYPE_MAP = { 'boxsprings': 'boxsprings', 'luxe boxsprings': 'luxe-boxsprings', 'matrassen': 'matrassen', 'topper': 'toppers',
    'waterbedden': 'waterbedden', 'dekbedden': 'dekbedden', 'kussens': 'kussens', 'kussentjes': 'kussens',
    'dekbedovertrekken': 'dekbedovertrekken', 'bekbedovertrek': 'dekbedovertrekken', 'hoeslakens': 'hoeslakens',
    'moltons & matrasbeschermers': 'matrasbeschermers', 'matrasbeschermers': 'matrasbeschermers', 'meubilair': 'meubilair' };
  var VENDOR_FIX = { 'Parfum de Ligne': 'Parfum de Linge' };
  var TITEL_MERKEN = ['Hästens', 'Vispring', 'Tempur', 'Jensen', 'Dorbien'];
  var MERK_VARIANTEN = { 'Tempur': ['TEMPUR®', 'TEMPUR', 'Tempur®', 'Tempur'], '2-Sleep': ['2-Sleep', '2Sleep'], 'Hästens': ['Hästens', 'Hastens'] };
  var MAAT_OPTIES = ['Maat in cm', 'Afmetingen in cm', 'Maat', 'Afmeting', 'Afmetingen'];

  /* ---------------------------------------------------------------- hulpjes */
  function reEsc(s) { return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
  function hoofd(x) { return x ? x.charAt(0).toUpperCase() + x.slice(1) : x; }
  function slug(s) {
    return String(s || '').normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/&/g, ' en ').replace(/%/g, ' procent ')
      .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').replace(/-{2,}/g, '-');
  }
  function streep(s) { return String(s || '').replace(/[—–‒―]/g, '-').replace(/️/g, ''); }
  /* beeld van Shopify op maat (de CDN van Shopify schaalt met ?width=) */
  function cdn(src, w) {
    if (!/cdn\.shopify\.com|\/cdn\/shop\//.test(src)) return src;
    return src + (src.indexOf('?') > -1 ? '&' : '?') + 'width=' + w;
  }
  function BASIS() { return window.SHOPIFY_BASIS || { h: {}, weg: [], ov: {} }; }
  function BRONNEN() { return window.SHOPIFY_BRONNEN || {}; }
  /* wat er sinds de bouw veranderde aan een Shopify-product: {t, b, i, v} (titel, beschrijving, beelden, varianten) */
  function verschil(x) {
    var oud = BASIS().h[x.h];
    var nu = S.vinger(x).split('.');
    if (!oud) return { t: true, b: true, i: true, v: true };
    oud = oud.split('.');
    return { t: oud[0] !== nu[0], b: oud[1] !== nu[1], i: oud[2] !== nu[2], v: oud[3] !== nu[3] };
  }
  L.verschil = verschil;

  /* ---------------------------------------------------------------- correctielaag (_bron/correcties.py, 12/12/2026)
     Dezelfde verbeteringen als corrigeer() in bouw.py, uit assets/js/correcties.js (door site.js geladen met de bronnen).
     Regel = [zoek, vervang, 1 = reguliere expressie]. Eerst de algemene regels, dan die van de Shopify-handle. */
  function KOR() { return window.CORRECTIES || { a: [], p: {}, t: [] }; }
  function corrigeer(s, regels) {
    (regels || []).forEach(function (r) {
      s = r[2] ? s.replace(new RegExp(r[0], 'g'), function () { return r[1]; }) : s.split(r[0]).join(r[1]);
    });
    return s;
  }
  function corrBeschr(b, h) { return corrigeer(corrigeer(String(b || ''), KOR().a), KOR().p[h]); }
  L.corrBeschr = corrBeschr;

  /* ---------------------------------------------------------------- namen (zoals clean_title, naam_delen, namen_set) */
  function schoonTitel(t) {
    var s = String(t || '');
    s = s.replace(/\bVERK+OCHT\b!?\s*-?\s*/gi, '');
    s = s.replace(/\s*ACTIE\s*50\s*%\s*korting\s*/gi, ' ');
    s = s.replace(/\bElectrische\b/g, 'Elektrische').replace(/\blntermediate\b/g, 'Intermediate').replace(/\bHerarld\b/g, 'Herald');
    s = s.replace(/^(Hästens|Dommelin|Nomo)\s+-\s+/, '$1 ');
    s = s.replace(/([\p{L}\p{N}_])-\s+/gu, '$1 - ');
    s = s.replace(/([\p{L}\p{N}_])&\s/gu, '$1 & ');
    s = s.replace(/(\d)\s*cm\b/g, '$1 cm');
    s = streep(s);
    s = s.replace(/\s+-\s+-\s+/g, ' - ');
    s = s.replace(/\s+/g, ' ').replace(/^[\s-]+|[\s-]+$/g, '');
    s = corrigeer(s, KOR().t);   /* "2Sleep" wordt "2-Sleep" (TITEL in _bron/correcties.py) */
    return s || String(t || '').trim();   /* blijft er niets over ("VERKOCHT"), dan de titel uit Shopify */
  }
  function merkVan(p) {
    var v = VENDOR_FIX[p.vd] || p.vd || '';
    if (v === '2-Sleep') {
      for (var i = 0; i < TITEL_MERKEN.length; i++) if (new RegExp('\\b' + reEsc(TITEL_MERKEN[i]) + '\\b', 'i').test(p.t)) return TITEL_MERKEN[i];
    }
    return v;
  }
  function naamDelen(titel, merk) {
    var t = titel.trim();
    var vs = MERK_VARIANTEN[merk] || [merk];
    for (var i = 0; i < vs.length; i++) {
      var m = new RegExp('^' + reEsc(vs[i]) + '(?:\\s*[®™])?\\s+', 'i').exec(t);
      if (m && t.length > m[0].length + 2) { t = t.slice(m[0].length); break; }
    }
    t = t.replace(/^[- ]+/, '').trim();
    var k = t.indexOf(' - ');
    var kop = (k > -1 ? t.slice(0, k) : t).trim(), steun = k > -1 ? t.slice(k + 3).trim() : '';
    var klein = !!kop && kop.charAt(0) !== kop.charAt(0).toUpperCase();
    if (klein) kop = hoofd(kop);
    return [kop, steun, klein];
  }
  function kopInkorten(kop, steun) {
    var delen = [], MAX = 36, mm;
    if (kop.length > MAX && (mm = /\s(\d{2,3}\/\d{3}\s?cm\b.*)$/.exec(kop)) && mm.index >= 8) { delen.unshift(mm[1].trim()); kop = kop.slice(0, mm.index).replace(/^[\s,-]+|[\s,-]+$/g, ''); }
    if (kop.length > MAX && (mm = /\s*\(([^()]+)\)\s*$/.exec(kop)) && mm.index >= 12) { delen.unshift(hoofd(mm[1].trim())); kop = kop.slice(0, mm.index).trim(); }
    if (kop.length > MAX && (mm = /\s(incl\.|met)\s/.exec(kop)) && mm.index >= 12) { delen.unshift(hoofd(kop.slice(mm.index + 1).trim())); kop = kop.slice(0, mm.index).trim(); }
    return [kop, delen.concat(steun ? [steun] : []).join(' · ')];
  }
  function namenSet(t, merk, showroom, stock) {
    t = t.trim();
    if (!(showroom || stock || /^promotie/i.test(t))) return null;
    var soort = showroom ? 'Showroommodel' : (stock ? 'Stockverkoop' : '');
    t = t.replace(/(?:\s+-)?\s*\(?showroommodel\)?!?\s*$/i, '');
    /* "Matras - 90/200 cm - Soft": de streepjes rond een maat scheiden kenmerken, geen naam */
    t = t.replace(/\s+-\s+(\d{2,3}\/\d{3} cm)(.*)$/, function (x, maat, rest) { return ', ' + maat + rest.replace(/\s+-\s+/g, ', '); });
    var vs = MERK_VARIANTEN[merk] || [merk];
    for (var i = 0; i < vs.length; i++) {
      var m = new RegExp('^' + reEsc(vs[i]) + '(?:\\s*[®™])?\\s+', 'i').exec(t);
      if (m) { t = t.slice(m[0].length); break; }
    }
    t = t.replace(/^(?:showroomset|showroom|stockverkoop|promotie)\s+/i, '');
    if (TITEL_MERKEN.indexOf(merk) > -1) t = t.replace(new RegExp('\\b' + reEsc(merk) + '\\b\\s*', 'ig'), '').trim();
    var maat = '', mm = /,?\s*(\d{2,3}\/\d{3}) cm/.exec(t);
    if (mm) { maat = mm[1] + ' cm'; t = (t.slice(0, mm.index) + t.slice(mm.index + mm[0].length)).replace(/^[\s,]+|[\s,]+$/g, ''); }
    var deel2 = '', extra = '', k;
    if ((k = t.indexOf(' - ')) > -1) { deel2 = t.slice(k + 3).trim(); t = t.slice(0, k).trim(); }
    if ((k = t.indexOf(', ')) > -1) { extra = t.slice(k + 2).trim(); t = t.slice(0, k).trim(); }
    var sm = /^((?:elektrische\s+)?boxspringset|promotieset)\b\s*/i.exec(t);
    var soortwoord = sm ? hoofd(sm[1]) : '', model = hoofd(sm ? t.slice(sm[0].length).trim() : t.trim());
    var kop, steun, kaart;
    if (deel2) {
      kop = (model + ' ' + deel2).trim();
      steun = [soortwoord, soort, maat, extra].filter(Boolean).join(' · ');
      kaart = model ? model + ' · ' + deel2 : kop;
    } else {
      kop = (soortwoord + ' ' + model).trim();
      if (!kop) return null;   /* "Promotie Tempur": er blijft geen naam over, dan de gewone titel */
      steun = [soort, maat, extra].filter(Boolean).join(' · ');
      kaart = model && maat ? model + ' · ' + maat : (maat ? kop + ' · ' + maat : kop);
    }
    return [kop, steun, kaart];
  }
  /* kaartnaam: "Myoko - Dekbedovertrek - Satijn - Zand" wordt "Myoko dekbedovertrek, satijn, zand" (naam_met_steun() in bouw.py) */
  function naamMetSteun(kop, steun) {
    if (!steun) return kop;
    function klein(x) { return /[\d%]/.test(x) ? x : x.replace(/(^|\/)([A-ZÀ-Ý])(?=[a-zà-ÿ])/g, function (a, b, c) { return b + c.toLowerCase(); }); }
    var delen = steun.split(' - ').map(function (x) { return x.trim(); }).filter(Boolean), eerste = delen[0];
    var uit = /^(dekbedovertrek|kussensloop|hoeslaken|dekbed|kussen|matras|topper)\b/i.test(eerste) && !/(dekbedovertrek|kussensloop|hoeslaken|dekbed|kussen|matras|topper)/i.test(kop)
      ? kop + ' ' + eerste.charAt(0).toLowerCase() + eerste.slice(1) : kop + ', ' + klein(eerste);
    return uit + delen.slice(1).map(function (x) { return ', ' + klein(x); }).join('');
  }
  /* {kop, steun, naam} uit de titel (de titel van het eerste bronproduct, opgeschoond) */
  function namen(titel, merk, showroom, stock) {
    var d = naamDelen(titel, merk);
    var s = namenSet(titel, merk, showroom, stock);
    if (s) return { kop: s[0], steun: s[1], naam: s[2], klein: false };
    var naam = naamMetSteun(d[0], d[1]);
    var k = kopInkorten(d[0], d[1]);
    return { kop: k[0], steun: k[1], naam: naam, klein: d[2] };
  }

  /* ---------------------------------------------------------------- namen voor zoekmachines (12/12/2026): zoals h1_merk(),
     seo_naam() en _titel_kandidaten()/titel_uit() in bouw.py, pas ze samen aan. De bouw maakt titels ook uniek, de live laag niet. */
  var SOORT = { 'boxsprings': ['boxspring', /boxspring|\bbed\b|waterbed/i], 'luxe-boxsprings': ['boxspring', /boxspring|\bbed\b/i],
    'matrassen': ['matras', /matras/i], 'toppers': ['topper', /topper/i], 'waterbedden': ['waterbed', /waterbed/i],
    'kussens': ['kussen', /kussen|sloop|steun/i], 'dekbedden': ['dekbed', /dekbed|deken/i], 'dekbedovertrekken': ['dekbedovertrek', /overtrek/i],
    'hoeslakens': ['hoeslaken', /hoeslaken/i], 'matrasbeschermers': ['matrasbeschermer', /beschermer|molton|onderlegger/i],
    'verzorging': ['wasparfum', /wasparfum|wasmiddel|spray/i] };
  function heeftMerk(merk, t) {
    return (MERK_VARIANTEN[merk] || [merk]).some(function (v) { return new RegExp('(^|[^\\p{L}\\p{N}_])' + reEsc(v) + '(?![\\p{L}\\p{N}_])', 'iu').test(t); });
  }
  function h1Merk(merk, kop) { return !merk || merk === '2-Sleep' || heeftMerk(merk, kop) ? '' : merk; }
  function soortVan(cat, kop, steun) {
    var s = SOORT[cat];
    if (!s || s[1].test(kop)) return '';
    var eerste = String(steun || '').split(/\s+/)[0] || '';
    return s[1].test(eerste) ? eerste.toLowerCase() : s[0];
  }
  /* de kop na het merk: klein als hij in Shopify klein begon ("Dauny kussen Capa Millet"), zoals kop_na_merk() in bouw.py */
  function naMerk(kop, klein) { return klein && /^[A-ZÀ-Ý][^A-ZÀ-Ý]/.test(kop) ? kop.charAt(0).toLowerCase() + kop.slice(1) : kop; }
  function seoNaam(merk, cat, kop, steun, klein) {
    var soort = soortVan(cat, kop, steun), mk = h1Merk(merk, kop), mm = soort ? /\s(\d{2,3}\/\d{3}\s?cm)$/.exec(kop) : null;
    if (mm) { kop = kop.slice(0, mm.index) + ' ' + soort + ' ' + mm[1]; soort = ''; }
    return [mk, mk ? naMerk(kop, klein) : kop, soort].filter(Boolean).join(' ');
  }
  function seoTitel(merk, cat, kop, steun, showroom, stock, klein) {
    var basis = seoNaam(merk, cat, kop, steun, klein), extra = showroom ? ['showroommodel'] : (stock ? ['stockverkoop'] : []);
    var mm = /\d{2,3}\/\d{3} cm/.exec(steun || '');
    if (mm && basis.indexOf(mm[0]) === -1) extra.push(mm[0]);
    var kand = (extra.length ? [basis + ', ' + extra.join(' ')] : []).concat(extra.length > 1 ? [basis + ', ' + extra[0]] : [], [basis]);
    var mk0 = h1Merk(merk, kop), zonder = [mk0, mk0 ? naMerk(kop, klein) : kop].filter(Boolean).join(' ');
    if (zonder !== basis) kand.push(zonder);
    var staart = [' · 2-Sleep Heers', ' · 2-Sleep'];
    for (var j = 0; j < kand.length; j++) for (var i = 0; i < staart.length; i++) if (kand[j].length + staart[i].length <= 60) return kand[j] + staart[i];
    var l = kand[kand.length - 1];
    return l.length <= 60 ? l : l + ' · 2-Sleep';
  }
  /* h1 van een productpagina: het merk in de kop zelf (zoals product() in bouw_paginas.py), langer dan 34 tekens = pd__h1--lang */
  function h1Html(merk, kop, klein) { var mk = h1Merk(merk, kop); return (mk ? '<span class="pd__merk">' + esc(mk) + '</span> ' + esc(naMerk(kop, klein)) : esc(kop)); }
  function h1Lang(merk, kop) { return (h1Merk(merk, kop) + ' ' + kop).trim().length > 34; }
  /* linktekst naar een afdeling (alle_tekst() in bouw_paginas.py) */
  function alleTekst(naam) {
    return { 'Meubilair': 'Al het meubilair', 'Divers': 'Alles uit Divers', 'Wasparfum & verzorging': 'Alle wasparfum en verzorging' }[naam] || 'Alle ' + String(naam).toLowerCase();
  }

  /* ---------------------------------------------------------------- afdelingen (zoals categories_for, zonder de collecties) */
  function afdelingen(p) {
    var t = (p.pt || '').trim().toLowerCase(), titel = p.t.toLowerCase(), v = p.vd, c = [];
    if (titel.indexOf('kussensloop') > -1 && titel.indexOf('dekbedovertrek') === -1) c.push('kussens');
    else if (v === 'Parfum de Ligne') c.push('verzorging');
    else if (v === 'Profine') c.push('verzorging', 'waterbedden');
    else if (titel.indexOf('wasmiddel') > -1) c.push('verzorging');
    else if (/kimono|pyjama|nachtkleed|nightdress|short navy|trousers|slippers|boots/.test(titel)) c.push('nachtkledij');
    else if (/badjas|badlinnen|handdoek/.test(titel)) c.push('badtextiel');
    else if (TYPE_MAP[t]) c.push(TYPE_MAP[t]);
    else if (t === '') {
      if (titel.indexOf('hoeslaken') > -1) c.push('hoeslakens');
      else if (titel.indexOf('dekbed') > -1) c.push('dekbedden');
      else if (titel.indexOf('kussen') > -1 || titel.indexOf('bedrugsteun') > -1) c.push('kussens');
      else if (titel.indexOf('smartcool') > -1 && titel.indexOf('tempur') > -1) c.push('matrassen');
    }
    return c;
  }
  /* alleen afdelingen met een eigen pagina; anders Divers */
  function metPagina(cats) {
    var er = {};
    (window.CATALOG ? window.CATALOG.categories : []).forEach(function (x) { er[x.slug] = 1; });
    var uit = cats.filter(function (c) { return er[c]; });
    if (!uit.length) uit = ['divers'];
    return uit;
  }
  function merkSlug(naam) {
    var b = (window.CATALOG ? window.CATALOG.brands : []).filter(function (x) { return x.name === naam; })[0];
    return b ? b.slug : slug(naam);
  }
  function catNaam(s) {
    var c = (window.CATALOG ? window.CATALOG.categories : []).filter(function (x) { return x.slug === s; })[0];
    return c ? c.name : 'Collectie';
  }
  function heeftPagina(slugNaam) {
    var C = window.CATALOG;
    if (!C) return false;
    return C.categories.concat(C.brands).concat(C.special).some(function (x) { return x.slug === slugNaam; });
  }

  /* ---------------------------------------------------------------- beschrijving (zoals clean_html en beschrijving()) */
  var BLOK = { P: 'p', UL: 'ul', OL: 'ul', H1: 'h3', H2: 'h3', H3: 'h3', H4: 'h3', H5: 'h3', H6: 'h3' };
  function inline(n) {
    var uit = '';
    n.childNodes.forEach(function (c) {
      if (c.nodeType === 3) uit += esc(c.nodeValue);
      else if (c.nodeType === 1) {
        var t = c.tagName;
        if (t === 'BR') uit += ' ';
        else if (t === 'STRONG' || t === 'B') { var x = inline(c); if (x.trim()) uit += '<strong>' + x + '</strong>'; }
        else if (t === 'SCRIPT' || t === 'STYLE' || t === 'IFRAME' || t === 'IMG') { /* weg */ }
        else uit += inline(c);
      }
    });
    return uit;
  }
  function blokken(html) {
    var raw = String(html || '');
    if (raw.indexOf('<') === -1) raw = raw.split(/\n\s*\n/).filter(function (x) { return x.trim(); }).map(function (x) { return '<p>' + esc(x.trim()) + '</p>'; }).join('');
    var d = new DOMParser().parseFromString('<div>' + raw + '</div>', 'text/html');
    var uit = [], losse = '';
    function sluitLos() { var t = losse.replace(/\s+/g, ' ').trim(); if (t) uit.push(['p', t]); losse = ''; }
    function loop(n) {
      n.childNodes.forEach(function (c) {
        if (c.nodeType === 3) { losse += esc(c.nodeValue); return; }
        if (c.nodeType !== 1) return;
        var soort = BLOK[c.tagName];
        if (soort === 'ul') {
          sluitLos();
          var li = $$('li', c).map(function (x) { return streep(inline(x).replace(/\s+/g, ' ').trim()); }).filter(function (x) { return x.replace(/<[^>]+>/g, '').trim(); });
          if (li.length) uit.push(['ul', li]);
        } else if (soort) {
          sluitLos();
          var t = streep(inline(c).replace(/\s+/g, ' ').trim());
          if (soort === 'h3') t = t.replace(/<\/?strong>/g, '').trim();
          if (t.replace(/<[^>]+>/g, '').trim()) uit.push([soort, t]);
        } else if (/^(DIV|SECTION|ARTICLE|TABLE|TBODY|TR|TD|BLOCKQUOTE)$/.test(c.tagName)) { sluitLos(); loop(c); sluitLos(); }
        else if (/^(SCRIPT|STYLE|IFRAME|IMG|META|LINK)$/.test(c.tagName)) { /* weg */ }
        else if (c.tagName === 'BR') losse += ' ';
        else losse += c.tagName === 'STRONG' || c.tagName === 'B' ? '<strong>' + inline(c) + '</strong>' : inline(c);
      });
    }
    loop(d.body.firstChild);
    sluitLos();
    return uit;
  }
  function gelijkend(a, b) { a = a.toLowerCase().trim(); b = b.toLowerCase().trim(); return !!a && !!b && (a.indexOf(b) > -1 || b.indexOf(a) > -1); }
  /* kapitalen-alinea's naar een zinshoofdletter (zoals schoon_beschr in bouw_paginas.py) */
  function zinsvorm(t) {
    var kaal = t.replace(/<[^>]+>/g, '');
    if (kaal.length > 12 && kaal.toUpperCase() === kaal && /[A-Za-zÀ-ÿ]/.test(kaal)) {
      t = t.replace(/\bUW\b/g, 'JE').toLowerCase().replace(/tempur/g, 'TEMPUR');
      t = hoofd(t);
    }
    return t;
  }
  /* html van de beschrijving, zoals op de gebouwde pagina: twee blokken zichtbaar, de rest achter "Lees verder" */
  function beschrijvingHtml(raw, titels, weg) {
    var bl = blokken(raw);
    if (weg && weg.length) {
      bl = bl.map(function (b) { return b[0] === 'ul' ? ['ul', b[1].filter(function (i) { return weg.indexOf(i) === -1; })] : b; })
        .filter(function (b) { return b[0] === 'ul' ? b[1].length : weg.indexOf(b[1]) === -1; });
    }
    if (bl.length && bl[0][0] === 'h3' && titels.some(function (t) { return gelijkend(bl[0][1].replace(/<[^>]+>/g, ''), t); })) bl = bl.slice(1);
    var ei = -1;
    bl.some(function (b, i) { if (b[0] === 'p' && eigenRegel(b[1], titels[0])) { ei = i; return true; } return false; });
    if (ei > 0) bl.unshift(bl.splice(ei, 1)[0]);
    var h = bl.map(function (b) {
      if (b[0] === 'ul') return '<ul>' + b[1].map(function (i) { return '<li>' + zinsvorm(i) + '</li>'; }).join('') + '</ul>';
      if (b[0] === 'h3') { var x = b[1]; if (x.toUpperCase() === x) x = hoofd(x.toLowerCase()); return '<h3>' + x + '</h3>'; }
      return '<p>' + zinsvorm(b[1]) + '</p>';
    });
    if (h.length <= 3) return '<div class="beschr">' + h.join('') + '</div>';
    var n = 1;
    if (!/^<h3/.test(h[0]) && h.length > 1 && !/^<h3/.test(h[1])) n = 2;
    if (/^<h3/.test(h[0])) n = 2;
    return '<div class="beschr">' + h.slice(0, n).join('') + '<div class="beschr__meer" data-lees-meer>' + h.slice(n).join('') + '</div></div>';
  }
  /* samengevoegd product: korte regels met de eigen kleur of maat van één uitvoering ("Maat 240/220cm") vallen weg uit de
     beschrijving. Zelfde regels als zonder_keuzeregels() in bouw.py, pas ze samen aan. */
  function keuzeRegels(leden, raw) {
    function regels(r) { return [].concat.apply([], blokken(r).filter(function (b) { return b[0] !== 'h3'; }).map(function (b) { return b[1]; })); }
    var andere = [], waarden = [];
    leden.forEach(function (l) {
      var b = corrBeschr(l.p.b, l.p.h);
      if (b !== raw) { andere.push(regels(b)); return; }
      /* de uitvoering waarvan de beschrijving komt: de keuzes die bij haar vastliggen */
      Object.keys(l.vals).forEach(function (k) { waarden.push(l.vals[k]); });
      (l.p.vs.length ? l.p.vs[0][1] : []).forEach(function (w, i) {
        if (w && l.p.vs.every(function (v) { return v[1][i] === w; })) waarden.push(w);
      });
    });
    if (!andere.length || !waarden.length) return [];
    var noemt = new RegExp('(^|[^\\w/])(' + waarden.map(function (w) {
      return w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s*');
    }).join('|') + ')(?!\\w)', 'i');
    return regels(raw).filter(function (r) {
      var t = r.replace(/<[^>]+>/g, '');
      return t.length <= 60 && noemt.test(t) && andere.some(function (a) { return a.indexOf(r) === -1; });
    });
  }
  /* tekst van de beschrijving met een punt achter elk blok, zodat een tussenkop niet tegen de zin erna plakt (tekst_zinnen() in bouw.py) */
  function metPunt(t) { t = String(t).replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim(); return !t || /[.!?…]$/.test(t) ? t : t.replace(/[:;,]$/, '') + '.'; }
  function tekstVan(raw) { return blokken(raw).map(function (b) { return b[0] === 'ul' ? b[1].map(metPunt).join(' ') : metPunt(b[1]); }).join(' ').replace(/\s+/g, ' ').trim(); }
  function kortZin(t, n) {
    if (t.length <= n) return t;
    var eind = 0, re = /[.!?](?=\s)/g, m;
    while ((m = re.exec(t.slice(0, n + 1)))) eind = m.index + 1;
    return eind >= 100 ? t.slice(0, eind).trim() : t.slice(0, t.lastIndexOf(' ', n - 1)).replace(/[,.;:]+$/, '') + '…';
  }
  /* alinea die met de naam van dit product begint ("Agata: bloemenparfum, ..."): vooraan (eigen_regel() in bouw_paginas.py) */
  function eigenRegel(blok, titel) {
    var m = /^\s*['‘’]?([^:<>'‘’]{1,30}?)['‘’]?\s*:/.exec(String(blok).replace(/<[^>]+>/g, ''));
    var t = String(titel || '').replace(/['‘’"]/g, '').trim().toLowerCase(), n = m ? m[1].trim().toLowerCase() : '';
    return !!n && t.length > n.length && t.slice(-n.length) === n;
  }

  /* belooft de beschrijving van een bed gratis levering? Zelfde regels als gratis_levering() in bouw_paginas.py, pas ze samen aan */
  function gratisLev(raw) {
    var t = tekstVan(raw);
    if (/gratis bij (u|jou) leveren en installeren/i.test(t)) return 'Gratis levering en plaatsing in België';
    return /levering binnen België (volledig )?inbegrepen/i.test(t) ? 'Gratis levering in België' : '';
  }
  function zetLevering(main, m) { $$('[data-lev]', main).forEach(function (x) { x.textContent = m.gratisLev || x.getAttribute('data-lev'); }); }

  /* ---------------------------------------------------------------- model van een product uit zijn Shopify-bronnen
     leden = [{p: compact, vals: {optie: waarde}}] (vals = wat de samenvoeging toevoegde, bv. de kleur uit de titel).
     Zelfde regels als build_product() in build_catalog.py, zonder de collecties van Shopify. */
  function optNamen(p) {
    if (p.on.length === 1 && p.on[0] === 'Title' && p.vs.every(function (v) { return v[1][0] === 'Default Title'; })) return [];
    return p.on;
  }
  /* Samengevoegd product: heet de maat of de kleur bij één Shopify-product anders ("Maat" en niet "Maat in cm"), dan blijft
     het dezelfde keuze. Geeft de namen van de opties per lid. Zelfde regels als gelijke_namen() in build_catalog.py. */
  function soortKeuze(n) { return /maat|maten|afmeting|grootte|size/i.test(n) ? 'maat' : /kleur|colou?r/i.test(n) ? 'kleur' : n.trim().toLowerCase(); }
  function gelijkeNamen(leden) {
    var vast = {};
    leden.forEach(function (l) { Object.keys(l.vals || {}).forEach(function (k) { vast[soortKeuze(k)] = k; }); });
    return leden.map(function (l) {
      var eigen = optNamen(l.p), uit = [];
      eigen.forEach(function (n) {
        var c = vast[soortKeuze(n)];
        if (!c) c = vast[soortKeuze(n)] = n;
        uit.push(c !== n && (eigen.indexOf(c) > -1 || uit.indexOf(c) > -1) ? n : c);
      });
      return uit;
    });
  }
  function maatSleutel(v) { var n = String(v).match(/\d+/g); return n ? n.map(Number) : null; }
  function beeldInfo(im) {
    var w = im[2] || 1000, h = im[3] || w, groot = Math.min(w, 1400), klein = Math.min(w, 600);
    /* mid: tussenmaat van 900 px (zoals midden() in bouw.py), voor kaart en galerij op een retinascherm */
    return { src: cdn(im[1], groot), thumb: cdn(im[1], klein), mini: cdn(im[1], 160), staal: cdn(im[1], 96),
      mid: groot >= 1100 ? cdn(im[1], 900) : null, mw: groot >= 1100 ? 900 : null,
      w: groot, h: Math.round(h * groot / w), tw: klein, th: Math.round(h * klein / w), bg: 'white', klein: w < 600, key: S.kaal(im[1]) };
  }
  /* label op de kaart en de productpagina (zoals label() in bouw.py) */
  function label(p) {
    return p.status === 'verkocht' ? 'Verkocht' : p.status === 'uitverkocht' ? 'Uitverkocht' : p.showroom ? 'Showroommodel' :
      p.stockverkoop ? 'Stockverkoop' : (p.promo || p.onSale) ? 'Promotie' : '';
  }
  function model(leden, extra) {
    extra = extra || {};
    var nieuwe = [];
    leden.forEach(function (l) { Object.keys(l.vals || {}).forEach(function (k) { if (nieuwe.indexOf(k) === -1) nieuwe.push(k); }); });
    var volg = nieuwe.slice(), alleNamen = gelijkeNamen(leden);
    alleNamen.forEach(function (l) { l.forEach(function (n) { if (volg.indexOf(n) === -1) volg.push(n); }); });
    var beelden = [], pos = {};
    function beeld(im) {
      var k = S.kaal(im[1]);
      if (pos[k] == null) { pos[k] = beelden.length; beelden.push(beeldInfo(im)); }
      return pos[k];
    }
    var varianten = [], gezien = {}, kleurBeeld = {};
    volg.forEach(function (n) { gezien[n] = []; });
    leden.forEach(function (l, li) {
      var p = l.p, namenP = alleNamen[li];
      var idx = p.im.map(beeld), eerste = idx.length ? idx[0] : null;
      p.vs.forEach(function (v) {
        var ov = {};
        namenP.forEach(function (n, i) { ov[n] = v[1][i]; });
        /* heeft het Shopify-product intussen zelf die maat of kleur, dan telt wat daar staat: dat koopt de klant */
        Object.keys(l.vals || {}).forEach(function (k) { if (ov[k] == null) ov[k] = l.vals[k]; });
        var vi = v[5] > -1 ? idx[v[5]] : eerste;
        varianten.push({ id: v[0], options: volg.map(function (n) { return ov[n] == null ? null : ov[n]; }),
          price: v[2], compareAtPrice: v[3], available: !!v[4], image: vi, bron: p.h, m: !v[2] });
        volg.forEach(function (n) { if (ov[n] != null && gezien[n].indexOf(ov[n]) === -1) gezien[n].push(ov[n]); });
        if (ov.Kleur != null && vi != null && kleurBeeld[ov.Kleur] == null) kleurBeeld[ov.Kleur] = vi;
      });
    });
    if (leden.length > 1) {
      volg.forEach(function (n) {
        if (/maat|afmeting/i.test(n) && nieuwe.indexOf(n) === -1) {
          gezien[n].sort(function (a, b) {
            var x = maatSleutel(a), y = maatSleutel(b);
            if (!x || !y) return (!x) - (!y);
            for (var i = 0; i < Math.max(x.length, y.length); i++) { var d = (x[i] || 0) - (y[i] || 0); if (d) return d; }
            return 0;
          });
        }
      });
    }
    var opties = volg.filter(function (n) { return gezien[n].length; }).map(function (n) { return { name: n, values: gezien[n] }; });
    /* varianten met opties die wegvielen (lege optie): de opties volgen de lijst */
    var keep = volg.map(function (n) { return gezien[n].length > 0; });
    varianten.forEach(function (v) { v.options = v.options.filter(function (x, i) { return keep[i]; }); });
    var p0 = leden[0].p;
    var titel = extra.titel || (leden.length > 1 ? null : schoonTitel(p0.t));
    var merk = extra.merk || merkVan(p0);
    var tl = leden.map(function (l) { return l.p.t.toLowerCase(); });
    var showroom = tl.some(function (t) { return t.indexOf('showroom') > -1; });
    var stock = tl.some(function (t) { return t.indexOf('stockverkoop') > -1; });
    /* promotie = een oude prijs, of het staat in de titel. Niet de tag: die blijft vaak staan als de korting stopt. */
    var promo = leden.some(function (l) {
      return l.p.vs.some(function (v) { return v[3]; }) || /showroom|promotie|stockverkoop|\bactie\b/.test(l.p.t.toLowerCase());
    });
    var geprijsd = varianten.filter(function (v) { return v.price; });
    var prijzen = geprijsd.map(function (v) { return v.price; });
    var cmps = varianten.map(function (v) { return v.compareAtPrice; }).filter(Boolean);
    var korting = varianten.filter(function (v) { return v.compareAtPrice && v.price; }).map(function (v) { return Math.round((v.compareAtPrice - v.price) / v.compareAtPrice * 100); });
    var beschikbaar = varianten.some(function (v) { return v.available; });
    var verkocht = leden.some(function (l) { return S.verkocht(l.p.t); }) &&
      leden.every(function (l) { return S.verkocht(l.p.t) || !l.p.vs.some(function (v) { return v[4]; }); });
    var status = verkocht ? 'verkocht' : (beschikbaar ? 'beschikbaar' : 'uitverkocht');
    var cats = [];
    leden.forEach(function (l) { afdelingen(l.p).forEach(function (c) { if (cats.indexOf(c) === -1) cats.push(c); }); });
    if (!cats.length) cats = ['divers'];
    if (cats.length > 1 && cats.indexOf('divers') > -1) cats.splice(cats.indexOf('divers'), 1);
    cats.sort(function (a, b) { return CAT_VOLG.indexOf(a) - CAT_VOLG.indexOf(b); });
    var merken = [];
    leden.forEach(function (l) { var b = merkVan(l.p); if (merken.indexOf(b) === -1) merken.push(b); });
    /* kaart- en hoverbeeld */
    var kaart = beelden.length ? 0 : null;
    if (leden.length > 1 && volg.indexOf('Kleur') > -1) {
      var kl = gezien.Kleur || [], wit = kl.filter(function (k) { return /^(wit|white)\b/i.test(k) && kleurBeeld[k] != null; })[0];
      var k0 = wit || kl.filter(function (k) { return kleurBeeld[k] != null; })[0];
      if (k0 != null) kaart = kleurBeeld[k0];
    }
    var hover = null;
    for (var i = 0; i < beelden.length; i++) if (i !== kaart && beelden[i].key !== (beelden[kaart] || {}).key) { hover = i; break; }
    /* beschrijving: de meest voorkomende */
    var tel = {}, best = '', bestN = 0;
    leden.forEach(function (l) { var d = corrBeschr(l.p.b, l.p.h); tel[d] = (tel[d] || 0) + 1; if (tel[d] > bestN) { bestN = tel[d]; best = d; } });
    var goedkoop = geprijsd.slice().sort(function (a, b) { return a.price - b.price; })[0];
    var m = {
      titel: titel, merk: merk, merken: merken, cats: cats, cat: cats[0], beelden: beelden, kaart: kaart, hover: hover,
      opties: opties, varianten: varianten, kleurBeeld: kleurBeeld, beschrRaw: best, status: status,
      priceMin: prijzen.length ? Math.min.apply(null, prijzen) : null, priceMax: prijzen.length ? Math.max.apply(null, prijzen) : null,
      cmpMin: goedkoop && goedkoop.compareAtPrice && goedkoop.compareAtPrice > goedkoop.price ? goedkoop.compareAtPrice : null,
      compareAtMax: cmps.length ? Math.max.apply(null, cmps) : null, discountMaxPct: korting.length ? Math.max.apply(null, korting) : null,
      available: beschikbaar, promo: promo, showroom: showroom, stockverkoop: stock, onSale: cmps.length > 0,
      tags: [].concat.apply([], leden.map(function (l) { return l.p.tg; })), publishedAt: (leden.map(function (l) { return l.p.pa; }).sort()[0] || '').slice(0, 10),
      bronnen: leden.map(function (l) { return l.p.h; })
    };
    if (titel) { var nm = namen(titel, merk, showroom, stock); m.kop = nm.kop; m.steun = nm.steun; m.naam = nm.naam; m.klein = nm.klein; }
    m.label = label(m);
    m.isBed = BEDDEN.indexOf(m.cat) > -1 && (m.priceMin || 0) >= 300;
    m.gratisLev = m.isBed ? gratisLev(best) : '';
    return m;
  }
  L.model = model;

  /* matrasmaten waarop een optiewaarde past: zelfde regels als maten_uit() in bouw.py, pas ze samen aan */
  var STD_B = [70, 80, 90, 100, 105, 120, 130, 140, 150, 160, 180, 200, 210, 220, 240, 260, 280], STD_L = [190, 200, 210, 220, 240];
  function matenUit(v) {
    v = String(v).trim().replace(/\s*x\s*/g, '/');
    var m = /^(\d{2,3})\s*\/\s*(\d{3})(\s*cm)?$/.exec(v), b, l, uit = [];
    if (m) return [m[1] + '/' + m[2]];
    if ((m = /^(\d{2,3})\/(\d{2,3})-(\d{3})\/(\d{3})/.exec(v))) { b = [m[1], m[2]]; l = [m[3], m[4]]; }
    else if ((m = /^(\d{2,3})-(\d{2,3})\/(\d{3})(?:-(\d{3}))?/.exec(v))) {
      if (+m[2] >= 190 && !m[4]) { b = [m[1], m[1]]; l = [m[2], m[3]]; } else { b = [m[1], m[2]]; l = [m[3], m[4] || m[3]]; }
    } else if ((m = /^(\d{2,3})\/(\d{3})-(\d{3})/.exec(v))) { b = [m[1], m[1]]; l = [m[2], m[3]]; }
    else return [];
    /* de uiteinden van het bereik staan in de titel, ook als het geen gangbare maat is (135-140/200) */
    var br = STD_B.concat(+b[0], +b[1]).filter(function (x, i, a) { return a.indexOf(x) === i; }).sort(function (x, y) { return x - y; });
    br.forEach(function (x) { if (x >= +b[0] && x <= +b[1]) STD_L.forEach(function (y) { if (y >= +l[0] && y <= +l[1]) uit.push(x + '/' + y); }); });
    return uit;
  }
  L.matenUit = matenUit;
  /* maten van een product, zoals maat_prijzen() in bouw.py: {'180/200': [laagste prijs, hoogste prijs, oude prijs bij de laagste]}.
     Een uitverkochte maat telt niet mee, tenzij het hele product uitverkocht is. */
  function maten(m, varianten) {
    var uit = {};
    m.opties.forEach(function (o, oi) {
      if (MAAT_OPTIES.indexOf(o.name) === -1) return;
      (varianten || m.varianten).forEach(function (v) {
        if (v.m || v.options[oi] == null || (m.status === 'beschikbaar' && !v.available)) return;
        matenUit(v.options[oi]).forEach(function (x) {
          var u = uit[x] = uit[x] || [Infinity, 0, null];
          if (v.price < u[0]) { u[0] = v.price; u[2] = v.compareAtPrice; }
          u[1] = Math.max(u[1], v.price);
        });
      });
    });
    if (!Object.keys(uit).length) { var t = /(\d{2,3})\s*\/\s*(\d{3})\s*cm/.exec(m.titel || ''); if (t) uit[t[1] + '/' + t[2]] = [m.priceMin, m.priceMax, m.cmpMin]; }
    return uit;
  }
  /* hoeslaken met meer hoekhoogtes of een split: de maten en prijzen per hoek en split, zoals vormen() in bouw.py */
  function vormen(m) {
    var per = {};
    m.varianten.forEach(function (v) {
      var h = null, s = false, x;
      m.opties.forEach(function (o, oi) {
        var w = String(v.options[oi] || '');
        if (/^(Hoekhoogte|Uitvoering)$/.test(o.name) && (x = /(\d+)\s*cm/.exec(w))) h = +x[1];
        if (/^(Uitvoering|Afwerking)$/.test(o.name) && /split/i.test(w)) s = true;
      });
      x = h + '|' + s;
      (per[x] = per[x] || { h: h, s: s, v: [] }).v.push(v);
    });
    return Object.keys(per).map(function (k) { return { h: per[k].h, s: per[k].s, m: maten(m, per[k].v) }; });
  }
  /* wat je binnen een product kunt kiezen naast maat en kleur, voor zoeken: zoals keuzes() in bouw.py */
  function keuzes(m) {
    var uit = [];
    m.opties.forEach(function (o) {
      if (o.name === 'Kleur' || MAAT_OPTIES.indexOf(o.name) > -1) return;
      o.values.forEach(function (v) {
        v = String(v).replace(/\s*\([^)\d]*\)/g, '').trim();
        if (v && v !== 'Standaard') uit.push((o.name === 'Hoekhoogte' ? 'hoekhoogte ' : '') + v);
      });
    });
    return uit;
  }
  /* alle prijzen waarvoor je het kunt kopen, voor het prijsfilter: zoals filter_prijzen() in bouw.py */
  function filterPrijzen(m) {
    var per = {}, uit = {};
    m.varianten.forEach(function (v) {
      if (v.m || (m.status === 'beschikbaar' && !v.available)) return;
      var l = [''];
      m.opties.forEach(function (o, oi) { if (MAAT_OPTIES.indexOf(o.name) > -1 && v.options[oi] != null) l = l.concat(matenUit(v.options[oi])); });
      l.forEach(function (x) { (per[x] = per[x] || {})[v.price] = 1; });
    });
    Object.keys(per).forEach(function (x) {
      var p = Object.keys(per[x]).map(Number).sort(function (a, b) { return a - b; });
      if (p.length > 2 || (!x && (p[0] !== m.priceMin || p[p.length - 1] !== m.priceMax))) uit[x] = p;
    });
    return uit;
  }
  /* voor filters, zoeken en slaapwijzer (zelfde velden als catalogus_js() in bouw.py) */
  function zetMaten(p, m) {
    p.keuzes = keuzes(m);
    p.prijzen = filterPrijzen(m);
    var mt = maten(m), k = Object.keys(mt), vl = p.categories.indexOf('hoeslakens') > -1 ? vormen(m) : [];
    if (vl.length > 1) p.vormen = vl; else delete p.vormen;
    if (!k.length) return;
    p.sizes = k; p.sizePrices = {}; p.sizeMax = {}; p.sizeWas = {};
    k.forEach(function (x) {
      p.sizePrices[x] = mt[x][0];
      if (mt[x][1] > mt[x][0]) p.sizeMax[x] = mt[x][1];
      if (mt[x][2] > mt[x][0]) p.sizeWas[x] = mt[x][2];
    });
  }

  /* kleurnamen voor zoeken */
  function kleurNamen(m) { var o = m.opties.filter(function (x) { return x.name === 'Kleur'; })[0]; return o ? o.values : []; }

  /* ---------------------------------------------------------------- catalogusproduct (data.js-vorm) uit een model */
  function kaartBeeld(b, metMini) {
    if (!b) return null;
    var d = { src: b.src, thumb: b.thumb, w: b.tw, h: b.th, lw: b.w, bg: 'white' };
    if (b.mid) { d.mid = b.mid; d.mw = b.mw; }
    if (metMini) d.mini = b.mini;
    if (b.klein) { d.small = true; d.nw = b.w; d.nh = b.h; }
    return d;
  }
  function catProduct(m, shopifyHandle, handle) {
    var o = {
      handle: handle, shopifyHandle: shopifyHandle, nieuw: true, title: m.titel, name: m.naam, nameShort: m.kop, brand: m.merk,
      brandSlug: merkSlug(m.merk), brands: m.merken.map(merkSlug), category: m.cat, categories: m.cats,
      priceMin: m.priceMin, priceMax: m.priceMax, status: m.status, available: m.available, label: m.label,
      publishedAt: m.publishedAt, imageCount: m.beelden.length, card: kaartBeeld(m.beelden[m.kaart], true), tags: m.tags
    };
    if (m.cmpMin) o.compareAt = m.cmpMin;
    if (m.compareAtMax && m.compareAtMax > m.priceMin) { o.compareAtMax = m.compareAtMax; o.discountMaxPct = m.discountMaxPct; }
    ['promo', 'showroom', 'stockverkoop', 'onSale'].forEach(function (k) { if (m[k]) o[k] = true; });
    if (m.hover != null) o.hover = kaartBeeld(m.beelden[m.hover]);
    zetMaten(o, m);
    o.colorNames = kleurNamen(m);
    if (m.opties.some(function (x) { return /split/i.test(x.values.join()); })) o.split = true;
    var gv = m.varianten.filter(function (v) { return !v.m; });
    if (m.varianten.length === 1 && gv.length === 1) o.singleVariant = { id: gv[0].id, title: gv[0].options.join(' / ') || 'Standaard', price: gv[0].price };
    return o;
  }

  /* ---------------------------------------------------------------- de catalogus live maken (één keer per pagina) */
  var catLaden = null;
  L.catalogus = function () {
    if (catLaden) return catLaden;
    catLaden = Promise.all([S.feed(), TS.loadCatalog().catch(function () { return null; }), S.laadBronnen()]).then(function (r) {
      var f = r[0], C = r[1] || window.CATALOG;
      if (!f || !C || !r[2]) return null;
      pasToe(f, C);
      return C;
    }).catch(function () { return null; });
    return catLaden;
  };
  var BUILD = null;   /* aantallen en prijzen van de bouw, om alleen te wijzigen wat echt anders is */
  function pasToe(f, C) {
    var BR = BRONNEN(), basis = BASIS();
    BUILD = { tel: {} };
    C.categories.concat(C.brands).concat(C.special).forEach(function (x) { BUILD.tel[x.slug] = { n: x.count, p: x.priceMin }; });
    var bekend = {}, weg = [], gewijzigd = [], nieuw = [];
    Object.keys(BR).forEach(function (h) { BR[h].forEach(function (s) { bekend[s] = h; }); });
    (basis.weg || []).forEach(function (s) { bekend[s] = bekend[s] || '-'; });
    var houden = [];
    C.products.forEach(function (p) {
      var srcs = BR[p.handle];
      if (!srcs) { if (!p.nieuw) houden.push(p); return; }
      var live = srcs.map(function (s) { return f.idx[s]; }).filter(Boolean);
      if (!live.length) { weg.push(p.handle); return; }
      var ds = live.map(verschil);
      var m = model(live.map(function (x) { return { p: x, vals: (basis.ov || {})[x.h] || {} }; }), { titel: p.title, merk: p.brand });
      var oud = { prijs: TS.prijsHtml(p), label: p.label || '', status: p.status, naam: p.name, beeld: p.card && p.card.thumb };
      p.priceMin = m.priceMin; p.priceMax = m.priceMax; p.available = m.available;
      if (p.status !== 'verkocht' || m.status !== 'verkocht') p.status = m.status;
      if (m.cmpMin) p.compareAt = m.cmpMin; else delete p.compareAt;
      if (m.compareAtMax && m.compareAtMax > m.priceMin) { p.compareAtMax = m.compareAtMax; p.discountMaxPct = m.discountMaxPct; } else { delete p.compareAtMax; delete p.discountMaxPct; }
      ['promo', 'showroom', 'stockverkoop', 'onSale'].forEach(function (k) { if (m[k]) p[k] = true; else delete p[k]; });
      p.label = label(p);
      if (p.singleVariant) {
        var sv = m.varianten.filter(function (v) { return v.id === p.singleVariant.id; })[0];
        /* kwam er een maat of kleur bij, dan moet de klant eerst kiezen */
        if (sv && m.varianten.length === 1) p.singleVariant.price = sv.price; else delete p.singleVariant;
      }
      /* titel: alleen bij een product met één bron (een samengevoegd product heeft een eigen naam) */
      if (live.length === 1 && srcs.length === 1 && ds[0].t) {
        var t = schoonTitel(live[0].t), nm = namen(t, p.brand, p.showroom, p.stockverkoop);
        p.title = t; p.name = nm.naam; p.nameShort = nm.kop;
      }
      if (ds.some(function (d) { return d.i; }) || live.length < srcs.length) {
        if (m.kaart != null) { p.card = kaartBeeld(m.beelden[m.kaart], true); p.hover = m.hover != null ? kaartBeeld(m.beelden[m.hover]) : undefined; if (!p.hover) delete p.hover; }
        else { p.card = null; delete p.hover; }
        p.imageCount = m.beelden.length;
      }
      zetMaten(p, m);
      if (ds.some(function (d) { return d.v; }) || live.length < srcs.length) p.colorNames = kleurNamen(m);
      var nu = { prijs: TS.prijsHtml(p), label: p.label || '', status: p.status, naam: p.name, beeld: p.card && p.card.thumb };
      p._gewijzigd = Object.keys(oud).some(function (k) { return oud[k] !== nu[k]; });
      if (p._gewijzigd) gewijzigd.push(p.handle);
      houden.push(p);
    });
    var hs = {};
    houden.forEach(function (p) { hs[p.handle] = 1; });
    f.l.forEach(function (x) {
      if (bekend[x.h]) return;
      var m = model([{ p: x, vals: {} }]);
      m.cats = metPagina(m.cats); m.cat = m.cats[0];
      var h = hs[x.h] ? 'shopify-' + x.h : x.h;
      var p = catProduct(m, x.h, h);
      hs[h] = 1;
      houden.push(p);
      nieuw.push(h);
    });
    C.products = houden;
    TS.herIndex();
    /* aantallen en "vanaf"-prijzen */
    function vanaf(l) { var ps = l.filter(function (p) { return p.status === 'beschikbaar' && p.priceMin != null; }).map(function (p) { return p.priceMin; }); return ps.length ? Math.min.apply(null, ps) : null; }
    C.categories.forEach(function (c) {
      var l = houden.filter(function (p) { return (p.categories || []).indexOf(c.slug) > -1; });
      c.count = l.length;
      c.priceMin = vanaf(l.filter(function (p) { return c.slug !== 'waterbedden' || p.priceMin >= 300; }));   /* zoals vanaf_afdeling() in bouw.py */
    });
    C.brands.forEach(function (b) { var l = houden.filter(function (p) { return (p.brands || []).indexOf(b.slug) > -1; }); b.count = l.length; });
    C.special.forEach(function (s) {
      var l = houden.filter(function (p) { return s.slug === 'showroommodellen' ? (p.showroom || p.stockverkoop) : ((p.promo || p.onSale) && !p.showroom && !p.stockverkoop); });
      s.count = l.length; s.priceMin = vanaf(l);
    });
    L.stand = { weg: weg, gewijzigd: gewijzigd, nieuw: nieuw, t: f.t };
  }

  /* ---------------------------------------------------------------- pagina bijwerken: tellers, tegels, kaarten */
  function aantalTekst(n) { return n + (n === 1 ? ' product' : ' producten'); }
  function tellers() {
    var C = window.CATALOG;
    if (!C || !BUILD) return;
    var nu = {};
    C.categories.concat(C.brands).concat(C.special).forEach(function (x) { nu[x.slug] = { n: x.count, p: x.priceMin }; });
    $$('a[href*="collectie/"]').forEach(function (a) {
      var m = /collectie\/([^/?#.]+)(?:\.html)?(?:[?#]|$)/.exec(a.getAttribute('href') || '');   /* met of zonder .html (live) */
      if (!m || !nu[m[1]] || !BUILD.tel[m[1]]) return;
      var s = m[1], n = nu[s].n, oudN = BUILD.tel[s].n;
      if (n !== oudN) {
        $$('.mega__n', a).forEach(function (el) { if (/^\(\d+\)$/.test(el.textContent.trim())) el.textContent = '(' + n + ')'; });
        $$('.tegel__n', a).forEach(function (el) { if (/^\d+ producten?$/.test(el.textContent.trim())) el.textContent = aantalTekst(n); });
        $$('.index__meta', a).forEach(function (el) { el.textContent = el.textContent.replace(/^\d+ producten?/, aantalTekst(n)); });
        if (a.classList.contains('cel')) a.textContent = a.textContent.replace(/\(\d+\)$/, '(' + n + ')');   /* home: "Bekijk Vispring (28)" */
      }
      var p = nu[s].p, oudP = BUILD.tel[s].p;
      if (oudP != null && p !== oudP) {   /* niets meer te koop: geen prijs, zoals in de bouw */
        $$('.mega__prijs, .tegel__prijs', a).forEach(function (el) { if (/^vanaf /.test(el.textContent.trim())) el.textContent = p == null ? '' : 'vanaf ' + TS.prijs(p); });
      }
    });
  }
  /* kaarten van verdwenen producten weg, gewijzigde opnieuw (zelfde opmaak via TS.kaart) */
  function kaarten() {
    var C = window.CATALOG, st = L.stand;
    if (!C || !st) return;
    var weg = {}; st.weg.forEach(function (h) { weg[h] = 1; });
    var anders = {}; st.gewijzigd.forEach(function (h) { anders[h] = 1; });
    $$('.kaart[data-h]').forEach(function (k) {
      var h = k.getAttribute('data-h');
      if (weg[h]) {
        var li = k.parentNode && k.parentNode.tagName === 'LI' && !k.parentNode.classList.contains('bkaart') ? k.parentNode : k;
        li.parentNode.removeChild(li);
        return;
      }
      if (!anders[h]) return;
      var p = TS.product(h);
      if (!p) return;
      var img = k.querySelector('.plaat__a');
      var tmp = doc.createElement('div');
      tmp.innerHTML = TS.kaart(p, { sizes: img ? img.getAttribute('sizes') : null });
      var nieuw = tmp.firstChild;
      if (k.hidden) nieuw.hidden = true;
      var focus = k.contains(doc.activeElement) && doc.activeElement;   /* de link of het hartje; blur(): zie pas() in collectie.js */
      if (focus) focus.blur();
      k.parentNode.replaceChild(nieuw, k);
      if (focus) $(focus.tagName, nieuw).focus({ preventScroll: true });
    });
    TS.hartjes();
  }

  /* home: de lijst Showroommodellen. Zoals in de bouw staat er alleen wat nog te koop is, met de prijs van nu. */
  function prijslijst() {
    $$('.pl__rij').forEach(function (a) {
      var p = TS.product(/([^/?#.]+)(?:\.html)?$/.exec(a.getAttribute('href'))[1]), groep = a.closest('.pl__groep');
      if (!p || p.status !== 'beschikbaar') {
        a.parentNode.remove();
        if (!$('li', groep)) groep.remove();
        return;
      }
      $('.pl__prijs', a).textContent = TS.prijs(p.priceMin);
      var sub = $('.pl__sub', a), maat = sub.textContent.replace(/^Was €\s[\d.,]+( · )?/, '');
      sub.textContent = [p.compareAt ? 'Was ' + TS.prijs(p.compareAt) : '', maat].filter(Boolean).join(' · ');
    });
  }

  var gestart = null;
  /* lijsten en tellers van deze pagina bijwerken; daarna ts:catalogus (collectie.js, zoeken.js, verlanglijst.js, product.js) */
  L.start = function () {
    if (gestart) return gestart;
    gestart = L.catalogus().then(function (C) {
      return new Promise(function (ok) { TS.naKlik(function () { ok(C); }); });
    }).then(function (C) {
      if (!C) {
        doc.documentElement.setAttribute('data-shopify-lijst', 'terugval');
        TS.emit('bewaard', { list: TS.bewaard.list() });   /* de teller telt wat nu op de pagina Bewaard staat */
        return null;
      }
      tellers();
      kaarten();
      prijslijst();
      doc.documentElement.setAttribute('data-shopify-lijst', 'ok');
      TS.emit('catalogus', L.stand);
      return C;
    });
    return gestart;
  };

  /* ---------------------------------------------------------------- productpagina: html (zelfde opmaak als bouw_paginas.py) */
  function bxl(v) { var m = /^\s*(\d{2,3})\s*\/\s*(\d{3})\s*(cm)?\s*$/.exec(String(v)); return m ? [parseInt(m[1], 10), parseInt(m[2], 10)] : null; }
  function toonWaarde(v) { return String(v).replace(/\s*=>\s*/g, ': '); }
  function optieNaam(o) { return { 'Afmetingen in cm': 'Afmeting', 'Maat in cm': 'Maat' }[o.name] || o.name; }
  /* de opties als fieldsets + de data voor product.js. oudeStalen: {waarde: inhoud van het staal} van de gebouwde pagina */
  function optiesHtml(m, oudeStalen) {
    var out = [], data = [];
    m.opties.forEach(function (o, oi) {
      var vals = o.values, info = { name: o.name, values: vals };
      if (vals.length <= 1) {
        /* niets te kiezen, wel iets om te weten (bv. de maat 260/220); niet als het al in de naam staat */
        info.type = 'vast';
        if (vals.length && vals[0] !== 'Standaard' && m.naam.indexOf(vals[0]) === -1 && m.varianten.every(function (v) { return v.options[oi] != null; })) {
          info.toon = true;
          out.push('<p class="optie"><span class="optie__label">' + esc(optieNaam(o)) + '</span> <span class="optie__gekozen">' +
            esc(toonWaarde(vals[0])) + (/in cm$/.test(o.name) ? ' cm' : '') + '</span></p>');
        }
        data.push(info); return;
      }
      var bl = vals.map(bxl);
      var b0 = {}, l0 = {};
      bl.forEach(function (x) { if (x) { b0[x[0]] = 1; l0[x[1]] = 1; } });
      if (MAAT_OPTIES.indexOf(o.name) > -1 && bl.every(Boolean) && Object.keys(b0).length > 1 && Object.keys(l0).length > 1) {
        info.type = 'maat2'; info.bxl = {};
        vals.forEach(function (v, i) { info.bxl[v] = bl[i]; });
        var br = Object.keys(b0).map(Number).sort(function (a, b) { return a - b; }), le = Object.keys(l0).map(Number).sort(function (a, b) { return a - b; });
        var hulp = m.cat === 'dekbedden' ? '<a class="optie__hulp tlink" href="' + TS.url('advies/dekbed-maat.html') + '">Hoe groot moet een dekbed zijn?</a>' : '';
        out.push('<fieldset class="optie" data-optie="' + oi + '" data-deel="b"><legend class="optie__label">Breedte <span class="optie__gekozen" data-gekozen></span></legend>' + hulp +
          '<div class="knoppen">' + br.map(function (b) { return '<input class="vh-input" type="radio" name="o' + oi + 'b" id="o' + oi + 'b' + b + '" value="' + b + '"><label class="kn" for="o' + oi + 'b' + b + '">' + b + '<span class="vh"> cm</span></label>'; }).join('') + '</div></fieldset>');
        out.push('<fieldset class="optie" data-optie="' + oi + '" data-deel="l"><legend class="optie__label">Lengte <span class="optie__gekozen" data-gekozen></span></legend>' +
          '<div class="knoppen">' + le.map(function (l) { return '<input class="vh-input" type="radio" name="o' + oi + 'l" id="o' + oi + 'l' + l + '" value="' + l + '"><label class="kn" for="o' + oi + 'l' + l + '">' + l + '<span class="vh"> cm</span></label>'; }).join('') +
          '</div><p class="optie__uitleg vh" id="o' + oi + 'uitleg">Niet elke combinatie van breedte en lengte bestaat; die knoppen zijn uitgeschakeld.</p></fieldset>');
      } else if (o.name === 'Kleur') {
        info.type = 'kleur';
        var stalen = vals.map(function (v, vi) {
          var inner = oudeStalen && oudeStalen[v];
          if (inner == null) {
            var bi = m.kleurBeeld[v];
            inner = '<span class="vh">' + esc(v) + '</span>' + (bi != null && m.beelden[bi] ? '<img src="' + esc(m.beelden[bi].staal) + '" alt="" loading="lazy" decoding="async" width="40" height="40">' : '');
          }
          var hex = (oudeStalen && oudeStalen['#' + v]) || '#ccc';
          return '<span class="staal-w"' + (vi >= 24 ? ' data-extra' : '') + '><input class="vh-input" type="radio" name="o' + oi + '" id="o' + oi + 'v' + vi + '" value="' + esc(v) + '">' +
            '<label class="staal" for="o' + oi + 'v' + vi + '" style="--staal:' + esc(hex) + '" title="' + esc(v) + '">' + inner + '</label></span>';
        });
        var meer = vals.length > 24 ? '<button class="tlink optie__meer" type="button" data-alle-kleuren>Toon alle ' + vals.length + ' kleuren</button>' : '';
        out.push('<fieldset class="optie optie--kleur" data-optie="' + oi + '"><legend class="optie__label">Kleur: <span class="optie__gekozen" data-gekozen>kies een kleur</span></legend>' +
          '<div class="stalen-kies">' + stalen.join('') + '</div>' + meer + '</fieldset>');
      } else {
        info.type = 'knop';
        out.push('<fieldset class="optie" data-optie="' + oi + '"><legend class="optie__label">' + esc(optieNaam(o)) + ' <span class="optie__gekozen" data-gekozen></span></legend>' +
          '<div class="knoppen">' + vals.map(function (v, vi) { return '<input class="vh-input" type="radio" name="o' + oi + '" id="o' + oi + 'v' + vi + '" value="' + esc(v) + '"><label class="kn" for="o' + oi + 'v' + vi + '">' + esc(toonWaarde(v)) + '</label>'; }).join('') +
          '</div></fieldset>');
      }
      data.push(info);
    });
    return { html: out.join(''), data: data };
  }
  L.optiesHtml = optiesHtml;
  /* volgorde van de foto's in de galerij en de html */
  function galerij(m, kop, merk) {
    var b = m.beelden;
    if (!b.length) return { html: '<div class="gal gal--leeg"><div class="plaat plaat--leeg plaat--groot"><span class="plaat__merk">' + esc(merk) + '</span><span class="plaat__naam">' + esc(kop) + '</span></div></div>', volg: [] };
    var volg = b.map(function (x, i) { return i; });
    if (m.kaart) { volg.splice(volg.indexOf(m.kaart), 1); volg.unshift(m.kaart); }
    if (m.kaart != null && b[m.kaart].klein) {
      var g = -1; for (var i = 0; i < b.length; i++) if (!b[i].klein) { g = i; break; }
      if (g > -1) { volg.splice(volg.indexOf(g), 1); volg.unshift(g); }
    }
    var n = b.length, ar = 1.0;
    /* alt: naam zoals op de site + kleur van die foto; dezelfde alt een tweede keer krijgt ", foto N" (galerij_alt() in bouw_paginas.py) */
    var kleurVan = {}, gezien = {};
    Object.keys(m.kleurBeeld || {}).forEach(function (k) { if (kleurVan[m.kleurBeeld[k]] == null) kleurVan[m.kleurBeeld[k]] = k; });
    var dias = volg.map(function (i, k) {
      var x = b[i];
      var cls = 'dia dia--wit' + (x.klein ? ' dia--klein' : '');
      var stijl = x.klein ? ' style="--nw:' + x.w + 'px;--nh:' + x.h + 'px"' : '';
      var ss = x.w > x.tw ? ' srcset="' + esc(x.thumb) + ' ' + x.tw + 'w, ' + (x.mid ? esc(x.mid) + ' ' + x.mw + 'w, ' : '') + esc(x.src) + ' ' + x.w + 'w" sizes="(min-width: 1024px) 55vw, 100vw"' : '';
      var alt = merk + ' ' + kop + (kleurVan[i] != null ? ', kleur ' + kleurVan[i] : '');
      if (gezien[alt]) alt += ', foto ' + (k + 1);
      gezien[alt] = 1;
      return '<li class="' + cls + '" data-i="' + i + '"' + stijl + '><button class="dia__knop" type="button" data-zoom="' + k + '" aria-label="Vergroot foto ' + (k + 1) + ' van ' + n + '">' +
        '<img src="' + esc(x.w <= x.tw ? x.thumb : x.src) + '"' + ss + ' width="' + x.w + '" height="' + x.h + '" alt="' + esc(alt) + '"' + (k ? ' loading="lazy"' : ' fetchpriority="high"') + ' decoding="async"></button></li>';
    });
    var duimen = n > 1 ? volg.map(function (i, k) {
      return '<li><button class="duim duim--wit" type="button" data-naar="' + k + '" aria-label="Toon foto ' + (k + 1) + '"' + (k ? '' : ' aria-current="true"') + '>' +
        '<img src="' + esc(b[i].mini) + '" width="64" height="64" alt="" loading="lazy" decoding="async"></button></li>';
    }) : [];
    var pijlen = n > 1 ? '<button class="gal__pijl gal__pijl--vorig" type="button" data-vorig aria-label="Vorige foto">' + TS.icoon('pijl-links') + '</button>' +
      '<button class="gal__pijl gal__pijl--volg" type="button" data-volgend aria-label="Volgende foto">' + TS.icoon('pijl') + '</button>' +
      '<p class="gal__tel" aria-live="polite"><span data-tel>1</span> van ' + n + '</p>' : '';
    return {
      html: '<div class="gal" data-galerij style="--ar:' + ar.toFixed(3) + '"><ul class="gal__spoor" data-spoor aria-label="Foto\'s van ' + esc(kop) + '">' + dias.join('') + '</ul>' + pijlen +
        (duimen.length ? '<ul class="gal__duimen">' + duimen.join('') + '</ul>' : '') + '</div>',
      volg: volg
    };
  }
  /* product-data voor product.js uit een model (opties met hun soort) */
  function pdata(m, opt, volg, extra) {
    var pos = {}; volg.forEach(function (i, n) { pos[i] = n; });
    var kleurPos = {}; Object.keys(m.kleurBeeld).forEach(function (k) { if (pos[m.kleurBeeld[k]] != null) kleurPos[k] = pos[m.kleurBeeld[k]]; });
    var kb = m.kaart != null ? m.beelden[m.kaart] : null;
    var P = {
      options: opt.data,
      variants: m.varianten.map(function (v) { var x = { id: v.id, o: v.options, p: v.price, c: v.compareAtPrice, a: v.available, i: v.image, bron: v.bron }; if (v.m) x.m = true; return x; }),
      imagePos: pos, colorPos: kleurPos, thumb: kb ? kb.thumb : null, thumbBg: kb ? 'white' : null, mini: kb ? kb.mini : null,
      isBed: m.isBed, gratisLev: m.gratisLev, uniek: m.showroom, priceMin: m.priceMin, priceMax: m.priceMax, status: m.status
    };
    Object.keys(extra || {}).forEach(function (k) { P[k] = extra[k]; });
    return P;
  }
  function prijsBlok(m) {
    var hoofdP = m.priceMin === m.priceMax ? TS.prijs(m.priceMin) : 'Vanaf ' + TS.prijs(m.priceMin);
    return '<span class="prijs__nu">' + hoofdP + '</span>' + (m.cmpMin ? ' <s class="prijs__oud"><span class="vh">was </span>' + TS.prijs(m.cmpMin) + '</s>' : '');
  }
  function koopRij(m) {
    return '<div class="koop__rij">' + (m.showroom ? '' : '<div class="stapper" data-stapper><button type="button" data-min aria-label="Eén minder">' + TS.icoon('min') + '</button>' +
      '<label class="vh" for="aantal">Aantal</label><input id="aantal" type="number" inputmode="numeric" min="1" max="99" value="1" data-aantal-veld>' +
      '<button type="button" data-plus aria-label="Eén meer">' + TS.icoon('plus') + '</button></div>') +
      '<button class="knop knop--vol koop__knop" type="submit" data-in-mand>In winkelmand</button></div>' +
      '<p class="koop__melding" data-koop-melding aria-live="polite"></p>';
  }
  function nietTeKoop(status) {
    return '<p class="koop__weg">' + (status === 'verkocht' ? 'Dit model is verkocht.' : 'Dit product is momenteel uitverkocht.') + '</p>' +
      '<p><a class="knop knop--vol" href="' + TS.url('bezoek.html') + '#contact">Vraag naar een alternatief</a></p>';
  }
  function koopBalk(m) {
    return '<div class="koopbalk" data-koopbalk aria-hidden="true"><p class="koopbalk__prijs prijs" data-balk-prijs>' + prijsBlok(m) + '</p>' +
      '<button class="knop knop--vol" type="button" data-balk-knop tabindex="-1"><span class="lang">In winkelmand</span><span class="kort">In mand</span></button></div>';
  }
  /* vaste stukken uit product/index.html (<template data-pd="...">), gemaakt door de bouw: adres en levering op één plaats */
  function stuk(naam) { var t = $('template[data-pd="' + naam + '"]'); return t ? t.innerHTML : ''; }

  function rij(titel, lijst, id, url, linktekst) {
    if (!lijst.length) return '';
    return '<section class="rij" aria-labelledby="' + id + '" data-rij><div class="rij__kop"><h2 id="' + id + '">' + esc(titel) + '</h2>' +
      '<a class="tlink" href="' + TS.url(url) + '">' + esc(linktekst) + '</a><span class="rij__pijlen"><button type="button" data-rij-vorig aria-label="Vorige producten">' + TS.icoon('pijl-links') + '</button>' +
      '<button type="button" data-rij-volg aria-label="Volgende producten">' + TS.icoon('pijl') + '</button></span></div>' +
      '<ul class="rij__spoor" data-rij-spoor>' + lijst.map(function (p) { return '<li>' + TS.kaart(p, { sizes: '(min-width: 1024px) 21vw, 62vw' }) + '</li>'; }).join('') + '</ul></section>';
  }
  function bijzaak(p, afd) {   /* zoals bijzaak() in bouw.py */
    return p.category !== afd || (afd === 'kussens' && (TS.GEEN_HOOFDKUSSEN.test(p.title) || /kinderkussen/i.test(p.title))) ||
      (afd === 'verzorging' && /homespray/i.test(p.title));
  }
  function aanbevolen(l, afd) {   /* zoals sorteer_aanbevolen() in bouw.py */
    var st = { beschikbaar: 0, uitverkocht: 1, verkocht: 2 };
    return l.slice().sort(function (a, b) {
      return ((a.card ? 0 : 1) - (b.card ? 0 : 1)) || ((st[a.status] || 0) - (st[b.status] || 0)) ||
        (afd ? bijzaak(a, afd) - bijzaak(b, afd) : 0) || (CAT_VOLG.indexOf(a.category) - CAT_VOLG.indexOf(b.category)) || ((a.priceMin || 0) - (b.priceMin || 0));
    });
  }

  /* ---------------------------------------------------------------- gebouwde productpagina bijwerken */
  /* product weg uit Shopify: noindex, zodat Google de pagina niet als lege pagina (soft 404) bewaart tot de volgende bouw */
  function geenIndex() {
    var m = $('meta[name="robots"]');
    if (m && !/noindex/.test(m.getAttribute('content') || '')) m.setAttribute('content', 'noindex,follow');
  }

  function toonWeg(api) {
    var main = api.main;
    main.setAttribute('data-weg', '');
    geenIndex();
    var kr = $$('.kruimel a', main)[1];
    var url = kr ? kr.getAttribute('href') : TS.url('index.html') + '#afdelingen';
    var naam = kr ? kr.textContent : 'onze afdelingen';
    var blok = $('.pd__prijsblok', main);
    var html = '<div class="pd__weg" role="status"><p class="pd__weg-kop">Dit product is niet meer beschikbaar.</p>' +
      '<p>Kijk gerust wat we nog hebben in <a href="' + esc(url) + '">' + esc(naam.toLowerCase()) + '</a>, of kom langs in de showroom.</p>' +
      '<p><a class="knop knop--vol" href="' + esc(url) + '">Naar ' + esc(naam.toLowerCase()) + '</a></p></div>';
    if (blok) blok.innerHTML = html; else main.insertAdjacentHTML('afterbegin', html);
    if (api.form) api.form.parentNode.removeChild(api.form);
    var balk = $('[data-koopbalk]', main); if (balk) balk.parentNode.removeChild(balk);
    var lab = $('.pd__label', main); if (lab) lab.parentNode.removeChild(lab);
  }
  /* label, koopknop en koopbalk volgens de stand in Shopify: te koop, uitverkocht of verkocht (zoals de bouw ze zet) */
  function koopStaat(api, m) {
    var P = api.P, main = api.main;
    var lab = $('.pd__label', main), tekst = m.label;
    if (tekst !== (lab ? lab.textContent : '')) {
      if (lab) lab.parentNode.removeChild(lab);
      if (tekst) $('.pd__prijs', main).insertAdjacentHTML('afterend', '<span class="pd__label">' + esc(tekst) + '</span>');
    }
    /* van een showroommodel is er één: dan is er geen aantal te kiezen (koopRij) */
    if (P.status === m.status && !!P.uniek === !!m.showroom) return;
    P.status = m.status; P.uniek = m.showroom;
    var koopbaar = m.status === 'beschikbaar';
    var lig = $('[data-liggen]', main);   /* een verkocht showroommodel staat niet meer in de showroom */
    if (lig && !(koopbaar && m.showroom)) lig.textContent = lig.getAttribute('data-liggen');
    TS.metFocus(main, function () {
      $$('.koop__rij, .koop__melding, .koop__weg, .koop__weg + p, [data-koopbalk]', main).forEach(function (x) { x.parentNode.removeChild(x); });
      $('[data-bewaar]', api.form).insertAdjacentHTML('beforebegin', koopbaar ? koopRij(m) : nietTeKoop(m.status));
    });
    if (koopbaar) { main.insertAdjacentHTML('beforeend', koopBalk(m)); api.koopbalk(); }
    api.teken();
  }
  L.productPagina = function (api, l) {
    if (!api || !l || l.mislukt) return;
    var P = api.P, main = api.main;
    if (l.weg) { toonWeg(api); main.setAttribute('data-shopify-live', 'weg'); return; }
    var BR = BRONNEN(), srcs = BR[P.handle] || Object.keys(l.prods);
    var live = srcs.map(function (h) { return l.prods[h]; }).filter(Boolean);
    var ds = live.map(verschil);
    var deels = live.length < srcs.length;
    var wat = { t: srcs.length === 1 && ds[0].t, b: ds.some(function (d) { return d.b; }), i: deels || ds.some(function (d) { return d.i; }), v: deels || ds.some(function (d) { return d.v; }) };
    /* andere varianten: ook de galerij opnieuw (de beeldindexen van de varianten horen bij de nieuwe galerij) */
    if (wat.v) wat.i = true;
    var basis = BASIS();
    var h1el = $('.pd__h1', main), kop = (h1el && (h1el.getAttribute('data-kop') || h1el.textContent)) || P.name;
    var leden = live.map(function (x) { return { p: x, vals: (basis.ov || {})[x.h] || {} }; });
    var m = model(leden, { titel: wat.t ? null : '-', merk: P.brand });
    koopStaat(api, m);
    if (P.isBed && wat.b) { P.gratisLev = m.gratisLev; zetLevering(main, m); }
    if (!wat.t && !wat.b && !wat.i && !wat.v) { main.setAttribute('data-shopify-live', 'gelijk'); return; }
    var gedaan = [];
    if (wat.t) {
      var nm = namen(schoonTitel(live[0].t), P.brand, m.showroom, m.stockverkoop);
      var h1 = $('.pd__h1', main);
      if (h1) { h1.innerHTML = h1Html(P.brand, nm.kop, nm.klein); h1.setAttribute('data-kop', nm.kop); h1.classList.toggle('pd__h1--lang', h1Lang(P.brand, nm.kop)); }
      var steun = $('.pd__steun', main);
      if (nm.steun) { if (steun) steun.textContent = nm.steun; else if (h1) h1.insertAdjacentHTML('afterend', '<p class="pd__steun">' + esc(nm.steun) + '</p>'); }
      else if (steun) steun.parentNode.removeChild(steun);
      var kr = $('.kruimel [aria-current]', main); if (kr) kr.textContent = nm.kop;
      doc.title = seoTitel(P.brand, P.category, nm.kop, nm.steun, m.showroom, m.stockverkoop, nm.klein);
      P.name = nm.naam; kop = nm.kop;
      gedaan.push('titel');
    }
    if (wat.b) {
      var sec = $('.pd__beschr', main);
      if (sec) {
        $$('.beschr, .beschr + button', sec).forEach(function (x) { x.parentNode.removeChild(x); });
        sec.insertAdjacentHTML('beforeend', beschrijvingHtml(m.beschrRaw, [live[0].t, kop], keuzeRegels(leden, m.beschrRaw)));
        api.leesMeer();
        gedaan.push('beschrijving');
      }
    }
    if (wat.i) {
      var g = galerij(m, kop, P.brand);
      var pod = $('.pd__podium', main);
      if (pod) TS.metFocus(pod, function () { pod.innerHTML = g.html; api.galerijInit(); });
      var kb = m.kaart != null ? m.beelden[m.kaart] : null;
      P.thumb = kb ? kb.thumb : null; P.mini = kb ? kb.mini : null; P.thumbBg = kb ? 'white' : null;
      gedaan.push('fotos');
    }
    if (wat.i) {
      {
        /* stalen van de gebouwde pagina hergebruiken (beeld en kleur) */
        var oud = {};
        $$('fieldset.optie--kleur label.staal', api.form || main).forEach(function (lab) {
          var inp = lab.previousElementSibling;
          if (!inp) return;
          var kl = lab.cloneNode(true); $$('[data-uit-sr]', kl).forEach(function (x) { x.parentNode.removeChild(x); });
          oud[inp.value] = kl.innerHTML; oud['#' + inp.value] = lab.style.getPropertyValue('--staal');
        });
        m.naam = P.name;
        var opt = optiesHtml(m, oud);
        var nieuwP = pdata(m, opt, g.volg, {});
        P.imagePos = nieuwP.imagePos; P.colorPos = nieuwP.colorPos;
        api.zetOpties(nieuwP.options, nieuwP.variants, opt.html);
        if (wat.v) gedaan.push('varianten');
      }
    }
    main.setAttribute('data-shopify-live', gedaan.join(' ') || 'gelijk');
  };

  /* ---------------------------------------------------------------- product/index.html?p=<handle in Shopify> */
  function melding(main, kop, tekst) {
    main.innerHTML = '<div class="pd pd--melding"><div class="pd__kolom"><nav class="kruimel" aria-label="Kruimelpad"><a href="' + TS.url('index.html') + '">Home</a> / <span aria-current="page">Product</span></nav>' +
      '<h1 class="pd__h1" tabindex="-1">' + esc(kop) + '</h1><p>' + tekst + '</p>' +
      '<p class="pd__melding-knoppen"><a class="knop knop--vol" href="' + TS.url('index.html') + '#afdelingen">Bekijk onze afdelingen</a> <a class="tlink" href="' + TS.url('zoeken.html') + '">Zoek in de collectie</a></p></div></div>';
    main.removeAttribute('aria-busy');
  }
  L.dynamisch = function () {
    var main = $('main[data-dynamisch]');
    if (!main) return;
    var h = '';
    try { h = new URLSearchParams(location.search).get('p') || ''; } catch (e) { h = ''; }
    h = h.trim().slice(0, 255);
    if (!h) { melding(main, 'Dit product vinden we niet', 'Er staat geen product in deze link.'); return; }
    S.laadBronnen().then(function () {
      /* staat het op onze site (als product of als bron van een product)? dan naar die pagina */
      var BR = BRONNEN(), eigen = BR[h] ? h : null;
      if (!eigen) Object.keys(BR).some(function (k) { if (BR[k].indexOf(h) > -1) { eigen = k; return true; } return false; });
      if (eigen) { location.replace(TS.url('product/' + encodeURIComponent(eigen) + '.html')); return 'omleiden'; }
      return S.bron(h, !S.feedVers());
    }).then(function (x) {
      if (x === 'omleiden') return;
      if (x === null) {
        melding(main, 'Dit product kunnen we nu niet tonen', 'De gegevens van dit product konden niet geladen worden. Probeer het zo meteen opnieuw, of bel ons gerust.');
        return;
      }
      if (!x) return;
      if (x.weg) {
        melding(main, 'Dit product is niet meer beschikbaar', 'Kijk gerust wat we nog hebben in onze afdelingen, of kom langs in de showroom.');
        doc.title = 'Niet meer beschikbaar · 2-Sleep';
        return;
      }
      return TS.loadCatalog().catch(function () { return null; }).then(function () { tekenDynamisch(main, x); });
    });
  };
  function tekenDynamisch(main, x) {
    var m = model([{ p: x, vals: {} }]);
    m.cats = metPagina(m.cats); m.cat = m.cats[0];
    var C = window.CATALOG;
    var handle = x.h;
    if (C && C.products.some(function (p) { return p.handle === handle && !p.shopifyHandle; })) handle = 'shopify-' + x.h;
    var mslug = merkSlug(m.merk), merkLink = heeftPagina(mslug) ? '<a href="' + TS.url('collectie/' + mslug + '.html') + '">' + esc(m.merk) + '</a>' : esc(m.merk);
    var cnaam = catNaam(m.cat), curl = 'collectie/' + m.cat + '.html';
    var g = galerij(m, m.kop, m.merk);
    var opt = optiesHtml(m, null);
    var url = 'product/index.html?p=' + encodeURIComponent(x.h);
    var P = pdata(m, opt, g.volg, { handle: handle, name: m.naam, brand: m.merk, category: m.cat, dynamisch: true, bronnen: [x.h], url: url });
    var bed = m.isBed ? (m.showroom || m.stockverkoop ? '-showroom' : /boxsprings/.test(m.cat) ? '-bed' : '-matras') : '';
    var koopbaar = m.status === 'beschikbaar';
    var koop = koopbaar ? koopRij(m) : nietTeKoop(m.status);
    var lab = m.label ? '<span class="pd__label">' + esc(m.label) + '</span>' : '';
    var details = '<div><dt>Merk</dt><dd>' + merkLink + '</dd></div><div><dt>Afdeling</dt><dd><a href="' + TS.url(curl) + '">' + esc(cnaam) + '</a></dd></div>';
    var extraDet = '<details class="uitklap"><summary>Details</summary><dl class="details">' + details + '</dl></details>' +
      '<details class="uitklap"><summary>Levering en retour</summary><p>' + stuk('levering' + bed) + '</p></details>' +
      (m.cat === 'kussens' && !TS.GEEN_HOOFDKUSSEN.test(x.t) ? stuk('testkussen') : '');
    var zelfde = C ? aanbevolen(C.products.filter(function (p) { return (p.categories || []).indexOf(m.cat) > -1 && p.handle !== handle; }), m.cat).slice(0, 12) : [];
    var merkL = C ? aanbevolen(C.products.filter(function (p) { return (p.brands || []).indexOf(mslug) > -1 && p.handle !== handle && zelfde.slice(0, 6).indexOf(p) === -1; })).slice(0, 12) : [];
    main.innerHTML = '<div class="pd"><div class="pd__podium">' + g.html + '</div><div class="pd__kolom">' +
      '<nav class="kruimel" aria-label="Kruimelpad"><a href="' + TS.url('index.html') + '">Home</a> / <a href="' + TS.url(curl) + '">' + esc(cnaam) + '</a> / <span aria-current="page">' + esc(m.kop) + '</span></nav>' +
      '<h1 class="pd__h1' + (h1Lang(m.merk, m.kop) ? ' pd__h1--lang' : '') + '" data-kop="' + esc(m.kop) + '">' + h1Html(m.merk, m.kop, m.klein) + '</h1>' +
      (m.steun ? '<p class="pd__steun">' + esc(m.steun) + '</p>' : '') +
      '<p class="pd__sub">Van ' + merkLink + ', uit onze afdeling <a href="' + TS.url(curl) + '">' + esc(cnaam.toLowerCase()) + '</a>.</p>' +
      '<div class="pd__prijsblok"><p class="pd__prijs prijs" data-prijs>' + prijsBlok(m) + '</p>' + lab + '<p class="pd__btw">Prijzen incl. btw</p></div>' +
      '<form class="koop" data-koop novalidate>' + opt.html + koop +
      '<button class="tknop" type="button" data-bewaar="' + esc(handle) + '" aria-pressed="false">' + TS.icoon('hart') + '<span data-bewaar-tekst>Bewaar</span></button></form>' +
      (m.isBed ? stuk(m.showroom && koopbaar ? 'liggen-showroom' : 'liggen') : '') +
      stuk('service' + bed) +
      '<section class="pd__beschr" aria-labelledby="beschr-kop"><h2 id="beschr-kop" class="vh">Beschrijving</h2>' + beschrijvingHtml(m.beschrRaw, [x.t, m.titel, m.kop]) + '</section>' +
      extraDet + '</div></div>' +
      rij('Meer uit ' + cnaam, zelfde, 'meer-cat', curl, alleTekst(cnaam)) + (heeftPagina(mslug) ? rij('Meer van ' + m.merk, merkL, 'meer-merk', 'collectie/' + mslug + '.html', 'Alles van ' + m.merk) : '') +
      '<section class="rij" aria-labelledby="recent-kop" data-recent hidden><div class="rij__kop"><h2 id="recent-kop">Recent bekeken</h2></div><ul class="rij__spoor" data-rij-spoor></ul></section>' +
      (koopbaar ? koopBalk(m) : '');
    zetLevering(main, m);
    main.setAttribute('data-handle', handle);
    main.removeAttribute('aria-busy');
    var titel = seoTitel(m.merk, m.cat, m.kop, m.steun, m.showroom, m.stockverkoop, m.klein);
    doc.title = titel;
    var md = $('meta[name="description"]');
    var tekst = tekstVan(m.beschrRaw);
    if (md) md.setAttribute('content', tekst ? kortZin(tekst, 160) : seoNaam(m.merk, m.cat, m.kop, m.steun, m.klein) + ' bij 2-Sleep in Heers.');
    var data = doc.createElement('script');
    data.type = 'application/json'; data.id = 'product-data';
    data.textContent = JSON.stringify(P);
    main.parentNode.insertBefore(data, main.nextSibling);
    TS.rijen(main);
    TS.hartjes();
    /* product.js doet de rest (galerij, opties, mand, koopbalk), zoals op een gebouwde pagina */
    var s = doc.createElement('script');
    s.src = R + 'assets/js/product.js?v=' + S.versie;
    doc.body.appendChild(s);
  }
})();
