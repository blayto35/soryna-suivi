// Données de référence, partagées par le processus principal et l'interface.
// Les tags d'erreur sont les mêmes que dans Soryna Review : les fiches importées
// gardent leur thème.
(function (root) {
  const TAGS = [
    { id: 'wave', label: 'Wave', color: '#38bdf8' },
    { id: 'vision', label: 'Vision', color: '#a78bfa' },
    { id: 'trade', label: 'Trade', color: '#f87171' },
    { id: 'macro', label: 'Macro', color: '#34d399' },
    { id: 'teamfight', label: 'Teamfight', color: '#fb923c' },
    { id: 'placement', label: 'Placement', color: '#f472b6' },
    { id: 'objectifs', label: 'Objectifs', color: '#facc15' },
    { id: 'mental', label: 'Mental/Comms', color: '#94a3b8' },
  ];

  const GRAVITIES = [
    { level: 1, label: 'Mineure', color: '#facc15', weight: 1 },
    { level: 2, label: 'Moyenne', color: '#fb923c', weight: 2 },
    { level: 3, label: 'Grave', color: '#ef4444', weight: 4 },
  ];

  const ROLES = [
    { id: 'top', label: 'Top' },
    { id: 'jungle', label: 'Jungle' },
    { id: 'mid', label: 'Mid' },
    { id: 'adc', label: 'ADC' },
    { id: 'support', label: 'Support' },
  ];

  // Paliers classés. `apex` : pas de division, seulement des LP.
  const TIERS = [
    { id: 'iron', label: 'Fer', short: 'Fer', color: '#8a7f7a' },
    { id: 'bronze', label: 'Bronze', short: 'Bronze', color: '#b5774f' },
    { id: 'silver', label: 'Argent', short: 'Argent', color: '#a7b4c2' },
    { id: 'gold', label: 'Or', short: 'Or', color: '#e2b84f' },
    { id: 'platinum', label: 'Platine', short: 'Plat', color: '#4fc1b5' },
    { id: 'emerald', label: 'Émeraude', short: 'Éme', color: '#3fcf7a' },
    { id: 'diamond', label: 'Diamant', short: 'Dia', color: '#7aa2ff' },
    { id: 'master', label: 'Maître', short: 'Master', color: '#c07bff', apex: true },
    { id: 'grandmaster', label: 'Grand Maître', short: 'GM', color: '#ff6b6b', apex: true },
    { id: 'challenger', label: 'Challenger', short: 'Chall', color: '#ffd76a', apex: true },
  ];
  const DIVISIONS = ['IV', 'III', 'II', 'I'];

  const SESSION_TYPES = [
    { id: 'review', label: 'Review VOD' },
    { id: 'live', label: 'Coaching en live' },
    { id: 'spectate', label: 'Spectate' },
    { id: 'theorie', label: 'Théorie' },
    { id: 'duo', label: 'Duo / Lobby' },
    { id: 'bilan', label: 'Bilan' },
  ];

  const POOL_STATUS = [
    { id: 'main', label: 'Main' },
    { id: 'second', label: 'Secondaire' },
    { id: 'learning', label: "En apprentissage" },
    { id: 'drop', label: 'À abandonner' },
  ];

  const C = { TAGS, GRAVITIES, ROLES, TIERS, DIVISIONS, SESSION_TYPES, POOL_STATUS };
  if (typeof module !== 'undefined' && module.exports) module.exports = C;
  else root.SC = C;
})(this);
