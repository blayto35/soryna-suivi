// Pont sécurisé entre l'interface et le processus principal.
const { contextBridge, ipcRenderer } = require('electron');

const invoke = (ch, ...args) => ipcRenderer.invoke(ch, ...args);

contextBridge.exposeInMainWorld('soryna', {
  info: () => invoke('app:info'),
  getSettings: () => invoke('settings:get'),
  setSettings: (patch) => invoke('settings:set', patch),
  copy: (text) => invoke('clipboard:write', text),

  listPlayers: () => invoke('players:list'),
  savePlayer: (p) => invoke('players:save', p),
  deletePlayer: (id) => invoke('players:delete', id),
  loadDemo: () => invoke('demo:load'),

  importReview: (playerId) => invoke('review:import', playerId),
  exportBackup: () => invoke('backup:export'),
  importBackup: () => invoke('backup:import'),
  openDataFolder: () => invoke('data:open-folder'),
});
