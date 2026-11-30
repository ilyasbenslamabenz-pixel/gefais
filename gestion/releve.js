/* Lecture d'un relevé bancaire exporté de l'e-banking.
   Formats : camt.053 / camt.054 (XML ISO 20022) et CSV (UBS, PostFinance, Raiffeisen,
   banques cantonales… : les colonnes sont reconnues par leur titre).
   gefaisLireReleve(texte) → {format, mouvements:[{id, date, montant, texte, contrepartie}], solde:{date, montant}|null}
   montant : positif = entrée d'argent, négatif = sortie ; null si le fichier ne le donne pas. */
(function () {
  function sansAccent(s) { return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim(); }

  function lireDate(t) {
    var s = String(t || ''), m = s.match(/(\d{4})-(\d{2})-(\d{2})/);
    if (m) return m[1] + '-' + m[2] + '-' + m[3];
    m = s.match(/(\d{1,2})[.\/](\d{1,2})[.\/](\d{4}|\d{2})(?!\d)/);
    if (m) { var a = m[3].length === 2 ? '20' + m[3] : m[3]; return a + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2); }
    return '';
  }

  // « 1'234.50 », « 1 234,50 », « -12.50 », « 12.50- », « CHF 50.00 »
  function lireMontant(t) {
    var s = String(t == null ? '' : t).replace(/[\s  '’`]/g, '').replace(/^(CHF|EUR)/i, '').replace(/(CHF|EUR)$/i, '');
    if (!s) return null;
    var neg = /^-/.test(s) || /-$/.test(s) || /^\(.*\)$/.test(s);
    s = s.replace(/[()+-]/g, '');
    var v = s.lastIndexOf(','), p = s.lastIndexOf('.');
    if (v > p) s = s.replace(/\./g, '').replace(',', '.');
    else s = s.replace(/,/g, '');
    if (!/^\d+(\.\d+)?$/.test(s)) return null;
    var n = Math.round(parseFloat(s) * 100) / 100;
    return neg ? -n : n;
  }

  function empreinte(s) {
    var h = 5381, t = sansAccent(s).replace(/\s+/g, ' ');
    for (var i = 0; i < t.length; i++) h = ((h << 5) + h + t.charCodeAt(i)) | 0;
    return (h >>> 0).toString(36);
  }

  // Identifiant stable d'un mouvement, pour ne jamais l'importer deux fois
  function identifier(mvts) {
    var vus = {};
    mvts.forEach(function (m) {
      var base = m.idBanque ? 'b:' + m.idBanque : 'h:' + m.date + '|' + (m.montant == null ? '' : m.montant.toFixed(2)) + '|' + empreinte(m.texte);
      vus[base] = (vus[base] || 0) + 1;
      m.id = vus[base] > 1 ? base + '#' + vus[base] : base;
      delete m.idBanque;
    });
    return mvts;
  }

  // ── camt.053 / camt.054
  function enfants(n, nom) { return n ? Array.prototype.slice.call(n.getElementsByTagNameNS('*', nom)) : []; }
  function premier(n, nom) { return enfants(n, nom)[0] || null; }
  function txt(n, nom) { var e = premier(n, nom); return e ? e.textContent.trim() : ''; }

  function lireCamt(texte) {
    var x = new DOMParser().parseFromString(texte, 'application/xml');
    if (x.getElementsByTagName('parsererror').length) return null;
    var mvts = enfants(x, 'Ntry').map(function (n) {
      var amt = premier(n, 'Amt'), montant = amt ? lireMontant(amt.textContent) : null;
      var sens = '';
      // Le sens du mouvement est celui de l'entrée, pas celui des détails
      for (var c = n.firstElementChild; c; c = c.nextElementSibling) if (c.localName === 'CdtDbtInd') sens = c.textContent.trim();
      if (!sens) sens = txt(n, 'CdtDbtInd');
      if (montant != null && sens === 'DBIT') montant = -Math.abs(montant);
      var date = lireDate(txt(premier(n, 'BookgDt'), 'Dt') || txt(premier(n, 'BookgDt'), 'DtTm') || txt(premier(n, 'ValDt'), 'Dt') || txt(premier(n, 'ValDt'), 'DtTm'));
      var credit = montant == null ? sens !== 'DBIT' : montant > 0;
      // Contrepartie : le débiteur pour une entrée d'argent, le créancier pour une sortie
      var cote = premier(n, credit ? 'Dbtr' : 'Cdtr'), nom = cote ? txt(cote, 'Nm') : '';
      var infos = [txt(n, 'AddtlNtryInf'), enfants(n, 'Ustrd').map(function (u) { return u.textContent.trim(); }).join(' '), enfants(n, 'Ref').map(function (u) { return u.textContent.trim(); }).join(' ')].filter(Boolean);
      return { idBanque: txt(n, 'AcctSvcrRef') || txt(n, 'NtryRef'), date: date, montant: montant, contrepartie: nom, texte: n.textContent.replace(/\s+/g, ' ').trim(), libelle: [nom].concat(infos).filter(Boolean).join(' · ') };
    });
    // Solde de clôture (camt.053) : CLBD, à défaut CLAV
    var solde = null;
    ['CLBD', 'CLAV'].some(function (code) {
      return enfants(x, 'Bal').some(function (b) {
        if (txt(premier(b, 'Tp'), 'Cd') !== code) return false;
        var v = lireMontant(txt(b, 'Amt')); if (v == null) return false;
        var sensB = ''; for (var c = b.firstElementChild; c; c = c.nextElementSibling) if (c.localName === 'CdtDbtInd') sensB = c.textContent.trim();
        solde = { montant: sensB === 'DBIT' ? -Math.abs(v) : v, date: lireDate(txt(premier(b, 'Dt'), 'Dt') || txt(premier(b, 'Dt'), 'DtTm')) };
        return true;
      });
    });
    return { format: 'camt', mouvements: identifier(mvts), solde: solde };
  }

  // ── CSV
  function separateur(texte) {
    var l = texte.split(/\r?\n/).slice(0, 40).join('\n'), n = function (c) { return l.split(c).length; };
    var s = [';', '\t', ','].sort(function (a, b) { return n(b) - n(a); });
    return s[0];
  }
  function lignesCSV(texte, sep) {
    var lignes = [], ligne = [], champ = '', guillemets = false;
    for (var i = 0; i < texte.length; i++) {
      var c = texte[i];
      if (guillemets) {
        if (c === '"') { if (texte[i + 1] === '"') { champ += '"'; i++; } else guillemets = false; }
        else champ += c;
      } else if (c === '"') guillemets = true;
      else if (c === sep) { ligne.push(champ); champ = ''; }
      else if (c === '\n' || c === '\r') {
        if (c === '\r' && texte[i + 1] === '\n') i++;
        ligne.push(champ); lignes.push(ligne); ligne = []; champ = '';
      } else champ += c;
    }
    if (champ || ligne.length) { ligne.push(champ); lignes.push(ligne); }
    return lignes.map(function (l) { return l.map(function (x) { return x.trim(); }); });
  }

  var MOTS = {
    dateCompta: /^(date comptable|date de transaction|abschlussdatum|trade date|date|datum|data)$/,
    dateValeur: /(date de valeur|valuta|value date|valeur)/,
    date: /(date|datum|data)/,
    debit: /(debit|belastung|lastschrift|sortie|withdrawal|addebito)/,
    credit: /(credit|gutschrift|entree|deposit|accredito)/,
    montant: /(montant|betrag|amount|importo)/,
    solde: /(solde|saldo|balance)/,
    libelle: /(description|beschreibung|texte|text|libelle|communication|motif|details|avis|mitteilung|buchungstext|notes|beneficiaire|donneur|zahlungsempfanger|auftraggeber|partenaire|type de transaction)/,
    id: /(n° de transaction|no de transaction|transaction no|transaktions|numero de transaction|reference bancaire)/
  };

  function colonnes(entete) {
    var e = entete.map(sansAccent), col = { libelles: [] };
    e.forEach(function (h, i) {
      if (!h) return;
      var deb = MOTS.debit.test(h), cre = MOTS.credit.test(h);
      if (MOTS.id.test(h)) { if (col.id == null) col.id = i; return; }
      if (deb && cre) { if (col.montant == null) col.montant = i; return; }
      if (MOTS.solde.test(h) && !/initial|ouverture/.test(h)) { if (col.solde == null) col.solde = i; return; }
      if (deb && !/date/.test(h)) { if (col.debit == null) col.debit = i; return; }
      if (cre && !/date/.test(h)) { if (col.credit == null) col.credit = i; return; }
      if (/sous-montant|einzelbetrag|individual amount/.test(h)) return;
      if (MOTS.montant.test(h)) { if (col.montant == null) col.montant = i; return; }
      if (/comptabilisation|buchungsdatum|booking date|booked|registrazione/.test(h)) { if (col.dateBook == null) col.dateBook = i; return; }
      if (MOTS.dateCompta.test(h)) { if (col.dateCompta == null) col.dateCompta = i; return; }
      if (MOTS.dateValeur.test(h)) { if (col.dateValeur == null) col.dateValeur = i; return; }
      if (MOTS.date.test(h)) { if (col.date == null) col.date = i; return; }
      if (MOTS.libelle.test(h)) col.libelles.push(i);
    });
    col.dateIdx = col.dateBook != null ? col.dateBook : col.dateCompta != null ? col.dateCompta : col.date != null ? col.date : col.dateValeur;
    col.ok = col.dateIdx != null && (col.montant != null || col.debit != null || col.credit != null);
    return col;
  }

  function lireCSV(texte) {
    var sep = separateur(texte), lignes = lignesCSV(texte, sep), h = -1, col = null;
    for (var i = 0; i < Math.min(lignes.length, 60); i++) {
      if (lignes[i].filter(Boolean).length < 3) continue;
      var c = colonnes(lignes[i]); if (c.ok) { h = i; col = c; break; }
    }
    if (h < 0) return null;
    // En-tête du fichier (UBS : « Solde final: ; 1234.56 », « Au: ; 2026-11-30 »)
    var soldeFinal = null, dateFin = '';
    lignes.slice(0, h).concat(lignes.slice(-6)).forEach(function (l) {
      var k = sansAccent(l[0]).replace(/[:\s]+$/, ''), v = l.slice(1).filter(Boolean)[0];
      if (/^(solde final|solde de cloture|schlusssaldo|endsaldo|closing balance|saldo finale)/.test(k)) { var s = lireMontant(v); if (s != null) soldeFinal = s; }
      if (/^(au|bis|to|jusqu|al|date de fin)$/.test(k) || /^(periode|zeitraum|period).*(au|bis|to)/.test(k)) { var d = lireDate(l.slice(1).join(' ').split(/ au | bis | to | - /i).pop()); if (d) dateFin = d; }
    });
    var mvts = [], soldes = [];
    lignes.slice(h + 1).forEach(function (l, rang) {
      if (l.filter(Boolean).length < 2) return;
      var date = lireDate(l[col.dateIdx]) || (col.dateValeur != null ? lireDate(l[col.dateValeur]) : '');
      if (!date) return;
      var montant = null;
      if (col.montant != null) montant = lireMontant(l[col.montant]);
      else {
        var d = col.debit != null ? lireMontant(l[col.debit]) : null, cr = col.credit != null ? lireMontant(l[col.credit]) : null;
        if (cr != null && cr !== 0) montant = Math.abs(cr);
        else if (d != null && d !== 0) montant = -Math.abs(d);
      }
      if (montant == null || montant === 0) return; // détail d'un paiement groupé, ligne vide
      var libelle = col.libelles.map(function (j) { return l[j]; }).filter(Boolean).join(' · ');
      var s = col.solde != null ? lireMontant(l[col.solde]) : null;
      if (s != null) soldes.push({ date: date, montant: s, rang: rang });
      mvts.push({ idBanque: col.id != null ? l[col.id] : '', date: date, montant: montant, contrepartie: col.libelles.length ? l[col.libelles[0]] : '', texte: l.join(' '), libelle: libelle || l.join(' ') });
    });
    var solde = null;
    if (soldeFinal != null) {
      solde = { montant: soldeFinal, date: dateFin || mvts.reduce(function (m, x) { return x.date > m ? x.date : m; }, '') };
    } else if (soldes.length) {
      // Le solde après le dernier mouvement : le fichier peut être trié dans un sens ou dans l'autre
      var max = soldes.reduce(function (m, x) { return x.date > m ? x.date : m; }, '');
      var duJour = soldes.filter(function (x) { return x.date === max; });
      var croissant = soldes[0].date <= soldes[soldes.length - 1].date;
      var choisi = croissant ? duJour[duJour.length - 1] : duJour[0];
      solde = { montant: choisi.montant, date: max };
    }
    return { format: 'csv', mouvements: identifier(mvts), solde: solde };
  }

  window.gefaisLireReleve = function (texte) {
    texte = String(texte || '').replace(/^﻿/, '');
    if (/<\s*(\w+:)?Document[\s>]/.test(texte) && /Ntry/.test(texte)) {
      try { var c = lireCamt(texte); if (c) return c; } catch (e) {}
    }
    var r = lireCSV(texte);
    if (r && r.mouvements.length) return r;
    // Format inconnu : chaque ligne est gardée comme texte, sans montant (reconnaissance des factures seulement)
    return { format: 'texte', solde: null, mouvements: identifier(texte.split(/\r?\n/).filter(function (l) { return l.trim(); }).map(function (l) { return { date: lireDate(l), montant: null, texte: l, libelle: l, contrepartie: '' }; })) };
  };
  window.gefaisLireMontant = lireMontant;
})();
