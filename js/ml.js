// Section « Ce que le machine learning dit des offres » : quatre graphiques Plotly et leurs
// résultats, écrits à partir des chiffres de data/ml/ml.js (généré par JobScout, scripts/ml).
// Plotly est partagé avec la section marché : chargé une seule fois, en tâche de fond.
(function () {
  var bloc = document.querySelector('.ml-graphes');
  var D = window.ML_DONNEES;
  if (!bloc || !D) return; // pas encore de données : bloc masqué
  var PLOTLY = 'https://cdn.plot.ly/plotly-basic-2.35.2.min.js';
  var CONFIG = { displayModeBar: false, responsive: true };
  var calme = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function chargerPlotly() {
    if (window.Plotly) return Promise.resolve();
    var deja = document.querySelector('script[src="' + PLOTLY + '"]'); // déjà demandé par marche.js
    return new Promise(function (ok, ko) {
      var s = deja || document.createElement('script');
      s.addEventListener('load', ok);
      s.addEventListener('error', ko);
      if (!deja) { s.src = PLOTLY; s.async = true; document.head.appendChild(s); }
      else if (window.Plotly) ok();
    });
  }
  function nb(x) { return Number(x).toLocaleString('fr-FR'); }
  function pct(x) { return nb(Math.round(x)) + ' %'; }
  function signe(x) { return (x > 0 ? '+' : '') + nb(Math.round(x * 10) / 10) + ' %'; }

  // Résultats rédigés à partir des chiffres : ils restent justes quand les données changent.
  var textes = {
    classification: function (c) {
      var pire = c.f1.slice().sort(function (a, b) { return a.f1 - b.f1; })[0];
      return 'Le texte seul, sans l\'intitulé, retrouve le type de poste dans ' + pct(c.exactitude) +
        ' des cas (F1 macro : ' + nb(c.f1_macro) + ', validation croisée sur ' + nb(c.offres) + ' offres). ' +
        'Le plus difficile : « ' + pire.poste + ' » (F1 ' + nb(pire.f1) + '), dont les offres ressemblent à celles des autres métiers de la data.';
    },
    clustering: function (k) {
      var mixte = k.profils.slice().sort(function (a, b) { return (a.postes[0] || {}).part - (b.postes[0] || {}).part; })[0];
      var sil = k.silhouette[k.k];
      return k.k + ' profils trouvés parmi ' + nb(k.offres) + ' offres qui citent au moins 3 outils. Ils ne recoupent pas les intitulés : ' +
        'le profil « ' + mixte.nom + ' » mêle ' + mixte.postes.map(function (p) { return pct(p.part) + ' ' + p.poste; }).join(', ') + '. ' +
        'Silhouette de ' + nb(sil) + ' : les profils se chevauchent, beaucoup d\'offres en combinent plusieurs.';
    },
    salaires: function (s) {
      var ctx = s.effets.filter(function (e) { return e.groupe === 'contexte'; });
      var out = s.effets.filter(function (e) { return e.groupe === 'outil'; });
      var maxAbs = function (l) { return l.reduce(function (m, e) { return Math.max(m, Math.abs(e.effet)); }, 0); };
      var top = ctx.slice().sort(function (a, b) { return b.effet - a.effet; })[0];
      var t = 'Sur ' + nb(s.offres) + ' offres en France qui affichent un salaire annuel (médiane ' + nb(s.mediane) + ' €), le modèle se trompe en moyenne de ' +
        nb(s.erreur_modele) + ' €, contre ' + nb(s.erreur_reference) + ' € en répondant toujours la médiane (' + s.gain + ' % d\'erreur en moins). ';
      if (maxAbs(ctx) > maxAbs(out)) t += 'Le lieu, le niveau et le type de poste pèsent plus que les outils (le plus fort : « ' + top.variable + ' », ' + signe(top.effet) + ').';
      return t;
    },
    tendance: function (t) {
      var nettes = t.tests.filter(function (x) { return x.bas > 0 || x.haut < 0; });
      var prog = D.tendance.figure.data.filter(function (d) { return d.name === 'programmation'; })[0];
      var s = t.semaines.length + ' semaines, ' + nb(t.offres) + ' offres. ';
      if (prog) s += 'Brut, la part des offres qui citent un langage passe de ' + pct(prog.y[0]) + ' à ' + pct(prog.y[prog.y.length - 1]) + '. ';
      if (!nettes.length) s += 'Mais à site de publication et type de poste égaux, aucune famille ne montre de tendance nette : les variations viennent surtout du mélange des sites collectés chaque semaine. Une projection demandera plusieurs mois de collecte.';
      else s += 'À site et type de poste égaux, tendance nette pour : ' + nettes.map(function (x) { return x.famille + ' (' + (x.pente > 0 ? '+' : '') + nb(x.pente) + ' point par semaine)'; }).join(', ') + '.';
      return s;
    }
  };

  // Matrices (classification, clustering) : un vrai tableau HTML, lisible au clavier et par
  // un lecteur d'écran ; la couleur suit une seule teinte, du clair (0 %) au foncé (100 %).
  var RAMPE = [[0, [240, 253, 250]], [25, [153, 246, 228]], [50, [45, 212, 191]], [75, [15, 118, 110]], [100, [19, 78, 74]]];
  function teinte(v) {
    for (var i = 1; i < RAMPE.length; i++) {
      if (v <= RAMPE[i][0]) {
        var a = RAMPE[i - 1], b = RAMPE[i], t = (v - a[0]) / (b[0] - a[0]);
        return 'rgb(' + a[1].map(function (c, k) { return Math.round(c + t * (b[1][k] - c)); }).join(',') + ')';
      }
    }
    return 'rgb(19,78,74)';
  }
  function tableau(m) {
    var bloc = document.createElement('div');
    bloc.className = 'ml-matrice';
    var h = document.createElement('p'); h.className = 'ml-titre'; h.textContent = m.titre;
    var st = document.createElement('p'); st.className = 'ml-sous-titre'; st.textContent = m.sous_titre;
    var defile = document.createElement('div'); defile.className = 'ml-defile'; defile.tabIndex = 0;
    var t = document.createElement('table');
    var tr = document.createElement('tr'), th = document.createElement('th');
    th.textContent = m.coin; th.scope = 'col'; tr.appendChild(th);
    m.colonnes.forEach(function (c) { var x = document.createElement('th'); x.scope = 'col'; x.textContent = c; tr.appendChild(x); });
    var thead = document.createElement('thead'); thead.appendChild(tr); t.appendChild(thead);
    var tbody = document.createElement('tbody');
    m.lignes.forEach(function (l, i) {
      var r = document.createElement('tr'), x = document.createElement('th');
      x.scope = 'row'; x.textContent = l; r.appendChild(x);
      m.valeurs[i].forEach(function (v, j) {
        var td = document.createElement('td');
        if (v === null) { td.textContent = '·'; td.className = 'ml-rare'; td.title = 'moins de ' + D.seuil + ' offres'; }
        else {
          td.textContent = Math.round(v);
          td.style.background = teinte(v);
          td.style.color = v >= 55 ? '#FFFFFF' : '#0F172A';
          td.title = l + ' · ' + m.colonnes[j] + ' : ' + Math.round(v) + ' %';
        }
        r.appendChild(td);
      });
      tbody.appendChild(r);
    });
    t.appendChild(tbody); defile.appendChild(t);
    bloc.appendChild(h); bloc.appendChild(st); bloc.appendChild(defile);
    return bloc;
  }

  // --- Apparition progressive (quand le graphique entre à l'écran) ----------------------------
  // Matrices : les cases se remplissent en vague, de la diagonale vers le coin.
  function cacherCellules(mt) {
    Array.prototype.forEach.call(mt.querySelectorAll('td'), function (td) {
      td.style.opacity = '0'; td.style.transform = 'scale(.6)';
    });
  }
  function remplirCellules(mt) {
    Array.prototype.forEach.call(mt.querySelectorAll('tbody tr'), function (tr, i) {
      Array.prototype.forEach.call(tr.querySelectorAll('td'), function (td, j) {
        td.style.transition = 'opacity .35s ease-out, transform .45s cubic-bezier(.2,.8,.2,1)';
        td.style.transitionDelay = ((i + j) * 45) + 'ms';
        td.style.opacity = '1'; td.style.transform = 'none';
      });
    });
  }
  // Barres (salaire) : dessinées à zéro sur les axes finaux, puis elles poussent ; les intervalles
  // (barres d'erreur) apparaissent une fois les barres en place.
  function barresAZero(el) {
    var f = el._fig, plein = el._zone._fullLayout;
    var vide = JSON.parse(JSON.stringify(f));
    vide.data.forEach(function (t) {
      if (t.type !== 'bar') return;
      t.x = t.x.map(function () { return 0; });
      if (t.error_x) t.error_x.visible = false;
    });
    vide.layout.xaxis = Object.assign({}, vide.layout.xaxis, { range: plein.xaxis.range.slice(), autorange: false });
    return window.Plotly.react(el._zone, vide.data, vide.layout, CONFIG);
  }
  function pousserBarres(el) {
    var f = el._fig;
    return window.Plotly.animate(el._zone, {
      data: f.data.map(function (t) { return t.type === 'bar' ? { x: t.x } : {}; }),
      traces: f.data.map(function (_, i) { return i; })
    }, { transition: { duration: 900, easing: 'cubic-out' }, frame: { duration: 900, redraw: false } })
      .then(function () { return window.Plotly.react(el._zone, f.data, f.layout, CONFIG); });
  }
  // Courbes (tendance) : chaque ligne se trace de gauche à droite, les points s'allument au passage
  // du trait, puis les bandes d'incertitude apparaissent en fondu.
  var TRACE = 1600; // ms
  function dessinerCourbes(zone) {
    var lignes = zone.querySelectorAll('.scatterlayer .js-line');
    var bandes = zone.querySelectorAll('.scatterlayer .js-fill');
    var points = zone.querySelectorAll('.scatterlayer .points');
    Array.prototype.forEach.call(lignes, function (p) {
      var l = p.getTotalLength ? p.getTotalLength() : 0;
      if (!l) return;
      p.style.transition = 'none';
      p.style.strokeDasharray = l + ' ' + l;
      p.style.strokeDashoffset = String(l);
    });
    Array.prototype.forEach.call(bandes, function (b) { b.style.transition = 'none'; b.style.opacity = '0'; });
    Array.prototype.forEach.call(points, function (g) {
      var pts = g.querySelectorAll('path.point'), n = pts.length;
      Array.prototype.forEach.call(pts, function (pt, k) {
        pt.style.transition = 'none'; pt.style.opacity = '0';
        pt.dataset.delai = String(n > 1 ? Math.round(k / (n - 1) * TRACE) : 0);
      });
    });
    void zone.offsetWidth; // applique l'état de départ avant les transitions
    Array.prototype.forEach.call(lignes, function (p) {
      p.style.transition = 'stroke-dashoffset ' + TRACE + 'ms linear';
      p.style.strokeDashoffset = '0';
    });
    Array.prototype.forEach.call(zone.querySelectorAll('.scatterlayer path.point'), function (pt) {
      pt.style.transition = 'opacity .25s ease-out ' + pt.dataset.delai + 'ms';
      pt.style.opacity = '1';
    });
    Array.prototype.forEach.call(bandes, function (b) {
      b.style.transition = 'opacity .8s ease-out ' + (TRACE - 300) + 'ms';
      b.style.opacity = '1';
    });
  }

  function construire() {
    bloc.hidden = false;
    Array.prototype.forEach.call(bloc.querySelectorAll('[data-ml]'), function (el) {
      var nom = el.getAttribute('data-ml'), part = D[nom];
      if (!part) { el.hidden = true; return; }
      var p = el.querySelector('.ml-resultat');
      if (p) p.textContent = textes[nom](part);
      if (part.matrice) {
        var mt = tableau(part.matrice);
        el.insertBefore(mt, el.firstChild);
        el._zone = mt;
        el._type = 'matrice';
        if (!calme) cacherCellules(mt);
        return;
      }
      var zone = document.createElement('div');
      el.insertBefore(zone, el.firstChild);
      var f = JSON.parse(JSON.stringify(part.figure));
      f.layout.autosize = true;
      if (el.clientWidth < 560) {
        f.layout.font = Object.assign({}, f.layout.font, { size: 10 });
        f.layout.margin = { l: 4, r: 8, t: 80, b: 30 };
      }
      el._zone = zone;
      el._fig = f;
      el._type = f.data.some(function (t) { return t.type === 'bar'; }) ? 'barres' : 'courbes';
      if (!calme) zone.style.opacity = '0';
      el._pret = window.Plotly.react(zone, f.data, f.layout, CONFIG).then(function () {
        if (!calme && el._type === 'barres') return barresAZero(el);
      });
    });
    var chiffres = bloc.querySelector('.ml-chiffres');
    if (chiffres) chiffres.textContent = nb(D.offres) + ' offres analysées (doublons retirés). Modèles réentraînés le ' +
      new Date(D.genere_le + 'T12:00:00').toLocaleDateString('fr-FR') + '.';
    if (calme) return;
    var apparaitre = function (el) {
      if (!el._zone) return;
      if (el._type === 'matrice') return remplirCellules(el._zone);
      (el._pret || Promise.resolve()).then(function () {
        el._zone.style.opacity = '1';
        if (el._type === 'barres') return pousserBarres(el);
        dessinerCourbes(el._zone);
      });
    };
    if (!('IntersectionObserver' in window)) { Array.prototype.forEach.call(bloc.querySelectorAll('[data-ml]'), apparaitre); return; }
    var vigie = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { vigie.unobserve(e.target); apparaitre(e.target); } });
    }, { threshold: 0.25 });
    Array.prototype.forEach.call(bloc.querySelectorAll('[data-ml]'), function (el) { vigie.observe(el); });
  }

  var lance = false;
  function lancer() {
    if (lance) return; lance = true;
    chargerPlotly().then(construire).catch(function () { bloc.hidden = true; });
  }
  function auRepos() {
    if (window.requestIdleCallback) window.requestIdleCallback(lancer, { timeout: 2500 });
    else setTimeout(lancer, 800);
  }
  if (document.readyState === 'complete') auRepos(); else window.addEventListener('load', auRepos);
  if ('IntersectionObserver' in window) {
    var obs = new IntersectionObserver(function (es) {
      if (es.some(function (e) { return e.isIntersecting; })) { obs.disconnect(); lancer(); }
    }, { rootMargin: '600px 0px' });
    obs.observe(bloc.closest('section') || bloc);
  }
})();
