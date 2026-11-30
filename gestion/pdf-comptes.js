/* PDF financiers de GE-FAIS : facture de cotisation avec QR-facture suisse,
   quittance de paiement et comptes annuels. S'appuie sur la boîte à outils
   commune de ../pdf-adhesion.js (gefaisKit) et sur qrcode-generator. */
(function () {
  'use strict';

  var ASSO = {
    nom: 'Association GE-FAIS', rue: 'Chemin des Raclerets', num: '14', npa: '1284', ville: 'Chancy', pays: 'CH',
    iban: 'CH580021521532469901V', compta: 'Ilyas Benslama', email: 'contact@gefais.ch'
  };
  window.GEFAIS_ASSO = ASSO;

  // ── Outils ─────────────────────────────────────────────────────────
  function montant(n) { return (Math.round(Number(n || 0) * 100) / 100).toFixed(2); }
  function montantSuisse(n) { // 1'234.50
    var p = montant(n).split('.'); return p[0].replace(/\B(?=(\d{3})+(?!\d))/g, '’') + '.' + p[1];
  }
  function insecable(s) { return String(s || '').replace(/ /g, '\u00A0'); }
  function groupes4(s) { return String(s || '').replace(/\s+/g, '').replace(/(.{4})/g, '$1 ').trim(); }

  // Référence créancier ISO 11649 (« RF »), acceptée avec un IBAN ordinaire
  function rf(corps) {
    corps = String(corps || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 21);
    var num = (corps + 'RF00').replace(/[A-Z]/g, function (c) { return String(c.charCodeAt(0) - 55); });
    var reste = 0;
    for (var i = 0; i < num.length; i++) reste = (reste * 10 + Number(num[i])) % 97;
    var cle = String(98 - reste); if (cle.length < 2) cle = '0' + cle;
    return 'RF' + cle + corps;
  }
  function rfValide(r) {
    r = String(r || '').toUpperCase().replace(/\s+/g, '');
    if (!/^RF\d{2}[A-Z0-9]{1,21}$/.test(r)) return false;
    var num = (r.slice(4) + r.slice(0, 4)).replace(/[A-Z]/g, function (c) { return String(c.charCodeAt(0) - 55); });
    var reste = 0; for (var i = 0; i < num.length; i++) reste = (reste * 10 + Number(num[i])) % 97;
    return reste === 1;
  }
  window.gefaisRF = rf; window.gefaisRFValide = rfValide;

  // Adresse « Rue 12, 1204 Genève » → champs structurés exigés par la QR-facture
  function adresseStructuree(texte) {
    var t = String(texte || '').replace(/\s+/g, ' ').trim();
    var m = t.match(/^(.*?)[,\s]+(\d{4})\s+([^,]+?)(?:,\s*(Suisse|Switzerland|Schweiz|CH))?$/i);
    if (!m) return null;
    var rueNum = m[1].trim(), rue = rueNum, num = '';
    var r = rueNum.match(/^(.*?)\s+(\d+\s?[a-zA-Z]{0,3}(?:[-\/]\d+[a-zA-Z]{0,3})?)$/);
    if (r) { rue = r[1]; num = r[2]; }
    if (!rue) return null;
    return { rue: rue.slice(0, 70), num: num.slice(0, 16), npa: m[2], ville: m[3].trim().slice(0, 35), pays: 'CH' };
  }
  window.gefaisAdresseStructuree = adresseStructuree;

  // Contenu du code QR suisse (Swiss Payment Code, version 0200, adresses structurées)
  // Caractères autorisés par la norme : latin de base et étendu, € ; le reste est remplacé
  function propre(t) {
    return String(t == null ? '' : t).replace(/[\u2013\u2014]/g, '-').replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"')
      .replace(/[^\u0020-\u007E\u00A0-\u017F\u0218-\u021B\u20AC]/g, '').replace(/[\r\n]+/g, ' ').trim();
  }
  function payloadQR(f) {
    var d = f.debiteur, L = [
      'SPC', '0200', '1', ASSO.iban,
      'S', ASSO.nom, ASSO.rue, ASSO.num, ASSO.npa, ASSO.ville, ASSO.pays,
      '', '', '', '', '', '', '',
      montant(f.montant), 'CHF'
    ];
    if (d && d.nom && d.adresse) L.push('S', d.nom.slice(0, 70), d.adresse.rue, d.adresse.num, d.adresse.npa, d.adresse.ville, d.adresse.pays);
    else L.push('', '', '', '', '', '', '');
    L.push(f.ref ? 'SCOR' : 'NON', f.ref || '', String(f.info || '').slice(0, 140), 'EPD');
    return L.map(propre).join('\n');
  }
  window.gefaisPayloadQR = payloadQR;

  function dessinerQR(doc, x, y, taille, texte) {
    var qr = window.qrcode(0, 'M');
    qr.addData(unescape(encodeURIComponent(texte)), 'Byte');
    qr.make();
    var n = qr.getModuleCount(), m = taille / n;
    doc.setFillColor(255, 255, 255); doc.rect(x, y, taille, taille, 'F');
    doc.setFillColor(0, 0, 0);
    for (var r = 0; r < n; r++) {
      var c = 0;
      while (c < n) {
        if (qr.isDark(r, c)) { var c0 = c; while (c < n && qr.isDark(r, c)) c++; doc.rect(x + c0 * m, y + r * m, (c - c0) * m, m, 'F'); }
        else c++;
      }
    }
    // Croix suisse au centre (7 × 7 mm)
    var cx = x + taille / 2, cy = y + taille / 2;
    doc.setFillColor(255, 255, 255); doc.rect(cx - 3.5, cy - 3.5, 7, 7, 'F');
    doc.setFillColor(0, 0, 0); doc.rect(cx - 3, cy - 3, 6, 6, 'F');
    doc.setFillColor(255, 255, 255);
    doc.rect(cx - 0.585, cy - 1.95, 1.17, 3.9, 'F'); doc.rect(cx - 1.95, cy - 0.585, 3.9, 1.17, 'F');
  }

  function coins(doc, x, y, w, h) {
    var l = 3; doc.setDrawColor(0, 0, 0); doc.setLineWidth(0.25);
    doc.line(x, y, x + l, y); doc.line(x, y, x, y + l);
    doc.line(x + w, y, x + w - l, y); doc.line(x + w, y, x + w, y + l);
    doc.line(x, y + h, x + l, y + h); doc.line(x, y + h, x, y + h - l);
    doc.line(x + w, y + h, x + w - l, y + h); doc.line(x + w, y + h, x + w, y + h - l);
  }

  // Section paiement normalisée (récépissé + section paiement), en bas de page A4
  function sectionPaiement(doc, f) {
    var Y = 192;
    doc.setDrawColor(0, 0, 0); doc.setLineWidth(0.2); doc.setLineDashPattern([1, 1], 0);
    doc.line(0, Y, 210, Y); doc.line(62, Y, 62, 297); doc.setLineDashPattern([], 0);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(6.5); doc.setTextColor(90, 90, 90);
    doc.text('Séparer avant de payer', 105, Y - 1.5, { align: 'center' });
    doc.setTextColor(0, 0, 0);
    var creancier = [groupes4(ASSO.iban), ASSO.nom, ASSO.rue + ' ' + ASSO.num, ASSO.npa + ' ' + ASSO.ville];
    var d = f.debiteur && f.debiteur.nom && f.debiteur.adresse ? [f.debiteur.nom, (f.debiteur.adresse.rue + ' ' + f.debiteur.adresse.num).trim(), f.debiteur.adresse.npa + ' ' + f.debiteur.adresse.ville] : null;

    // Récépissé
    var x = 5, y = Y + 9;
    doc.setFont('helvetica', 'bold'); doc.setFontSize(11); doc.text('Récépissé', x, y);
    function bloc(titreTxt, lignes, tH, tV, larg) {
      doc.setFont('helvetica', 'bold'); doc.setFontSize(tH); doc.text(titreTxt, x, y);
      y += tH * 0.42 + 0.6; doc.setFont('helvetica', 'normal'); doc.setFontSize(tV);
      lignes.forEach(function (l) { doc.splitTextToSize(l, larg).forEach(function (s) { doc.text(s, x, y); y += tV * 0.39; }); });
      y += 2.4;
    }
    y = Y + 15;
    bloc('Compte / Payable à', creancier, 6, 8, 52);
    if (f.ref) bloc('Référence', [groupes4(f.ref)], 6, 8, 52);
    if (d) bloc('Payable par', d, 6, 8, 52);
    else { doc.setFont('helvetica', 'bold'); doc.setFontSize(6); doc.text('Payable par (nom/adresse)', x, y); coins(doc, x, y + 1.5, 52, 20); }
    doc.setFont('helvetica', 'bold'); doc.setFontSize(6); doc.text('Monnaie', 5, Y + 68); doc.text('Montant', 22, Y + 68);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.text('CHF', 5, Y + 72); doc.text(montantSuisse(f.montant).replace('’', ' '), 22, Y + 72);
    doc.setFont('helvetica', 'bold'); doc.setFontSize(6); doc.text('Point de dépôt', 57, Y + 82, { align: 'right' });

    // Section paiement
    doc.setFont('helvetica', 'bold'); doc.setFontSize(11); doc.text('Section paiement', 67, Y + 9);
    dessinerQR(doc, 67, Y + 17, 46, payloadQR(f));
    doc.setFont('helvetica', 'bold'); doc.setFontSize(8); doc.text('Monnaie', 67, Y + 68); doc.text('Montant', 87, Y + 68);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(10); doc.text('CHF', 67, Y + 73); doc.text(montantSuisse(f.montant).replace('’', ' '), 87, Y + 73);
    x = 118; y = Y + 9;
    bloc('Compte / Payable à', creancier, 8, 10, 87);
    if (f.ref) bloc('Référence', [groupes4(f.ref)], 8, 10, 87);
    if (f.info) bloc('Informations supplémentaires', [f.info], 8, 10, 87);
    if (d) bloc('Payable par', d, 8, 10, 87);
    else { doc.setFont('helvetica', 'bold'); doc.setFontSize(8); doc.text('Payable par (nom/adresse)', x, y); coins(doc, x, y + 1.5, 65, 25); }
  }

  // ── Facture de cotisation ──────────────────────────────────────────
  // f = {numero, date, echeance, periode, montant, ref, info, debiteur:{nom, adresse{…}|null, lignesAdresse:[…]}}
  window.gefaisFacturePDF = function (f) {
    var k = window.gefaisKit(), doc = k.doc, M = k.M, W = k.W, C = k.C;
    k.entete();
    k.kicker('Association GE-FAIS · Genève', 45);
    k.titre(26); k.couleur(k.INK); doc.text('Facture de cotisation', M - 0.4, 58);

    // Informations de la facture (à gauche) et destinataire (à droite, fenêtre d'enveloppe)
    var y = 72;
    function info(x, yy, l, v) { k.texte(8.5); k.couleur(k.MUTED); doc.text(l, x, yy); k.gras(10.5); k.couleur(k.INK); doc.text(String(v || '—'), x, yy + 5); }
    info(M, y, 'Facture n°', f.numero); info(M + 45, y, 'Date', k.dateLongue(f.date));
    info(M, y + 13, 'À payer d’ici le', k.dateLongue(f.echeance)); info(M + 45, y + 13, 'Période', f.periodeCourte || f.periode);
    var xa = 118;
    k.texte(8.5); k.couleur(k.MUTED); doc.text('Adressée à', xa, y);
    k.gras(10.5); k.couleur(k.INK); doc.text(doc.splitTextToSize(f.debiteur.nom || '', 72)[0], xa, y + 5);
    k.texte(10); k.couleur(k.INK2);
    (f.debiteur.lignesAdresse || []).slice(0, 3).forEach(function (l, i) { doc.text(doc.splitTextToSize(l, 72)[0], xa, y + 10 + i * 4.6); });

    // Détail
    y = 106; k.trait(y, k.INK, 0.4);
    k.texte(8.5); k.couleur(k.MUTED); doc.text('Désignation', M, y + 5.5); doc.text('Montant CHF', W - M, y + 5.5, { align: 'right' });
    y += 9; k.trait(y);
    k.gras(10.5); k.couleur(k.INK); doc.text('Cotisation annuelle de membre', M, y + 6.5);
    doc.text(montant(f.montant), W - M, y + 6.5, { align: 'right' });
    k.texte(9); k.couleur(k.MUTED); doc.text('Période : ' + f.periode, M, y + 11.5);
    y += 16; k.trait(y);
    k.gras(10.5); k.couleur(k.INK); doc.text('Total', M, y + 8);
    k.titre(15); doc.text('CHF ' + montant(f.montant), W - M, y + 8.5, { align: 'right' });
    y += 13; k.trait(y, k.INK, 0.4);

    // Comment payer
    y += 9; k.texte(10); k.couleur(k.INK2);
    var p = doc.splitTextToSize('Merci de régler cette cotisation d’ici le ' + k.dateLongue(f.echeance) + '. Le plus simple : scannez la section paiement ci-dessous avec l’application de votre banque, tout est déjà rempli. Vous pouvez aussi faire un virement à l’IBAN ' + insecable(k.IBAN) + ' (Association GE-FAIS), en indiquant la référence ' + insecable(groupes4(f.ref)) + '.', C);
    doc.text(p, M, y, { lineHeightFactor: 1.45 }); y += p.length * 5.2 + 3;
    k.gras(10); k.couleur(k.INK); doc.text('Une question ? ' + ASSO.compta + ', comptabilité · ' + ASSO.email, M, y);
    k.texte(10); k.couleur(k.MUTED); doc.text('Merci pour votre soutien.', M, y + 5.5);

    sectionPaiement(doc, f);
    return doc;
  };

  // ── Quittance ──────────────────────────────────────────────────────
  // q = {numero, datePaiement, periode, montant, nom, lignesAdresse}
  window.gefaisQuittancePDF = function (q) {
    var k = window.gefaisKit(), doc = k.doc, M = k.M, W = k.W, C = k.C;
    k.entete();
    k.kicker('Association GE-FAIS · Genève', 45);
    k.titre(28); k.couleur(k.INK); doc.text('Quittance', M - 0.4, 58);
    var y = 67; doc.setFillColor(k.RED[0], k.RED[1], k.RED[2]); doc.circle(M + 1.4, y - 1.2, 1.4, 'F');
    k.gras(10.5); k.couleur(k.INK); doc.text('Cotisation reçue le ' + k.dateLongue(q.datePaiement), M + 5, y);
    y += 14; k.texte(11); k.couleur(k.INK2);
    var t = doc.splitTextToSize('L’association GE-FAIS confirme avoir reçu de ' + q.nom + ' la somme de CHF ' + montant(q.montant) + ' pour sa cotisation de membre, période ' + q.periode + '. Merci beaucoup pour votre soutien.', C);
    doc.text(t, M, y, { lineHeightFactor: 1.5 }); y += t.length * 5.9 + 6;
    doc.setFillColor(k.PAPER[0], k.PAPER[1], k.PAPER[2]); doc.roundedRect(M, y, C, 19, 1, 1, 'F');
    k.texte(8.5); k.couleur(k.MUTED); doc.text('Montant reçu', M + 6, y + 7); doc.text('Facture n°', M + 70, y + 7); doc.text('Payée le', W - M - 6, y + 7, { align: 'right' });
    k.titre(15); k.couleur(k.INK); doc.text('CHF ' + montant(q.montant), M + 6, y + 14);
    k.gras(11); doc.text(String(q.numero || '—'), M + 70, y + 14); doc.text(k.dateLongue(q.datePaiement), W - M - 6, y + 14, { align: 'right' });
    y += 34;
    k.texte(8.5); k.couleur(k.MUTED); doc.text('Pour l’association', M, y);
    doc.setDrawColor(k.INK[0], k.INK[1], k.INK[2]); doc.setLineWidth(0.3); doc.line(M, y + 16, M + 70, y + 16);
    k.gras(10); k.couleur(k.INK); doc.text(ASSO.compta, M, y + 21.5);
    k.texte(8.5); k.couleur(k.MUTED); doc.text('Comptabilité', M, y + 26);
    k.texte(8.5); k.couleur(k.MUTED); doc.text('Document établi le ' + k.dateLongue(new Date().toISOString()), W - M, y + 26, { align: 'right' });
    k.pied();
    return doc;
  };

  // ── Comptes annuels ────────────────────────────────────────────────
  // a = {annee, ecritures:[{date,type,categorie,description,montant}], soldeDebut, cotis:{attendues,payees,montantAttendu,montantPaye}}
  window.gefaisComptesPDF = function (a) {
    var k = window.gefaisKit(), doc = k.doc, M = k.M, W = k.W, C = k.C;
    var plan = a.plan || {}, r = a.resultat || {}, bud = a.budget || {}, prev = a.precedent || {};
    var aBud = Object.keys(bud).length > 0;
    // Montant signé (le tiret court remplace le signe moins, absent des polices)
    function sm(n) { n = Number(n) || 0; return (n < 0 ? '– ' : '') + montantSuisse(Math.abs(n)); }
    var prods = Object.keys(plan).filter(function (n) { return n >= '3' && n < '4' && (r[n] || bud[n] || prev[n]); });
    var chs = Object.keys(plan).filter(function (n) { return n >= '4' && (r[n] || bud[n] || prev[n]); });
    function tot(l, o) { return l.reduce(function (t, n) { return t + (Number(o[n]) || 0); }, 0); }
    var tP = tot(prods, r), tC = tot(chs, r), res = tP - tC;
    var tresoFin = (a.comptes || []).reduce(function (t, c) { return t + c.fin; }, 0);
    var y;

    function piedPage() { k.pied(); }
    function titreSection(t) { k.gras(9.5); k.couleur(k.INK); doc.text(t, M, y); y += 2.5; k.trait(y, k.INK, 0.4); y += 6; }
    function ligne(lib, val, opts) {
      opts = opts || {};
      if (opts.gras) k.gras(10); else k.texte(10);
      k.couleur(opts.gras ? k.INK : k.INK2); doc.text(doc.splitTextToSize(lib, opts.largeur || 120)[0], M + (opts.retrait || 0), y);
      (opts.gras ? k.gras : k.gras)(10); k.couleur(k.INK);
      (val || []).forEach(function (v, i) { if (v != null) doc.text(String(v), W - M - (val.length - 1 - i) * 26, y, { align: 'right' }); });
      y += 3; k.trait(y); y += 5;
    }

    // ── Page 1 : chiffres clés et compte de résultat
    k.entete();
    k.kicker('Association GE-FAIS · Genève', 45);
    k.titre(26); k.couleur(k.INK); doc.text('Comptes de l’exercice ' + a.annee, M - 0.4, 58);
    k.texte(10); k.couleur(k.MUTED); doc.text('Du 1er janvier au 31 décembre ' + a.annee + ' · francs suisses · comptabilité de caisse', M, 65);
    k.gras(9); k.couleur(a.cloture ? k.INK : k.RED);
    doc.text(a.cloture ? 'Exercice clôturé le ' + a.cloture.le + ' par ' + a.cloture.par : 'Version provisoire : exercice non clôturé', M, 71);
    y = 78; var bw = (C - 3 * 4) / 4;
    [['Produits', tP], ['Charges', tC], ['Résultat', res], ['Trésorerie au 31.12', tresoFin]].forEach(function (b, i) {
      var x = M + i * (bw + 4);
      doc.setFillColor(k.PAPER[0], k.PAPER[1], k.PAPER[2]); doc.roundedRect(x, y, bw, 19, 1, 1, 'F');
      k.texte(8.5); k.couleur(k.MUTED); doc.text(b[0], x + 4, y + 6.5);
      k.titre(13); k.couleur(b[1] < 0 ? k.RED : k.INK); doc.text(sm(b[1]), x + 4, y + 14);
    });
    y += 29;
    titreSection('Compte de résultat');
    var cols = aBud ? [String(a.annee), 'Budget', String(a.annee - 1)] : [String(a.annee), String(a.annee - 1)];
    k.texte(8); k.couleur(k.MUTED); cols.forEach(function (c, i) { doc.text(c, W - M - (cols.length - 1 - i) * 26, y - 1.5, { align: 'right' }); }); y += 4;
    function lignesCompte(l) {
      l.forEach(function (n) { ligne(n + '  ' + (plan[n] || ''), aBud ? [montantSuisse(r[n] || 0), bud[n] != null ? montantSuisse(bud[n]) : '–', prev[n] ? montantSuisse(prev[n]) : '–'] : [montantSuisse(r[n] || 0), prev[n] ? montantSuisse(prev[n]) : '–'], { retrait: 2 }); });
    }
    k.gras(9); k.couleur(k.MUTED); doc.text('Produits', M, y); y += 5;
    if (!prods.length) { k.texte(9.5); k.couleur(k.MUTED); doc.text('Aucun produit', M + 2, y); y += 6; }
    lignesCompte(prods);
    ligne('Total des produits', aBud ? [montantSuisse(tP), montantSuisse(tot(prods, bud)), montantSuisse(tot(prods, prev))] : [montantSuisse(tP), montantSuisse(tot(prods, prev))], { gras: true });
    y += 2; k.gras(9); k.couleur(k.MUTED); doc.text('Charges', M, y); y += 5;
    if (!chs.length) { k.texte(9.5); k.couleur(k.MUTED); doc.text('Aucune charge', M + 2, y); y += 6; }
    lignesCompte(chs);
    ligne('Total des charges', aBud ? [montantSuisse(tC), montantSuisse(tot(chs, bud)), montantSuisse(tot(chs, prev))] : [montantSuisse(tC), montantSuisse(tot(chs, prev))], { gras: true });
    y += 1; k.trait(y - 4, k.INK, 0.5);
    ligne(res >= 0 ? 'Excédent de l’exercice' : 'Déficit de l’exercice', aBud ? [sm(res), sm(tot(prods, bud) - tot(chs, bud)), sm(tot(prods, prev) - tot(chs, prev))] : [sm(res), sm(tot(prods, prev) - tot(chs, prev))], { gras: true });
    piedPage();

    // ── Page 2 : bilan, trésorerie, contrôles, signatures
    doc.addPage(); y = 26;
    k.titre(17); k.couleur(k.INK); doc.text('Bilan simplifié au 31 décembre ' + a.annee, M, y); y += 10;
    var b = a.bilan || { actif: [], passif: [], total: 0 };
    titreSection('Actif');
    b.actif.forEach(function (x) { ligne(x[0] + '  ' + x[1], [sm(x[2])]); });
    ligne('Total de l’actif', [sm(b.total)], { gras: true });
    y += 3; titreSection('Passif');
    b.passif.forEach(function (x) { ligne(x[0] + '  ' + x[1], [sm(x[2])]); });
    ligne('Total du passif', [sm(b.total)], { gras: true });
    y += 3; titreSection('Trésorerie');
    (a.comptes || []).forEach(function (c) {
      ligne(c.n + '  ' + c.nom + ' · ' + c.labelDebut.toLowerCase(), [sm(c.debut)]);
      ligne(c.n + '  ' + c.nom + ' · solde au 31 décembre', [sm(c.fin)], { gras: true });
    });
    y += 3; titreSection('Informations et contrôles');
    var infos = [['Cotisations ' + a.annee, a.cotis.payees + ' payées sur ' + a.cotis.attendues + ' · CHF ' + montantSuisse(a.cotis.montantPaye) + ' sur ' + montantSuisse(a.cotis.montantAttendu)],
      ['Notes de frais remboursées', String(a.notesFrais || 0)],
      ['Pièces comptables', String((a.ecritures || []).length) + ' (journal en annexe)'],
      ['Contrôle du solde bancaire', a.rappro ? ('le ' + a.rappro.date + ' : ' + (Math.abs(a.rappro.ecart) < 0.005 ? 'identique au relevé' : 'écart de ' + sm(a.rappro.ecart))) : 'non effectué']];
    infos.forEach(function (l) { k.texte(10); k.couleur(k.INK2); doc.text(l[0], M, y); k.gras(10); k.couleur(k.INK); doc.text(l[1], W - M, y, { align: 'right' }); y += 3; k.trait(y); y += 5; });
    k.texte(8.5); k.couleur(k.MUTED);
    var note = doc.splitTextToSize('Comptabilité de caisse : recettes et dépenses comptées à la date du paiement. Les cotisations facturées non payées et les notes de frais approuvées non remboursées figurent au bilan pour information.', C);
    doc.text(note, M, y + 1); y += note.length * 4 + 4;
    y = Math.max(y + 6, 236);
    if (y > 250) { piedPage(); doc.addPage(); y = 30; }
    var sw = (C - 2 * 8) / 3;
    [['Établi par', ASSO.compta + ', comptabilité'], ['Vérifié par', 'Vérificateur·rice des comptes'], ['Vérifié par', 'Vérificateur·rice des comptes']].forEach(function (s2, i) {
      var x = M + i * (sw + 8);
      k.texte(8.5); k.couleur(k.MUTED); doc.text(s2[0], x, y);
      doc.setDrawColor(k.INK[0], k.INK[1], k.INK[2]); doc.setLineWidth(0.3); doc.line(x, y + 18, x + sw, y + 18);
      k.gras(9); k.couleur(k.INK); doc.text(doc.splitTextToSize(s2[1], sw)[0], x, y + 23);
      k.texte(8); k.couleur(k.MUTED); doc.text('Date et signature', x, y + 27);
    });
    piedPage();

    // ── Annexe : journal des pièces
    doc.addPage(); y = 24;
    function entete() {
      k.titre(15); k.couleur(k.INK); doc.text('Journal des pièces ' + a.annee, M, y); y += 8;
      k.texte(8); k.couleur(k.MUTED);
      doc.text('Pièce', M, y); doc.text('Date', M + 18, y); doc.text('Compte', M + 37, y); doc.text('Description', M + 52, y); doc.text('Banque / caisse', M + 116, y);
      doc.text('Recette', M + 151, y, { align: 'right' }); doc.text('Dépense', W - M, y, { align: 'right' });
      y += 2.5; k.trait(y, k.INK, 0.4); y += 5.2;
    }
    entete();
    var tri = a.ecritures || [], tR = 0, tD = 0;
    if (!tri.length) { k.texte(10); k.couleur(k.MUTED); doc.text('Aucune pièce pour cet exercice.', M, y); }
    tri.forEach(function (e) {
      if (y > 272) { piedPage(); doc.addPage(); y = 24; entete(); }
      var dt = e.date ? new Date(e.date + 'T12:00:00').toLocaleDateString('fr-CH', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '–';
      k.texte(8.5); k.couleur(k.INK2);
      doc.text(String(e.num || ''), M, y); doc.text(dt, M + 18, y); doc.text(String(e.compteN || 'virem.'), M + 37, y);
      doc.text(doc.splitTextToSize(String(e.description || ''), 62)[0], M + 52, y);
      doc.text(doc.splitTextToSize(String(e.treso || ''), 33)[0], M + 116, y);
      k.gras(8.5); k.couleur(e.type === 'virement' ? k.MUTED : k.INK);
      if (e.type === 'recette') { doc.text(montantSuisse(e.montant), M + 151, y, { align: 'right' }); tR += Number(e.montant) || 0; }
      else { doc.text(montantSuisse(e.montant), W - M, y, { align: 'right' }); if (e.type === 'depense') tD += Number(e.montant) || 0; }
      y += 2.4; k.trait(y); y += 4.6;
    });
    if (tri.length) { k.gras(9); k.couleur(k.INK); doc.text('Totaux (hors virements internes)', M, y + 1); doc.text(montantSuisse(tR), M + 151, y + 1, { align: 'right' }); doc.text(montantSuisse(tD), W - M, y + 1, { align: 'right' }); }
    piedPage();
    return doc;
  };
})();
