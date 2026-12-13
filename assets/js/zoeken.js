/* 2-Sleep voorbeeldshop · zoeken (bouwer 2).
   Zoekpaneel met directe resultaten onder de kop (op gsm volledig scherm) en de resultatenpagina zoeken.html?q=.
   Zoekt in window.CATALOG (titel > merk > afdeling > materiaal, maat, kleur en tags), zonder accenten: "hastens" vindt Hästens. */
(function () {
  'use strict';
  var TS = window.TS;
  if (!TS) return;
  var $ = TS.$, $$ = TS.$$, esc = TS.esc, doc = document, body = doc.body, R = TS.root || '';
  var ZOEK_IC = '<svg class="ic" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg>';
  var mini = TS.miniVan || function () { return ''; };

  /* ---------------------------------------------------------------- zoekmotor */
  function norm(s) {
    return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
      /* een maat is altijd "180/200", ook als er "180x200", "180 op 200 cm" of "180/200cm" staat */
      .replace(/(\d{2})\s*(?:[x×/]|op)\s*(?=\d{2})/g, '$1/').replace(/(\d)\s*cm\b/g, '$1 ')
      .replace(/[®™]/g, '').replace(/['’]s\b/g, '').replace(/[^a-z0-9/]+/g, ' ').trim();
  }
  /* een merk is ook in één woord te vinden: "belladonna", "2sleep" */
  function merkTekst(naam) { return norm(naam) + ' ' + norm(naam).replace(/ /g, ''); }
  /* een boxspring is een bed (zo heet ook het eerste menu), en niet elke boxspring heeft dat woord in zijn naam */
  function bed(afdeling) { return /boxsprings$/.test(afdeling) ? ' bed boxspring' : ''; }
  /* pagina's die je ook via zoeken vindt, met andere woorden ervoor */
  var PAGINAS = [
    ['Verzenden', 'verzenden.html', 'levering leveren levertijd bezorgen verzendkosten afhalen'],
    ['Retourneren', 'retourneren.html', 'retour ruilen terugsturen terugbrengen terugbetaling'],
    ['Betalen', 'betalen.html', 'betaling overschrijving bancontact visa mastercard paypal'],
    ['Bezoek onze showroom in Heers', 'bezoek.html', 'openingsuren openingstijden uren adres route winkel contact telefoon afspraak heers limburg haspengouw sint-truiden showroom'],
    ['Blog', 'blog/index.html', 'artikels artikel nieuws tips'],
    ['Textiel en beddengoed', 'textiel.html', 'bedlinnen beddengoed'],
    ['Maatkasten en dressings', 'maatkasten.html', 'kast kleerkast inloopkast maatwerk op maat'],
    ['TAILORmade by 2-Sleep', 'tailormade.html', 'bed rond maatwerk op maat'],
    ['Testkussens en proefslapen', 'testslapen.html', 'hotel'],
    ['De slaapwijzer', 'slaapwijzer.html', 'keuzehulp'],
    ['Onze merken', 'merken.html', ''],
    ['Ons verhaal', 'ons-verhaal.html', 'over ons'],
    ['Veelgestelde vragen', 'faq.html', 'faq'],
    ['Algemene voorwaarden', 'algemene-voorwaarden.html', 'garantie'],
    ['Privacy policy', 'privacy.html', ''],
    ['Cookie policy', 'cookies.html', '']
  ].map(function (x) { return { title: x[0], url: x[1], zoek: norm(x[0] + ' ' + x[2]) }; });
  /* ALLES = alles waarop je kunt zoeken; WOORDEN = de woorden uit titels, merken, afdelingen, materialen en pagina's */
  var IDX = null, CATNAAM = {}, ALLES = '', WOORDEN = [], STOF = {};
  function index() {
    if (IDX || !window.CATALOG) return IDX;
    var C = window.CATALOG;
    C.categories.forEach(function (c) { CATNAAM[c.slug] = c.name; });
    var AFD = {}; C.categories.forEach(function (c, i) { AFD[c.slug] = i; });
    IDX = C.products.map(function (p, i) {
      return {
        p: p, i: i, afd: AFD[p.category] != null ? AFD[p.category] : 99,
        t: ' ' + norm(p.title + ' ' + p.name + bed(p.category)) + ' ',
        b: ' ' + merkTekst(p.brand) + ' ',
        c: ' ' + norm((CATNAAM[p.category] || p.category) + bed(p.category)) + ' ',
        /* de andere afdelingen tellen iets minder: een waterbedconditioner staat ook bij Wasparfum & verzorging */
        m: ' ' + norm((p.materials || []).concat(p.sizes || [], p.split ? 'split' : [], (p.categories || []).map(function (s) { return CATNAAM[s] || s; })).join(' ')) + ' ',
        /* wat je binnen het product kiest: hardheid, vorm, hoekhoogte, warmteklasse */
        z: ' ' + norm((p.keuzes || []).join(' ')) + ' ',
        k: ' ' + norm((p.colorNames || []).map(function (n) { return n + ' ' + n.replace(/\s/g, ''); }).join(' ')) + ' ',
        /* niet de tag "Promotie": die blijft vaak staan als de korting stopt */
        g: ' ' + norm((p.tags || []).filter(function (t) { return t !== 'Promotie'; }).concat(p.promo || p.onSale ? 'promotie' : []).join(' ')) + ' '
      };
    });
    /* materialen: "donskussen" en "latexmatras" zijn een materiaal en een product */
    STOF = {};
    C.products.forEach(function (p) { norm((p.materials || []).join(' ')).split(' ').forEach(function (x) { if (x.length > 2) STOF[x] = 1; }); });
    var w = {};
    IDX.map(function (x) { return x.t + x.b + x.c + x.m + x.z; }).concat(Object.keys(SYN), PAGINAS.map(function (x) { return x.zoek; })).join(' ').split(' ').forEach(function (x) { w[x] = 1; });
    WOORDEN = Object.keys(w);
    IDX.forEach(function (x) { x.s = x.c.trim().split(' ').reduce(function (l, y) { return l.concat(y, enkelvoud(y)); }, []); });   /* de eigen afdeling, ook in het enkelvoud */
    ALLES = ' ' + IDX.map(function (x) { return x.k + x.g; }).concat(WOORDEN, C.advice.map(function (a) { return norm(a.title + ' ' + (a.zoek || '')); })).join(' ') + ' ';
    return IDX;
  }
  /* gewone namen voor een bedmaat, met de breedte van het bed (van, tot). Een dekbed is 60 cm breder: de richtlijn van advies/dekbed-maat.html */
  var BEDMAAT = { eenpersoons: [0, 120], twijfelaar: [120, 140], tweepersoons: [140, 999], litsjumeaux: [160, 999], queensize: [160, 999], kingsize: [180, 999] };
  function bedmaat(p, m) {
    var c = p.category, dek = /^dekbed/.test(c) ? 60 : 0;
    if (!/^dekbed|boxsprings|matras|toppers|waterbedden|hoeslakens/.test(c) || !(p.sizes || []).length) return true;   /* geen maat om op te letten */
    return p.sizes.some(function (s) { var b = parseInt(s, 10) - dek; return b >= m[0] && b <= m[1]; });
  }
  /* de woorden waarop we zoeken: zonder "van", "voor" ..., en "tempurkussen" zijn er twee */
  var STOP = ['de', 'het', 'een', 'van', 'voor', 'met', 'en', 'in', 'of', 'bij', 'onze', 'mijn', 'kopen', 'te', 'koop', 'ik', 'zoek', 'wil', 'nodig', 'goedkoop', 'goedkope', 'goedkoopste'];
  function tokens(q) {
    var n = norm(q).replace(/\b(?:1|een) ?perso(?:ons|on\b)/g, ' eenpersoons ').replace(/\b(?:2|twee) ?perso(?:ons|nen)/g, ' tweepersoons ')
      .replace(/\blits? ?jumeaux?/g, ' litsjumeaux ').replace(/\b(king|queen) ?size/g, ' $1size ').replace(/\bblack ?friday\b/g, 'solden');
    var l = [].concat.apply([], n.split(' ').filter(Boolean).map(delen));
    var kern = l.filter(function (t) { return STOP.indexOf(t) === -1; });
    return kern.length ? kern : l;
  }
  function bekend(w) { return WOORDEN.indexOf(w) > -1 || enkelvoud(w).length > 0; }
  function delen(tk) {
    var m = /^(\d+)\/(\d+)(?:\/(\d+))?$/.exec(tk);
    if (m) {   /* 200x180 is 180x200; 180x200x30 is een maat en een hoogte */
      var maat = m[1] + '/' + m[2], om = m[2] + '/' + m[1];
      return [!past(ALLES, maat) && past(ALLES, om) ? om : maat].concat(m[3] || []);
    }
    for (var s = tk.length - 3; s > 2; s--) if (STOF[tk.slice(0, s)] && bekend(tk.slice(s))) return [tk.slice(0, s), tk.slice(s)];
    if (tk.length > 5 && !/\d/.test(tk) && !past(ALLES, tk) && !bekend(tk)) {
      for (var i = tk.length - 3; i > 2; i--) if (bekend(tk.slice(0, i)) && bekend(tk.slice(i))) return [tk.slice(0, i), tk.slice(i)];
    }
    return [tk];
  }
  /* een paar synoniemen: Dauny noemt een donsdekbed een donsdeken; kleuren staan er als "Wit", "Antracite" of "Board Grey" */
  var SYN = { donsdeken: ['donsdekbed'], donsdekens: ['donsdeken', 'donsdekbed'],
    nachtkleding: ['nachtkledij'], slaapkleding: ['nachtkledij'], nachthemd: ['nightdress', 'nachtkledij'], nachtjapon: ['nightdress', 'nachtkledij'], kamerjas: ['badjas'], ochtendjas: ['badjas'], nachttafel: ['nachtkastje'],
    spanlaken: ['hoeslaken'], onderlaken: ['hoeslaken'], matrashoes: ['matrasbeschermer'], dekbedhoes: ['dekbedovertrek'],
    kussenhoes: ['kussensloop'], kussenovertrek: ['kussensloop'], fluwijn: ['kussensloop'], peignoir: ['badjas'], visco: ['traagschuim'], topmatras: ['topper'], topmatrassen: ['topper'], oplegmatras: ['topper'], nekkussen: ['neksteun'], wasparfum: ['parfum'],
    beddengoed: ['dekbedovertrek', 'hoeslaken'], bedlinnen: ['dekbedovertrek', 'hoeslaken'], bedtextiel: ['dekbedovertrek', 'hoeslaken'], handdoek: ['badtextiel'], handdoeken: ['badtextiel'],
    donsovertrek: ['dekbedovertrek'], hoofdkussen: ['kussen'], oorkussen: ['kussen'], splittopper: ['topper'], slaapbank: ['bedbank'],
    toonzaal: ['showroom'], toonzaalmodel: ['showroom'], showmodel: ['showroom'], showroommodel: ['showroom'], showroommodellen: ['showroom'],
    zacht: ['soft'], zachte: ['zacht'], hard: ['firm'], harde: ['hard'], stevig: ['firm'], stevige: ['stevig'],
    licht: ['light'], lichte: ['licht'], dun: ['light'], dunne: ['dun'], vierseizoenen: ['4 seizoenen'], zomer: ['light'], zomerdekbed: ['zomer dekbed'], winter: ['warm', '4 seizoenen'], warme: ['warm'], puntkussen: ['punt'],
    solden: ['promotie'], korting: ['promotie'], actie: ['promotie'], sale: ['promotie'], outlet: ['promotie'], uitverkoop: ['promotie'],
    aanbieding: ['promotie'], aanbiedingen: ['promotie'], koopje: ['promotie'], koopjes: ['promotie'],
    wit: ['white'], zwart: ['onyx'], grijs: ['grey'], blauw: ['blue', 'marine', 'navy', 'petrol', 'azuur', 'teal'], groen: ['olijf', 'mint', 'moss', 'pistache'],
    bruin: ['espresso', 'cacao', 'mokka'], rood: ['bordeaux', 'red plum'], creme: ['cream'], antraciet: ['antracite', 'anthracite'],
    witte: ['wit'], zwarte: ['zwart'], grijze: ['grijs'], blauwe: ['blauw'], groene: ['groen'], bruine: ['bruin'], rode: ['rood'], gouden: ['goud'] };
  function metSyn(tk) { var l = [tk].concat(SYN[tk] || []); return l.concat(SYN[l[1]] || []); }   /* blauwe -> blauw -> blue */
  /* het woord in het enkelvoud, als dat op de site staat: kussens, lampen, bedden, slopen (sloop); ook katoenen en donzen (dons) */
  function enkelvoud(tk) {
    var s = tk.replace(/en$/, ''), l = [tk.replace(/[sn]$/, '')];
    if (s !== tk) l.push(s, s.replace(/(.)\1$/, '$1'), s.replace(/([aeou])(.)$/, '$1$1$2'), s.replace(/z$/, 's'));
    return l.filter(function (x, i) { return x !== tk && x.length > 2 && l.indexOf(x) === i && WOORDEN.indexOf(x) > -1; });
  }
  /* een woord dat nergens op de site staat, is wellicht een tikfout: dan zoeken we op de woorden die er het meest op lijken
     (dezelfde eerste letter en één letter verschil, bij een lang woord twee) */
  function varianten(tk) {
    var ev = enkelvoud(tk);
    if (ev.length || tk.length < 4 || /\d/.test(tk) || past(ALLES, tk)) return [].concat.apply([], [tk].concat(ev).map(metSyn));
    var max = tk.length < 8 ? 1 : 2, beste = [];
    WOORDEN.forEach(function (w) {
      if (w.charAt(0) !== tk.charAt(0) || Math.abs(w.length - tk.length) > max) return;
      var d = verschil(tk, w);
      if (d < max) { max = d; beste = []; }
      if (d === max) beste.push(w);
    });
    return [].concat.apply([tk], beste.map(function (w) { return metSyn(w).concat(enkelvoud(w)); }));
  }
  /* hoeveel letters je moet toevoegen, weglaten, vervangen of omwisselen om van a naar b te gaan */
  function verschil(a, b) {
    var d = [], i, j;
    for (i = 0; i <= a.length; i++) {
      d[i] = [i];
      for (j = 1; j <= b.length; j++) {
        d[i][j] = !i ? j : Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
      }
    }
    return d[a.length][b.length];
  }
  function past(veld, tk) {
    if (veld.indexOf(' ' + tk) > -1) return 2;          /* begin van een woord */
    if (tk.length >= 3 && tk.indexOf('/') === -1 && veld.indexOf(tk) > -1) return 1;   /* 80/200 is geen 180/200 */
    return 0;
  }
  function zoekProducten(woorden) {
    var maten = woorden.filter(function (w) { return BEDMAAT[w]; }).map(function (w) { return BEDMAAT[w]; });
    woorden = woorden.filter(function (w) { return !BEDMAAT[w]; });
    if (maten.length && !woorden.length) woorden = ['bed'];
    var tks = woorden.map(varianten);
    if (!tks.length) return [];
    var res = [], precies = [];
    /* een getal: eerst wat precies past ("hoek 20 cm"), en alleen als dat er niet is ook 200/220 */
    var getallen = woorden.filter(function (w) { return /^\d+$/.test(w); }).map(function (w) { return new RegExp('[ /]' + w + '(?!\\d)'); });
    IDX.forEach(function (x) {
      var score = 0;
      if (!maten.every(function (b) { return bedmaat(x.p, b); })) return;
      for (var i = 0; i < tks.length; i++) {
        var s = 0, m, alt = tks[i], eigen = 0;   /* eigen: het woord is ook de afdeling (dekbedden voor dekbedovertrekken, toppers voor een bed met topper) */
        for (var j = 0; j < alt.length; j++) {
          var tk = alt[j];
          /* een maat telt overal even zwaar: ze staat bij het ene product in de titel en bij het andere in de keuzes */
          if ((m = past(x.t, tk))) s = Math.max(s, tk.indexOf('/') > 0 ? 3 : m === 2 ? 10 : 6);
          if ((m = past(x.b, tk))) s = Math.max(s, m === 2 ? 8 : 5);
          if ((m = past(x.c, tk))) { s = Math.max(s, m === 2 ? 4 : 3); if (m === 2) eigen = Math.max(eigen, 1); }
          if (x.s.indexOf(tk) > -1) { s = Math.max(s, 8); eigen = 4; }
          if (past(x.m, tk) || past(x.z, tk) || past(x.k, tk)) s = Math.max(s, 3);
          if ((m = past(x.g, tk))) s = Math.max(s, m === 2 ? 2 : 1);
        }
        if (!s) return;   /* alle woorden moeten passen */
        score += s + eigen;
      }
      if (x.p.status !== 'beschikbaar') score -= 4;
      var r = { p: x.p, s: score, afd: x.afd, i: x.i }, alles = x.t + x.b + x.m + x.z + x.k + x.g;
      res.push(r);
      if (getallen.every(function (g) { return g.test(alles); })) precies.push(r);
    });
    if (precies.length) res = precies;
    /* bij een gelijke score: eerst de bedden, dan toppers, dan textiel (volgorde van de afdelingen),
       daarna de aanbevolen volgorde van de catalogus; niet op de laagste prijs */
    res.sort(function (a, b) { return b.s - a.s || a.afd - b.afd || a.i - b.i; });
    return res.map(function (r) { return r.p; });
  }
  /* begin: alleen aan het begin van een woord ("contact" is geen bancontact) */
  function zoekLijst(lijst, woorden, tekst, begin) {
    var tks = woorden.filter(function (w) { return !BEDMAAT[w]; }).map(varianten);
    if (!tks.length) return [];
    return lijst.filter(function (x) {
      var n = ' ' + tekst(x) + ' ';
      return tks.every(function (alt) { return alt.some(function (tk) { return past(n, tk) > (begin ? 1 : 0); }); });
    });
  }
  function productwoord(w) {
    return w.length > 2 && !/\d/.test(w) && varianten(w).some(function (tk) {
      return IDX.some(function (x) { return x.s.indexOf(tk) > -1 || (x.t + x.b).indexOf(' ' + tk + ' ') > -1; });
    });
  }
  function omgekeerd(w) { return w.map(function (t) { return t.replace(/^(\d+)\/(\d+)$/, '$2/$1'); }); }
  function samen(w) {
    for (var i = 0; i < w.length - 1; i++) if (WOORDEN.indexOf(w[i] + w[i + 1]) > -1) return w.slice(0, i).concat(w[i] + w[i + 1], w.slice(i + 2));
    return w;
  }
  function zoekAlles(q) {
    index();
    var C = window.CATALOG, w = tokens(q), uit = {};
    var ZOEK = {
      producten: zoekProducten,
      afdelingen: function (w) { return zoekLijst(C.categories.concat(C.special), w, function (c) { return norm(c.name + bed(c.slug)); }); },
      merken: function (w) { return zoekLijst(C.brands, w, function (b) { return merkTekst(b.name); }); },
      advies: function (w) { return zoekLijst(C.advice, w, function (a) { return norm(a.title + ' ' + (a.zoek || '')); }).slice(0, 4); },
      paginas: function (w) { return zoekLijst(PAGINAS, w, function (x) { return x.zoek; }, true); }
    };
    var soorten = Object.keys(ZOEK);
    function leeg() { return soorten.every(function (k) { return !(uit[k] || []).length; }); }
    /* eerst zoals het er staat; vindt dat niets, dan met de maat omgekeerd ("dekbed 220x240") en met losse woorden aan elkaar ("dekbed hoes") */
    [w, omgekeerd(w), samen(w), samen(omgekeerd(w))].forEach(function (l) { if (leeg()) soorten.forEach(function (k) { uit[k] = ZOEK[k](l); }); });
    /* past niets op alle woorden, dan zonder de woorden die we niet kennen ("kussen voor zijslapers"). Alleen als er een soort, merk of naam van een
       product in staat; een maat of een ander getal blijft altijd tellen */
    if (w.length > 1 && leeg() && w.some(productwoord)) soorten.forEach(function (k) {
      var ken = w.filter(function (t) { return /\d/.test(t) || ZOEK[k]([t]).length; });
      if (!ken.length || ken.length === w.length) return;
      uit[k] = ZOEK[k](ken);
      if (k === 'producten' && uit[k].length) uit.zonder = w.filter(function (t) { return ken.indexOf(t) === -1; }).join(' ');
    });
    return uit;
  }
  TS.zoek = zoekAlles;

  /* treffer markeren, zonder de tekst te veranderen */
  function markeer(tekst, q) {
    var tks = tokens(q).filter(function (t) { return t.length >= 2; });
    var t = String(tekst || '');
    if (!tks.length) return esc(t);
    var n = t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    if (n.length !== t.length) return esc(t);
    var aan = new Array(t.length + 1).join('0').split('');
    tks.forEach(function (tk) {
      var i = n.indexOf(tk);
      while (i > -1) {
        if (i === 0 || /[^a-z0-9]/.test(n.charAt(i - 1))) { for (var k = i; k < i + tk.length; k++) aan[k] = '1'; break; }
        i = n.indexOf(tk, i + 1);
      }
    });
    var uit = '', in_ = false;
    for (var j = 0; j < t.length; j++) {
      if (aan[j] === '1' && !in_) { uit += '<mark>'; in_ = true; }
      if (aan[j] !== '1' && in_) { uit += '</mark>'; in_ = false; }
      uit += esc(t.charAt(j));
    }
    return uit + (in_ ? '</mark>' : '');
  }

  /* "kussen voor zijslapers": we tonen de kussens, en zeggen welk woord niet meetelt */
  function zonderTekst(r) { return 'Geen producten met ‘' + r.zonder + '’, wel ' + r.producten.length + ' voor de rest van je zoekopdracht.'; }
  function aantal(n, een, meer) { return n + ' ' + (n === 1 ? een : meer); }

  /* ---------------------------------------------------------------- het zoekpaneel */
  var paneel = null, scrim = null, veld = null, res = null, live = null, opener = null, open = false, timer = null, opties = [], actief = -1;

  function bouwPaneel() {
    scrim = doc.createElement('div');
    scrim.className = 'zoek-scrim'; scrim.hidden = true;
    paneel = doc.createElement('div');
    paneel.className = 'zoek'; paneel.hidden = true;
    paneel.tabIndex = -1; paneel.setAttribute('role', 'dialog');paneel.setAttribute('aria-modal', 'true'); paneel.setAttribute('aria-labelledby', 'zoek-label');
    paneel.innerHTML = '<form class="zoek__form" role="search" action="' + TS.url('zoeken.html') + '" data-zoek-form>' +
      '<label class="zoek__label" id="zoek-label" for="zoek-veld">Zoek in de collectie</label>' +
      '<div class="zoek__rij">' + ZOEK_IC +
      '<input class="zoek__veld" id="zoek-veld" type="search" name="q" autocomplete="off" spellcheck="false" enterkeyhint="search" placeholder="Bv. Hästens, donsdekbed of 180/200"' +
      ' role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="zoek-lijst">' +
      '<button type="button" class="zoek__sluit" data-zoek-sluit aria-label="Zoeken sluiten">' + TS.icoon('sluiten') + '</button></div></form>' +
      '<div class="zoek__res" data-zoek-res></div><p class="vh" aria-live="polite" data-zoek-live></p>';
    body.appendChild(scrim); body.appendChild(paneel);
    veld = $('#zoek-veld', paneel); res = $('[data-zoek-res]', paneel); live = $('[data-zoek-live]', paneel);
    scrim.addEventListener('click', sluit);
    $('[data-zoek-sluit]', paneel).addEventListener('click', sluit);
    veld.addEventListener('input', function () { clearTimeout(timer); timer = setTimeout(teken, 120); });
    veld.addEventListener('keydown', toetsen);
    $('[data-zoek-form]', paneel).addEventListener('submit', function (e) {
      if (actief > -1 && opties[actief]) { e.preventDefault(); location.href = opties[actief].href; return; }
      if (!veld.value.trim()) e.preventDefault();
    });
    paneel.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { e.preventDefault(); sluit(); return; }
      TS.focusVal(paneel, e);
    });
  }

  function optie(id, href, inhoud, cls) {
    return '<a role="option" id="' + id + '" class="' + cls + '" href="' + href + '" tabindex="-1" aria-selected="false">' + inhoud + '</a>';
  }
  function prodOptie(p, i, q) {
    return optie('zo-p' + i, TS.productUrl(p.handle),
      mini(p) + '<span><span class="zres__merk">' + esc(p.brand) + '</span><span class="zres__naam">' + markeer(p.name, q) + '</span></span>' +
      '<span class="zres__prijs prijs">' + TS.prijsHtml(p) + '</span>', 'zres__prod');
  }
  function linkOptie(id, href, naam, n, q) {
    return optie(id, href, '<span>' + markeer(naam, q) + '</span>' + (n != null ? '<span class="zres__n">' + n + '</span>' : ''), 'zres__link');
  }
  function groep(id, kop, inhoud) {
    return '<div role="group" aria-labelledby="' + id + '"><p class="zres__kop" id="' + id + '">' + kop + '</p>' + inhoud + '</div>';
  }

  function teken() {
    if (!window.CATALOG || !res) return;
    var q = veld.value.trim();
    var C = window.CATALOG;
    var html = '', meld = '';
    if (q.length < 2) {
      var afd = C.categories.map(function (c, i) { return linkOptie('zo-a' + i, TS.url(c.url), c.name, c.count, ''); }).join('');
      var rec = TS.recent.list().map(TS.product).filter(Boolean).slice(0, 4);
      html = '<div class="zres" id="zoek-lijst" role="listbox" aria-label="Snelkoppelingen">' +
        '<div class="zres__kol">' + (rec.length ? groep('zg-r', 'Recent bekeken', rec.map(function (p, i) { return prodOptie(p, 'r' + i, ''); }).join('')) :
          groep('zg-s', 'Showroom en promoties', C.special.map(function (s, i) { return linkOptie('zo-s' + i, TS.url(s.url), s.name, s.count, ''); }).join(''))) + '</div>' +
        '<div class="zres__kol">' + groep('zg-a', 'Afdelingen', afd) + '</div></div>';
      meld = '';
    } else {
      var r = zoekAlles(q);
      var n = r.producten.length;
      if (!n && !r.afdelingen.length && !r.merken.length && !r.advies.length && !r.paginas.length) {
        html = '<div class="zres" id="zoek-lijst" role="listbox" aria-label="Afdelingen"><div class="zres__kol"><div>' +
          '<p class="zres__leeg">Niets gevonden voor ‘' + esc(q) + '’.</p>' +
          '<p>Vraag het ons: <a href="tel:' + esc((window.SITE && window.SITE.phoneLink) || '+3211759343') + '">' + esc((window.SITE && window.SITE.phone) || '011 75 93 43') + '</a></p></div></div>' +
          '<div class="zres__kol">' + groep('zg-a', 'Afdelingen', C.categories.map(function (c, i) { return linkOptie('zo-a' + i, TS.url(c.url), c.name, c.count, ''); }).join('')) + '</div></div>';
        meld = 'Niets gevonden voor ' + q + '.';
      } else {
        var links = '';
        if (r.afdelingen.length) links += groep('zg-a', 'Afdelingen', r.afdelingen.map(function (c, i) { return linkOptie('zo-a' + i, TS.url(c.url), c.name, c.count, q); }).join(''));
        if (r.merken.length) links += groep('zg-m', 'Merken', r.merken.map(function (b, i) { return linkOptie('zo-m' + i, TS.url(b.url), b.name, b.count, q); }).join(''));
        if (r.advies.length) links += groep('zg-v', 'Advies', r.advies.map(function (a, i) { return linkOptie('zo-v' + i, TS.url(a.url), a.title, null, q); }).join(''));
        if (r.paginas.length) links += groep('zg-i', 'Pagina\'s', r.paginas.map(function (x, i) { return linkOptie('zo-i' + i, TS.url(x.url), x.title, null, q); }).join(''));
        html = '<div class="zres" id="zoek-lijst" role="listbox" aria-label="Zoekresultaten">' +
          '<div class="zres__kol">' + (r.zonder ? '<p class="zres__leeg">' + esc(zonderTekst(r)) + '</p>' : '') + (n ? groep('zg-p', 'Producten', r.producten.slice(0, 6).map(function (p, i) { return prodOptie(p, i, q); }).join('')) :
            '<p class="zres__leeg">Geen producten voor ‘' + esc(q) + '’.</p>') + '</div>' +
          '<div class="zres__kol">' + links + '</div></div>' +
          (n > 6 ? '<p class="zres__alle"><a class="knop knop--zacht" href="' + TS.url('zoeken.html') + '?q=' + encodeURIComponent(q) + '">Alle ' + n + ' resultaten</a></p>' : '');
        meld = (r.zonder ? zonderTekst(r) + ' ' : '') + aantal(n, 'product', 'producten') + (r.afdelingen.length ? ', ' + aantal(r.afdelingen.length, 'afdeling', 'afdelingen') : '') +
          (r.merken.length ? ', ' + aantal(r.merken.length, 'merk', 'merken') : '') + '. Gebruik de pijltjes om te kiezen.';
      }
    }
    res.innerHTML = html;
    opties = $$('[role="option"]', res);
    actief = -1;
    veld.setAttribute('aria-expanded', opties.length ? 'true' : 'false');
    veld.removeAttribute('aria-activedescendant');
    if (meld) { live.textContent = ''; setTimeout(function () { live.textContent = meld; }, 40); }
  }

  /* alleen met de pijltjes: een muis die over de resultaten beweegt, is geen keuze (Enter toont dan alle resultaten) */
  function zetActief(i) {
    if (actief > -1 && opties[actief]) { opties[actief].classList.remove('is-actief'); opties[actief].setAttribute('aria-selected', 'false'); }
    actief = i;
    if (i < 0 || !opties[i]) { veld.removeAttribute('aria-activedescendant'); actief = -1; return; }
    opties[i].classList.add('is-actief'); opties[i].setAttribute('aria-selected', 'true');
    veld.setAttribute('aria-activedescendant', opties[i].id);
    opties[i].scrollIntoView({ block: 'nearest' });
  }
  function toetsen(e) {
    if (e.key === 'ArrowDown') { e.preventDefault(); if (opties.length) zetActief(actief + 1 >= opties.length ? 0 : actief + 1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); if (opties.length) zetActief(actief - 1 < 0 ? opties.length - 1 : actief - 1); }
    else if (e.key === 'Home' && actief > -1) { e.preventDefault(); zetActief(0); }
    else if (e.key === 'End' && actief > -1) { e.preventDefault(); zetActief(opties.length - 1); }
  }

  function openPaneel(van) {
    if (!paneel) bouwPaneel();
    if (TS.sluitMega) TS.sluitMega();
    if (TS.sluitMand) TS.sluitMand();
    opener = van || doc.activeElement;
    if (open) { veld.focus(); veld.select(); return; }
    open = true;
    paneel.hidden = false; scrim.hidden = false;
    body.classList.add('is-laag-open');
    void paneel.offsetWidth;
    paneel.classList.add('is-open'); scrim.classList.add('is-open');
    veld.focus(); veld.select();   /* het vorige woord staat er nog: typen vervangt het */
    if (opener && opener.setAttribute) opener.setAttribute('aria-expanded', 'true');
    TS.loadCatalog().then(teken).catch(function () {
      res.innerHTML = '<p>De collectie kon niet geladen worden. Probeer <a class="tlink" href="' + TS.url('zoeken.html') + '">de zoekpagina</a>.</p>';
    });
  }
  function sluit() {
    if (!open) return;
    open = false;
    paneel.classList.remove('is-open'); scrim.classList.remove('is-open');
    body.classList.remove('is-laag-open');
    setTimeout(function () { if (!open) { paneel.hidden = true; scrim.hidden = true; } }, TS.reduce ? 0 : 180);
    if (opener && opener.setAttribute) opener.setAttribute('aria-expanded', 'false');
    if (opener && opener.focus && body.contains(opener)) opener.focus({ preventScroll: true });
  }
  TS.openZoeken = openPaneel;
  TS.sluitZoeken = sluit;

  /* ---------------------------------------------------------------- de resultatenpagina */
  var zp = $('[data-mount="zoeken"]');
  var zpForm = $('[data-zp-form]'), zpVeld = $('#zp-veld'), zpTel = $('[data-zp-tel]');
  var PER = 24, getoond = PER, vorigeQ = null;

  function zpTeken() {
    if (!zp || !window.CATALOG) return;
    var q = zpVeld.value.trim();
    if (q !== vorigeQ) getoond = PER;
    vorigeQ = q;
    zpTel.classList.remove('is-wacht');   /* plaats die de html vrijhield voor de teller (?q= in het adres) */
    var C = window.CATALOG;
    try { history.replaceState(null, '', location.pathname + (q ? '?q=' + encodeURIComponent(q) : '') + location.hash); } catch (e) { /* file:// */ }
    if (q.length < 2) {
      zpTel.textContent = '';
      zp.innerHTML = '<div class="zp__links"><div><h2>Afdelingen</h2><ul>' + C.categories.map(function (c) {
        return '<li><a class="tlink" href="' + TS.url(c.url) + '">' + esc(c.name) + '</a> <span class="zres__n">' + c.count + '</span></li>'; }).join('') + '</ul></div>' +
        '<div><h2>Merken</h2><ul>' + C.brands.map(function (b) {
        return '<li><a class="tlink" href="' + TS.url(b.url) + '">' + esc(b.name) + '</a> <span class="zres__n">' + b.count + '</span></li>'; }).join('') + '</ul></div>' +
        '<div><h2>Showroom</h2><ul>' + C.special.map(function (s) {
        return '<li><a class="tlink" href="' + TS.url(s.url) + '">' + esc(s.name) + '</a> <span class="zres__n">' + s.count + '</span></li>'; }).join('') +
        '<li><a class="tlink" href="' + TS.url('slaapwijzer.html') + '">De slaapwijzer</a></li></ul></div></div>';
      return;
    }
    var r = zoekAlles(q), n = r.producten.length;
    zpTel.textContent = r.zonder ? zonderTekst(r) : n ? aantal(n, 'resultaat', 'resultaten') + ' voor ‘' + q + '’' : '';
    var links = '';
    function blok(kop, lijst, f) { return lijst.length ? '<div><h2>' + kop + '</h2><ul>' + lijst.map(f).join('') + '</ul></div>' : ''; }
    links += blok('Afdelingen', r.afdelingen, function (c) { return '<li><a class="tlink" href="' + TS.url(c.url) + '">' + esc(c.name) + '</a> <span class="zres__n">' + c.count + '</span></li>'; });
    links += blok('Merken', r.merken, function (b) { return '<li><a class="tlink" href="' + TS.url(b.url) + '">' + esc(b.name) + '</a> <span class="zres__n">' + b.count + '</span></li>'; });
    links += blok('Advies', r.advies, function (a) { return '<li><a class="tlink" href="' + TS.url(a.url) + '">' + esc(a.title) + '</a></li>'; });
    links += blok('Pagina\'s', r.paginas, function (x) { return '<li><a class="tlink" href="' + TS.url(x.url) + '">' + esc(x.title) + '</a></li>'; });
    if (!n) {
      zp.innerHTML = '<div class="zp__leeg"><p class="lead">' + (links ? 'Geen producten' : 'Niets gevonden') + ' voor ‘' + esc(q) + '’.</p>' +
        '<p>' + (links ? 'Kijk hieronder, of vraag het ons: ' : 'Probeer een ander woord, of vraag het ons: ') +
        '<a href="tel:' + esc(window.SITE ? window.SITE.phoneLink : '+3211759343') + '">' + esc(window.SITE ? window.SITE.phone : '011 75 93 43') + '</a>.</p></div>' +
        (links ? '<div class="zp__links">' + links + '</div>' : '<div class="zp__links"><div><h2>Afdelingen</h2><ul>' + C.categories.map(function (c) {
          return '<li><a class="tlink" href="' + TS.url(c.url) + '">' + esc(c.name) + '</a></li>'; }).join('') + '</ul></div></div>');
      return;
    }
    var kaarten = r.producten.slice(0, getoond).map(function (p) { return TS.kaart(p, { sizes: '(min-width: 1280px) 23vw, (min-width: 768px) 31vw, 47vw' }); }).join('');
    zp.innerHTML = (links ? '<div class="zp__links">' + links + '</div>' : '') +
      '<h2 class="vh">Producten</h2><div class="raster">' + kaarten + '</div>' +
      (n > getoond ? '<p class="raster__meer"><button type="button" class="knop knop--zacht" data-zp-meer>Toon meer (' + getoond + ' van ' + n + ')</button></p>' : '');
    TS.hartjes();
  }
  if (zp && zpForm && zpVeld) {
    var q0 = '';
    try { q0 = new URLSearchParams(location.search).get('q') || ''; } catch (e) { q0 = ''; }
    zpVeld.value = q0.slice(0, 80);
    var zt = null;
    zpVeld.addEventListener('input', function () { clearTimeout(zt); zt = setTimeout(zpTeken, 200); });
    zpForm.addEventListener('submit', function (e) { e.preventDefault(); clearTimeout(zt); zpTeken(); });
    zp.addEventListener('click', function (e) {
      if (!e.target.closest('[data-zp-meer]')) return;
      var oud = getoond;
      getoond += PER; zpTeken();
      var k = $$('.raster .kaart__link', zp)[oud];
      if (k) k.focus();
    });
    TS.loadCatalog().then(zpTeken);
  }

  /* live uit Shopify (shopify-live.js): de catalogus is bijgewerkt, opnieuw indexeren en tonen */
  TS.on('catalogus', function () {
    IDX = null;
    if (open) {
      var keuze = opties[actief] && opties[actief].href;   /* wat met de pijltjes gekozen was, blijft gekozen */
      TS.metFocus(res, teken);
      zetActief(opties.map(function (o) { return o.href; }).indexOf(keuze));
    }
    if (zp && zpForm && zpVeld) TS.metFocus(zp, zpTeken);
  });

  TS.on('open-search', function (e) {
    e.preventDefault();
    if (zpVeld) { zpVeld.focus(); zpVeld.select(); return; }
    openPaneel(e.detail && e.detail.opener);
  });
  /* sneltoets "/" opent het zoekpaneel (niet in een veld) */
  doc.addEventListener('keydown', function (e) {
    if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return;
    var t = e.target;
    if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
    if (!$('[data-open-search]')) return;
    e.preventDefault();
    if (zpVeld) { zpVeld.focus(); zpVeld.select(); } else openPaneel(doc.activeElement);
  });
})();
