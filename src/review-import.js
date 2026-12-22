// Import des fiches de Soryna Review : chaque review d'un élève devient une
// séance, et ses notes deviennent des erreurs (même thème, même gravité).
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { normalize, isoDay } = require('./shared/stats');
const { TAGS } = require('./shared/constants');

function reviewDataPath(appDataDir) {
  return path.join(appDataDir, 'Soryna Review', 'soryna-data.json');
}

function readReviewFiches(file) {
  if (!fs.existsSync(file)) return { found: false, fiches: [] };
  const json = JSON.parse(fs.readFileSync(file, 'utf8'));
  return { found: true, fiches: Array.isArray(json.fiches) ? json.fiches : [] };
}

const fmt = (sec) => {
  const s = Math.max(0, Math.floor(sec || 0));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
};

/** Le rôle tenu par l'élève dans une fiche d'équipe, ou null. */
function roleInTeam(fiche, names) {
  const roster = (fiche.team && fiche.team.roster) || {};
  for (const [role, name] of Object.entries(roster)) if (names.has(normalize(name))) return role;
  return null;
}

/** Fiches terminées qui concernent ce joueur et ne sont pas encore importées. */
function sessionsFor(player, fiches) {
  const names = new Set([player.name, player.riotId, ...(player.aliases || [])].filter(Boolean).map(normalize));
  const done = new Set((player.sessions || []).map((s) => s.reviewId).filter(Boolean));
  const out = [];
  for (const f of fiches) {
    if (!f || f.status === 'en_cours' || done.has(f.id)) continue;
    let notes = null;
    if (f.mode === 'team') {
      const role = roleInTeam(f, names);
      if (!role) continue;
      notes = (f.notes || []).filter((n) => !n.player || n.player === role);
    } else if (names.has(normalize(f.student))) {
      notes = f.notes || [];
    } else continue;

    const info = f.gameInfo || {};
    const title = ['Review', info.champion, f.context].filter(Boolean).join(' · ');
    const result = info.result === 'Win' ? 'Victoire' : info.result === 'Lose' ? 'Défaite' : '';
    const summary = Array.isArray(f.summary) ? f.summary.map((p, i) => `${i + 1}. ${p}`).join('\n') : '';
    out.push({
      id: crypto.randomUUID(),
      reviewId: f.id,
      date: isoDay(new Date(f.createdAt || Date.now())),
      type: 'review',
      title,
      duration: f.duration ? Math.round(f.duration / 60) : null,
      champion: info.champion || '',
      result,
      rating: null,
      notes: summary,
      errors: notes
        .filter((n) => TAGS.some((t) => t.id === n.tag))
        .map((n) => ({
          id: crypto.randomUUID(),
          tag: n.tag,
          gravity: [1, 2, 3].includes(n.gravity) ? n.gravity : 2,
          label: String(n.comment || '').trim().slice(0, 120) || (TAGS.find((t) => t.id === n.tag) || {}).label,
          time: fmt(n.gameTime),
        })),
      createdAt: Date.now(),
    });
  }
  return out.sort((a, b) => (a.date < b.date ? -1 : 1));
}

module.exports = { reviewDataPath, readReviewFiches, sessionsFor };
