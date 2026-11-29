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
    var rec = a.ecritures.filter(function (e) { return e.type === 'recette'; }), dep = a.ecritures.filter(function (e) { return e.type === 'depense'; });
    var somme = function (l) { return l.reduce(function (s, e) { return s + (Number(e.montant) || 0); }, 0); };
    var tR = somme(rec), tD = somme(dep), res = tR - tD, fin = a.soldeDebut + res;
    function parCat(l) { var o = {}; l.forEach(function (e) { var c = e.categorie || 'Autre'; o[c] = (o[c] || 0) + (Number(e.montant) || 0); }); return Object.keys(o).sort(function (x, y) { return o[y] - o[x]; }).map(function (c) { return [c, o[c]]; }); }

    k.entete();
    k.kicker('Association GE-FAIS · Genève', 45);
    k.titre(26); k.couleur(k.INK); doc.text('Comptes de l’exercice ' + a.annee, M - 0.4, 58);
    k.texte(10); k.couleur(k.MUTED); doc.text('Du 1er janvier au 31 décembre ' + a.annee + ' · montants en francs suisses', M, 65);

    // Chiffres clés
    var y = 74, bw = (C - 3 * 4) / 4;
    [['Recettes', tR], ['Dépenses', tD], ['Résultat', res], ['Solde au 31.12', fin]].forEach(function (b, i) {
      var x = M + i * (bw + 4);
      doc.setFillColor(k.PAPER[0], k.PAPER[1], k.PAPER[2]); doc.roundedRect(x, y, bw, 19, 1, 1, 'F');
      k.texte(8.5); k.couleur(k.MUTED); doc.text(b[0], x + 4, y + 6.5);
      k.titre(13); k.couleur(b[1] < 0 ? k.RED : k.INK); doc.text((b[1] < 0 ? '−' : '') + montantSuisse(Math.abs(b[1])), x + 4, y + 14);
    });
    y += 27;

    function tableau(titreTxt, lignes, total) {
      k.gras(9); k.couleur(k.INK); doc.text(titreTxt, M, y); y += 2.5; k.trait(y, k.INK, 0.4); y += 6;
      if (!lignes.length) { k.texte(10); k.couleur(k.MUTED); doc.text('Aucune écriture', M, y); y += 6; }
      lignes.forEach(function (l) { k.texte(10); k.couleur(k.INK2); doc.text(l[0], M, y); k.gras(10); k.couleur(k.INK); doc.text(montantSuisse(l[1]), W - M, y, { align: 'right' }); y += 3; k.trait(y); y += 5; });
      k.gras(10.5); k.couleur(k.INK); doc.text('Total', M, y); doc.text(montantSuisse(total), W - M, y, { align: 'right' }); y += 10;
    }
    tableau('Recettes par catégorie', parCat(rec), tR);
    tableau('Dépenses par catégorie', parCat(dep), tD);

    // Soldes et cotisations
    k.gras(9); k.couleur(k.INK); doc.text('Trésorerie et cotisations', M, y); y += 2.5; k.trait(y, k.INK, 0.4); y += 6;
    [['Solde au 1er janvier ' + a.annee, montantSuisse(a.soldeDebut)], ['Résultat de l’exercice', (res < 0 ? '−' : '+') + montantSuisse(Math.abs(res))], ['Solde au 31 décembre ' + a.annee, montantSuisse(fin)],
     ['Cotisations ' + a.annee + ' payées', a.cotis.payees + ' sur ' + a.cotis.attendues + ' · CHF ' + montantSuisse(a.cotis.montantPaye) + ' sur ' + montantSuisse(a.cotis.montantAttendu)]].forEach(function (l) {
      k.texte(10); k.couleur(k.INK2); doc.text(l[0], M, y); k.gras(10); k.couleur(k.INK); doc.text(l[1], W - M, y, { align: 'right' }); y += 3; k.trait(y); y += 5;
    });

    // Signatures
    y = Math.max(y + 6, 236);
    if (y > 248) { k.pied(); doc.addPage(); y = 30; }
    var sw = (C - 2 * 8) / 3;
    [['Établi par', ASSO.compta + ', comptabilité'], ['Vérifié par', 'Vérificateur·rice des comptes'], ['Vérifié par', 'Vérificateur·rice des comptes']].forEach(function (s, i) {
      var x = M + i * (sw + 8);
      k.texte(8.5); k.couleur(k.MUTED); doc.text(s[0], x, y);
      doc.setDrawColor(k.INK[0], k.INK[1], k.INK[2]); doc.setLineWidth(0.3); doc.line(x, y + 18, x + sw, y + 18);
      k.gras(9); k.couleur(k.INK); doc.text(doc.splitTextToSize(s[1], sw)[0], x, y + 23);
      k.texte(8); k.couleur(k.MUTED); doc.text('Date et signature', x, y + 27);
    });
    k.pied();

    // Annexe : détail des écritures
    doc.addPage(); y = 24; var page = 2;
    function entete() {
      k.titre(15); k.couleur(k.INK); doc.text('Détail des écritures ' + a.annee, M, y); y += 8;
      k.texte(8.5); k.couleur(k.MUTED);
      doc.text('Date', M, y); doc.text('Description', M + 22, y); doc.text('Catégorie', M + 112, y); doc.text('Recette', M + 150, y, { align: 'right' }); doc.text('Dépense', W - M, y, { align: 'right' });
      y += 2.5; k.trait(y, k.INK, 0.4); y += 5.5;
    }
    entete();
    var tri = a.ecritures.slice().sort(function (p, q) { return String(p.date).localeCompare(String(q.date)); });
    if (!tri.length) { k.texte(10); k.couleur(k.MUTED); doc.text('Aucune écriture pour cet exercice.', M, y); }
    tri.forEach(function (e) {
      if (y > 272) { k.pied(); doc.addPage(); page++; y = 24; entete(); }
      var dt = e.date ? new Date(e.date + 'T12:00:00').toLocaleDateString('fr-CH', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '—';
      k.texte(9); k.couleur(k.INK2); doc.text(dt, M, y);
      doc.text(doc.splitTextToSize(String(e.description || ''), 86)[0], M + 22, y);
      doc.text(doc.splitTextToSize(String(e.categorie || ''), 34)[0], M + 112, y);
      k.gras(9); k.couleur(k.INK);
      if (e.type === 'recette') doc.text(montantSuisse(e.montant), M + 150, y, { align: 'right' });
      else doc.text(montantSuisse(e.montant), W - M, y, { align: 'right' });
      y += 2.5; k.trait(y); y += 4.8;
    });
    if (tri.length) { k.gras(9.5); k.couleur(k.INK); doc.text('Totaux', M, y + 1); doc.text(montantSuisse(tR), M + 150, y + 1, { align: 'right' }); doc.text(montantSuisse(tD), W - M, y + 1, { align: 'right' }); }
    k.pied();
    return doc;
  };
})();
