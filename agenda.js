/* Prochains rendez-vous publiés depuis l'espace comité (gestion → « Afficher sur le site »).
   Seuls la date, l'heure éventuelle et le type sont publics. Sans connexion, la page garde
   son contenu de secours (« date à confirmer »). */
(function () {
  'use strict';
  var URL_AGENDA = 'https://firestore.googleapis.com/v1/projects/ge-fais/databases/(default)/documents/public/agenda';
  var liste = document.querySelector('#agenda .rows'), rdv = document.querySelector('.rdv');
  if (!liste && !rdv) return;

  var TITRES = { 'Maraude': 'Maraude', 'Réunion': 'Réunion des membres', 'Sortie': 'Sortie', 'Permanence': 'Permanence', 'Assemblée générale': 'Assemblée générale', 'AG': 'Assemblée générale' };
  var COULEURS = { 'Maraude': 'var(--red)', 'Réunion': 'var(--ink)', 'Sortie': 'var(--gold,#c49a00)', 'Assemblée générale': 'var(--gold,#c49a00)', 'AG': 'var(--gold,#c49a00)' };
  var MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];

  function texte(v) { return v && (v.stringValue != null ? v.stringValue : v.integerValue != null ? String(v.integerValue) : ''); }
  function aujourdhui() { var d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); }
  function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
  function jourLong(iso) {
    var d = new Date(iso + 'T12:00:00');
    var s = d.toLocaleDateString('fr-CH', { weekday: 'long', day: 'numeric', month: 'long' });
    return s.charAt(0).toUpperCase() + s.slice(1);
  }
  function heure(h) { var m = /^(\d{1,2}):(\d{2})$/.exec(h || ''); return m ? (+m[1]) + 'h' + (m[2] === '00' ? '' : m[2]) : ''; }
  function cal(iso, cls) {
    var c = el('span', cls), d = new Date(iso + 'T12:00:00');
    c.setAttribute('aria-hidden', 'true');
    c.appendChild(el('b', null, String(d.getDate())));
    c.appendChild(el('small', null, MOIS[d.getMonth()]));
    return c;
  }

  function afficher(evts) {
    var auj = aujourdhui();
    evts = evts.filter(function (e) { return /^\d{4}-\d{2}-\d{2}$/.test(e.date) && e.date >= auj; })
      .sort(function (a, b) { return (a.date + (a.heure || '')).localeCompare(b.date + (b.heure || '')); });
    if (!evts.length) return; // rien de prévu : le contenu de secours reste affiché

    if (liste) {
      liste.textContent = '';
      evts.slice(0, 6).forEach(function (e) {
        var li = el('li', 'publie'), corps = el('div');
        li.appendChild(cal(e.date, 'cal ok'));
        corps.appendChild(el('h3', null, TITRES[e.type] || e.type || 'Rendez-vous'));
        corps.appendChild(el('p', 'meta', [jourLong(e.date), heure(e.heure), 'Genève'].filter(Boolean).join(' · ')));
        li.appendChild(corps);
        var tag = el('span', 'tag', e.type || 'Rendez-vous');
        tag.style.setProperty('--c', COULEURS[e.type] || 'var(--muted,#8b8b86)');
        li.appendChild(tag);
        liste.appendChild(li);
      });
    }
    if (rdv) {
      var e = evts[0], ancien = rdv.querySelector('.cal'), bloc = rdv.querySelector('div');
      if (ancien) ancien.replaceWith(cal(e.date, 'cal ok'));
      if (bloc) {
        bloc.textContent = '';
        bloc.appendChild(el('b', null, 'Prochain rendez-vous : ' + (TITRES[e.type] || e.type || 'à venir')));
        bloc.appendChild(el('span', null, [jourLong(e.date), heure(e.heure), 'Genève'].filter(Boolean).join(' · ')));
      }
    }
  }

  if (!window.fetch) return;
  fetch(URL_AGENDA, { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
    var vals = d && d.fields && d.fields.evenements && d.fields.evenements.arrayValue && d.fields.evenements.arrayValue.values;
    if (!vals) return;
    afficher(vals.map(function (v) {
      var f = (v.mapValue && v.mapValue.fields) || {};
      return { date: texte(f.date), heure: texte(f.heure), type: texte(f.type) };
    }));
  }).catch(function () {});
})();
