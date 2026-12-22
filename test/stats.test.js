// Tests des calculs du suivi : node test/stats.test.js
const assert = require('assert');
const S = require('../src/shared/stats');
const { sessionsFor } = require('../src/review-import');

let n = 0;
const t = (name, fn) => {
  fn();
  n++;
  console.log('✓', name);
};

t('score de rang', () => {
  assert.strictEqual(S.rankScore({ tier: 'iron', division: 'IV', lp: 0 }), 0);
  assert.strictEqual(S.rankScore({ tier: 'gold', division: 'II', lp: 50 }), 3 * 400 + 200 + 50);
  assert.strictEqual(S.rankScore({ tier: 'master', lp: 120 }), 2920);
  assert.strictEqual(S.rankScore({ tier: 'challenger', division: 'I', lp: 900 }), 3700);
  assert.strictEqual(S.rankScore(null), null);
  assert.deepStrictEqual(S.scoreToRank(S.rankScore({ tier: 'emerald', division: 'III', lp: 30 })), { tier: 'emerald', division: 'III', lp: 30 });
});

t('format du rang', () => {
  assert.strictEqual(S.formatRank({ tier: 'emerald', division: 'II', lp: 62 }), 'Émeraude II · 62 LP');
  assert.strictEqual(S.formatRank({ tier: 'master', lp: 40 }, { noLp: true }), 'Maître');
  assert.strictEqual(S.formatRank(null), 'Non classé');
});

t('semaines', () => {
  assert.strictEqual(S.weekStart('2026-12-22'), '2026-12-21'); // mardi → lundi
  assert.strictEqual(S.weekStart('2026-12-27'), '2026-12-21'); // dimanche → lundi
  assert.strictEqual(S.weekStart('2026-12-21'), '2026-12-21');
  assert.strictEqual(S.addDays('2026-12-28', 7), '2027-01-04');
  assert.strictEqual(S.fmtWeek('2026-12-28'), '28 déc. – 3 janv.');
});

const player = {
  name: 'Kayn0',
  objective: { tier: 'diamond', division: 'IV', lp: 0 },
  rankHistory: [
    { date: '2026-10-01', tier: 'platinum', division: 'II', lp: 40 },
    { date: '2026-11-20', tier: 'emerald', division: 'III', lp: 0 },
    { date: '2026-12-20', tier: 'emerald', division: 'II', lp: 50 },
  ],
  sessions: [
    { date: '2026-10-02', errors: [{ tag: 'wave', gravity: 3, label: 'Back sans regarder la vague' }] },
    { date: '2026-10-20', errors: [{ tag: 'wave', gravity: 2, label: 'back sans regarder  la VAGUE !' }, { tag: 'vision', gravity: 2, label: 'Face-check' }] },
    { date: '2026-11-10', errors: [{ tag: 'vision', gravity: 3, label: 'Face-check' }] },
    { date: '2026-11-30', errors: [{ tag: 'vision', gravity: 1, label: 'Face-check' }] },
    { date: '2026-12-15', errors: [{ tag: 'objectifs', gravity: 2, label: 'En retard au drake' }] },
  ],
  exercises: [
    { week: '2026-12-21', title: 'A', done: true },
    { week: '2026-12-21', title: 'B', done: false },
    { week: '2026-12-14', title: 'C', done: false },
  ],
};

t('progression vers l\'objectif', () => {
  const p = S.progress(player, '2026-12-22');
  const start = S.rankScore({ tier: 'platinum', division: 'II', lp: 40 });
  const cur = S.rankScore({ tier: 'emerald', division: 'II', lp: 50 });
  const target = S.rankScore({ tier: 'diamond', division: 'IV', lp: 0 });
  assert.strictEqual(p.delta, cur - start);
  assert.strictEqual(p.delta30, cur - S.rankScore({ tier: 'emerald', division: 'III', lp: 0 }));
  assert.strictEqual(p.toTarget, target - cur);
  assert.strictEqual(p.pct, Math.round(((cur - start) / (target - start)) * 100));
});

t('erreurs récurrentes', () => {
  const list = S.recurringErrors(player);
  const wave = list.find((e) => e.tag === 'wave');
  const vision = list.find((e) => e.tag === 'vision');
  assert.strictEqual(wave.sessions, 2, 'les intitulés proches sont regroupés');
  assert.strictEqual(wave.status, 'improving', 'absente des 3 dernières séances');
  assert.strictEqual(vision.sessions, 3);
  assert.strictEqual(vision.status, 'active');
  assert.strictEqual(list[0].key, vision.key, 'la plus fraîche et la plus lourde en premier');
  const resolved = S.recurringErrors({ ...player, resolvedErrors: [vision.key] });
  assert.strictEqual(resolved.find((e) => e.tag === 'vision').status, 'resolved');
  assert.strictEqual(resolved[resolved.length - 1].status, 'resolved', 'les corrigées en dernier');
});

t('exercices de la semaine', () => {
  assert.deepStrictEqual(S.weekCompletion(player, '2026-12-21'), { done: 1, total: 2 });
});

t('bilan Discord', () => {
  const txt = S.buildBilan(player, '2026-12-21');
  assert.ok(txt.includes('**Soryna Suivi — Kayn0**'));
  assert.ok(txt.includes('✅ A') && txt.includes('⬜ B'));
  assert.ok(txt.includes('Vision — Face-check'));
});

t('import Soryna Review', () => {
  const fiches = [
    { id: 'r1', mode: 'solo', student: 'kayn0', status: 'terminee', createdAt: Date.parse('2026-12-01T20:00:00'), duration: 1834, gameInfo: { champion: 'Ahri', result: 'Lose' }, summary: ['p1', 'p2', 'p3'], notes: [{ tag: 'wave', gravity: 3, gameTime: 185, comment: 'back sans vague' }, { tag: 'vision', gravity: 1, gameTime: 400, comment: '' }] },
    { id: 'r2', mode: 'solo', student: 'Autre', status: 'terminee', notes: [] },
    { id: 'r3', mode: 'team', team: { roster: { mid: 'Kayn0', top: 'X' } }, status: 'terminee', createdAt: Date.parse('2026-12-02T20:00:00'), notes: [{ tag: 'macro', gravity: 2, player: 'mid', gameTime: 60 }, { tag: 'trade', gravity: 2, player: 'top', gameTime: 70 }, { tag: 'teamfight', gravity: 2, player: null, gameTime: 80 }] },
    { id: 'r4', mode: 'solo', student: 'Kayn0', status: 'en_cours', notes: [] },
  ];
  const out = sessionsFor({ name: 'Kayn0', sessions: [{ reviewId: 'r9' }] }, fiches);
  assert.strictEqual(out.length, 2);
  assert.strictEqual(out[0].reviewId, 'r1');
  assert.strictEqual(out[0].result, 'Défaite');
  assert.strictEqual(out[0].duration, 31);
  assert.strictEqual(out[0].errors[0].time, '03:05');
  assert.strictEqual(out[0].errors[1].label, 'Vision', 'sans commentaire : le thème sert d\'intitulé');
  assert.deepStrictEqual(out[1].errors.map((e) => e.tag), ['macro', 'teamfight'], 'notes du mid et de toute l\'équipe');
  assert.strictEqual(sessionsFor({ name: 'Kayn0', sessions: out }, fiches).length, 0, 'pas de doublon');
});

console.log(`\n${n} tests OK`);
