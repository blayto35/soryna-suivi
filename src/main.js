const { app, BrowserWindow, ipcMain, clipboard, shell, dialog } = require('electron');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const store = require('./store');
const { demoPlayers } = require('./demo');
const { reviewDataPath, readReviewFiches, sessionsFor } = require('./review-import');

const PRELOAD = path.join(__dirname, 'preload.js');
let mainWin = null;

function createMainWindow() {
  mainWin = new BrowserWindow({
    width: 1320,
    height: 860,
    minWidth: 1040,
    minHeight: 640,
    backgroundColor: '#0b0b10',
    title: 'Soryna Suivi',
    autoHideMenuBar: true,
    show: false,
    webPreferences: { preload: PRELOAD, contextIsolation: true, nodeIntegration: false },
  });
  mainWin.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  mainWin.once('ready-to-show', () => mainWin.show());
  mainWin.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  mainWin.on('closed', () => (mainWin = null));
}

/** Ne garde que des objets JSON simples venant de l'interface. */
const clone = (x) => JSON.parse(JSON.stringify(x));

function registerIpc() {
  ipcMain.handle('app:info', () => ({ version: require('../package.json').version, dataFile: store.dataFile() }));
  ipcMain.handle('settings:get', () => store.getSettings());
  ipcMain.handle('settings:set', (_e, patch) => store.setSettings(clone(patch || {})));
  ipcMain.handle('clipboard:write', (_e, text) => {
    clipboard.writeText(String(text || ''));
    return true;
  });

  ipcMain.handle('players:list', () => store.listPlayers());
  ipcMain.handle('players:save', (_e, player) => {
    const p = clone(player);
    if (!p.id) {
      p.id = crypto.randomUUID();
      p.createdAt = Date.now();
    }
    return store.savePlayer(p);
  });
  ipcMain.handle('players:delete', (_e, id) => {
    store.deletePlayer(id);
    return true;
  });
  ipcMain.handle('demo:load', () => {
    const players = demoPlayers();
    store.importPlayers(players, 'merge');
    return players.map((p) => p.id);
  });

  // Import depuis Soryna Review (même PC)
  ipcMain.handle('review:import', (_e, playerId) => {
    const player = store.getPlayer(playerId);
    if (!player) return { ok: false, error: 'Élève introuvable.' };
    const file = reviewDataPath(app.getPath('appData'));
    let res;
    try {
      res = readReviewFiches(file);
    } catch (err) {
      return { ok: false, error: `Impossible de lire les fiches de Soryna Review (${err.message}).` };
    }
    if (!res.found) return { ok: false, error: "Aucune donnée de Soryna Review sur ce PC. Installe l'appli et fais une première review." };
    const added = sessionsFor(player, res.fiches);
    player.sessions = [...(player.sessions || []), ...added];
    store.savePlayer(player);
    return { ok: true, added: added.length, total: res.fiches.length, player };
  });

  // Sauvegarde / restauration
  ipcMain.handle('backup:export', async () => {
    const { canceled, filePath } = await dialog.showSaveDialog(mainWin, {
      title: 'Exporter les fiches',
      defaultPath: `soryna-suivi-${new Date().toISOString().slice(0, 10)}.json`,
      filters: [{ name: 'Sauvegarde Soryna Suivi', extensions: ['json'] }],
    });
    if (canceled || !filePath) return { ok: false };
    fs.writeFileSync(filePath, JSON.stringify({ app: 'soryna-suivi', version: 1, exportedAt: Date.now(), players: store.listPlayers() }, null, 2), 'utf8');
    return { ok: true, filePath };
  });
  ipcMain.handle('backup:import', async () => {
    const { canceled, filePaths } = await dialog.showOpenDialog(mainWin, {
      title: 'Importer une sauvegarde',
      properties: ['openFile'],
      filters: [{ name: 'Sauvegarde Soryna Suivi', extensions: ['json'] }],
    });
    if (canceled || !filePaths.length) return { ok: false };
    try {
      const json = JSON.parse(fs.readFileSync(filePaths[0], 'utf8'));
      const players = Array.isArray(json.players) ? json.players.filter((p) => p && p.id && p.name) : null;
      if (!players) return { ok: false, error: "Ce fichier n'est pas une sauvegarde Soryna Suivi." };
      const total = store.importPlayers(players, 'merge');
      return { ok: true, imported: players.length, total };
    } catch (err) {
      return { ok: false, error: `Fichier illisible (${err.message}).` };
    }
  });
  ipcMain.handle('data:open-folder', () => shell.showItemInFolder(store.dataFile()));
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (!mainWin) return;
    if (mainWin.isMinimized()) mainWin.restore();
    mainWin.focus();
  });
  app.whenReady().then(() => {
    app.setAppUserModelId('com.blayto.soryna-suivi');
    registerIpc();
    createMainWindow();
  });
  app.on('window-all-closed', () => app.quit());
}
