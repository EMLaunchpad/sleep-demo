/* Productpagina: galerij, lichtbak, variantkeuze (maat in twee stappen, kleurstalen), prijs, mand, vaste koopbalk, recent bekeken.
   Alles live uit Shopify (28/11/2026): live() haalt prijs en voorraad op en geeft daarna de beurt aan de live laag
   (assets/js/shopify-live.js), die titel, beschrijving, foto's en varianten vervangt als ze in Shopify veranderd zijn,
   of meldt dat het product niet meer bestaat. Daarvoor zijn de galerij en de opties opnieuw op te bouwen (TS.pd). */
(function () {
  'use strict';
  var TS = window.TS, dataEl = document.getElementById('product-data');
  if (!TS || !dataEl) return;
  var $ = TS.$, $$ = TS.$$;
  var P = JSON.parse(dataEl.textContent);
  var main = $('main.product');

  TS.recent.add(P.handle);

  /* ---------------- galerij (opnieuw op te bouwen na nieuwe foto's) */
  var gal = null, spoor = null, dias = [], fotos = [], duimen = [], tel = null, huidig = 0;   /* fotos = de knoppen in de dia's */
  var sprong = { n: 0, t: 0 }, bijKeuze = false;   /* sprong = waar de galerij heen schuift */
  function naar(n, zacht) {
    if (!spoor || !dias.length) return;
    n = Math.max(0, Math.min(dias.length - 1, n));
    sprong = { n: n, t: Date.now() };
    spoor.scrollTo({ left: n * spoor.clientWidth, behavior: zacht === false || TS.reduce ? 'auto' : 'smooth' });
    zetActief(n);
  }
  function zetActief(n) {
    huidig = n;
    if (tel) tel.textContent = n + 1;
    /* Tab stopt enkel bij de foto die je ziet en bij haar duim; met de pijltjes ga je naar de andere */
    fotos.concat(duimen).forEach(function (b) { b.tabIndex = b === fotos[n] || b === duimen[n] ? 0 : -1; });
    duimen.forEach(function (d, i) {
      if (i !== n) { d.removeAttribute('aria-current'); return; }
      d.setAttribute('aria-current', 'true');
      /* alleen de duimen schuiven: scrollIntoView() schuift ook de pagina als je al lager staat */
      var ul = d.closest('ul'), u = ul.getBoundingClientRect(), r = d.getBoundingClientRect();
      ul.scrollTop += Math.min(0, r.top - u.top) + Math.max(0, r.bottom - u.bottom);
    });
  }
  /* de plaats in de galerij van de foto die bij de keuze van de klant hoort */
  function keuzePlek() {
    var k = opties.map(function (o) { return o.type; }).indexOf('kleur'), v = k > -1 ? null : gekozenVariant();
    return k > -1 ? (P.colorPos || {})[sel[k]] : v ? P.imagePos[String(v.i)] : null;
  }
  function galerijInit() {
    /* opnieuw opgebouwd: de klant blijft bij de foto die hij zag (data-i is haar plaats in de lijst van Shopify) */
    var zag = Date.now() - sprong.t < 1000 ? sprong.n : huidig, foto = dias[zag] && dias[zag].getAttribute('data-i');
    bijKeuze = !!foto && keuzePlek() === zag;
    gal = $('[data-galerij]', main);
    spoor = null; dias = []; fotos = []; duimen = []; tel = null; huidig = 0;
    if (!gal) return;
    spoor = $('[data-spoor]', gal);
    dias = $$('.dia', spoor);
    fotos = $$('[data-zoom]', gal);
    duimen = $$('[data-naar]', gal);
    tel = $('[data-tel]', gal);
    var tik = false;
    spoor.addEventListener('scroll', function () {
      if (tik) return; tik = true;
      requestAnimationFrame(function () { tik = false; var n = Math.round(spoor.scrollLeft / Math.max(1, spoor.clientWidth)); if (n !== huidig) zetActief(n); });
    }, { passive: true });
    duimen.forEach(function (d) { d.addEventListener('click', function () { naar(parseInt(d.getAttribute('data-naar'), 10)); }); });
    var v = $('[data-vorig]', gal), w = $('[data-volgend]', gal);
    if (v) v.addEventListener('click', function () { naar(huidig - 1); });
    if (w) w.addEventListener('click', function () { naar(huidig + 1); });
    [fotos, duimen].forEach(function (rij) {
      gal.addEventListener('keydown', function (e) {
        var i = rij.indexOf(e.target), d = { ArrowLeft: -1, ArrowRight: 1 }[e.key] || (rij === duimen && { ArrowUp: -1, ArrowDown: 1 }[e.key]);
        if (i === -1 || !d) return;
        e.preventDefault(); naar(i + d); rij[huidig].focus({ preventScroll: true });
      });
    });
    var items = dias.map(function (d) {
      var im = d.querySelector('img'), ss = im.getAttribute('srcset');
      var groot = ss ? ss.split(',').pop().trim().split(' ')[0] : im.getAttribute('src');
      return { src: groot, alt: im.alt };
    });
    fotos.forEach(function (b, n) { b.addEventListener('click', function () { TS.lichtbak(items, n); }); });
    zetActief(0);
    dias.forEach(function (d, n) { if (n && d.getAttribute('data-i') === foto) naar(n, false); });
  }
  TS.galerijNaar = naar;
  window.addEventListener('resize', function () { naar(huidig, false); });
  galerijInit();

  /* ---------------- varianten */
  var form = $('[data-koop]', main);
  var opties, V, sel, sel2;
  var begin = null;   /* {groep, sel, sel2}: wat gekozen was toen de klant in deze groep begon te kiezen */
  function zetStaat() {
    begin = null;
    opties = P.options;
    V = P.variants.filter(function (x) { return !x.m; });
    sel = opties.map(function (o) { return o.type === 'vast' ? o.values[0] : null; });
    sel2 = {};  /* maat in twee stappen: {oi: {b: 180, l: 200}} */
    opties.forEach(function (o, oi) { if (o.type === 'maat2') sel2[oi] = { b: null, l: null }; });
  }
  zetStaat();

  /* weergave van een optiewaarde: 'UNO => 1-Split' wordt 'UNO: 1-Split' (de waarde zelf blijft zoals in Shopify) */
  function toon(w) { return w == null ? w : String(w).replace(/\s*=>\s*/g, ': '); }
  /* Bij een samengevoegd product bestaat een keuze soms maar bij één kleur (2-Sleep voegde ze daar toe in Shopify).
     Bij de andere is de waarde dan leeg (null): die varianten passen zolang de klant in die keuze niets aanduidt. */
  function pastBij(variant, zonder) {
    for (var oi = 0; oi < opties.length; oi++) {
      var o = opties[oi], w = variant.o[oi];
      if (oi === zonder || o.type === 'vast') continue;
      if (o.type === 'maat2') {
        var s = sel2[oi], bl = o.bxl[w] || [];
        if (s.b != null && bl[0] !== s.b) return false;
        if (s.l != null && bl[1] !== s.l) return false;
      } else if (sel[oi] != null && sel[oi] !== w) return false;
    }
    return true;
  }
  function kandidaten() { return V.filter(function (v) { return pastBij(v, -1); }); }
  function gekozenVariant() {
    if (ontbrekend()) return null;
    var k = kandidaten();
    return k.filter(function (v) { return v.a; })[0] || k[0] || null;   /* staat dezelfde maat er twee keer, dan die op voorraad */
  }

  function zetPrijs(v) {
    var html;
    if (v) {
      html = '<span class="prijs__nu">' + TS.prijs(v.p) + '</span>' + (v.c ? ' <s class="prijs__oud"><span class="vh">was </span>' + TS.prijs(v.c) + '</s>' : '');
    } else {
      var k = kandidaten(), min = Infinity, max = -Infinity, cmin = null;
      k.forEach(function (x) { if (x.p < min) { min = x.p; cmin = x.c; } if (x.p > max) max = x.p; });
      if (!k.length) { min = P.priceMin; max = P.priceMax; }
      html = '<span class="prijs__nu">' + (min === max ? '' : 'Vanaf ') + TS.prijs(min) + '</span>' + (cmin ? ' <s class="prijs__oud"><span class="vh">was </span>' + TS.prijs(cmin) + '</s>' : '');
    }
    $$('[data-prijs], [data-balk-prijs]', main).forEach(function (el) { if (el.innerHTML !== html) el.innerHTML = html; });
  }

  /* doorstreept, maar altijd nog te kiezen: 'uit' = uitverkocht, 'niet' = past niet bij de andere keuzes */
  function merk(inp, soort) {
    inp.classList.toggle('is-uit', soort === 'uit');
    inp.classList.toggle('is-niet', soort === 'niet');
    var lab = inp.nextElementSibling;
    if (!lab || lab.tagName !== 'LABEL') return;
    var sr = lab.querySelector('[data-uit-sr]');
    if (soort && !sr) { sr = document.createElement('span'); sr.className = 'vh'; sr.setAttribute('data-uit-sr', ''); lab.appendChild(sr); }
    if (soort) sr.textContent = soort === 'uit' ? ' (uitverkocht)' : ' (past niet bij je andere keuze)';
    else if (sr) sr.remove();
  }
  /* de nieuwste keuze blijft; een eerdere keuze die er niet meer bij past, wordt gewist (true = er is iets gewist) */
  function wisWatNietPast(nieuw) {
    if (kandidaten().length) return false;
    var oud = sel.slice(), oud2 = {};
    opties.forEach(function (o, oi) {
      if (oi === nieuw || o.type === 'vast') return;
      if (o.type === 'maat2') { oud2[oi] = sel2[oi]; sel2[oi] = { b: null, l: null }; } else sel[oi] = null;
    });
    opties.forEach(function (o, oi) {
      if (oi === nieuw || o.type === 'vast') return;
      if (o.type === 'maat2') ['b', 'l'].forEach(function (d) { sel2[oi][d] = oud2[oi][d]; if (!kandidaten().length) sel2[oi][d] = null; });
      else { sel[oi] = oud[oi]; if (!kandidaten().length) sel[oi] = null; }
    });
    return true;
  }

  /* Bestaat er bij de gekozen breedte maar één lengte, dan kiest de pagina ze zelf (auto). Dat is geen keuze van de klant:
     bij zijn volgende keuze vervalt ze, want dan bestaan er misschien meer lengtes. */
  function lengtes() { return Object.keys(sel2).map(function (oi) { return sel2[oi].l; }); }
  function wisAutoLengte() { Object.keys(sel2).forEach(function (oi) { if (sel2[oi].auto) { sel2[oi].auto = false; sel2[oi].l = null; } }); }
  function kiesEnigeLengte() {
    Object.keys(sel2).forEach(function (oi) {
      var s = sel2[oi], ls = {}, k;
      if (s.b == null || s.l != null) return;
      kandidaten().forEach(function (v) { ls[opties[oi].bxl[v.o[oi]][1]] = 1; });
      k = Object.keys(ls);
      if (k.length === 1) { s.l = parseInt(k[0], 10); s.auto = true; }
    });
  }

  /* Met de pijltjestoetsen loop je ook over waarden die niet bij je andere keuzes passen. Die keuzes zijn dan maar even weg:
     zolang je in dezelfde groep kiest, komen ze terug zodra ze weer passen. */
  function metBegin(groep) {
    if (!begin || begin.groep !== groep) { begin = JSON.parse(JSON.stringify({ groep: groep, sel: sel, sel2: sel2 })); return; }
    begin.sel.forEach(function (w, oi) { if (w != null) sel[oi] = w; });
    Object.keys(sel2).forEach(function (oi) { ['b', 'l'].forEach(function (d) { if (begin.sel2[oi][d] != null) sel2[oi][d] = begin.sel2[oi][d]; }); });
  }

  function teken() {
    if (!form) return null;
    opties.forEach(function (o, oi) {
      if (o.type === 'vast') return;
      /* bestaat deze keuze niet bij wat de klant al koos, dan staat ze er niet */
      var past = V.filter(function (v) { return pastBij(v, oi); });
      var weg = past.length > 0 && past.every(function (v) { return v.o[oi] == null; });
      $$('fieldset[data-optie="' + oi + '"]', form).forEach(function (fs) { fs.hidden = weg; });
      if (o.type === 'maat2') {
        var s = sel2[oi];
        ['b', 'l'].forEach(function (deel) {
          var fs = $('fieldset[data-optie="' + oi + '"][data-deel="' + deel + '"]', form);
          if (!fs) return;
          $$('input', fs).forEach(function (inp) {
            var n = parseInt(inp.value, 10);
            /* alleen een lengte die niet bij de gekozen breedte bestaat, is uitgeschakeld (een andere breedte kiezen kan altijd) */
            var metMaat = V.filter(function (v) {
              var bl = o.bxl[v.o[oi]]; if (!bl) return false;
              return deel === 'b' ? bl[0] === n : bl[1] === n && (s.b == null || bl[0] === s.b);
            });
            var kan = metMaat.length > 0;
            inp.disabled = !kan;
            inp.checked = s[deel] === n;
            var pas = metMaat.filter(function (v) { return pastBij(v, oi); });
            /* uitverkocht: bij een breedte telt alleen de lengte die de klant zelf koos (zie metBegin), als die er bestaat */
            var l = begin && begin.groep === inp.name && begin.sel2[oi].l || (s.auto ? null : s.l);
            var bijL = deel === 'b' && l != null ? pas.filter(function (v) { return o.bxl[v.o[oi]][1] === l; }) : [];
            merk(inp, !kan ? '' : !pas.length ? 'niet' : (bijL.length ? bijL : pas).every(function (v) { return !v.a; }) ? 'uit' : '');
            if (!kan) inp.setAttribute('aria-describedby', 'o' + oi + 'uitleg'); else inp.removeAttribute('aria-describedby');
          });
          var g = $('[data-gekozen]', fs); if (g) g.textContent = s[deel] != null ? s[deel] + ' cm' : '';
        });
        return;
      }
      var fs2 = $('fieldset[data-optie="' + oi + '"]', form);
      if (!fs2) return;
      $$('input', fs2).forEach(function (inp) {
        var met = V.filter(function (v) { return v.o[oi] === inp.value; });
        var passend = met.filter(function (v) { return pastBij(v, oi); });
        inp.disabled = !met.length;
        inp.checked = sel[oi] === inp.value;
        /* live voorraad: alle passende varianten uitverkocht = doorstreept, wel nog te kiezen (de knop zegt dan Uitverkocht) */
        merk(inp, !met.length ? '' : !passend.length ? 'niet' : passend.every(function (v) { return !v.a; }) ? 'uit' : '');
      });
      var g2 = $('[data-gekozen]', fs2);
      if (g2) g2.textContent = sel[oi] != null ? toon(sel[oi]) : (o.type === 'kleur' ? 'kies een kleur' : '');
    });
    var v = gekozenVariant();
    zetPrijs(v);
    var knop = $('[data-in-mand]', form);
    if (knop) {
      var uit = v && !v.a;
      knop.disabled = !!uit;
      if (uit) knop.classList.remove('is-toegevoegd');
      if (!knop.classList.contains('is-toegevoegd')) knop.textContent = uit ? 'Uitverkocht' : 'In winkelmand';
    }
    var balkKnop = $('[data-balk-knop]', main);
    if (balkKnop) {
      var uit2 = v && !v.a;
      balkKnop.disabled = !!uit2;
      if (balkKnop._html == null) balkKnop._html = balkKnop.innerHTML;
      var nieuw = uit2 ? 'Uitverkocht' : balkKnop._html;
      if (balkKnop.innerHTML !== nieuw) balkKnop.innerHTML = nieuw;
    }
    return v;
  }

  /* alle kleuren: na 24 stalen een knop "Toon alle ... kleuren" (open = de klant klikte er al op) */
  function extraKleuren(open) {
    var extra = $$('[data-extra]', form), alle = $('[data-alle-kleuren]', form);
    if (open) { if (alle) alle.remove(); return; }
    extra.forEach(function (x) { x.hidden = true; });
    if (alle) alle.addEventListener('click', function () { extra.forEach(function (x) { x.hidden = false; }); alle.remove(); var f = extra[0] && extra[0].querySelector('input'); if (f) f.focus(); });
  }

  if (form) {
    form.addEventListener('change', function (e) {
      var inp = e.target; if (inp.type !== 'radio') return;
      /* een oude melding ("Kies eerst je kleur.") verdwijnt zodra je iets kiest */
      zetMelding('');
      var fs = inp.closest('fieldset'); var oi = parseInt(fs.getAttribute('data-optie'), 10);
      var o = opties[oi], stond = lengtes(), eigen, gewist;
      wisAutoLengte();
      metBegin(inp.name);
      if (o.type === 'maat2') {
        var deel = fs.getAttribute('data-deel');
        sel2[oi][deel] = parseInt(inp.value, 10);
        eigen = lengtes();
        /* past de oude lengte niet bij de nieuwe breedte, dan valt eerst die weg: de andere keuzes blijven staan */
        var s = sel2[oi], l = s.l;
        if (deel === 'b' && !kandidaten().length) {
          s.l = null;
          if (!kandidaten().length && V.some(function (v) { var bl = o.bxl[v.o[oi]]; return bl && bl[0] === s.b && bl[1] === l; })) s.l = l;
        }
      } else {
        sel[oi] = inp.value;
        eigen = lengtes();
        if (o.type === 'kleur' && P.colorPos && P.colorPos[inp.value] != null && TS.galerijNaar) TS.galerijNaar(P.colorPos[inp.value]);
      }
      gewist = wisWatNietPast(oi);
      kiesEnigeLengte();
      var v = teken(), nu = lengtes(), mis = (gewist || nu.some(function (x, i) { return x == null && stond[i] != null; })) && ontbrekend();
      if (mis) zetMelding('Kies nog je ' + mis.naam + '.');
      /* de lengte van de klant bestaat hier niet, en er is er maar één: zeg dat bij de lengte */
      nu.forEach(function (x, i) {
        if (x == null || eigen[i] == null || x === eigen[i]) return;
        $('fieldset[data-optie="' + Object.keys(sel2)[i] + '"][data-deel="l"] legend', form)
          .insertAdjacentHTML('afterend', '<p class="optie__fout" role="alert">In deze maat bestaat alleen lengte ' + x + ' cm.</p>');
      });
      if (v && v.i != null && P.imagePos[String(v.i)] != null && o.type !== 'kleur' && TS.galerijNaar) {
        /* alleen naar het variantbeeld als er geen kleur gekozen werd */
        if (!opties.some(function (x) { return x.type === 'kleur'; })) TS.galerijNaar(P.imagePos[String(v.i)]);
      }
    });
    extraKleuren();
    /* stapper */
    form.addEventListener('click', function (e) {
      var veld = $('[data-aantal-veld]', form);
      if (!veld) return;
      if (e.target.closest('[data-min]')) veld.value = Math.max(1, (parseInt(veld.value, 10) || 1) - 1);
      if (e.target.closest('[data-plus]')) veld.value = Math.min(99, (parseInt(veld.value, 10) || 1) + 1);
    });
    form.addEventListener('submit', function (e) { e.preventDefault(); inMand(); });
    /* ?variant=<id> (zoals in Shopify, en de url van elke variant in de JSON-LD): die variant staat gekozen */
    var qv = null;
    try { qv = new URLSearchParams(location.search).get('variant'); } catch (e) { qv = null; }
    var qvV = qv ? V.filter(function (x) { return String(x.id) === qv; })[0] : null;
    if (qvV) herstelKeuze({ id: qvV.id }, {});
    /* wat de klant al koos of aanklikte voor dit script klaar was (trage verbinding), telt mee; onsubmit: zie product() in bouw_paginas.py */
    var vooraf = $$('.optie input:checked', form);
    form.onsubmit = null;
    teken();
    if (qvV) { var plek = keuzePlek(); if (plek != null) naar(plek, false); }
    vooraf.forEach(function (x) { if (!x.disabled) { x.checked = true; x.dispatchEvent(new Event('change', { bubbles: true })); } });
    if (form.hasAttribute('data-geklikt')) inMand();
  }

  /* nieuwe opties en varianten (live uit Shopify): html = de fieldsets (TS.live.optiesHtml).
     Wat de klant intussen koos, blijft gekozen zolang het nog bestaat. */
  function zetOpties(nieuweOpties, nieuweVarianten, html) {
    if (!form) return;
    var oudeV = gekozenVariant(), keuze = {}, vroeg = !!$('.veld__fout', form);
    opties.forEach(function (o, oi) { if (o.type !== 'vast') keuze[o.name + o.type] = o.type === 'maat2' ? sel2[oi] : sel[oi]; });
    var open = !!$('[data-extra]', form) && !$('[data-alle-kleuren]', form);
    var oud = $$('.optie, [data-alle-kleuren]', form), a = document.activeElement;
    P.options = nieuweOpties; P.variants = nieuweVarianten;
    form.insertAdjacentHTML('afterbegin', html || '');
    if (oud.some(function (x) { return x.contains(a); })) {   /* de focus blijft op dezelfde keuze */
      var b = $$('input', form).filter(function (x) { return x !== a && x.name === a.name && x.value === a.value; })[0];
      if (b) b.focus({ preventScroll: true });
    }
    oud.forEach(function (x) { x.remove(); });
    zetStaat();
    extraKleuren(open);
    var gewist = herstelKeuze(oudeV, keuze), mis = (vroeg || gewist) && ontbrekend();
    teken();
    if (mis && vroeg) vraag(mis);
    else if (mis) zetMelding('Kies nog je ' + mis.naam + '.');
    /* de galerij is opnieuw gemaakt: stond de klant bij de foto van zijn keuze, dan blijft hij daar */
    var foto = bijKeuze ? keuzePlek() : null;
    if (foto != null) naar(foto, false);
    ldBijwerken();
  }
  /* true = een eerdere keuze bestaat niet meer en is gewist */
  function herstelKeuze(oudeV, keuze) {
    var v = oudeV && V.filter(function (x) { return x.id === oudeV.id; })[0], gewist = false;
    opties.forEach(function (o, oi) {
      var w = v ? v.o[oi] : keuze[o.name + o.type];
      if (o.type === 'vast' || w == null) return;
      if (o.type !== 'maat2') {
        sel[oi] = w;
        if (!kandidaten().length) { sel[oi] = null; gewist = true; }
        return;
      }
      var s = v ? { b: o.bxl[w][0], l: o.bxl[w][1] } : w;
      ['b', 'l'].forEach(function (d) {
        sel2[oi][d] = s[d];
        if (!kandidaten().length) { sel2[oi][d] = null; gewist = true; }
      });
      sel2[oi].auto = (keuze[o.name + o.type] || {}).auto;
    });
    return gewist;
  }

  /* ---------------- JSON-LD (gestructureerde data in de <head>) volgt de live gegevens uit Shopify: prijs en beschikbaarheid
     per variant (sku = variant-ID), de laagste en hoogste prijs bij een AggregateOffer, en de naam als de titel in Shopify
     veranderde. Zo leest Google in de markup hetzelfde als op de pagina. Zelfde regels als ld_beschikbaar() in
     bouw_paginas.py; weg = het product bestaat niet meer in Shopify (Discontinued). */
  var ldEl = document.querySelector('script[type="application/ld+json"]'), ldTxt = ldEl ? ldEl.textContent : '';
  /* de kop zonder merk (data-kop op de h1, 12/12/2026: de h1 is merk + kop) */
  function kopNu() { var h = $('.pd__h1', main); return h ? (h.getAttribute('data-kop') || h.textContent || '') : ''; }
  var kop0 = kopNu();
  function ldBijwerken(weg) {
    if (!ldEl) return;
    try {
      var d = JSON.parse(ldTxt), S = 'https://schema.org/', graph = d['@graph'] || [];
      var g = graph.filter(function (n) { return n['@type'] === 'Product' || n['@type'] === 'ProductGroup'; })[0];
      if (!g) return;
      var VV = {};
      P.variants.forEach(function (v) { VV[String(v.id)] = v; });
      var staat = function (v) {
        if (weg) return S + 'Discontinued';
        if (P.status === 'verkocht') return S + 'SoldOut';
        return P.status === 'beschikbaar' && v && v.a && !v.m && !v.weg ? S + 'InStock' : S + 'OutOfStock';
      };
      var zet = function (o, v) {
        if (!o || o['@type'] !== 'Offer') return;
        if (v && !v.m && v.p) o.price = Number(v.p).toFixed(2);
        o.availability = staat(v);
      };
      if (g.hasVariant) g.hasVariant.forEach(function (x) { zet(x.offers, VV[x.sku]); });
      else if (g.offers && g.offers['@type'] === 'Offer') zet(g.offers, VV[g.sku]);
      else if (g.offers) {
        var ok = P.variants.filter(function (v) { return !v.m && v.p && !v.weg; });
        var pr = ok.map(function (v) { return v.p; });
        if (pr.length) {
          g.offers.lowPrice = Math.min.apply(null, pr).toFixed(2);
          g.offers.highPrice = Math.max.apply(null, pr).toFixed(2);
          g.offers.offerCount = ok.length;
        }
        g.offers.availability = staat(ok.filter(function (v) { return v.a; })[0] || ok[0]);
      }
      /* nieuwe titel in Shopify (shopify-live.js zet de h1): dezelfde wissel in de namen en in het kruimelpad */
      var kop = kopNu();
      if (kop && kop0 && kop !== kop0) {
        /* ook de vorm met kleine beginletter na het merk ("Dauny kussen Capa Millet", kop_na_merk() in bouw.py) */
        var lc = function (x) { return x.charAt(0).toLowerCase() + x.slice(1); };
        var nm = function (o) { if (o && typeof o.name === 'string') o.name = o.name.split(kop0).join(kop).split(lc(kop0)).join(lc(kop)); };
        nm(g);
        (g.hasVariant || []).forEach(nm);
        graph.forEach(function (n) {
          if (n['@type'] !== 'BreadcrumbList') return;
          var l = n.itemListElement[n.itemListElement.length - 1];
          if (l) l.name = kop;
        });
        kop0 = kop;
      }
      var nieuw = JSON.stringify(d).replace(/<\//g, '<\\/');
      if (nieuw !== ldTxt) { ldEl.textContent = nieuw; ldTxt = nieuw; }
    } catch (e) { /* ongeldige of ontbrekende JSON-LD: de bouw blijft staan */ }
  }

  /* ---------------- live uit Shopify (TS.shopify in site.js, schakelaar LIVE_ACTIEF).
     Lukt het niet (geen verbinding, winkel traag, CORS), dan blijven de gegevens van de bouw staan. */
  function live() {
    var S = TS.shopify;
    if (!S || !S.live) return;
    main.setAttribute('data-shopify', 'laden');
    S.liveProduct(P.handle, P.bronnen).then(function (l) {
      if (!l || !l.ok) { main.setAttribute('data-shopify', 'terugval'); return; }
      var n = 0;
      P.variants.forEach(function (v) {
        var x = l.varianten[v.id], zonder = v.m;
        if (x) {
          v.m = !x.p;   /* zonder prijs: niet te kiezen en niet in "Vanaf" (zoals in de bouw) */
          if (!(zonder && v.m) && (v.p !== x.p || v.c !== x.c || v.a !== x.a)) n++;
          v.p = x.p; v.c = x.c; v.a = x.a; v.bron = x.bron;
        } else if (!l.mislukt) { if (v.a && !zonder) n++; v.a = false; v.weg = true; }   /* bestaat niet meer in Shopify */
      });
      V = P.variants.filter(function (x) { return !x.m; });
      main.setAttribute('data-shopify', l.mislukt ? 'deels' : 'ok');
      main.setAttribute('data-shopify-gewijzigd', String(n));
      teken();
      ldBijwerken();
      var v = gekozenVariant(), melding = form && $('[data-koop-melding]', form);
      if (v && !v.a && melding) melding.textContent = 'Deze uitvoering is uitverkocht.';
      /* de rest (titel, beschrijving, foto's, varianten, verdwenen product), daarna de lijsten en het menu */
      if (!S.laadLaag) return;   /* oudere site.js uit de cache van de browser */
      S.laadLaag().then(function (L) {
        if (!L) return;
        if (!l.mislukt && !P.dynamisch) TS.naKlik(function () { L.productPagina(TS.pd, l); ldBijwerken(main.hasAttribute('data-weg')); });
        var go = function () { L.start(); };
        if (window.requestIdleCallback) requestIdleCallback(go, { timeout: 2000 }); else setTimeout(go, 300);
      });
    });
  }

  function ontbrekend() {
    var k = kandidaten();
    for (var oi = 0; oi < opties.length; oi++) {
      var o = opties[oi];
      if (o.type === 'vast' || (k.length && k.every(function (v) { return v.o[oi] == null; }))) continue;   /* niets te kiezen */
      if (o.type === 'maat2') {
        if (sel2[oi].b == null) return { fs: $('fieldset[data-optie="' + oi + '"][data-deel="b"]', form), naam: 'breedte' };
        if (sel2[oi].l == null) return { fs: $('fieldset[data-optie="' + oi + '"][data-deel="l"]', form), naam: 'lengte' };
      } else if (sel[oi] == null) return { fs: $('fieldset[data-optie="' + oi + '"]', form), naam: o.type === 'kleur' ? 'kleur' : o.name.toLowerCase().replace(' in cm', '') };
    }
    return null;
  }
  /* melding onder de knop ('' = geen melding meer); de vraag bij een keuze die ontbrak, verdwijnt dan ook */
  function zetMelding(tekst) {
    var m = $('[data-koop-melding]', form); if (m) m.textContent = tekst;
    $$('.optie__fout', form).forEach(function (x) { x.remove(); });
    $$('[aria-invalid]', form).forEach(function (x) { x.removeAttribute('aria-invalid'); });
    $$('fieldset[data-fout-bij]', form).forEach(function (fs) {
      var ids = (fs.getAttribute('aria-describedby') || '').split(' ').filter(function (id) { return id && id !== fs.getAttribute('data-fout-bij'); });
      if (ids.length) fs.setAttribute('aria-describedby', ids.join(' ')); else fs.removeAttribute('aria-describedby');
      fs.removeAttribute('data-fout-bij');
    });
  }
  /* de vraag komt bij de keuze die ontbreekt: onder de knop staat ze na het schuiven meestal uit beeld.
     Gekoppeld aan de keuze (aria-describedby, aria-invalid): wie later terugkeert naar de knoppen, hoort de vraag opnieuw. */
  function vraag(mis) {
    zetMelding('');
    var id = 'fout-' + (mis.fs.getAttribute('data-optie') || '0') + (mis.fs.getAttribute('data-deel') || '');
    $('legend', mis.fs).insertAdjacentHTML('afterend', '<p class="veld__fout optie__fout" id="' + id + '" role="alert"><span aria-hidden="true">!</span> Kies eerst je ' + TS.esc(mis.naam) + '.</p>');
    var al = mis.fs.getAttribute('aria-describedby');
    mis.fs.setAttribute('aria-describedby', (al ? al + ' ' : '') + id);
    mis.fs.setAttribute('data-fout-bij', id);
    $$('input', mis.fs).forEach(function (i) { i.setAttribute('aria-invalid', 'true'); });
  }
  /* foto voor de mand: die van de gekozen kleur of uitvoering, zoals de galerij ze toont.
     Bij een bed is dat een stofstaal, en zonder eigen foto per keuze is er niets te kiezen: dan de foto van het product. */
  function keuzeFoto(v) {
    var k = opties.map(function (o) { return o.type; }).indexOf('kleur');
    var eigen = !P.isBed && V.some(function (x) { return x.i !== v.i; });
    var d = eigen && duimen[k > -1 ? (P.colorPos || {})[v.o[k]] : P.imagePos[String(v.i)]];
    if (!d) return { thumb: P.thumb, mini: P.mini, bg: P.thumbBg };
    var src = d.querySelector('img').getAttribute('src');
    if (TS.root && src.indexOf(TS.root) === 0) src = src.slice(TS.root.length);
    return { thumb: src, mini: src, bg: d.classList.contains('duim--wit') ? 'white' : 'photo' };
  }
  function inMand() {
    if (main.hasAttribute('data-weg') || !$('[data-in-mand]', form)) return;   /* niet meer in Shopify, uitverkocht of verkocht */
    var melding = $('[data-koop-melding]', form);
    var mis = ontbrekend();
    if (mis) {
      vraag(mis);
      $('.optie__fout', mis.fs).scrollIntoView({ block: 'center', behavior: TS.reduce ? 'auto' : 'smooth' });
      var i = mis.fs.querySelector('input:not([disabled])'); if (i) i.focus({ preventScroll: true });
      return;
    }
    var v = gekozenVariant();
    if (!v || !v.a) { if (melding) melding.textContent = v ? 'Deze uitvoering is uitverkocht.' : 'Deze combinatie is niet beschikbaar.'; return; }
    if (melding) melding.textContent = '';
    var beschr = opties.map(function (o, oi) { return o.type === 'vast' && !o.toon ? null : toon(v.o[oi]); }).filter(Boolean).join(' · ');
    var veld = $('[data-aantal-veld]', form) || {}, qty = parseInt(veld.value, 10) || 1;
    veld.value = Math.max(1, Math.min(99, qty));   /* zoveel kan er in de mand */
    var foto = keuzeFoto(v);
    var fout = TS.mand.add({ handle: P.handle, variantId: v.id, name: P.name, brand: P.brand, variant: beschr, price: v.p, qty: qty,
      thumb: foto.thumb, mini: foto.mini, bg: foto.bg, isBed: P.isBed, gratisLev: P.gratisLev, url: P.url || 'product/' + P.handle + '.html', bron: v.bron || null, uniek: !!P.uniek });
    var k = $('[data-in-mand]', form);
    if (k && !fout) {
      k.classList.add('is-toegevoegd');
      k.innerHTML = TS.icoon('check') + '<span>Toegevoegd</span>';
      setTimeout(function () { k.classList.remove('is-toegevoegd'); teken(); }, 1600);
    }
    if (melding) melding.textContent = fout || 'Toegevoegd aan je winkelmand.';
  }

  /* ---------------- vaste koopbalk op gsm (opnieuw op te roepen als het product terug te koop is) */
  function koopbalk() {
    var balk = $('[data-koopbalk]', main), hoofdKnop = form && $('[data-in-mand]', form);
    if (!balk || !hoofdKnop || !('IntersectionObserver' in window)) return;
    var knopZicht = true, voetZicht = false;
    var zet = function () {
      var aan = !knopZicht && !voetZicht && !main.hasAttribute('data-weg');
      balk.classList.toggle('is-aan', aan);
      balk.setAttribute('aria-hidden', aan ? 'false' : 'true');
      $('[data-balk-knop]', balk).tabIndex = aan ? 0 : -1;
      if (TS.vasteLagen) TS.vasteLagen();   /* scroll-padding onderaan: focus niet achter de balk (site.js) */
    };
    /* een knop die nog onder het scherm staat, telt mee als zichtbaar: zo komt de balk ook na een sprong in één keer voorbij de knop */
    new IntersectionObserver(function (es) { es.forEach(function (en) { knopZicht = en.isIntersecting; }); zet(); }, { rootMargin: '0px 0px 100000px 0px' }).observe(hoofdKnop);
    var voet = document.querySelector('.voet');
    if (voet) new IntersectionObserver(function (es) { es.forEach(function (en) { voetZicht = en.isIntersecting; }); zet(); }).observe(voet);
    $('[data-balk-knop]', balk).addEventListener('click', inMand);
  }
  koopbalk();

  /* ---------------- beschrijving: Lees verder (opnieuw op te roepen na een nieuwe beschrijving) */
  function leesMeer() {
    $$('[data-lees-meer]', main).forEach(function (blok) {
      if (blok._ts) return; blok._ts = true;
      blok.setAttribute('data-dicht', '');
      blok.id = blok.id || 'beschr-meer';
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'tlink'; b.textContent = 'Lees verder';
      b.setAttribute('aria-expanded', 'false'); b.setAttribute('aria-controls', blok.id);
      b.style.minHeight = '44px';
      blok.parentNode.insertBefore(b, blok.nextSibling);
      b.addEventListener('click', function () {
        var dicht = blok.hasAttribute('data-dicht');
        if (dicht) blok.removeAttribute('data-dicht'); else blok.setAttribute('data-dicht', '');
        b.textContent = dicht ? 'Minder tonen' : 'Lees verder';
        b.setAttribute('aria-expanded', dicht ? 'true' : 'false');
      });
    });
  }
  leesMeer();

  /* ---------------- recent bekeken */
  function recentTekenen() {
    var recent = $('[data-recent]', main);
    if (!recent || !window.CATALOG) return;
    var lijst = TS.recent.list().filter(function (h) { return h !== P.handle; }).map(TS.product).filter(Boolean);
    if (lijst.length) {
      TS.metFocus(recent, function () { $('[data-rij-spoor]', recent).innerHTML = lijst.map(function (p) { return '<li>' + TS.kaart(p, { sizes: '(min-width: 1024px) 21vw, 62vw' }) + '</li>'; }).join(''); });
      recent.hidden = false;
      TS.hartjes();
    } else recent.hidden = true;
  }
  /* de productpagina laadt data.js niet meer mee (pakket 5-perf): de catalogus komt pas als "Recent bekeken" bijna in
     beeld is, en alleen als er iets anders recent bekeken is */
  (function () {
    var recent = $('[data-recent]', main);
    if (!recent || window.CATALOG) { recentTekenen(); return; }
    if (!TS.recent.list().some(function (h) { return h !== P.handle; })) return;
    var laad = function () { TS.loadCatalog().then(recentTekenen, function () {}); };
    if (!('IntersectionObserver' in window)) { laad(); return; }
    var io = new IntersectionObserver(function (es) {
      if (es.some(function (x) { return x.isIntersecting; })) { io.disconnect(); laad(); }
    }, { rootMargin: '600px 0px' });
    /* de sectie zelf is nog verborgen (en snijdt dus nooit het scherm): kijk naar het zichtbare blok ervoor */
    var buur = recent.previousElementSibling;
    while (buur && buur.hidden) buur = buur.previousElementSibling;
    io.observe(buur || $('.voet') || main);
  })();
  TS.on('catalogus', recentTekenen);

  /* wat de live laag nodig heeft om de pagina bij te werken */
  TS.pd = { P: P, main: main, form: form, teken: teken, zetOpties: zetOpties, galerijInit: galerijInit, leesMeer: leesMeer, koopbalk: koopbalk, ld: ldBijwerken };

  if (form) live();
})();
