/* Contrôle quotidien du site GE-FAIS en ligne (lecture seule : rien n'est envoyé ni modifié).
   Usage : node .github/controle-site.js
   Sortie volontairement courte : « OK … » sur une ligne si tout va bien, sinon une ligne par problème. */
const { chromium, devices } = require('playwright');
const tls = require('tls');
const BASE = 'https://www.gefais.ch/';
const PAGES = ['', 'accueil.html', 'association.html', 'activites.html', 'equipe.html', 'engager.html', 'dons.html', 'questions.html', 'aide.html', 'charte.html', 'confidentialite.html', 'adhesion.html', 'espace/', 'gestion/'];
const EXTERNE = /fonts\.(googleapis|gstatic)\.com|firestore\.googleapis\.com|googleapis\.com\/identitytoolkit|gstatic\.com\/firebasejs|cdnjs\.cloudflare\.com/;
const pb = [];
let n = 0;
const ok = (nom, cond, detail) => { n++; if (!cond) pb.push(nom + (detail ? ' : ' + detail : '')); };

function certificat() {
  return new Promise(res => {
    const s = tls.connect(443, 'www.gefais.ch', { servername: 'www.gefais.ch' }, () => { const c = s.getPeerCertificate(); s.end(); res(c && c.valid_to ? Math.floor((new Date(c.valid_to) - Date.now()) / 864e5) : -1); });
    s.on('error', () => res(-1)); s.setTimeout(10000, () => { s.destroy(); res(-1); });
  });
}

(async () => {
  const jours = await certificat();
  ok('certificat HTTPS', jours > 14, jours < 0 ? 'illisible' : 'expire dans ' + jours + ' jours');
  const b = await chromium.launch();
  const liens = new Set();
  for (const [nomApp, opt] of [['iphone', devices['iPhone 13']], ['bureau', { viewport: { width: 1440, height: 900 } }]]) {
    const c = await b.newContext(opt);
    for (const pg of PAGES) {
      const p = await c.newPage(), errs = [];
      p.on('pageerror', e => errs.push('JS ' + e.message.slice(0, 80)));
      p.on('console', m => { if (m.type() === 'error' && !/firebase|firestore|Failed to load resource/i.test(m.text())) errs.push('console ' + m.text().slice(0, 80)); });
      p.on('response', r => { if (r.status() >= 400 && !EXTERNE.test(r.url()) && !/favicon|public\/agenda/.test(r.url())) errs.push(r.status() + ' ' + r.url().replace(BASE, '')); });
      const t0 = Date.now();
      let st = 0;
      try { const r = await p.goto(BASE + pg + '?controle=' + Date.now(), { waitUntil: 'load', timeout: 30000 }); st = r ? r.status() : 0; } catch (e) { errs.push('chargement impossible'); }
      const ms = Date.now() - t0;
      await p.waitForTimeout(800);
      const nom = (pg || 'index') + ' @' + nomApp;
      ok(nom + ' répond', st === 200, 'statut ' + st);
      ok(nom + ' rapide', ms < 8000, ms + ' ms');
      const r = await p.evaluate(() => ({
        deb: document.documentElement.scrollWidth - innerWidth,
        imgs: [...document.images].filter(i => i.complete && i.naturalWidth === 0 && i.getAttribute('src') && getComputedStyle(i).display !== 'none').map(i => i.getAttribute('src')),
        h1: document.querySelectorAll('h1').length,
        liens: [...document.querySelectorAll('a[href]')].map(a => a.href).filter(h => h.startsWith(location.origin))
      })).catch(() => ({ deb: 0, imgs: [], h1: 1, liens: [] }));
      ok(nom + ' sans erreur', !errs.length, [...new Set(errs)].slice(0, 3).join(' | '));
      ok(nom + ' sans défilement horizontal', r.deb <= 0, '+' + r.deb + ' px');
      ok(nom + ' images', !r.imgs.length, r.imgs.slice(0, 3).join(', '));
      if (pg !== 'gestion/') ok(nom + ' titre principal', r.h1 >= 1);
      r.liens.forEach(h => liens.add(h.split('#')[0].split('?')[0]));
      // Contrôles propres à certaines pages
      if (nomApp === 'bureau') {
        if (pg === 'dons.html') ok('dons : QR et IBAN', await p.evaluate(() => /CH58\s?0021\s?5215\s?3246\s?9901\s?V/.test(document.body.innerText) && [...document.images].some(i => /qr/.test(i.src) && i.naturalWidth > 0)));
        if (pg === 'adhesion.html') ok('adhésion : formulaire complet', await p.evaluate(() => ['f-prenom', 'f-nom', 'f-email', 'f-statuts', 'f-donnees'].every(id => document.getElementById(id)) && !!document.querySelector('canvas')));
        if (pg === 'espace/') ok('espace membre : connexion par e-mail', await p.waitForSelector('#v-connexion:not([hidden]) #e-email', { timeout: 8000 }).then(() => true).catch(() => false));
        if (pg === 'gestion/') ok('gestion : écran de connexion', await p.evaluate(() => !!document.getElementById('login-email') && !!document.getElementById('login-btn')));
        if (pg === 'activites.html') ok('activités : agenda affiché', await p.evaluate(() => document.querySelectorAll('#agenda .rows li').length > 0));
      }
      await p.close();
    }
    await c.close();
  }
  await b.close();
  // Liens internes
  for (const u of liens) {
    const st = await fetch(u, { method: 'HEAD', redirect: 'follow' }).then(r => r.status).catch(() => 0);
    ok('lien ' + u.replace(BASE, '/'), st === 200, 'statut ' + st);
  }
  // Agenda public (base de données) lisible par le site
  const ag = await fetch('https://firestore.googleapis.com/v1/projects/ge-fais/databases/(default)/documents/public/agenda').then(r => r.status).catch(() => 0);
  ok('agenda public lisible', ag === 200 || ag === 404, 'statut ' + ag);
  if (!pb.length) console.log(`OK ${n}/${n} contrôles · ${PAGES.length} pages sur iPhone et ordinateur · ${liens.size} liens · certificat valable ${jours} jours`);
  else { console.log(`PROBLÈMES ${pb.length}/${n}`); pb.slice(0, 15).forEach(x => console.log('- ' + x)); if (pb.length > 15) console.log(`- … et ${pb.length - 15} autres`); }
  process.exit(pb.length ? 1 : 0);
})().catch(e => { console.log('ÉCHEC DU CONTRÔLE : ' + e.message.slice(0, 200)); process.exit(2); });
