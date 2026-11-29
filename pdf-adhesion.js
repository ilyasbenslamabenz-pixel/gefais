/* Bulletin d'adhésion GE-FAIS en PDF, dans le style du site.
   Utilisé par le formulaire public (récapitulatif de la demande) et par l'espace
   comité (bulletin validé envoyé au nouveau membre). Nécessite jsPDF.
   gefaisPDF(demande, {statut:'attente'|'validee', sigPres, sigVp}) → document jsPDF */
(function () {
  var base = (document.currentScript && document.currentScript.src) ? new URL('.', document.currentScript.src).href : '/';
  var polices = null, logo = null;

  function enBase64(buf) {
    var u = new Uint8Array(buf), s = '';
    for (var i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
    return btoa(s);
  }
  function charger() {
    var f = ['archivo-800', 'hanken-400', 'hanken-600'].map(function (n) {
      return fetch(base + 'fonts/' + n + '.ttf').then(function (r) { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(enBase64);
    });
    Promise.all(f).then(function (v) { polices = { a: v[0], h: v[1], hs: v[2] }; }).catch(function () {});
    fetch(base + 'images/logo-horizontal-noir.png').then(function (r) { return r.ok ? r.blob() : null; }).then(function (b) {
      if (!b) return; var fr = new FileReader(); fr.onload = function () { logo = fr.result; }; fr.readAsDataURL(b);
    }).catch(function () {});
  }
  // Chargement en arrière-plan, sans ralentir l'affichage de la page
  if (document.readyState === 'complete') setTimeout(charger, 300); else window.addEventListener('load', function () { setTimeout(charger, 300); });

  var INK = [20, 20, 20], INK2 = [58, 58, 55], MUTED = [98, 98, 94], LINE = [221, 219, 213], PAPER = [243, 241, 236],
      RED = [212, 42, 32], GOLD = [196, 154, 0], LRED = [238, 30, 39], LYEL = [253, 201, 21];
  var ROLES = { 'Actif': 'Membre actif', 'Actif Suisse': 'Membre actif suisse', 'Passif': 'Membre passif' };
  var IBAN = 'CH58 0021 5215 3246 9901 V';

  function dateLongue(v) {
    if (!v) return '—';
    var d = new Date(v); if (isNaN(d)) return '—';
    return d.toLocaleDateString('fr-CH', { day: 'numeric', month: 'long', year: 'numeric' });
  }

  // Boîte à outils commune à tous les PDF de GE-FAIS (bulletin, facture, quittance, comptes)
  function kit() {
    var jsPDF = window.jspdf && window.jspdf.jsPDF; if (!jsPDF) throw new Error('jsPDF non chargé');
    var doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    var W = 210, M = 20, C = W - 2 * M;
    // Polices du site (Archivo pour les titres, Hanken Grotesk pour le texte), Helvetica à défaut
    var ok = false;
    if (polices) {
      try {
        doc.addFileToVFS('archivo-800.ttf', polices.a); doc.addFont('archivo-800.ttf', 'Archivo', 'bold');
        doc.addFileToVFS('hanken-400.ttf', polices.h); doc.addFont('hanken-400.ttf', 'Hanken', 'normal');
        doc.addFileToVFS('hanken-600.ttf', polices.hs); doc.addFont('hanken-600.ttf', 'Hanken', 'bold');
        ok = true;
      } catch (e) { ok = false; }
    }
    var k = { doc: doc, W: W, M: M, C: C, polices: ok,
      INK: INK, INK2: INK2, MUTED: MUTED, LINE: LINE, PAPER: PAPER, RED: RED, GOLD: GOLD, LRED: LRED, LYEL: LYEL, IBAN: IBAN, ROLES: ROLES, dateLongue: dateLongue };
    k.titre = function (t) { doc.setFont(ok ? 'Archivo' : 'helvetica', 'bold'); doc.setFontSize(t); doc.setCharSpace(ok ? -0.02 * t / 3 : 0); };
    k.texte = function (t) { doc.setFont(ok ? 'Hanken' : 'helvetica', 'normal'); doc.setFontSize(t); doc.setCharSpace(0); };
    k.gras = function (t) { doc.setFont(ok ? 'Hanken' : 'helvetica', 'bold'); doc.setFontSize(t); doc.setCharSpace(0); };
    k.couleur = function (c) { doc.setTextColor(c[0], c[1], c[2]); };
    k.trait = function (y, c, e, x1, x2) { c = c || LINE; doc.setDrawColor(c[0], c[1], c[2]); doc.setLineWidth(e || 0.25); doc.line(x1 == null ? M : x1, y, x2 == null ? W - M : x2, y); };
    // En-tête : logo officiel, filet noir épais comme sur le site
    k.entete = function () {
      if (logo) {
        doc.addImage(logo, 'PNG', M, 15, 10 * (1698 / 416), 10, 'logo', 'FAST');
      } else {
        var P = [[20.24, 3.56, 2.8], [28.72, 5.76, 2.52], [35.24, 11.6, 2.16], [37.88, 19.92, 2.12], [35.72, 28.56, 2.04], [29.2, 34.64, 1.84], [20.48, 37.48, 1.76], [12.08, 35.4, 1.84], [5.76, 29.44, 2.68], [3.36, 20.8, 3.36], [5.36, 12.28, 3.32], [11.64, 6.04, 2.84]];
        P.forEach(function (p, i) { var c = i === 10 ? LRED : i === 9 ? LYEL : INK; doc.setFillColor(c[0], c[1], c[2]); doc.circle(M + p[0] * 0.26, 15 + p[1] * 0.26, p[2] * 0.26, 'F'); });
        k.titre(15); k.couleur(INK); doc.text('GE-FAIS', M + 13, 22.5);
      }
      k.texte(8.5); k.couleur(MUTED);
      doc.text('gefais.ch', W - M, 19, { align: 'right' });
      doc.text('contact@gefais.ch', W - M, 23.5, { align: 'right' });
      k.trait(32, INK, 0.7);
    };
    // Petit trait suivi d'un sur-titre, comme les « kickers » du site
    k.kicker = function (txt, y) {
      doc.setDrawColor(INK2[0], INK2[1], INK2[2]); doc.setLineWidth(0.3); doc.line(M, y - 1.2, M + 8, y - 1.2);
      k.texte(9.5); k.couleur(INK2); doc.text(txt, M + 11, y);
    };
    k.pied = function (y) {
      y = y || 281;
      k.trait(y);
      k.texte(8); k.couleur(MUTED); doc.text('Association GE-FAIS · Genève · gefais.ch · contact@gefais.ch', M, y + 6);
      k.titre(9.5); k.couleur(INK); doc.text('Ensemble, faisons qu’un.', W - M, y + 6, { align: 'right' });
    };
    return k;
  }
  window.gefaisKit = kit;

  window.gefaisPDF = function (d, opt) {
    opt = opt || {};
    var k = kit(), doc = k.doc, W = k.W, M = k.M, C = k.C, valide = opt.statut === 'validee';
    var titre = k.titre, texte = k.texte, gras = k.gras, couleur = k.couleur, trait = k.trait;
    k.entete();

    // ── Titre
    var y = 45;
    k.kicker('Association GE-FAIS · Genève', y);
    y += 13;
    titre(30); couleur(INK); doc.text('Bulletin d’adhésion', M - 0.4, y);
    y += 9;
    var pt = valide ? RED : GOLD; doc.setFillColor(pt[0], pt[1], pt[2]); doc.circle(M + 1.4, y - 1.2, 1.4, 'F');
    gras(10.5); couleur(INK);
    doc.text(valide ? 'Adhésion validée par le comité le ' + dateLongue(d.dateValidation) : 'Demande envoyée le ' + dateLongue(d.date) + ' · en attente de validation par le comité', M + 5, y);

    // ── Le membre
    y += 12; trait(y);
    gras(9); couleur(INK); doc.text('Le membre', M, y + 6);
    y += 14;
    var gauche = M, droite = M + C / 2 + 4, larg = C / 2 - 4;
    function champ(x, yy, label, val, w) {
      texte(8.5); couleur(MUTED); doc.text(label, x, yy);
      gras(11); couleur(INK);
      var l = doc.splitTextToSize(String(val || '—'), w || larg);
      doc.text(l.slice(0, 2), x, yy + 5.5);
      return l.length > 1 ? 5 : 0;
    }
    var adresse = [d.adresse, [d.npa, d.localite].filter(Boolean).join(' ')].filter(Boolean).join(', ');
    var lignes = [
      [['Prénom', d.prenom], ['Nom', d.nom]],
      [['E-mail', d.email], ['Téléphone', d.tel]],
      [['Adresse', adresse], null],
      [['Statut', ROLES[d.type] || d.type], ['Demande reçue le', dateLongue(d.date)]]
    ];
    lignes.forEach(function (l) {
      var extra = champ(gauche, y, l[0][0], l[0][1], l[1] ? larg : C);
      if (l[1]) extra = Math.max(extra, champ(droite, y, l[1][0], l[1][1]));
      y += 9 + extra; trait(y); y += 6;
    });
    if (d.motivation) {
      texte(8.5); couleur(MUTED); doc.text('Motivation', M, y);
      texte(10); couleur(INK2);
      var mot = doc.splitTextToSize(String(d.motivation), C).slice(0, 4);
      doc.text(mot, M, y + 5.5, { lineHeightFactor: 1.45 });
      y += 5.5 + mot.length * 5.2 + 2; trait(y); y += 6;
    }

    // ── Engagements
    y += 2;
    gras(9); couleur(INK); doc.text('Engagements', M, y);
    y += 6.5; texte(10); couleur(INK2);
    var nom = [d.prenom, d.nom].filter(Boolean).join(' ') || 'Le membre';
    var eng = doc.splitTextToSize(nom + ' adhère à l’association GE-FAIS, s’engage à respecter ses statuts et sa charte éthique et de valeurs, et à verser la cotisation annuelle. Ses données servent uniquement au comité pour la gestion des membres, conformément à la politique de confidentialité de l\u2019association.', C);
    doc.text(eng, M, y, { lineHeightFactor: 1.45 });
    y += eng.length * 5.2 + 5;

    // ── Cotisation : encadré papier, comme les blocs crème du site
    doc.setFillColor(PAPER[0], PAPER[1], PAPER[2]); doc.roundedRect(M, y, C, 17, 1, 1, 'F');
    texte(8.5); couleur(MUTED); doc.text('Cotisation annuelle · par virement', M + 6, y + 6.5);
    titre(15); couleur(INK); doc.text('50 CHF', M + 6, y + 13);
    texte(8.5); couleur(MUTED); doc.text('IBAN · Association GE-FAIS', W - M - 6, y + 6.5, { align: 'right' });
    gras(11); couleur(INK); doc.text(IBAN, W - M - 6, y + 12.5, { align: 'right' });
    y += 26;

    // ── Signatures
    trait(y); gras(9); couleur(INK); doc.text('Signatures', M, y + 6);
    y += 13;
    var bw = (C - 2 * 8) / 3, bh = 22;
    var sigs = [[d.signature, nom, 'Membre'], [opt.sigPres, 'Louka Pasche', 'Président'], [opt.sigVp, 'Sana Janezic', 'Vice-présidente']];
    sigs.forEach(function (s, i) {
      var x = M + i * (bw + 8);
      if (s[0]) { try { doc.addImage(s[0], 'PNG', x, y, bw, bh, undefined, 'FAST'); } catch (e) {} }
      else { texte(9); couleur([170, 168, 162]); doc.text(valide ? '—' : 'En attente', x + bw / 2, y + bh / 2 + 1, { align: 'center' }); }
      doc.setDrawColor(INK[0], INK[1], INK[2]); doc.setLineWidth(0.3); doc.line(x, y + bh + 1.5, x + bw, y + bh + 1.5);
      gras(10); couleur(INK); doc.text(doc.splitTextToSize(s[1], bw)[0], x, y + bh + 7);
      texte(8.5); couleur(MUTED); doc.text(s[2], x, y + bh + 11.5);
    });

    k.pied();
    return doc;
  };
})();
