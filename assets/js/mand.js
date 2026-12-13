/* 2-Sleep voorbeeldshop · winkelmand (bouwer 2).
   De lade (op elke pagina) en de winkelmandpagina (winkelmand.html) op basis van TS.mand uit site.js.
   Leveringsregels uit hun pagina Verzenden: gratis in België vanaf een bedrag, anders een minimum per bestelling;
   vanaf 30 kg per zending een aparte regeling. De bedragen staan in _bron/inhoud.py (GRATIS_LEVERING_VANAF,
   VERZENDKOST_MIN) en komen via <body data-gratis-vanaf data-verzendkost>. Er wordt niets besteld of betaald. */
(function () {
  'use strict';
  var TS = window.TS;
  if (!TS || !TS.mand) return;
  var $ = TS.$, $$ = TS.$$, esc = TS.esc, doc = document, body = doc.body, R = TS.root || '';
  /* koppeling met Shopify (site.js, TS.shopify): KASSA = echte kassa, dan geen voorbeeldzin; LIVE = mand nakijken */
  var SH = TS.shopify || {}, KASSA = !!SH.kassa, LIVE = !!SH.live;
  var meldingen = [];   /* wat er in de mand veranderde: uitverkocht, weg of een andere prijs (SH.controleerMand) */
  var onder = false;    /* winkelmand.html: de meldingen staan bij de knop Afrekenen in plaats van bovenaan */
  var fout = '';        /* waarom niet alles in de mand kon (TS.mand.add); weg zodra je iets wijzigt of de lade sluit */
  function meldingenHtml() {
    /* een andere prijs telt alleen zolang het product in de mand ligt */
    var items = TS.mand.items();
    meldingen = meldingen.filter(function (w) { return w.soort !== 'prijs' || items.some(function (x) { return x.key === w.item.key; }); });
    var l = meldingen.map(SH.wijzigingTekst).concat(fout || []);
    if (!l.length) return '';
    return '<div class="mwijz" role="status"><ul>' + l.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul></div>';
  }
  /* Wie al naar de kassa ging, krijgt de vraag of hij daar bestelde. Onze site ziet dat niet, dus de mand blijft vol: zonder die
     vraag bestelt iemand hetzelfde ongemerkt nog eens. */
  function kassaVraag() {
    var n = TS.mand.naKassa().map(function (x) { return x.name; });
    if (!n.length) return '';
    var wat = n.length > 3 ? n.length + ' producten uit je winkelmand' : n.slice(0, -1).join(', ') + (n.length > 1 ? ' en ' : '') + n[n.length - 1];
    return '<div class="mwijz"><p>Je was al in de kassa met ' + esc(wat) +
      '. Is die bestelling geplaatst?</p><p class="lade__links"><button type="button" class="tlink" data-act="besteld">Ja, haal dit uit mijn winkelmand</button>' +
      '<button type="button" class="tlink" data-act="niet-besteld">Nee, nog niet</button></p></div>';
  }
  var nagekeken = false;
  function kijkNa() {
    if (!LIVE || nagekeken || !SH.controleerMand || !TS.mand.items().length) return;
    nagekeken = true;
    SH.controleerMand().then(function (r) {
      nagekeken = r.nagekeken;   /* niet gelukt: opnieuw als de lade nog eens opengaat */
      if (!r.wijzigingen.length) return;
      meldingen = r.wijzigingen;
      naarBoven();   /* daar staan de meldingen */
      onder = !!pagina && pagina.getBoundingClientRect().top < 60;   /* de klant scrolde al voorbij de bovenkant */
      hertekenen();
      TS.meld(meldingen.map(SH.wijzigingTekst).join(' '));
    });
  }

  /* vaste regels uit _bron/inhoud.py (GRATIS_LEVERING_VANAF, VERZENDKOST_MIN, RETOUR_KORT), via <body data-...>;
     de getallen hieronder zijn alleen een vangnet voor een oude pagina zonder die attributen */
  var BD = document.body.dataset;
  var LEV = TS.levering = {
    gratisVanaf: parseFloat(BD.gratisVanaf) || (window.SITE && window.SITE.freeShippingFrom) || 70,
    minKost: parseFloat(BD.verzendkost) || (window.SITE && window.SITE.shippingCost) || 7.95,
    retour: BD.retour || '14 dagen retour in de originele, ongeopende verpakking'
  };

  var IC = {
    zoeken: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>',
    levering: '<path d="M3 7h11v9H3z"/><path d="M14 10h4l3 3v3h-7"/><circle cx="7" cy="17.5" r="1.6"/><circle cx="17" cy="17.5" r="1.6"/>',
    winkel: '<path d="M4 10v10h16V10"/><path d="M3 10l2-5.5h14L21 10z"/><path d="M10 20v-5h4v5"/>',
    retour: '<path d="M9 7H4.5V2.5"/><path d="M4.8 7A8 8 0 1 1 4 12"/>'
  };
  function icoon(n) {
    if (!IC[n]) return TS.icoon(n);
    return '<svg class="ic" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' + IC[n] + '</svg>';
  }
  TS.icoon2 = icoon;

  /* kleine plaat met het kaartbeeld (miniatuur van 160 px als die er is) */
  TS.miniPlaat = function (o) {
    var src = o.mini || o.thumb;
    if (!src) return '<span class="mplaat mplaat--leeg" aria-hidden="true">' + esc(o.brand || '') + '</span>';
    return '<span class="mplaat mplaat--' + (o.bg === 'white' ? 'wit' : 'foto') + '" aria-hidden="true"><img src="' + esc(TS.src ? TS.src(src) : R + src) +
      '" alt="" width="80" height="80" loading="lazy" decoding="async"></span>';
  };
  /* bruikbaar uit een catalogusproduct */
  TS.miniVan = function (p) {
    var c = p.card || {};
    return TS.miniPlaat({ mini: c.mini, thumb: c.thumb, bg: c.bg, brand: p.brand });
  };

  /* regel voor de mand uit een catalogusproduct met één variant (verlanglijst, slaapwijzer) */
  var BEDDEN = ['boxsprings', 'luxe-boxsprings', 'matrassen', 'toppers', 'waterbedden'];
  TS.mandItemVan = function (p) {
    var sv = p.singleVariant;
    if (!sv || p.status !== 'beschikbaar') return null;
    var c = p.card || {};
    var bed = (p.categories || []).some(function (x) { return BEDDEN.indexOf(x) > -1; }) && p.priceMin >= 300;
    return { handle: p.handle, variantId: sv.id, name: p.name, brand: p.brand,
      variant: sv.title && !/^(default|standaard)/i.test(sv.title) ? sv.title : '', price: sv.price, qty: 1,
      thumb: c.thumb || null, mini: c.mini || null, bg: c.bg || null, isBed: bed,
      url: p.shopifyHandle ? 'product/index.html?p=' + encodeURIComponent(p.shopifyHandle) : 'product/' + p.handle + '.html',
      bron: p.shopifyHandle || null, uniek: !!p.showroom };
  };

  /* ---------------------------------------------------------------- opmaak */
  function regelHtml(x, groot) {
    var naam = esc(x.name || '');
    var stuk = (x.qty || 1) > 1 ? '<span class="mregel__stuk">' + x.qty + ' × ' + TS.prijs(x.price) + '</span>' : '';
    var k = esc(x.key);
    var url = x.url ? esc(TS.url(x.url)) : esc(TS.productUrl(x.handle));
    return '<li class="mregel" data-key="' + k + '">' +
      '<a href="' + url + '" tabindex="-1" aria-hidden="true">' + TS.miniPlaat(x) + '</a>' +
      '<div class="mregel__info">' +
        (x.brand ? '<p class="mregel__merk">' + esc(x.brand) + '</p>' : '') +
        '<p class="mregel__naam"><a href="' + url + '">' + naam + '</a></p>' +
        (x.variant ? '<p class="mregel__variant">' + esc(x.variant) + '</p>' : '') +
        '<div class="mregel__acties">' +
          (x.uniek ? '' : '<div class="stapper stapper--klein">' +
            '<button type="button" data-act="min" data-key="' + k + '" aria-label="Eén minder van ' + naam + '"' + ((x.qty || 1) <= 1 ? ' disabled' : '') + '>' + TS.icoon('min') + '</button>' +
            '<input type="number" inputmode="numeric" min="1" max="99" value="' + (x.qty || 1) + '" data-act="qty" data-key="' + k + '" aria-label="Aantal van ' + naam + '">' +
            '<button type="button" data-act="plus" data-key="' + k + '" aria-label="Eén meer van ' + naam + '"' + ((x.qty || 1) >= 99 ? ' disabled' : '') + '>' + TS.icoon('plus') + '</button>' +
          '</div>') +
          '<button type="button" class="tlink mregel__weg" data-act="weg" data-key="' + k + '">Verwijder<span class="vh"> ' + naam + '</span></button>' +
        '</div>' +
      '</div>' +
      '<p class="mregel__prijs prijs"><span class="prijs__nu">' + TS.prijs((x.price || 0) * (x.qty || 1)) + '</span>' + stuk + '</p>' +
    '</li>';
  }
  TS.mandRegels = function (items, groot) { return '<ul class="mregels">' + items.map(function (x) { return regelHtml(x, groot); }).join('') + '</ul>'; };

  function leveringHtml() {
    var sub = TS.mand.subtotal();
    if (TS.mand.heeftBed()) {
      /* sommige sets worden gratis geleverd (staat in hun beschrijving) */
      var bedden = TS.mand.items().filter(function (x) { return x.isBed; });
      var gratis = bedden.filter(function (x) { return x.gratisLev; }).map(function (x) { return esc(x.name); });
      return '<div class="mlev"><p>Elke levering verzorgen we zelf. ' + (!gratis.length ? 'Vanaf 30 kg treffen we een aparte regeling voor de levering.' :
        gratis.length === bedden.length ? 'Je levering in België is gratis.' :
        'In België is de levering gratis voor ' + gratis.join(' en ') + '. Voor de rest treffen we vanaf 30 kg een aparte regeling.') + '</p></div>';
    }
    var pct = Math.max(0, Math.min(100, sub / LEV.gratisVanaf * 100));
    var tekst = sub >= LEV.gratisVanaf ? 'Je levering in België is gratis.' :
      'Nog <strong>' + TS.prijs(LEV.gratisVanaf - sub) + '</strong> tot gratis levering in België.';
    return '<div class="mlev"><p>' + tekst + '</p><div class="mlev__balk" aria-hidden="true"><span style="width:' + pct.toFixed(1) + '%"></span></div></div>';
  }
  TS.leveringHtml = leveringHtml;

  /* notities bij een bed (hardheid, poten ...): de beschrijving van de Belgica-boxsprings vraagt ernaar. Gaat mee naar de kassa. */
  function notitieHtml() {
    var tekst = TS.mand.notitie();
    if (!tekst && !TS.mand.heeftBed()) return '';
    return '<div class="veld mnotitie"><label for="mnotitie">Notities bij je bestelling <span class="optioneel">(optioneel)</span></label>' +
      '<p class="veld__hulp" id="mnotitie-hulp">Bijvoorbeeld de hardheid, veerspanning, breedte of poten van je bed.</p>' +
      '<textarea id="mnotitie" rows="3" maxlength="500" aria-describedby="mnotitie-hulp" data-act="notitie" data-key="notitie">' + esc(tekst) + '</textarea></div>';
  }

  function somHtml() {
    return '<p class="msom"><span class="msom__label">Subtotaal</span><span class="msom__bedrag">' + TS.prijs(TS.mand.subtotal()) + '</span></p>';
  }

  function recentRijen(max, zonder) {
    if (!window.CATALOG) return '';
    var l = TS.recent.list().filter(function (h) { return !zonder || zonder.indexOf(h) === -1; }).map(TS.product).filter(Boolean).slice(0, max);
    return l.map(function (p) {
      return '<li><a class="minirij" href="' + TS.productUrl(p.handle) + '">' + TS.miniVan(p) +
        '<span><span class="minirij__merk">' + esc(p.brand) + '</span><span class="minirij__naam">' + esc(p.name) + '</span></span>' +
        '<span class="minirij__prijs prijs">' + TS.prijsHtml(p) + '</span></a></li>';
    }).join('');
  }

  /* focus bewaren bij opnieuw tekenen (stapper, verwijderen). Het aantal waarin je typt, blijft zelf staan, met de cursor waar
     hij stond. blur() vooraf bewaart wat je al typte: niet elke browser doet dat als een veld verdwijnt. */
  function metFocus(vak, teken) {
    var a = doc.activeElement, act = null, key = null, pos = -1, plek = 0;
    if (a && vak.contains(a)) {
      act = a.getAttribute('data-act'); key = a.getAttribute('data-key'); plek = a.selectionStart;
      var alle = $$('[data-act="weg"]', vak); pos = alle.indexOf($('[data-act="weg"][data-key="' + (window.CSS && CSS.escape ? CSS.escape(key || '') : key) + '"]', vak));
    }
    if (!key) { TS.metFocus(vak, teken); return; }
    if (act === 'qty') a.blur();
    teken();
    var n = null, doel = $$('[data-key]', vak).filter(function (el) { return el.getAttribute('data-key') === key && el.getAttribute('data-act') === act && !el.disabled; })[0];
    if (!doel) doel = $$('[data-key]', vak).filter(function (el) { return el.getAttribute('data-key') === key && el.getAttribute('data-act') === 'qty'; })[0];
    if (!doel) {   /* regel weg: focus naar de volgende regel of de kop */
      var weg = $$('[data-act="weg"]', vak);
      doel = weg[Math.min(Math.max(pos, 0), weg.length - 1)] || null;
    }
    if (act === 'qty' && doel && doel.tagName === 'INPUT') { n = doel.value; doel.parentNode.replaceChild(a, doel); doel = a; }
    if (doel) doel.focus(); else if (vak._kop) vak._kop.focus();
    if (n && a.value !== n) { a.value = n; a.select(); }   /* leeg of meer dan 99: het aantal dat telt, klaar om te overtypen */
    if (doel && doel.id === 'mnotitie') doel.setSelectionRange(plek, plek);   /* verder typen waar je was */
  }

  /* gedeelde bediening voor lade en mandpagina */
  function bedien(vak) {
    vak.addEventListener('click', function (e) {
      var b = e.target.closest('[data-act]');
      if (!b || b.tagName === 'INPUT') return;
      if (/besteld$/.test(b.getAttribute('data-act'))) {   /* antwoord op kassaVraag() */
        TS.eenKlik();
        vak._kop.focus({ preventScroll: true });
        if (b.getAttribute('data-act') === 'besteld') { TS.mand.besteld(); TS.meld('Uit je winkelmand gehaald.'); } else { TS.mand.zetKassa([]); hertekenen(); }
        return;
      }
      var key = b.getAttribute('data-key');
      var x = TS.mand.items().filter(function (i) { return i.key === key; })[0];
      if (!x) return;
      fout = '';
      var act = b.getAttribute('data-act');
      if (act === 'min') TS.mand.setQty(key, (x.qty || 1) - 1);
      if (act === 'plus') TS.mand.setQty(key, (x.qty || 1) + 1);
      if (act === 'weg') { TS.eenKlik(); TS.mand.remove(key); TS.meld(x.name + ' is uit je winkelmand verwijderd.'); return; }
      TS.meld('Aantal: ' + Math.max(1, Math.min(99, (x.qty || 1) + (act === 'plus' ? 1 : -1))));
    });
    vak.addEventListener('change', function (e) {
      var inp = e.target.closest('input[data-act="qty"]');
      if (inp) { fout = ''; TS.mand.setQty(inp.getAttribute('data-key'), parseInt(inp.value, 10) || 1); }
    });
    /* min en plus volgen wat je typt, zodat ook daar de eerste klik werkt */
    vak.addEventListener('input', function (e) {
      if (e.target.id === 'mnotitie') { TS.mand.zetNotitie(e.target.value); return; }
      var inp = e.target.closest('input[data-act="qty"]');
      if (!inp) return;
      var n = parseInt(inp.value, 10) || 1;
      $('[data-act="min"]', inp.parentNode).disabled = n <= 1;
      $('[data-act="plus"]', inp.parentNode).disabled = n >= 99;
    });
  }

  /* Opnieuw tekenen na een wijziging. Pas na de lopende gebeurtenis (dan staat de focus al op zijn nieuwe plek), en nooit
     terwijl de muisknop ingedrukt is (een aantal typen en meteen op Afrekenen klikken): zie TS.naKlik. */
  var klok = null;
  function hertekenen() {
    clearTimeout(klok);
    klok = setTimeout(TS.naKlik, 0, function () {
      if (open) metFocus(lade, tekenLade);
      if (pagina) metFocus(pagina, tekenPagina);
    });
  }

  /* ---------------------------------------------------------------- de lade */
  var lade = null, scrim = null, opener = null, open = false, nieuwKey = null;

  function bouwLade() {
    scrim = doc.createElement('div');
    scrim.className = 'lade-scrim'; scrim.hidden = true;
    lade = doc.createElement('div');
    lade.className = 'lade'; lade.hidden = true; lade.id = 'lade';
    lade.tabIndex = -1; lade.setAttribute('role', 'dialog');lade.setAttribute('aria-modal', 'true'); lade.setAttribute('aria-labelledby', 'lade-kop');
    lade.innerHTML = '<div class="lade__kop"><h2 class="lade__titel" id="lade-kop" tabindex="-1">Winkelmand <span data-lade-n></span></h2>' +
      '<button type="button" class="lade__sluit" data-lade-sluit aria-label="Winkelmand sluiten">' + TS.icoon('sluiten') + '</button></div>' +
      '<div class="lade__body" data-lade-body></div><div class="lade__voet" data-lade-voet></div>';
    body.appendChild(scrim); body.appendChild(lade);
    lade._kop = $('#lade-kop', lade);
    bedien(lade);
    scrim.addEventListener('click', sluitLade);
    lade.addEventListener('click', function (e) { if (e.target.closest('[data-lade-sluit]')) { e.preventDefault(); sluitLade(); } });
    lade.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { e.preventDefault(); sluitLade(); return; }
      TS.focusVal(lade, e);
    });
  }

  /* op een laag scherm (gsm dwars) schuift de hele lade in plaats van alleen de lijst */
  function schuif(d) { [lade, $('[data-lade-body]', lade)].forEach(function (x) { x.scrollTop += d; }); }
  function naarBoven() { if (lade) schuif(-1e6); }
  function tekenLade() {
    if (!lade) return;
    var items = TS.mand.items();
    var n = TS.mand.count();
    $('[data-lade-n]', lade).textContent = n ? '(' + n + ')' : '';
    var lijf = $('[data-lade-body]', lade), voet = $('[data-lade-voet]', lade);
    if (!items.length) {
      lijf.innerHTML = '<div class="mleeg">' + meldingenHtml() + '<p class="mleeg__kop">Je winkelmand is leeg.</p>' +
        '<p>Kijk rustig rond in onze afdelingen, of laat je helpen met de slaapwijzer.</p>' +
        '<ul class="mleeg__links"><li><a class="tlink" href="' + TS.url('collectie/boxsprings.html') + '">Bedden</a></li>' +
        '<li><a class="tlink" href="' + TS.url('textiel.html') + '">Textiel</a></li>' +
        '<li><a class="tlink" href="' + TS.url('slaapwijzer.html') + '">Probeer de slaapwijzer</a></li></ul>' +
        '<section class="lade__recent" data-lade-recent hidden aria-labelledby="lade-recent-kop"><h3 class="lade__subkop" id="lade-recent-kop">Recent bekeken</h3><ul class="minirijen" data-lade-recent-lijst></ul></section></div>';
      voet.hidden = true;
      if (TS.recent.list().length) {
        TS.loadCatalog().then(function () {
          var r = recentRijen(4);
          var s = $('[data-lade-recent]', lade);
          if (s && r) { $('[data-lade-recent-lijst]', s).innerHTML = r; s.hidden = false; }
        }).catch(function () {});
      }
      return;
    }
    lijf.innerHTML = kassaVraag() + meldingenHtml() + TS.mandRegels(items) + '<div style="margin-top:24px">' + leveringHtml() + '</div>' + notitieHtml();
    voet.hidden = false;
    voet.innerHTML = somHtml() +
      '<p class="lade__btw">Prijzen incl. btw. Levering of gratis afhalen in Heers kies je bij het afrekenen.</p>' +
      '<a class="knop knop--vol" href="' + TS.url('afrekenen.html') + '">Afrekenen</a>' +
      '<div class="lade__links"><a class="tlink" href="' + TS.url('winkelmand.html') + '">Bekijk je winkelmand</a><button type="button" class="tlink" data-lade-sluit>Verder winkelen</button></div>' +
      (KASSA ? '' : '<p class="lade__voorbeeld">Online bestellen staat nog uit: er wordt niets besteld of betaald.</p>');
    if (nieuwKey) {   /* het nieuwe product in beeld */
      var r = $$('.mregel', lijf).filter(function (li) { return li.getAttribute('data-key') === nieuwKey; })[0];
      if (r) {
        if (!TS.reduce) r.classList.add('is-nieuw');
        var rr = r.getBoundingClientRect(), boven = $('.lade__kop', lade).getBoundingClientRect().bottom;
        var onder = Math.min(lijf.getBoundingClientRect().bottom, lade.getBoundingClientRect().bottom);
        schuif(Math.max(0, Math.min(rr.bottom - onder, rr.top - boven)));
      }
    }
    nieuwKey = null;
  }

  function openLade(van) {
    if (!lade) bouwLade();
    if (TS.sluitMega) TS.sluitMega();
    opener = van || doc.activeElement;
    lade.hidden = false; scrim.hidden = false;   /* voor tekenLade(): een verborgen lade kan niet schuiven */
    if (!open) naarBoven();
    tekenLade();
    if (open) { lade._kop.focus(); return; }
    open = true;
    kijkNa();
    body.classList.add('is-laag-open');
    void lade.offsetWidth;
    lade.classList.add('is-open'); scrim.classList.add('is-open');
    lade._kop.focus({ preventScroll: true });
  }
  function sluitLade() {
    if (!open) return;
    open = false; fout = '';
    lade.classList.remove('is-open'); scrim.classList.remove('is-open');
    body.classList.remove('is-laag-open');
    setTimeout(function () { if (!open) { lade.hidden = true; scrim.hidden = true; } }, TS.reduce ? 0 : 260);
    if (opener && opener.focus && doc.body.contains(opener)) opener.focus({ preventScroll: true });
  }
  /* zoals het gsm-menu (site.js): niet meer open na de terugknop */
  window.addEventListener('pagehide', function () { if (open) { sluitLade(); lade.hidden = scrim.hidden = true; } });
  TS.openMand = openLade;
  TS.sluitMand = sluitLade;

  /* ---------------------------------------------------------------- de winkelmandpagina */
  var pagina = $('[data-mount="winkelmand"]');
  function tekenPagina() {
    if (!pagina) return;
    var items = TS.mand.items();
    var kop = $('[data-mp-kop]');
    pagina._kop = kop;
    if (kop) kop.textContent = items.length ? 'Winkelmand (' + TS.mand.count() + ')' : 'Winkelmand';
    if (!items.length) {
      var f = pagina.getAttribute('data-leeg-foto');
      pagina.innerHTML = '<div class="mp__leeg"><div class="mp__leegtekst">' + meldingenHtml() + '<p class="lead">Je winkelmand is leeg.</p>' +
        '<p>Textiel, kussens en wasparfum bestel je hier gewoon online. Een bed kies je liefst na het liggen: kom gerust langs in Heers.</p>' +
        '<ul class="mleeg__links"><li><a class="tlink" href="' + TS.url('collectie/kussens.html') + '">Bekijk de kussens</a></li>' +
        '<li><a class="tlink" href="' + TS.url('index.html') + '#afdelingen">Alle afdelingen</a></li>' +
        '<li><a class="tlink" href="' + TS.url('bezoek.html') + '">Kom langs in de showroom</a></li></ul></div>' +
        (f ? '<figure class="mp__leegfoto"><img src="' + esc(f) + '" alt="' + esc(pagina.getAttribute('data-leeg-alt') || '') + '" width="900" height="1125" loading="lazy" decoding="async"></figure>' : '') +
        '</div>';
    } else {
      pagina.innerHTML = '<section class="mp__regels" aria-labelledby="mp-regels-kop"><h2 id="mp-regels-kop" class="vh">Producten in je winkelmand</h2>' + kassaVraag() + (onder ? '' : meldingenHtml()) + TS.mandRegels(items, true) + notitieHtml() + '</section>' +
        '<aside class="mp__som" aria-labelledby="mp-som-kop"><h2 id="mp-som-kop">Overzicht</h2>' + leveringHtml() + somHtml() +
        '<p class="lade__btw">Prijzen incl. btw. Levering of gratis afhalen in Heers kies je bij het afrekenen.</p>' + (onder ? meldingenHtml() : '') +
        '<a class="knop knop--vol" href="' + TS.url('afrekenen.html') + '">Afrekenen</a>' +
        '<ul class="service">' + (TS.mand.heeftBed() ?
          '<li>' + icoon('levering') + '<span>Elke levering verzorgen we zelf</span></li>' +
          '<li>' + icoon('winkel') + '<span>Gratis afhalen in Heers</span></li>' :
          '<li>' + icoon('winkel') + '<span>Gratis afhalen in Heers, klaar vanaf 24 uur</span></li>' +
          '<li>' + icoon('levering') + '<span>Gratis levering in België vanaf ' + TS.prijs(LEV.gratisVanaf) + '</span></li>' +
          '<li>' + icoon('retour') + '<span>' + esc(LEV.retour) + '</span></li>') +
        '</ul>' +
        (KASSA ? '' : '<p class="lade__voorbeeld">Online bestellen staat nog uit: er wordt niets besteld of betaald.</p>') + '</aside>';
    }
    tekenRecent(items.map(function (x) { return x.handle; }));
  }
  function tekenRecent(zonder) {
    var s = $('[data-mp-recent]');
    if (!s) return;
    if (!window.CATALOG) {   /* data.js staat na mand.js in de html: even wachten */
      if (TS.recent.list().length) TS.loadCatalog().then(function () { tekenRecent(zonder); }, function () {});
      return;
    }
    var l = TS.recent.list().filter(function (h) { return zonder.indexOf(h) === -1; }).map(TS.product).filter(Boolean);
    if (!l.length) { s.hidden = true; return; }
    TS.metFocus(s, function () { $('[data-rij-spoor]', s).innerHTML = l.map(function (p) { return '<li>' + TS.kaart(p, { sizes: '(min-width: 1024px) 21vw, 45vw' }) + '</li>'; }).join(''); });
    s.hidden = false;
    TS.hartjes();
  }
  if (pagina) {
    bedien(pagina);
    tekenPagina();
    kijkNa();
  }

  /* ---------------------------------------------------------------- koppelingen */
  TS.on('mand', hertekenen);
  window.addEventListener('pageshow', function (e) { if (e.persisted) hertekenen(); });   /* terug uit de kassa */
  window.addEventListener('storage', function (e) { if (e.key === '2s.mand' || e.key === '2s.notitie') hertekenen(); });
  TS.on('open-cart', function (e) {
    e.preventDefault();
    if (pagina) {   /* al op de winkelmandpagina: naar de kop */
      var kop = $('[data-mp-kop]');
      if (kop) { kop.scrollIntoView({ block: 'start', behavior: TS.reduce ? 'auto' : 'smooth' }); kop.focus({ preventScroll: true }); }
      return;
    }
    openLade(e.detail && e.detail.opener);
  });
  TS.on('toegevoegd', function (e) {
    if (pagina || body.classList.contains('p-afrekenen')) return;
    var it = e.detail && e.detail.item;
    fout = e.detail.fout;
    nieuwKey = it && !fout && !TS.mand.naKassa().length ? it.key : null;   /* met een melding of vraag staat de lade bovenaan */
    var van = doc.activeElement;
    setTimeout(function () {
      TS.eenKlik();   /* een late dubbelklik treft anders de lade die net onder de muis schuift */
      openLade(van);
    }, TS.reduce ? 0 : 450);
  });
})();
