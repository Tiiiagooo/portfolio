// Section « Le marché data et IA en France, en chiffres » : filtres par type de poste,
// graphiques Plotly, conclusion, chiffres à retenir et rapport PDF du filtre choisi.
// Les données (window.MARCHE_DONNEES) viennent de data/marche/marche.js, chargé par une
// balise <script> : la page fonctionne aussi ouverte directement, sans serveur.
// Ce dossier est généré et publié par JobScout après chaque scan.
// Plotly (environ 1 Mo) est téléchargé en tâche de fond une fois la page affichée.
// Chaque graphique se remplit (barres et courbes qui montent) quand il entre à l'écran,
// et de nouveau à chaque changement de filtre ; rien de tout ça si le visiteur a demandé
// à réduire les animations (prefers-reduced-motion).
(function () {
  var bloc = document.querySelector('.marche-graphes');
  var D = window.MARCHE_DONNEES;
  if (!bloc || !D || !D.filtres || !D.filtres.length) return; // pas encore de données : bloc masqué
  var PLOTLY = 'https://cdn.plot.ly/plotly-basic-2.35.2.min.js';
  var DOSSIER = 'data/marche/';
  var zones = {}; // figure -> élément où Plotly dessine
  var CONFIG = { displayModeBar: false, responsive: true };
  var DUREE = 900; // ms
  var calme = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function chargerPlotly() {
    if (window.Plotly) return Promise.resolve();
    return new Promise(function (ok, ko) {
      var s = document.createElement('script');
      s.src = PLOTLY;
      s.async = true;
      s.onload = ok;
      s.onerror = ko;
      document.head.appendChild(s);
    });
  }

  function dateFr(iso, options) {
    var d = new Date(iso + 'T12:00:00');
    return isNaN(d) ? iso : d.toLocaleDateString('fr-FR', options);
  }

  // Couleurs des graphiques (section marché en noir) : bleu éclairci en principal, jaune en accent.
  // Les figures publiées par JobScout gardent leurs couleurs d'origine ; on ne change que la copie dessinée.
  var PALETTE = {
    '#9DB7F5': '#6F8FE0',  // série principale (barres, 1re courbe) : bleu éclairci
    '#5B82E8': '#FACC15',  // 2e série : jaune (accent)
    '#2457D6': '#3B5BC4',  // 3e série : bleu marine moyen
    '#C9D7FB': '#B9C8F2',  // 4e série : bleu pâle
    '#4B5160': '#3F3F46',  // part « non précisée »
    '#1E2129': '#171717',  // fond des cartes de graphique
    '#343843': '#262626',  // lignes de grille
    '#6B7280': '#71717A'   // série neutre (gris)
  };
  function recolorer(json) {
    return json.replace(/#[0-9A-Fa-f]{6}/g, function (c) { return PALETTE[c.toUpperCase()] || c; })
               .replace(/"family":"Inter[^"]*"/g, '"family":"IBM Plex Sans, system-ui, sans-serif"');
  }

  // Copie adaptée à la largeur de la colonne (les figures d'origine ne sont jamais modifiées)
  function adapter(fig, largeur) {
    var f = JSON.parse(recolorer(JSON.stringify(fig)));
    f.layout.autosize = true;
    delete f.layout.width;
    if (largeur < 600) { // colonne étroite ou téléphone : texte plus petit, étiquettes à plat
      f.layout.font = Object.assign({}, f.layout.font, { size: 11 });
      if (f.data[0].type !== 'pie') f.layout.xaxis = Object.assign({}, f.layout.xaxis, { tickangle: 0, automargin: true });
      f.layout.margin = { l: 4, r: 8, t: 64, b: 30 };
      if (f.layout.height && f.layout.height < 480) f.layout.height = 480; // colonnes de même hauteur
      if (f.layout.legend) f.layout.legend = Object.assign({}, f.layout.legend, { y: -0.22, font: { size: 10 } });
      f.data.forEach(function (t) { if (t.orientation !== 'h') t.textfont = { size: 9 }; });
    }
    return f;
  }

  function requeteSql(el) {
    var details = document.createElement('details');
    details.className = 'marche-sql';
    var resume = document.createElement('summary');
    resume.textContent = 'Voir la requête SQL';
    var pre = document.createElement('pre');
    details.appendChild(resume);
    details.appendChild(pre);
    el.appendChild(details);
    return pre;
  }

  function texteSql(nom, filtre) {
    if (!D.requetes) return '';
    // Le troisième graphique change selon les données : évolution, répartition ou outils propres au poste
    if (nom === 'troisieme') return D.requetes[filtre.troisieme] || '';
    return D.requetes[nom] || '';
  }

  function afficherFiltre(filtre) {
    var c = filtre.chiffres;
    Array.prototype.forEach.call(bloc.querySelectorAll('.marche-filtres button'), function (b) {
      b.setAttribute('aria-pressed', b.getAttribute('data-filtre') === filtre.id ? 'true' : 'false');
    });
    bloc.querySelector('.marche-chiffres').textContent =
      filtre.label + ' : ' + c.offres.toLocaleString('fr-FR') + ' offres, publiées entre ' +
      dateFr(c.premiere, { month: 'long', year: 'numeric' }) + ' et ' +
      dateFr(c.derniere, { month: 'long', year: 'numeric' }) + ' sur ' + c.sources +
      ' sites. Chiffres mis à jour le ' + dateFr(D.genere_le) + '.';

    var pdf = bloc.querySelector('.marche-pdf');
    pdf.href = DOSSIER + filtre.pdf;
    pdf.setAttribute('download', 'marche-data-ia-' + filtre.id + '.pdf');
    pdf.textContent = 'Télécharger le rapport complet « ' + filtre.court + ' » (PDF)';

    // Conclusion écrite à la main : textContent, jamais interprétée comme du HTML
    var conclusion = bloc.querySelector('.marche-conclusion');
    conclusion.textContent = '';
    if (filtre.conclusion) {
      filtre.conclusion.split(/\n\s*\n/).forEach(function (para) {
        var p = document.createElement('p');
        p.textContent = para.replace(/\s*\n\s*/g, ' ');
        conclusion.appendChild(p);
      });
    } else {
      var vide = document.createElement('p');
      vide.className = 'marche-vide';
      vide.textContent = 'Conclusion à venir.';
      conclusion.appendChild(vide);
    }
    var faits = bloc.querySelector('.marche-faits');
    faits.textContent = '';
    filtre.faits.forEach(function (t) {
      var li = document.createElement('li');
      li.textContent = t;
      faits.appendChild(li);
    });

    Object.keys(zones).forEach(function (nom) {
      var z = zones[nom];
      var fig = filtre.figures[nom];
      z.figure.hidden = !fig;
      if (!fig) return;
      z.fig = adapter(fig, z.figure.clientWidth);
      z.sql.textContent = texteSql(nom, filtre).trim();
      if (calme) window.Plotly.react(z.zone, z.fig.data, z.fig.layout, CONFIG);
      else if (z.vu) remplir(z); // graphique déjà à l'écran (changement de filtre) : on rejoue
      else z.pret = preparerVide(z); // pas encore vu : dessiné « vide », rempli à son arrivée
    });
  }

  // --- Effet de remplissage -------------------------------------------------------------
  // Principe : on dessine d'abord la figure finale pour connaître ses axes, on fige ces axes,
  // on met les valeurs à zéro, puis Plotly.animate fait monter barres et courbes.
  // Les camemberts ne s'animent pas dans Plotly : ils apparaissent en fondu et en rotation.
  function axeValeurs(t) { return t.type === 'bar' && t.orientation === 'h' ? 'x' : 'y'; }

  function versionVide(z) {
    var f = JSON.parse(JSON.stringify(z.fig));
    var plein = z.zone._fullLayout;
    var axes = {};
    f.data.forEach(function (t) {
      if (t.type !== 'bar' && t.type !== 'scatter') return;
      var k = axeValeurs(t);
      if (!t[k]) return;
      t[k] = t[k].map(function () { return 0; });
      if (t.text) t.text = Array.isArray(t.text) ? t.text.map(function () { return ''; }) : '';
      if (t.mode) t.mode = t.mode.replace('text', '').replace(/\+\+/, '+').replace(/^\+|\+$/g, '') || 'lines';
      axes[(k === 'x' ? 'xaxis' : 'yaxis') + (t[k + 'axis'] ? t[k + 'axis'].slice(1) : '')] = true;
    });
    Object.keys(axes).forEach(function (nom) {
      if (!plein[nom] || !plein[nom].range) return;
      f.layout[nom] = Object.assign({}, f.layout[nom], { range: plein[nom].range.slice(), autorange: false });
    });
    return f;
  }

  function estCamembert(z) { return z.fig.data.some(function (t) { return t.type === 'pie'; }); }

  function preparerVide(z) {
    var P = window.Plotly;
    return P.react(z.zone, z.fig.data, z.fig.layout, CONFIG).then(function () {
      if (estCamembert(z)) {
        z.zone.style.transition = 'none';
        z.zone.style.opacity = '0';
        z.zone.style.transform = 'scale(.85) rotate(-25deg)';
        return;
      }
      var v = versionVide(z);
      z.vide = v;
      return P.react(z.zone, v.data, v.layout, CONFIG);
    });
  }

  function remplir(z) {
    var P = window.Plotly;
    var jeton = (z.jeton || 0) + 1; // un clic rapide sur un autre filtre annule l'animation en cours
    z.jeton = jeton;
    var depart = z.vu ? preparerVide(z) : (z.pret || Promise.resolve());
    z.vu = true;
    return depart.then(function () {
      if (z.jeton !== jeton) return;
      if (estCamembert(z)) {
        void z.zone.offsetWidth; // applique l'état de départ avant la transition
        z.zone.style.transition = 'opacity ' + DUREE + 'ms ease-out, transform ' + DUREE + 'ms cubic-bezier(.2,.8,.2,1)';
        z.zone.style.opacity = '1';
        z.zone.style.transform = 'none';
        return;
      }
      var cibles = z.fig.data.map(function (t) {
        var k = axeValeurs(t), o = {};
        if (t[k]) o[k] = t[k];
        return o;
      });
      return P.animate(z.zone, { data: cibles, traces: cibles.map(function (_, i) { return i; }) }, {
        transition: { duration: DUREE, easing: 'cubic-out' },
        frame: { duration: DUREE, redraw: false }
      }).then(function () {
        // figure d'origine à l'identique : étiquettes, axes automatiques, survols
        if (z.jeton === jeton) return P.react(z.zone, z.fig.data, z.fig.layout, CONFIG);
      });
    });
  }

  function surveiller() {
    if (calme) return;
    var liste = Object.keys(zones).map(function (n) { return zones[n]; });
    if (!('IntersectionObserver' in window)) { liste.forEach(function (z) { if (!z.figure.hidden) remplir(z); }); return; }
    var vigie = new IntersectionObserver(function (entrees) {
      entrees.forEach(function (e) {
        if (!e.isIntersecting) return;
        var z = liste.filter(function (x) { return x.figure === e.target; })[0];
        vigie.unobserve(e.target);
        if (z && !z.vu && z.fig) remplir(z);
      });
    }, { threshold: 0.35 });
    liste.forEach(function (z) { vigie.observe(z.figure); });
  }

  function construire() {
    var seuil = bloc.querySelector('.marche-seuil');
    if (seuil && D.seuil_publication) seuil.textContent = D.seuil_publication;

    var barre = bloc.querySelector('.marche-filtres');
    D.filtres.forEach(function (f) {
      var b = document.createElement('button');
      b.type = 'button';
      b.setAttribute('data-filtre', f.id);
      b.setAttribute('aria-pressed', 'false');
      b.textContent = f.court + ' (' + f.chiffres.offres.toLocaleString('fr-FR') + ')';
      b.addEventListener('click', function () { afficherFiltre(f); });
      barre.appendChild(b);
    });

    bloc.hidden = false; // avant de dessiner : Plotly a besoin de la largeur réelle
    Array.prototype.forEach.call(bloc.querySelectorAll('[data-figure]'), function (el) {
      // Plotly mesure la largeur avec le padding : on dessine dans un enfant sans padding
      var zone = document.createElement('div');
      el.appendChild(zone);
      zones[el.getAttribute('data-figure')] = { figure: el, zone: zone, sql: requeteSql(el) };
    });
    afficherFiltre(D.filtres[0]);
    surveiller();
  }

  function demarrer() {
    chargerPlotly().then(construire).catch(function () { bloc.hidden = true; }); // Plotly injoignable
  }

  // Chargement : dès que la page a fini de s'afficher (en tâche de fond, sans ralentir l'arrivée),
  // pour que les graphiques soient déjà dessinés quand on atteint la section.
  // Si le visiteur arrive plus tôt sur la section (lien #data d'un CV), on lance tout de suite.
  var lance = false, obs = null;
  function lancerUneFois() {
    if (lance) return;
    lance = true;
    if (obs) obs.disconnect();
    demarrer();
  }
  function auRepos() {
    if (window.requestIdleCallback) window.requestIdleCallback(lancerUneFois, { timeout: 2500 });
    else setTimeout(lancerUneFois, 800);
  }
  if (document.readyState === 'complete') auRepos();
  else window.addEventListener('load', auRepos);
  if ('IntersectionObserver' in window) {
    obs = new IntersectionObserver(function (entrees) {
      if (entrees.some(function (e) { return e.isIntersecting; })) lancerUneFois();
    }, { rootMargin: '600px 0px' });
    obs.observe(bloc.closest('section') || bloc);
  }
})();
