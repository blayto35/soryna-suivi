// Élèves d'exemple (fictifs), pour découvrir l'application sans saisir de données.
const crypto = require('crypto');
const { isoDay, addDays, weekStart } = require('./shared/stats');

const id = () => crypto.randomUUID();

function makePlayer(today, spec) {
  const week = weekStart(today);
  const p = {
    id: id(),
    name: spec.name,
    riotId: spec.riotId,
    role: spec.role,
    role2: spec.role2 || '',
    objective: spec.objective,
    pool: spec.pool.map(([champion, status, note]) => ({ id: id(), champion, status, note: note || '' })),
    rankHistory: spec.ranks.map(([days, tier, division, lp, note]) => ({ id: id(), date: addDays(today, -days), tier, division, lp, note: note || '' })),
    sessions: spec.sessions.map(([days, type, title, rating, notes, errors]) => ({
      id: id(),
      date: addDays(today, -days),
      type,
      title,
      duration: 60,
      rating,
      notes,
      errors: errors.map(([tag, gravity, label]) => ({ id: id(), tag, gravity, label })),
      createdAt: Date.now(),
    })),
    exercises: [
      ...spec.lastWeek.map(([title, target, tag, done]) => ({ id: id(), week: addDays(week, -7), title, target, tag, done, detail: '' })),
      ...spec.thisWeek.map(([title, target, tag, done]) => ({ id: id(), week, title, target, tag, done, detail: '' })),
    ],
    resolvedErrors: [],
    notes: spec.notes || '',
    createdAt: Date.now(),
    demo: true,
  };
  return p;
}

function demoPlayers(today = isoDay()) {
  return [
    makePlayer(today, {
      name: 'Kayn0',
      riotId: 'Kayn0#EUW',
      role: 'mid',
      role2: 'jungle',
      objective: { tier: 'diamond', division: 'IV', lp: 0, deadline: addDays(today, 40), text: 'Passer Diamant avant la fin de la saison en jouant 2 champions maximum.' },
      pool: [['Ahri', 'main'], ['Orianna', 'main'], ['Taliyah', 'learning', 'Roams lvl 3'], ['Yasuo', 'drop', 'Trop de variance']],
      ranks: [
        [70, 'platinum', 'II', 40, 'Début du coaching'], [63, 'platinum', 'I', 10], [56, 'platinum', 'II', 75], [49, 'platinum', 'I', 55],
        [42, 'emerald', 'IV', 20, 'Promo Émeraude'], [35, 'emerald', 'IV', 80], [28, 'emerald', 'III', 30], [21, 'emerald', 'IV', 90, 'Série de défaites'],
        [14, 'emerald', 'III', 45], [7, 'emerald', 'II', 15], [0, 'emerald', 'II', 62],
      ],
      sessions: [
        [66, 'bilan', 'Bilan de départ', 5, "Bonne mécanique, mais le jeu sans vision et les backs au mauvais moment coûtent beaucoup de games.", [['wave', 3, 'Back sans regarder la vague'], ['vision', 2, 'Pas de ward avant de roam']]],
        [52, 'review', 'Review Ahri vs Syndra', 6, 'Roams trop tôt, lane perdue à chaque fois.', [['wave', 2, 'Back sans regarder la vague'], ['macro', 2, 'Roam sans prio'], ['vision', 2, 'Pas de ward avant de roam']]],
        [38, 'live', 'Coaching live : 2 games', 7, 'Les backs sont mieux timés. Encore des face-check.', [['vision', 3, 'Face-check en river'], ['wave', 1, 'Back sans regarder la vague']]],
        [24, 'review', 'Review Orianna', 6, "Tilt après le first blood, jeu trop passif ensuite.", [['mental', 2, 'Se démobilise après une mort'], ['vision', 3, 'Face-check en river'], ['objectifs', 2, 'Arrive en retard au drake']]],
        [10, 'theorie', 'Timers et prio avant drake', 8, 'Cours sur la préparation des objectifs, à appliquer dès cette semaine.', [['objectifs', 2, 'Arrive en retard au drake']]],
        [3, 'review', 'Review Ahri vs Azir', 8, 'Gros progrès sur la vague. Le drake reste à préparer plus tôt.', [['objectifs', 2, 'Arrive en retard au drake'], ['teamfight', 1, 'Ulti utilisé pour engager seul']]],
      ],
      lastWeek: [['Wards avant chaque roam', '10 games', 'vision', true], ['Revoir 2 VOD de pro mid', 'Faker, Caps', 'macro', true], ['CS à 10 min', '80+ sur 5 games', 'wave', false]],
      thisWeek: [['Push puis reset 60 s avant le drake', '5 games', 'objectifs', true], ['CS à 10 min', '80+ sur 5 games', 'wave', false], ['Mute all après une mort', 'toutes les games', 'mental', false]],
      notes: 'Dispo le mardi et le jeudi soir. Préfère les retours écrits sur Discord.',
    }),
    makePlayer(today, {
      name: 'Lyra',
      riotId: 'Lyra#SUP',
      role: 'support',
      objective: { tier: 'platinum', division: 'IV', lp: 0, deadline: addDays(today, 60), text: 'Platine en jouant des supports engage.' },
      pool: [['Nautilus', 'main'], ['Rell', 'second'], ['Thresh', 'learning']],
      ranks: [[45, 'gold', 'III', 20, 'Début'], [31, 'gold', 'II', 50], [17, 'gold', 'III', 70], [5, 'gold', 'I', 10]],
      sessions: [
        [44, 'bilan', 'Bilan de départ', 6, 'Bonne vision, engages trop tardifs.', [['teamfight', 2, 'Engage en retard'], ['placement', 2, 'Trop loin de l’ADC en lane']]],
        [30, 'review', 'Review Nautilus', 6, '', [['teamfight', 3, 'Engage en retard'], ['vision', 1, 'Pas de contrôle de ward']]],
        [12, 'live', 'Duo avec son ADC', 7, 'Bonne synergie, à refaire.', [['placement', 2, 'Trop loin de l’ADC en lane'], ['teamfight', 2, 'Engage en retard']]],
      ],
      lastWeek: [['Acheter une Contrôle à chaque back', '10 games', 'vision', true]],
      thisWeek: [['Engage niveau 2 sur la 1re vague', '5 games', 'trade', false], ['Rester à portée de l’ADC', 'revoir 1 VOD', 'placement', true]],
    }),
  ];
}

module.exports = { demoPlayers };
