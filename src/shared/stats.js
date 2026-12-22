// Calculs du suivi : rang en points, courbe, erreurs récurrentes, semaine, bilan.
// Fonctions pures, utilisées par l'interface et par les tests.
(function (root) {
  const C = typeof module !== 'undefined' && module.exports ? require('./constants') : root.SC;
  const { TAGS, GRAVITIES, TIERS, DIVISIONS, ROLES, POOL_STATUS, SESSION_TYPES } = C;

  const tierIndex = (id) => TIERS.findIndex((t) => t.id === id);
  const APEX_BASE = TIERS.findIndex((t) => t.apex) * 400; // 2800 : Maître 0 LP

  // ───────── Rang ─────────
  /** Rang → score continu : 400 points par palier, 100 par division, + LP. */
  function rankScore(rank) {
    if (!rank || !rank.tier) return null;
    const i = tierIndex(rank.tier);
    if (i < 0) return null;
    const lp = Math.max(0, Number(rank.lp) || 0);
    if (TIERS[i].apex) return APEX_BASE + lp;
    const d = Math.max(0, DIVISIONS.indexOf(rank.division || 'IV'));
    return i * 400 + d * 100 + Math.min(lp, 100);
  }

  /** Score → rang le plus proche (pour les objectifs et les axes). */
  function scoreToRank(score) {
    if (score == null) return null;
    if (score >= APEX_BASE) return { tier: 'master', division: null, lp: Math.round(score - APEX_BASE) };
    const i = Math.max(0, Math.floor(score / 400));
    const rest = score - i * 400;
    const d = Math.min(3, Math.floor(rest / 100));
    return { tier: TIERS[i].id, division: DIVISIONS[d], lp: Math.round(rest - d * 100) };
  }

  function tierOf(rank) {
    return (rank && TIERS[tierIndex(rank.tier)]) || null;
  }

  function formatRank(rank, opts = {}) {
    const t = tierOf(rank);
    if (!t) return 'Non classé';
    const name = opts.short ? t.short : t.label;
    const base = t.apex ? name : `${name} ${rank.division || 'IV'}`;
    if (opts.noLp || rank.lp == null || rank.lp === '') return base;
    return `${base} · ${Number(rank.lp) || 0} LP`;
  }

  // ───────── Dates ─────────
  const pad = (n) => String(n).padStart(2, '0');
  function isoDay(d = new Date()) {
    const x = d instanceof Date ? d : new Date(d);
    return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`;
  }
  function parseDay(s) {
    const [y, m, d] = String(s).split('-').map(Number);
    return new Date(y, (m || 1) - 1, d || 1);
  }
  function addDays(day, n) {
    const d = parseDay(day);
    d.setDate(d.getDate() + n);
    return isoDay(d);
  }
  /** Lundi de la semaine du jour donné. */
  function weekStart(day = isoDay()) {
    const d = parseDay(day);
    const dow = (d.getDay() + 6) % 7; // lundi = 0
    d.setDate(d.getDate() - dow);
    return isoDay(d);
  }
  function daysBetween(a, b) {
    return Math.round((parseDay(b) - parseDay(a)) / 86400000);
  }
  const MONTHS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
  function fmtDay(day, withYear) {
    const d = parseDay(day);
    return `${d.getDate()} ${MONTHS[d.getMonth()]}${withYear ? ' ' + d.getFullYear() : ''}`;
  }
  function fmtWeek(week) {
    const end = addDays(week, 6);
    const a = parseDay(week);
    const b = parseDay(end);
    if (a.getMonth() === b.getMonth()) return `${a.getDate()} – ${b.getDate()} ${MONTHS[b.getMonth()]}`;
    return `${fmtDay(week)} – ${fmtDay(end)}`;
  }

  // ───────── Progression ─────────
  const byDate = (a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : (a.createdAt || 0) - (b.createdAt || 0));

  function rankSeries(player) {
    return (player.rankHistory || [])
      .filter((r) => rankScore(r) != null)
      .slice()
      .sort(byDate)
      .map((r) => ({ id: r.id, date: r.date, score: rankScore(r), rank: r, note: r.note || '' }));
  }

  function currentRank(player) {
    const s = rankSeries(player);
    return s.length ? s[s.length - 1].rank : null;
  }

  /** Progression : départ, actuel, gain sur 30 jours, avancement vers l'objectif. */
  function progress(player, today = isoDay()) {
    const s = rankSeries(player);
    if (!s.length) return { points: 0 };
    const first = s[0];
    const last = s[s.length - 1];
    const cut = addDays(today, -30);
    let ref = s[0];
    for (const p of s) if (p.date <= cut) ref = p;
    const target = player.objective && rankScore(player.objective);
    let pct = null;
    if (target != null) {
      if (target <= first.score) pct = last.score >= target ? 100 : 0;
      else pct = Math.max(0, Math.min(100, Math.round(((last.score - first.score) / (target - first.score)) * 100)));
    }
    return {
      points: s.length,
      start: first,
      current: last,
      delta: last.score - first.score,
      delta30: last.score - ref.score,
      peak: s.reduce((m, p) => (p.score > m.score ? p : m), s[0]),
      target,
      toTarget: target != null ? Math.max(0, target - last.score) : null,
      pct,
    };
  }

  /** Notes de séance (1–10) dans l'ordre chronologique. */
  function ratingSeries(player) {
    return (player.sessions || [])
      .filter((s) => Number(s.rating) > 0)
      .slice()
      .sort(byDate)
      .map((s) => ({ id: s.id, date: s.date, score: Number(s.rating), title: s.title || '' }));
  }

  // ───────── Erreurs récurrentes ─────────
  function normalize(str) {
    return String(str || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, ' ')
      .trim();
  }
  const errorKey = (e) => `${e.tag}|${normalize(e.label)}`;
  const gravityWeight = (g) => (GRAVITIES.find((x) => x.level === Number(g)) || GRAVITIES[1]).weight;

  /**
   * Regroupe les erreurs de toutes les séances (même thème + même intitulé).
   * Le poids tient compte de la gravité et de la fraîcheur : une erreur vue
   * à la dernière séance compte plus qu'une erreur d'il y a dix séances.
   */
  function recurringErrors(player) {
    const sessions = (player.sessions || []).slice().sort(byDate).reverse(); // récente d'abord
    const resolved = new Set(player.resolvedErrors || []);
    const map = new Map();
    sessions.forEach((s, i) => {
      const decay = Math.pow(0.8, i);
      const seen = new Set();
      for (const e of s.errors || []) {
        if (!e || !e.tag) continue;
        const key = errorKey(e);
        let g = map.get(key);
        if (!g) {
          g = { key, tag: e.tag, label: String(e.label || '').trim(), count: 0, sessions: 0, weight: 0, maxGravity: 0, lastIndex: i, lastDate: s.date, firstDate: s.date, recentHits: 0, dates: [] };
          map.set(key, g);
        }
        g.count++;
        g.weight += gravityWeight(e.gravity) * decay;
        g.maxGravity = Math.max(g.maxGravity, Number(e.gravity) || 2);
        g.firstDate = s.date;
        if (!seen.has(key)) {
          seen.add(key);
          g.sessions++;
          g.dates.push(s.date);
          if (i < 3) g.recentHits++;
        }
      }
    });
    const list = [...map.values()].map((g) => {
      let status = 'active';
      if (resolved.has(g.key)) status = 'resolved';
      else if (g.lastIndex >= 3) status = 'improving'; // absente des 3 dernières séances
      return { ...g, status, recurring: g.sessions >= 2 };
    });
    const rankStatus = { active: 0, improving: 1, resolved: 2 };
    return list.sort((a, b) => rankStatus[a.status] - rankStatus[b.status] || b.weight - a.weight || b.count - a.count);
  }

  /** Répartition des erreurs par thème, sur les N dernières séances (toutes si N absent). */
  function tagTotals(player, lastN) {
    let sessions = (player.sessions || []).slice().sort(byDate).reverse();
    if (lastN) sessions = sessions.slice(0, lastN);
    const totals = TAGS.map((t) => ({ tag: t.id, label: t.label, color: t.color, count: 0, weight: 0 }));
    for (const s of sessions)
      for (const e of s.errors || []) {
        const t = totals.find((x) => x.tag === e.tag);
        if (t) {
          t.count++;
          t.weight += gravityWeight(e.gravity);
        }
      }
    return totals.filter((t) => t.count).sort((a, b) => b.weight - a.weight);
  }

  // ───────── Exercices ─────────
  function weekExercises(player, week) {
    return (player.exercises || []).filter((x) => x.week === week);
  }
  function weekCompletion(player, week) {
    const list = weekExercises(player, week);
    return { done: list.filter((x) => x.done).length, total: list.length };
  }

  // ───────── Bilan à envoyer ─────────
  const labelOf = (arr, id) => (arr.find((x) => x.id === id) || {}).label || '';

  function buildBilan(player, week = weekStart()) {
    const L = [];
    const rank = currentRank(player);
    L.push(`**Soryna Suivi — ${player.name}**`);
    const roles = [player.role, player.role2].filter(Boolean).map((r) => labelOf(ROLES, r));
    L.push([formatRank(rank), roles.join(' / ')].filter(Boolean).join(' · '));
    const p = progress(player);
    if (p.points > 1) L.push(`Progression : ${p.delta >= 0 ? '+' : ''}${p.delta} pts depuis le ${fmtDay(p.start.date)} (${formatRank(p.start.rank, { noLp: true })} → ${formatRank(p.current.rank, { noLp: true })})`);
    if (player.objective && player.objective.tier) {
      let o = `🎯 Objectif : ${formatRank(player.objective, { noLp: true })}`;
      if (player.objective.deadline) o += ` avant le ${fmtDay(player.objective.deadline, true)}`;
      if (p.pct != null) o += ` — ${p.pct} %`;
      L.push(o);
    }
    if (player.objective && player.objective.text) L.push(`> ${player.objective.text}`);

    const ex = weekExercises(player, week);
    if (ex.length) {
      L.push('', `**Exercices de la semaine (${fmtWeek(week)}) :**`);
      for (const x of ex) L.push(`${x.done ? '✅' : '⬜'} ${x.title}${x.target ? ` — ${x.target}` : ''}`);
    }
    const errs = recurringErrors(player).filter((e) => e.status === 'active' && e.recurring).slice(0, 3);
    if (errs.length) {
      L.push('', '**Erreurs qui reviennent :**');
      errs.forEach((e, i) => L.push(`**${i + 1}.** ${labelOf(TAGS, e.tag)} — ${e.label || 'sans intitulé'} (${e.sessions} séances, dernière le ${fmtDay(e.lastDate)})`));
    }
    const pool = (player.pool || []).filter((c) => c.status !== 'drop');
    if (pool.length) L.push('', `Pool : ${pool.map((c) => c.champion + (c.status === 'learning' ? ' (en apprentissage)' : '')).join(', ')}`);
    return L.join('\n');
  }

  const S = {
    rankScore, scoreToRank, tierOf, formatRank, APEX_BASE,
    isoDay, parseDay, addDays, weekStart, daysBetween, fmtDay, fmtWeek,
    rankSeries, currentRank, progress, ratingSeries,
    normalize, errorKey, recurringErrors, tagTotals,
    weekExercises, weekCompletion, buildBilan, labelOf,
    POOL_STATUS, SESSION_TYPES,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = S;
  else root.SS = S;
})(this);
