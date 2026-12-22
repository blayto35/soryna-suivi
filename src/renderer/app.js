/* Soryna Suivi — interface. Toutes les données passent par window.soryna (preload). */
(function () {
  const { TAGS, GRAVITIES, ROLES, TIERS, DIVISIONS, SESSION_TYPES, POOL_STATUS } = SC;
  const api = window.soryna;
  const DDRAGON = 'https://ddragon.leagueoflegends.com/cdn/16.24.1/img/champion/';

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const uid = () => crypto.randomUUID();
  const today = () => SS.isoDay();
  const tag = (id) => TAGS.find((t) => t.id === id) || TAGS[0];
  const grav = (lvl) => GRAVITIES.find((g) => g.level === Number(lvl)) || GRAVITIES[1];
  const label = (arr, id) => (arr.find((x) => x.id === id) || {}).label || '';
  const champId = (name) => (CHAMPIONS.find(([, n]) => SS.normalize(n) === SS.normalize(name)) || [])[0];

  const state = {
    players: [],
    selected: null,
    search: '',
    sort: 'activity',
    chart: 'rank',
    table: false,
    week: SS.weekStart(),
    allSessions: false,
  };
  const current = () => state.players.find((p) => p.id === state.selected) || null;

  // ───────── Utilitaires d'affichage ─────────
  let toastTimer;
  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg;
    t.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.add('hidden'), 3200);
  }

  const tierVar = (rank) => {
    const t = SS.tierOf(rank);
    return t ? `--tier:${t.color}` : '';
  };
  const initials = (name) => String(name || '?').trim().charAt(0).toUpperCase() || '?';
  const signed = (n) => (n > 0 ? `+${n}` : `${n}`);
  const trendClass = (n) => (n > 0 ? 'up' : n < 0 ? 'down' : 'flat');
  const plural = (n, s, p) => `${n} ${n > 1 ? p || s + 's' : s}`;
  function ago(day) {
    const n = SS.daysBetween(day, today());
    if (n <= 0) return n === 0 ? "aujourd'hui" : `dans ${-n} j`;
    if (n === 1) return 'hier';
    if (n < 31) return `il y a ${n} j`;
    return `le ${SS.fmtDay(day)}`;
  }
  function lastActivity(p) {
    const dates = [...(p.sessions || []).map((s) => s.date), ...(p.rankHistory || []).map((r) => r.date)];
    return dates.sort().pop() || SS.isoDay(new Date(p.createdAt || Date.now()));
  }
  function firstActivity(p) {
    const dates = [SS.isoDay(new Date(p.createdAt || Date.now())), ...(p.sessions || []).map((s) => s.date), ...(p.rankHistory || []).map((r) => r.date)];
    return dates.sort()[0];
  }
  function champIcon(name) {
    const id = champId(name);
    const fb = esc(initials(name));
    return `<span class="champ-ic">${id ? `<img src="${DDRAGON}${id}.png" alt="" data-fb="${fb}" />` : fb}</span>`;
  }
  // Portrait indisponible (hors ligne) : on garde l'initiale.
  document.addEventListener('error', (e) => {
    const img = e.target;
    if (img.tagName === 'IMG' && img.dataset.fb) img.replaceWith(document.createTextNode(img.dataset.fb));
  }, true);

  async function save(p) {
    const saved = await api.savePlayer(p);
    const i = state.players.findIndex((x) => x.id === saved.id);
    if (i >= 0) state.players[i] = saved;
    else state.players.push(saved);
    return saved;
  }

  // ───────── Liste des élèves ─────────
  function renderRoster() {
    const q = SS.normalize(state.search);
    let list = state.players.filter((p) => {
      if (!q) return true;
      const hay = [p.name, p.riotId, label(ROLES, p.role), label(ROLES, p.role2), SS.formatRank(SS.currentRank(p)), ...(p.pool || []).map((c) => c.champion)].join(' ');
      return SS.normalize(hay).includes(q);
    });
    const score = (p) => SS.rankScore(SS.currentRank(p)) ?? -1;
    if (state.sort === 'name') list.sort((a, b) => a.name.localeCompare(b.name, 'fr'));
    else if (state.sort === 'rank') list.sort((a, b) => score(b) - score(a));
    else list.sort((a, b) => (lastActivity(a) < lastActivity(b) ? 1 : -1));

    $('#count').textContent = state.players.length ? state.players.length : '';
    const box = $('#roster');
    if (!state.players.length) {
      box.innerHTML = `<div class="roster-empty">Aucun élève pour l'instant.<br>Clique sur <b>＋ Nouvel élève</b>.</div>`;
      return;
    }
    if (!list.length) {
      box.innerHTML = `<div class="roster-empty">Aucun élève ne correspond à « ${esc(state.search)} ».</div>`;
      return;
    }
    const week = SS.weekStart();
    box.innerHTML = list
      .map((p) => {
        const rank = SS.currentRank(p);
        const prog = SS.progress(p);
        const wc = SS.weekCompletion(p, week);
        const trend = prog.points > 1 ? `<span class="pl-trend ${trendClass(prog.delta30)}" title="Sur 30 jours">${prog.delta30 > 0 ? '▲' : prog.delta30 < 0 ? '▼' : '■'} ${Math.abs(prog.delta30)}</span>` : '';
        const roles = [p.role, p.role2].filter(Boolean).map((r) => label(ROLES, r)).join(' / ');
        return `<button class="pl-item${p.id === state.selected ? ' active' : ''}" data-id="${p.id}">
          <span class="avatar" style="${tierVar(rank)}">${esc(initials(p.name))}</span>
          <span class="pl-body">
            <span class="pl-top"><span class="pl-name">${esc(p.name)}</span>${trend}</span>
            <span class="pl-meta"><span class="tdot" style="${tierVar(rank)}"></span>${esc(SS.formatRank(rank, { short: true }))}${roles ? ` · ${esc(roles)}` : ''}</span>
            ${wc.total ? `<span class="pl-week"><span class="mini-bar"><i style="width:${(wc.done / wc.total) * 100}%"></i></span>${wc.done}/${wc.total} exos</span>` : `<span class="pl-week">Pas d'exercice cette semaine</span>`}
          </span>
        </button>`;
      })
      .join('');
  }

  // ───────── Écran d'accueil ─────────
  function renderWelcome() {
    $('#main').innerHTML = `<div class="welcome">
      <div class="welcome-hero">
        <svg class="brand-mark" viewBox="0 0 100 100" aria-hidden="true"><path d="M84 8 H32 L18 22 V44 L30 56 H62 L66 60 V72 L62 76 H16 V92 H68 L82 78 V56 L68 42 H38 L34 38 V28 L38 24 H84 Z" /></svg>
        <h1>Le suivi de tes élèves, au même endroit.</h1>
        <p>Une fiche par joueur : rang, rôle, objectif, pool de champions, séances passées<br>et exercices de la semaine. La courbe et les erreurs récurrentes se calculent toutes seules.</p>
        <div class="row" style="justify-content:center">
          <button class="btn btn-primary btn-xl" data-act="new">＋ Créer un élève</button>
          <button class="btn btn-xl" data-act="demo">Voir un exemple</button>
        </div>
      </div>
      <div class="steps">
        <div class="step"><span class="n">1</span><div><b>Crée la fiche</b><span>Pseudo, rôles, rang de départ et objectif de rang avec une date limite.</span></div></div>
        <div class="step"><span class="n">2</span><div><b>Note chaque séance</b><span>Type, résumé, note sur 10 et erreurs constatées, classées par thème et gravité.</span></div></div>
        <div class="step"><span class="n">3</span><div><b>Donne les exercices</b><span>Une liste par semaine, à cocher. Les exercices non faits se reportent en un clic.</span></div></div>
        <div class="step"><span class="n">4</span><div><b>Envoie le bilan</b><span>Rang, objectif, exercices et erreurs qui reviennent, copiés au format Discord.</span></div></div>
      </div>
    </div>`;
  }

  // ───────── Fiche élève ─────────
  function renderSheet() {
    const p = current();
    if (!p) return renderWelcome();
    const rank = SS.currentRank(p);
    const prog = SS.progress(p);
    const roles = [p.role, p.role2].filter(Boolean).map((r) => label(ROLES, r));
    const sessions = (p.sessions || []).slice().sort((a, b) => (a.date < b.date ? 1 : -1));

    $('#main').innerHTML = `<div class="sheet">
      <div class="sheet-head">
        <span class="avatar lg" style="${tierVar(rank)}">${esc(initials(p.name))}</span>
        <div class="who">
          <div class="kicker">${roles.length ? esc(roles.join(' · ')) : 'Rôle non défini'}${p.demo ? '<span class="badge">Exemple</span>' : ''}</div>
          <h1>${esc(p.name)}</h1>
          <div class="sheet-meta">${p.riotId ? `<span>${esc(p.riotId)}</span><span class="dot">•</span>` : ''}<span>Suivi depuis le ${SS.fmtDay(firstActivity(p), true)}</span></div>
        </div>
        <button class="btn" data-act="bilan" title="Copie un message prêt à coller sur Discord">⧉ Copier le bilan</button>
        <button class="btn" data-act="edit-player">Modifier</button>
        <div class="menu-wrap">
          <button class="btn btn-ghost" data-act="player-menu" aria-label="Plus d'actions">⋯</button>
          <div class="menu hidden" id="menu-player">
            <button data-act="import-review">Importer depuis Soryna Review</button>
            <hr />
            <button data-act="delete-player" class="danger">Supprimer l'élève…</button>
          </div>
        </div>
      </div>

      ${renderTiles(p, rank, prog, sessions)}

      <section class="card">
        <div class="card-head">
          <h3>Courbe de progression</h3>
          <div class="row">
            <div class="seg" id="chart-mode">
              <button data-m="rank" class="${state.chart === 'rank' ? 'active' : ''}">Rang</button>
              <button data-m="rating" class="${state.chart === 'rating' ? 'active' : ''}">Note de séance</button>
            </div>
            <button class="btn btn-sm btn-ghost" data-act="toggle-table">${state.table ? 'Masquer le tableau' : 'Voir le tableau'}</button>
            <button class="btn btn-sm" data-act="add-rank">＋ Relevé de rang</button>
          </div>
        </div>
        <div class="chart" id="chart"></div>
        <div id="chart-table"></div>
      </section>

      <div class="grid2">
        <section class="card">${renderExercises(p)}</section>
        <section class="card">${renderPool(p)}</section>
      </div>

      <section class="card">${renderErrors(p)}</section>

      <section class="card">
        <div class="card-head">
          <h3>Séances passées<span class="sub">${plural(sessions.length, 'séance')}</span></h3>
          <div class="row">
            <button class="btn btn-sm btn-ghost" data-act="import-review" title="Ajoute les reviews de cet élève faites avec Soryna Review">Importer depuis Review</button>
            <button class="btn btn-sm" data-act="add-session">＋ Séance</button>
          </div>
        </div>
        ${renderSessions(sessions)}
      </section>

      <section class="card">
        <div class="card-head"><h3>Notes du coach</h3><span class="muted small">Enregistrées automatiquement</span></div>
        <textarea class="input coach-notes" id="coach-notes" placeholder="Disponibilités, préférences, contexte, points à aborder à la prochaine séance…">${esc(p.notes || '')}</textarea>
      </section>
    </div>`;

    drawChart(p);
  }

  function renderTiles(p, rank, prog, sessions) {
    const t = SS.tierOf(rank);
    const rankTile = `<div class="tile">
      <span class="tile-label">Rang actuel</span>
      <span class="tile-value">${t ? `<span class="tdot" style="${tierVar(rank)};width:12px;height:12px"></span>` : ''}${esc(SS.formatRank(rank, { noLp: true }))}</span>
      <span class="tile-sub">${rank ? `${Number(rank.lp) || 0} LP` : 'Ajoute un relevé de rang'}${prog.points > 1 ? ` · <b class="${trendClass(prog.delta30)}">${signed(prog.delta30)} pts</b> sur 30 j` : ''}</span>
    </div>`;

    const o = p.objective;
    let objTile;
    if (o && o.tier) {
      const days = o.deadline ? SS.daysBetween(today(), o.deadline) : null;
      const left = days == null ? '' : days >= 0 ? `J-${days}` : `dépassé de ${-days} j`;
      objTile = `<div class="tile">
        <span class="tile-label">Objectif</span>
        <span class="tile-value">${esc(SS.formatRank(o, { noLp: true }))}</span>
        <div class="progress" role="progressbar" aria-valuenow="${prog.pct ?? 0}" aria-valuemin="0" aria-valuemax="100"><i style="width:${prog.pct ?? 0}%"></i></div>
        <span class="tile-sub"><b>${prog.pct ?? 0} %</b>${prog.toTarget ? ` · encore ${prog.toTarget} pts` : prog.pct === 100 ? ' · atteint' : ''}${left ? ` · ${left}` : ''}</span>
      </div>`;
    } else {
      objTile = `<div class="tile"><span class="tile-label">Objectif</span><span class="tile-value muted">Aucun</span><span class="tile-sub"><button class="btn btn-sm" data-act="edit-player">Fixer un objectif</button></span></div>`;
    }

    const last = sessions[0];
    const sesTile = `<div class="tile">
      <span class="tile-label">Séances</span>
      <span class="tile-value">${sessions.length}</span>
      <span class="tile-sub">${last ? `Dernière ${ago(last.date)}` : 'Aucune séance'}</span>
    </div>`;

    const wc = SS.weekCompletion(p, SS.weekStart());
    const exTile = `<div class="tile">
      <span class="tile-label">Exercices de la semaine</span>
      <span class="tile-value">${wc.done}<span class="muted" style="font-size:15px">/${wc.total}</span></span>
      <div class="progress"><i style="width:${wc.total ? (wc.done / wc.total) * 100 : 0}%"></i></div>
      <span class="tile-sub">${wc.total ? (wc.done === wc.total ? 'Tout est fait 👏' : `${wc.total - wc.done} à faire`) : 'Aucun exercice'}</span>
    </div>`;
    return `<div class="tiles">${rankTile}${objTile}${sesTile}${exTile}</div>`;
  }

  // ───────── Courbe ─────────
  function rankTicks(min, max) {
    const ticks = [];
    const step = max - min > 1000 ? 400 : 100;
    for (let v = Math.ceil(min / step) * step; v <= max; v += step) {
      if (v > SS.APEX_BASE) break;
      const r = SS.scoreToRank(v);
      const t = SS.tierOf(r);
      ticks.push({ v, label: t.apex ? t.short : step === 400 ? t.short : `${t.short} ${r.division}`, color: t.color });
    }
    if (max > SS.APEX_BASE + 50) {
      const apexStep = max - SS.APEX_BASE > 600 ? 200 : 100;
      for (let v = SS.APEX_BASE + apexStep; v <= max; v += apexStep) ticks.push({ v, label: `${v - SS.APEX_BASE} LP` });
    }
    return ticks;
  }

  function drawChart(p) {
    const box = $('#chart');
    const tableBox = $('#chart-table');
    if (!box) return;
    let rows;
    if (state.chart === 'rank') {
      const series = SS.rankSeries(p);
      rows = series.map((s) => ({ date: s.date, score: s.score, value: SS.formatRank(s.rank), sub: s.note, id: s.id, kind: 'rank' }));
      if (!series.length) {
        box.innerHTML = `<div class="chart-empty"><div>Pas encore de relevé de rang.<br><button class="btn btn-sm" data-act="add-rank" style="margin-top:8px">＋ Ajouter le rang actuel</button></div></div>`;
      } else {
        const target = p.objective && p.objective.tier ? SS.rankScore(p.objective) : null;
        const vals = series.map((s) => s.score).concat(target != null ? [target] : []);
        const pad = 60;
        const yMin = Math.max(0, Math.floor((Math.min(...vals) - pad) / 100) * 100);
        const yMax = Math.ceil((Math.max(...vals) + pad) / 100) * 100;
        const last = series[series.length - 1];
        drawLineChart(box, {
          points: rows,
          yMin,
          yMax,
          yTicks: rankTicks(yMin, yMax),
          ref: target != null ? { v: target, label: `Objectif · ${SS.formatRank(p.objective, { short: true, noLp: true })}` } : null,
          endLabel: SS.formatRank(last.rank, { short: true }),
          ariaLabel: `Rang de ${p.name} au fil du temps`,
        });
      }
    } else {
      const series = SS.ratingSeries(p);
      rows = series.map((s) => ({ date: s.date, score: s.score, value: `${s.score}/10`, sub: s.title, id: s.id, kind: 'session' }));
      if (!series.length) {
        box.innerHTML = `<div class="chart-empty"><div>Aucune séance notée.<br><span class="small">Donne une note sur 10 à chaque séance pour suivre la qualité de jeu.</span></div></div>`;
      } else {
        const avg = Math.round((series.reduce((s, x) => s + x.score, 0) / series.length) * 10) / 10;
        drawLineChart(box, {
          points: rows,
          yMin: 0,
          yMax: 10,
          yTicks: [0, 2, 4, 6, 8, 10].map((v) => ({ v, label: String(v) })),
          ref: series.length > 1 ? { v: avg, label: `Moyenne · ${String(avg).replace('.', ',')}` } : null,
          endLabel: `${series[series.length - 1].score}/10`,
          ariaLabel: `Notes de séance de ${p.name}`,
        });
      }
    }
    // Tableau (lecture sans survol, et pour corriger un relevé)
    if (state.table && rows.length) {
      tableBox.innerHTML = `<table class="data-table"><thead><tr><th>Date</th><th>${state.chart === 'rank' ? 'Rang' : 'Note'}</th><th>${state.chart === 'rank' ? 'Note' : 'Séance'}</th><th></th></tr></thead><tbody>${rows
        .slice()
        .reverse()
        .map((r) => `<tr><td>${SS.fmtDay(r.date, true)}</td><td class="num">${esc(r.value)}</td><td class="muted">${esc(r.sub || '')}</td><td style="text-align:right">${r.kind === 'rank' ? `<button class="icon-btn" data-act="edit-rank" data-id="${r.id}" title="Modifier">✎</button><button class="icon-btn del" data-act="del-rank" data-id="${r.id}" title="Supprimer">✕</button>` : `<button class="icon-btn" data-act="open-session" data-id="${r.id}" title="Ouvrir la séance">✎</button>`}</td></tr>`)
        .join('')}</tbody></table>`;
    } else tableBox.innerHTML = '';
  }

  // ───────── Exercices ─────────
  function renderExercises(p) {
    const list = SS.weekExercises(p, state.week);
    const isNow = state.week === SS.weekStart();
    const prevOpen = SS.weekExercises(p, SS.addDays(state.week, -7)).filter((x) => !x.done);
    const items = list
      .map((x) => {
        const t = x.tag ? tag(x.tag) : null;
        return `<div class="ex${x.done ? ' done' : ''}">
          <button class="check" data-act="toggle-ex" data-id="${x.id}" aria-label="${x.done ? 'Marquer à faire' : 'Marquer fait'}" aria-pressed="${!!x.done}">${x.done ? '✓' : ''}</button>
          <div class="ex-body">
            <div class="ex-title">${esc(x.title)}</div>
            <div class="ex-meta">${x.target ? `<span>🎯 ${esc(x.target)}</span>` : ''}${t ? `<span class="tag" style="--c:${t.color}"><i></i>${esc(t.label)}</span>` : ''}${x.detail ? `<span>${esc(x.detail)}</span>` : ''}</div>
          </div>
          <div class="ex-actions"><button class="icon-btn" data-act="edit-ex" data-id="${x.id}" title="Modifier">✎</button><button class="icon-btn del" data-act="del-ex" data-id="${x.id}" title="Supprimer">✕</button></div>
        </div>`;
      })
      .join('');
    return `<div class="card-head">
        <h3>Exercices de la semaine</h3>
        <div class="week-nav">
          <button class="icon-btn" data-act="week" data-d="-7" aria-label="Semaine précédente">‹</button>
          <span class="lbl">${isNow ? 'Cette semaine' : SS.fmtWeek(state.week)}</span>
          <button class="icon-btn" data-act="week" data-d="7" aria-label="Semaine suivante">›</button>
        </div>
      </div>
      ${isNow ? '' : `<div class="muted small" style="margin:-6px 0 10px">Semaine du ${SS.fmtWeek(state.week)} · <button class="btn btn-sm btn-ghost" data-act="week-now">Revenir à cette semaine</button></div>`}
      <div class="ex-list">${items || `<div class="empty">Aucun exercice pour cette semaine.</div>`}</div>
      <div class="card-foot">
        <button class="btn btn-sm" data-act="add-ex">＋ Exercice</button>
        ${prevOpen.length ? `<button class="btn btn-sm btn-ghost" data-act="carry-ex">↻ Reporter ${plural(prevOpen.length, 'exercice non fait', 'exercices non faits')}</button>` : ''}
      </div>`;
  }

  // ───────── Pool ─────────
  function renderPool(p) {
    const pool = p.pool || [];
    const groups = POOL_STATUS.map((s) => ({ ...s, items: pool.filter((c) => c.status === s.id) })).filter((g) => g.items.length);
    const body = groups.length
      ? `<div class="pool">${groups
          .map(
            (g) => `<div class="pool-group"><h4>${esc(g.label)}</h4><div class="pool-chips">${g.items
              .map(
                (c) => `<div class="champ${c.status === 'drop' ? ' drop' : ''}">${champIcon(c.champion)}<div><b>${esc(c.champion)}</b>${c.note ? `<small title="${esc(c.note)}">${esc(c.note)}</small>` : ''}</div><button class="icon-btn" data-act="edit-champ" data-id="${c.id}" title="Modifier">✎</button></div>`
              )
              .join('')}</div></div>`
          )
          .join('')}</div>`
      : `<div class="empty">Aucun champion dans le pool.<br>Ajoute les mains, les picks secondaires et ceux en apprentissage.</div>`;
    return `<div class="card-head"><h3>Pool de champions<span class="sub">${plural(pool.filter((c) => c.status !== 'drop').length, 'champion')}</span></h3><button class="btn btn-sm" data-act="add-champ">＋ Champion</button></div>${body}`;
  }

  // ───────── Erreurs récurrentes ─────────
  function renderErrors(p) {
    const errs = SS.recurringErrors(p);
    const sessions = (p.sessions || []).slice().sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 8).reverse();
    const totals = SS.tagTotals(p, 5);
    const maxW = Math.max(1, ...totals.map((t) => t.weight));
    if (!errs.length)
      return `<div class="card-head"><h3>Erreurs qui reviennent</h3></div><div class="empty">Aucune erreur notée pour l'instant. Ajoute les erreurs constatées dans chaque séance, ou importe les reviews de <b>Soryna Review</b> : celles qui reviennent d'une séance à l'autre s'afficheront ici.</div>`;

    const recurring = errs.filter((e) => e.recurring || e.status === 'resolved');
    const once = errs.filter((e) => !e.recurring && e.status !== 'resolved');
    const row = (e) => {
      const t = tag(e.tag);
      const g = grav(e.maxGravity);
      const marks = sessions.map((s) => `<i class="${(s.errors || []).some((x) => SS.errorKey(x) === e.key) ? 'on' : ''}" title="${SS.fmtDay(s.date)}"></i>`).join('');
      const status =
        e.status === 'resolved' ? '<span class="badge ok">Corrigée</span>' : e.status === 'improving' ? '<span class="badge ok">Absente des 3 dernières séances</span>' : e.recentHits >= 2 ? '<span class="badge warn">Encore récente</span>' : '';
      return `<div class="err ${e.status}" style="--c:${t.color}">
        <div>
          <div class="err-title">${esc(e.label || t.label)}</div>
          <div class="err-meta"><span class="tag" style="--c:${t.color}"><i></i>${esc(t.label)}</span><span>${plural(e.sessions, 'séance')} · ${plural(e.count, 'fois', 'fois')}</span><span>dernière ${ago(e.lastDate)}</span><span class="grav" style="color:var(--soft)">max. ${esc(g.label.toLowerCase())}</span>${status}</div>
        </div>
        <div class="presence" title="Présence sur les ${sessions.length} dernières séances (de la plus ancienne à la plus récente)">${marks}</div>
        <button class="btn btn-sm btn-ghost" data-act="resolve" data-key="${esc(e.key)}">${e.status === 'resolved' ? 'Réactiver' : 'Corrigée ✓'}</button>
      </div>`;
    };
    return `<div class="card-head"><h3>Erreurs qui reviennent<span class="sub">classées par gravité et fraîcheur</span></h3><button class="btn btn-sm btn-ghost" data-act="add-ex-from-err" title="Crée un exercice à partir de l'erreur principale">＋ Exercice sur l'erreur n°1</button></div>
      <div class="err-wrap">
        <div class="err-side">
          <h4>Par thème · 5 dernières séances</h4>
          <div class="bars">${
            totals.length
              ? totals.map((t) => `<div class="bar-row" title="${t.count} erreurs, poids ${t.weight}"><span class="bar-label"><i style="--c:${t.color}"></i>${esc(t.label)}</span><span class="bar"><i style="width:${(t.weight / maxW) * 100}%;background:${t.color}"></i></span><span class="bar-val">${t.count}</span></div>`).join('')
              : '<div class="muted small">Rien sur les 5 dernières séances.</div>'
          }</div>
          <p class="hint" style="margin-top:12px">Une erreur grave pèse 4 fois plus qu'une mineure.</p>
        </div>
        <div class="err-main">
          <h4>Récurrentes</h4>
          <div class="errs">${recurring.length ? recurring.map(row).join('') : '<div class="muted small">Aucune erreur vue sur deux séances ou plus. Pour qu\'une erreur soit reconnue, garde le même intitulé d\'une séance à l\'autre (les intitulés déjà utilisés sont proposés).</div>'}</div>
          ${once.length ? `<details style="margin-top:12px"><summary class="muted small" style="cursor:pointer">Vues une seule fois (${once.length})</summary><div class="errs" style="margin-top:8px">${once.map(row).join('')}</div></details>` : ''}
        </div>
      </div>`;
  }

  // ───────── Séances ─────────
  function renderSessions(sessions) {
    if (!sessions.length) return `<div class="empty">Aucune séance enregistrée.</div>`;
    const shown = state.allSessions ? sessions : sessions.slice(0, 6);
    const items = shown
      .map((s) => {
        const d = SS.parseDay(s.date);
        const errs = (s.errors || []).slice(0, 5);
        return `<div class="ses" data-act="open-session" data-id="${s.id}" tabindex="0" role="button">
          <div class="ses-date">${d.getDate()} ${SS.fmtDay(s.date).split(' ')[1]}<small>${SS.daysBetween(s.date, today()) < 31 ? ago(s.date) : d.getFullYear()}</small></div>
          <div>
            <div class="ses-title"><span class="badge accent">${esc(label(SESSION_TYPES, s.type) || 'Séance')}</span>${esc(s.title || 'Sans titre')}${s.result ? `<span class="muted small">${esc(s.result)}</span>` : ''}${s.duration ? `<span class="muted small">${s.duration} min</span>` : ''}</div>
            ${s.notes ? `<div class="ses-notes">${esc(s.notes)}</div>` : ''}
            ${errs.length ? `<div class="ses-errs">${errs.map((e) => `<span class="tag" style="--c:${tag(e.tag).color}"><i></i>${esc(e.label || tag(e.tag).label)}</span>`).join('')}${s.errors.length > 5 ? `<span class="muted small">+${s.errors.length - 5}</span>` : ''}</div>` : ''}
          </div>
          <div class="rating">${s.rating ? `${s.rating}<small>/10</small>` : ''}</div>
        </div>`;
      })
      .join('');
    const more = sessions.length > 6 ? `<div class="more"><button class="btn btn-sm btn-ghost" data-act="all-sessions">${state.allSessions ? 'Réduire' : `Voir les ${sessions.length} séances`}</button></div>` : '';
    return `<div class="sessions">${items}</div>${more}`;
  }

  function render() {
    renderRoster();
    renderSheet();
  }

  // ───────── Modales ─────────
  let modalSubmit = null;
  function openModal(html, onSubmit, size = '') {
    const m = $('#modal');
    m.innerHTML = `<form class="modal-card ${size}" autocomplete="off" novalidate>${html}</form>`;
    m.classList.remove('hidden');
    modalSubmit = onSubmit;
    const first = m.querySelector('[autofocus]') || m.querySelector('input, select, textarea');
    if (first) first.focus();
    return m.firstElementChild;
  }
  function closeModal() {
    $('#modal').classList.add('hidden');
    $('#modal').innerHTML = '';
    modalSubmit = null;
  }
  $('#modal').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!modalSubmit) return;
    const ok = await modalSubmit(new FormData(e.target), e.target);
    if (ok !== false) closeModal();
  });
  $('#modal').addEventListener('mousedown', (e) => {
    if (e.target.id === 'modal') closeModal();
  });
  $('#modal').addEventListener('click', (e) => {
    if (e.target.closest('[data-close]')) closeModal();
  });

  const actions = (del) => `<div class="modal-actions">${del ? `<button type="button" class="btn btn-ghost btn-danger" data-del>${del}</button><span class="spacer"></span>` : ''}<button type="button" class="btn btn-ghost" data-close>Annuler</button><button type="submit" class="btn btn-primary">Enregistrer</button></div>`;
  const opts = (arr, sel, empty) => (empty != null ? `<option value="">${empty}</option>` : '') + arr.map((x) => `<option value="${x.id}"${x.id === sel ? ' selected' : ''}>${esc(x.label)}</option>`).join('');
  const tierOpts = (sel, empty) => opts(TIERS, sel, empty);
  const divOpts = (sel) => DIVISIONS.map((d) => `<option${d === sel ? ' selected' : ''}>${d}</option>`).join('');
  const tagOpts = (sel, empty) => opts(TAGS, sel, empty);
  const gravOpts = (sel) => GRAVITIES.map((g) => `<option value="${g.level}"${g.level === Number(sel) ? ' selected' : ''}>${g.label}</option>`).join('');
  const str = (fd, k) => String(fd.get(k) || '').trim();

  // Division inutile pour Maître et au-dessus
  function bindTierDiv(form, tierName, divName) {
    const t = form.querySelector(`[name=${tierName}]`);
    const d = form.querySelector(`[name=${divName}]`);
    const sync = () => {
      const tier = TIERS.find((x) => x.id === t.value);
      d.disabled = !tier || !!tier.apex;
    };
    t.addEventListener('change', sync);
    sync();
  }

  function confirmModal(title, text, okLabel = 'Supprimer') {
    return new Promise((resolve) => {
      openModal(`<h3>${esc(title)}</h3><p>${text}</p><div class="modal-actions"><button type="button" class="btn btn-ghost" data-close>Annuler</button><button type="submit" class="btn btn-primary" style="background:var(--danger);border-color:var(--danger)">${esc(okLabel)}</button></div>`, () => resolve(true), 'narrow');
      const obs = new MutationObserver(() => {
        if ($('#modal').classList.contains('hidden')) {
          obs.disconnect();
          resolve(false);
        }
      });
      obs.observe($('#modal'), { attributes: true });
    });
  }

  // Élève
  function playerModal(p) {
    const isNew = !p;
    p = p || { objective: {} };
    const o = p.objective || {};
    const r = SS.currentRank(p) || {};
    const form = openModal(
      `<h3>${isNew ? 'Nouvel élève' : `Modifier ${esc(p.name)}`}</h3>
      <div class="fields f2">
        <label class="field"><span>Pseudo *</span><input class="input" name="name" value="${esc(p.name || '')}" required autofocus placeholder="Ex. Kayn0" /></label>
        <label class="field"><span>Riot ID</span><input class="input" name="riotId" value="${esc(p.riotId || '')}" placeholder="Pseudo#TAG" /></label>
        <label class="field"><span>Rôle principal</span><select name="role">${opts(ROLES, p.role, '—')}</select></label>
        <label class="field"><span>Rôle secondaire</span><select name="role2">${opts(ROLES, p.role2, '—')}</select></label>
      </div>
      ${
        isNew
          ? `<div class="form-sep">Rang actuel</div><div class="fields f3">
        <label class="field"><span>Palier</span><select name="tier">${tierOpts(r.tier, 'Non classé')}</select></label>
        <label class="field"><span>Division</span><select name="division">${divOpts(r.division || 'IV')}</select></label>
        <label class="field"><span>LP</span><input class="input" name="lp" type="number" min="0" max="3000" value="0" /></label></div>`
          : ''
      }
      <div class="form-sep">Objectif</div>
      <div class="fields f3">
        <label class="field"><span>Rang visé</span><select name="oTier">${tierOpts(o.tier, 'Aucun')}</select></label>
        <label class="field"><span>Division</span><select name="oDivision">${divOpts(o.division || 'IV')}</select></label>
        <label class="field"><span>Avant le</span><input class="input" type="date" name="deadline" value="${esc(o.deadline || '')}" /></label>
      </div>
      <label class="field"><span>Objectif de jeu (facultatif)</span><input class="input" name="oText" value="${esc(o.text || '')}" placeholder="Ex. Réduire les morts avant 15 min, jouer 2 champions maximum…" /></label>
      ${actions()}`,
      async (fd) => {
        const name = str(fd, 'name');
        if (!name) {
          toast('Le pseudo est obligatoire.');
          return false;
        }
        const np = { ...p, name, riotId: str(fd, 'riotId'), role: str(fd, 'role'), role2: str(fd, 'role2') };
        if (np.role2 === np.role) np.role2 = '';
        const oTier = str(fd, 'oTier');
        np.objective = oTier ? { tier: oTier, division: str(fd, 'oDivision') || 'IV', lp: 0, deadline: str(fd, 'deadline'), text: str(fd, 'oText') } : { text: str(fd, 'oText') };
        if (isNew) {
          Object.assign(np, { pool: [], sessions: [], exercises: [], rankHistory: [], resolvedErrors: [], notes: '' });
          const tier = str(fd, 'tier');
          if (tier) np.rankHistory.push({ id: uid(), date: today(), tier, division: str(fd, 'division') || 'IV', lp: Number(fd.get('lp')) || 0, note: 'Début du suivi', createdAt: Date.now() });
        }
        const saved = await save(np);
        state.selected = saved.id;
        render();
        toast(isNew ? `Fiche de ${saved.name} créée.` : 'Fiche mise à jour.');
      }
    );
    if (isNew) bindTierDiv(form, 'tier', 'division');
    bindTierDiv(form, 'oTier', 'oDivision');
  }

  // Relevé de rang
  function rankModal(p, entry) {
    const e = entry || { date: today(), ...(SS.currentRank(p) || { tier: 'silver', division: 'IV', lp: 0 }) };
    const form = openModal(
      `<h3>${entry ? 'Modifier le relevé' : 'Nouveau relevé de rang'}</h3>
      <div class="fields f4">
        <label class="field"><span>Palier</span><select name="tier" autofocus>${tierOpts(e.tier)}</select></label>
        <label class="field"><span>Division</span><select name="division">${divOpts(e.division || 'IV')}</select></label>
        <label class="field"><span>LP</span><input class="input" type="number" name="lp" min="0" max="3000" value="${Number(e.lp) || 0}" /></label>
        <label class="field"><span>Date</span><input class="input" type="date" name="date" value="${esc(e.date)}" /></label>
      </div>
      <label class="field"><span>Note (facultatif)</span><input class="input" name="note" value="${esc(entry ? entry.note || '' : '')}" placeholder="Ex. Promo, série de défaites, changement de main…" /></label>
      <p class="hint">Un relevé par semaine suffit pour une courbe lisible.</p>
      ${actions(entry ? 'Supprimer' : '')}`,
      async (fd) => {
        const rec = { id: entry ? entry.id : uid(), date: str(fd, 'date') || today(), tier: str(fd, 'tier'), division: str(fd, 'division') || 'IV', lp: Number(fd.get('lp')) || 0, note: str(fd, 'note'), createdAt: entry ? entry.createdAt : Date.now() };
        p.rankHistory = (p.rankHistory || []).filter((x) => x.id !== rec.id).concat(rec);
        await save(p);
        render();
      }
    );
    bindTierDiv(form, 'tier', 'division');
    const del = form.querySelector('[data-del]');
    if (del) del.addEventListener('click', () => deleteRank(p, entry.id));
  }
  async function deleteRank(p, id) {
    p.rankHistory = (p.rankHistory || []).filter((x) => x.id !== id);
    await save(p);
    closeModal();
    render();
  }

  // Séance
  function knownLabels(p) {
    const seen = new Map();
    for (const s of p.sessions || []) for (const e of s.errors || []) if (e.label) seen.set(SS.normalize(e.label), e.label);
    return [...seen.values()].sort((a, b) => a.localeCompare(b, 'fr'));
  }
  function errRow(e = {}) {
    return `<div class="err-row">
      <select name="eTag">${tagOpts(e.tag || 'wave')}</select>
      <select name="eGrav">${gravOpts(e.gravity || 2)}</select>
      <input class="input" name="eLabel" list="err-labels" value="${esc(e.label || '')}" placeholder="Intitulé court, ex. Back sans regarder la vague" />
      <input class="input" name="eTime" value="${esc(e.time || '')}" placeholder="mm:ss" title="Timing dans la game (facultatif)" />
      <button type="button" class="icon-btn del" data-rm-err title="Retirer">✕</button>
    </div>`;
  }
  function sessionModal(p, s) {
    const isNew = !s;
    s = s || { date: today(), type: 'review', duration: 60, errors: [] };
    const form = openModal(
      `<h3>${isNew ? 'Nouvelle séance' : 'Séance du ' + SS.fmtDay(s.date, true)}</h3>
      <div class="fields f3">
        <label class="field"><span>Date</span><input class="input" type="date" name="date" value="${esc(s.date)}" /></label>
        <label class="field"><span>Type</span><select name="type">${opts(SESSION_TYPES, s.type)}</select></label>
        <label class="field"><span>Durée (min)</span><input class="input" type="number" name="duration" min="0" max="600" value="${s.duration ?? ''}" /></label>
      </div>
      <div class="fields f3">
        <label class="field" style="grid-column:span 2"><span>Titre / thème</span><input class="input" name="title" value="${esc(s.title || '')}" autofocus placeholder="Ex. Review Ahri vs Syndra, préparation des drakes…" /></label>
        <label class="field"><span>Note de la séance</span><select name="rating"><option value="">—</option>${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => `<option${Number(s.rating) === n ? ' selected' : ''}>${n}</option>`).join('')}</select></label>
      </div>
      <label class="field"><span>Ce qui a été vu, points positifs, consignes</span><textarea class="input" name="notes" rows="4">${esc(s.notes || '')}</textarea></label>
      <div class="form-sep">Erreurs constatées</div>
      <div class="err-rows" id="err-rows">${(s.errors || []).map(errRow).join('')}</div>
      <datalist id="err-labels">${knownLabels(p).map((l) => `<option value="${esc(l)}"></option>`).join('')}</datalist>
      <button type="button" class="btn btn-sm" data-add-err>＋ Erreur</button>
      <p class="hint" style="margin-top:8px">Garde le même intitulé quand une erreur se répète : c'est ce qui permet de la repérer comme récurrente. Les intitulés déjà utilisés pour cet élève sont proposés.</p>
      ${actions(isNew ? '' : 'Supprimer la séance')}`,
      async (fd, f) => {
        const errors = $$('.err-row', f)
          .map((r) => ({
            id: uid(),
            tag: $('[name=eTag]', r).value,
            gravity: Number($('[name=eGrav]', r).value) || 2,
            label: $('[name=eLabel]', r).value.trim(),
            time: $('[name=eTime]', r).value.trim(),
          }))
          .filter((e) => e.label || e.time);
        const rec = {
          ...s,
          id: s.id || uid(),
          date: str(fd, 'date') || today(),
          type: str(fd, 'type'),
          duration: fd.get('duration') ? Number(fd.get('duration')) : null,
          title: str(fd, 'title'),
          rating: fd.get('rating') ? Number(fd.get('rating')) : null,
          notes: str(fd, 'notes'),
          errors,
          createdAt: s.createdAt || Date.now(),
        };
        p.sessions = (p.sessions || []).filter((x) => x.id !== rec.id).concat(rec);
        await save(p);
        render();
        toast(isNew ? 'Séance ajoutée.' : 'Séance mise à jour.');
      },
      'wide'
    );
    form.addEventListener('click', (e) => {
      if (e.target.closest('[data-add-err]')) {
        $('#err-rows', form).insertAdjacentHTML('beforeend', errRow());
        $('#err-rows .err-row:last-child [name=eLabel]', form).focus();
      }
      const rm = e.target.closest('[data-rm-err]');
      if (rm) rm.closest('.err-row').remove();
    });
    const del = form.querySelector('[data-del]');
    if (del)
      del.addEventListener('click', async () => {
        closeModal();
        if (!(await confirmModal('Supprimer la séance ?', `La séance du ${SS.fmtDay(s.date, true)} et ses ${plural((s.errors || []).length, 'erreur')} seront supprimées.`))) return;
        p.sessions = p.sessions.filter((x) => x.id !== s.id);
        await save(p);
        render();
      });
  }

  // Exercice
  function exerciseModal(p, x, preset) {
    const isNew = !x;
    x = x || { week: state.week, ...(preset || {}) };
    const form = openModal(
      `<h3>${isNew ? 'Nouvel exercice' : "Modifier l'exercice"}</h3>
      <label class="field"><span>Exercice *</span><input class="input" name="title" value="${esc(x.title || '')}" autofocus placeholder="Ex. Poser une ward avant chaque roam" /></label>
      <div class="fields f2">
        <label class="field"><span>Objectif chiffré</span><input class="input" name="target" value="${esc(x.target || '')}" placeholder="Ex. 10 games, 80 CS à 10 min…" /></label>
        <label class="field"><span>Thème</span><select name="tag">${tagOpts(x.tag, 'Aucun')}</select></label>
      </div>
      <label class="field"><span>Détail (facultatif)</span><input class="input" name="detail" value="${esc(x.detail || '')}" placeholder="Consigne, lien vers une VOD…" /></label>
      <p class="hint">Semaine du ${SS.fmtWeek(x.week)}.</p>
      ${actions()}`,
      async (fd) => {
        const title = str(fd, 'title');
        if (!title) {
          toast("Donne un nom à l'exercice.");
          return false;
        }
        const rec = { ...x, id: x.id || uid(), title, target: str(fd, 'target'), tag: str(fd, 'tag'), detail: str(fd, 'detail'), done: !!x.done };
        p.exercises = (p.exercises || []).filter((e) => e.id !== rec.id).concat(rec);
        await save(p);
        render();
      }
    );
    return form;
  }

  // Champion
  function champModal(p, c) {
    const isNew = !c;
    c = c || { status: 'main' };
    const form = openModal(
      `<h3>${isNew ? 'Ajouter un champion' : esc(c.champion)}</h3>
      <div class="fields f2">
        <label class="field"><span>Champion *</span><input class="input" name="champion" list="champ-list" value="${esc(c.champion || '')}" autofocus placeholder="Ex. Ahri" /></label>
        <label class="field"><span>Statut</span><select name="status">${opts(POOL_STATUS, c.status)}</select></label>
      </div>
      <datalist id="champ-list">${CHAMPIONS.map(([, n]) => `<option value="${esc(n)}"></option>`).join('')}</datalist>
      <label class="field"><span>Note (facultatif)</span><input class="input" name="note" value="${esc(c.note || '')}" placeholder="Ex. Pick blind, contre les assassins…" /></label>
      ${actions(isNew ? '' : 'Retirer du pool')}`,
      async (fd) => {
        let name = str(fd, 'champion');
        if (!name) {
          toast('Choisis un champion.');
          return false;
        }
        const known = CHAMPIONS.find(([, n]) => SS.normalize(n) === SS.normalize(name));
        if (known) name = known[1];
        const dup = (p.pool || []).find((x) => x.id !== c.id && SS.normalize(x.champion) === SS.normalize(name));
        if (dup) {
          toast(`${name} est déjà dans le pool.`);
          return false;
        }
        const rec = { ...c, id: c.id || uid(), champion: name, status: str(fd, 'status'), note: str(fd, 'note') };
        p.pool = (p.pool || []).filter((x) => x.id !== rec.id).concat(rec);
        await save(p);
        render();
      }
    );
    const del = form.querySelector('[data-del]');
    if (del)
      del.addEventListener('click', async () => {
        p.pool = p.pool.filter((x) => x.id !== c.id);
        await save(p);
        closeModal();
        render();
      });
  }

  // ───────── Actions ─────────
  async function importReview(p) {
    const res = await api.importReview(p.id);
    if (!res.ok) return toast(res.error);
    if (!res.added) return toast(`Aucune nouvelle review trouvée pour « ${p.name} » (${plural(res.total, 'fiche')} dans Soryna Review). Le nom de l'élève doit être le même dans les deux applis.`);
    const i = state.players.findIndex((x) => x.id === res.player.id);
    state.players[i] = res.player;
    render();
    toast(`${plural(res.added, 'review importée', 'reviews importées')} depuis Soryna Review.`);
  }

  async function handleAction(act, el) {
    const p = current();
    const id = el.dataset.id;
    switch (act) {
      case 'new':
        return playerModal(null);
      case 'demo': {
        const ids = await api.loadDemo();
        state.players = await api.listPlayers();
        state.selected = ids[0];
        render();
        return toast('Deux élèves fictifs ajoutés. Tu peux les supprimer quand tu veux.');
      }
      case 'export': {
        const r = await api.exportBackup();
        if (r.ok) toast('Sauvegarde exportée.');
        return;
      }
      case 'import': {
        const r = await api.importBackup();
        if (r.error) return toast(r.error);
        if (r.ok) {
          state.players = await api.listPlayers();
          render();
          toast(`${plural(r.imported, 'fiche importée', 'fiches importées')}.`);
        }
        return;
      }
      case 'folder':
        return api.openDataFolder();
      case 'player-menu':
        return $('#menu-player').classList.toggle('hidden');
    }
    if (!p) return;
    switch (act) {
      case 'edit-player':
        return playerModal(p);
      case 'delete-player': {
        if (!(await confirmModal(`Supprimer ${p.name} ?`, `La fiche, ses ${plural((p.sessions || []).length, 'séance')} et tous ses relevés seront supprimés. Exporte une sauvegarde avant si tu veux les garder.`))) return;
        await api.deletePlayer(p.id);
        state.players = state.players.filter((x) => x.id !== p.id);
        state.selected = state.players[0] ? state.players[0].id : null;
        render();
        return toast('Élève supprimé.');
      }
      case 'bilan':
        await api.copy(SS.buildBilan(p, SS.weekStart()));
        return toast('Bilan copié : colle-le sur Discord.');
      case 'import-review':
        return importReview(p);
      case 'add-rank':
        return rankModal(p, null);
      case 'edit-rank':
        return rankModal(p, p.rankHistory.find((r) => r.id === id));
      case 'del-rank':
        return deleteRank(p, id);
      case 'toggle-table':
        state.table = !state.table;
        return renderSheet();
      case 'add-session':
        return sessionModal(p, null);
      case 'open-session':
        return sessionModal(p, p.sessions.find((s) => s.id === id));
      case 'all-sessions':
        state.allSessions = !state.allSessions;
        return renderSheet();
      case 'week':
        state.week = SS.addDays(state.week, Number(el.dataset.d));
        return renderSheet();
      case 'week-now':
        state.week = SS.weekStart();
        return renderSheet();
      case 'add-ex':
        return exerciseModal(p, null);
      case 'edit-ex':
        return exerciseModal(p, p.exercises.find((x) => x.id === id));
      case 'del-ex':
        p.exercises = p.exercises.filter((x) => x.id !== id);
        await save(p);
        return render();
      case 'toggle-ex': {
        const x = p.exercises.find((e) => e.id === id);
        x.done = !x.done;
        x.doneAt = x.done ? Date.now() : null;
        await save(p);
        return render();
      }
      case 'carry-ex': {
        const prev = SS.weekExercises(p, SS.addDays(state.week, -7)).filter((x) => !x.done);
        const here = new Set(SS.weekExercises(p, state.week).map((x) => SS.normalize(x.title)));
        const add = prev.filter((x) => !here.has(SS.normalize(x.title))).map((x) => ({ ...x, id: uid(), week: state.week, done: false, doneAt: null }));
        p.exercises = p.exercises.concat(add);
        await save(p);
        render();
        return toast(add.length ? `${plural(add.length, 'exercice reporté', 'exercices reportés')}.` : 'Ces exercices sont déjà dans la semaine.');
      }
      case 'add-ex-from-err': {
        const top = SS.recurringErrors(p).find((e) => e.status === 'active');
        if (!top) return toast('Aucune erreur active.');
        return exerciseModal(p, null, { tag: top.tag, title: `Corriger : ${top.label || tag(top.tag).label}`, target: '5 games' });
      }
      case 'resolve': {
        const key = el.dataset.key;
        const set = new Set(p.resolvedErrors || []);
        if (set.has(key)) set.delete(key);
        else set.add(key);
        p.resolvedErrors = [...set];
        await save(p);
        return renderSheet();
      }
      case 'add-champ':
        return champModal(p, null);
      case 'edit-champ':
        return champModal(p, p.pool.find((c) => c.id === id));
    }
  }

  // Délégation des clics
  document.addEventListener('click', (e) => {
    const item = e.target.closest('.pl-item');
    if (item) {
      state.selected = item.dataset.id;
      state.week = SS.weekStart();
      state.allSessions = false;
      $('#main').scrollTop = 0;
      return render();
    }
    const menuBtn = e.target.closest('#btn-data');
    if (menuBtn) return $('#menu-data').classList.toggle('hidden');
    // Ferme les menus ouverts au clic ailleurs
    $$('.menu').forEach((m) => {
      if (!m.parentElement.contains(e.target) || e.target.closest('.menu button')) m.classList.add('hidden');
    });
    const a = e.target.closest('[data-act]');
    if (a && !a.closest('#modal')) handleAction(a.dataset.act, a);
    const mode = e.target.closest('#chart-mode button');
    if (mode) {
      state.chart = mode.dataset.m;
      renderSheet();
    }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !$('#modal').classList.contains('hidden')) closeModal();
    if (e.key === 'Enter' && e.target.classList.contains('ses')) handleAction('open-session', e.target);
  });
  $('#btn-new').addEventListener('click', () => playerModal(null));
  $('#search').addEventListener('input', (e) => {
    state.search = e.target.value;
    renderRoster();
  });
  $('#sort').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    state.sort = b.dataset.s;
    $$('#sort button').forEach((x) => x.classList.toggle('active', x === b));
    api.setSettings({ sort: state.sort });
    renderRoster();
  });

  // Notes du coach : enregistrement automatique
  let notesTimer;
  document.addEventListener('input', (e) => {
    if (e.target.id !== 'coach-notes') return;
    const p = current();
    clearTimeout(notesTimer);
    const val = e.target.value;
    notesTimer = setTimeout(() => {
      p.notes = val;
      save(p);
    }, 500);
  });

  // La courbe suit la largeur de la fenêtre
  let rsTimer;
  new ResizeObserver(() => {
    clearTimeout(rsTimer);
    rsTimer = setTimeout(() => current() && drawChart(current()), 80);
  }).observe($('#main'));

  // ───────── Démarrage ─────────
  (async function init() {
    const [info, settings, players] = await Promise.all([api.info(), api.getSettings(), api.listPlayers()]);
    $('#app-version').textContent = `v${info.version}`;
    state.players = players;
    state.sort = settings.sort || 'activity';
    $$('#sort button').forEach((x) => x.classList.toggle('active', x.dataset.s === state.sort));
    state.selected = settings.lastPlayer && players.some((p) => p.id === settings.lastPlayer) ? settings.lastPlayer : null;
    if (!state.selected && players.length) state.selected = [...players].sort((a, b) => (lastActivity(a) < lastActivity(b) ? 1 : -1))[0].id;
    render();
    // mémorise le dernier élève ouvert
    let last = state.selected;
    setInterval(() => {
      if (state.selected !== last) {
        last = state.selected;
        api.setSettings({ lastPlayer: last });
      }
    }, 1500);
  })();
})();
