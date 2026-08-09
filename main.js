'use strict';
// Codex Switcher — Electron 主进程
const { app, BrowserWindow, ipcMain, shell, safeStorage } = require('electron');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { execFile } = require('child_process');
const { generateConfigToml, mergeConfigToml, parseActiveProviderId, parseActiveModel } = require('./lib/codex-config');
const { testProvider, listModels } = require('./lib/provider-api');
const { TEMPLATES, templateToProvider } = require('./lib/templates');

let mainWindow = null;

// ---------- 路径 ----------
const userDataDir = () => app.getPath('userData');
const providersFile = () => path.join(userDataDir(), 'providers.json');
const settingsFile = () => path.join(userDataDir(), 'settings.json');
const backupsDir = () => path.join(userDataDir(), 'backups');

function getCodexHome(settings) {
  if (settings && settings.codexHomeOverride) {
    const p = String(settings.codexHomeOverride).trim();
    if (p && fs.existsSync(p)) return p;
  }
  return process.env.CODEX_HOME || path.join(os.homedir(), '.codex');
}
const configPath = settings => path.join(getCodexHome(settings), 'config.toml');
const authPath = settings => path.join(getCodexHome(settings), 'auth.json');

// ---------- API Key 加密存储 ----------
function encryptKey(plain) {
  if (!plain) return '';
  try {
    if (safeStorage.isEncryptionAvailable()) {
      return 'enc:' + safeStorage.encryptString(String(plain)).toString('base64');
    }
  } catch (_) { /* ignore */ }
  return 'plain:' + Buffer.from(String(plain), 'utf8').toString('base64');
}
function decryptKey(stored) {
  if (!stored) return '';
  try {
    if (stored.startsWith('enc:')) return safeStorage.decryptString(Buffer.from(stored.slice(4), 'base64'));
    if (stored.startsWith('plain:')) return Buffer.from(stored.slice(6), 'base64').toString('utf8');
    return stored;
  } catch (_) { return ''; }
}

// ---------- 提供商存储 ----------
function loadProviders() {
  try {
    const raw = JSON.parse(fs.readFileSync(providersFile(), 'utf8'));
    if (raw && Array.isArray(raw.providers)) return raw.providers;
  } catch (_) { /* 首次运行 */ }
  const def = TEMPLATES.map(templateToProvider);
  saveProviders(def);
  return def;
}
function saveProviders(list) {
  fs.mkdirSync(userDataDir(), { recursive: true });
  fs.writeFileSync(providersFile(), JSON.stringify({ version: 1, providers: list }, null, 2));
}
function loadSettings() {
  try { return JSON.parse(fs.readFileSync(settingsFile(), 'utf8')) || {}; } catch (_) { return {}; }
}
function saveSettings(s) {
  fs.mkdirSync(userDataDir(), { recursive: true });
  fs.writeFileSync(settingsFile(), JSON.stringify(s, null, 2));
}

// ---------- Codex 检测 ----------
function readTextIfExists(file) {
  try { return fs.readFileSync(file, 'utf8'); } catch (_) { return null; }
}
function detectCodex(settings) {
  const cfg = configPath(settings);
  const text = readTextIfExists(cfg);
  let activeId = null, activeModel = null;
  if (text !== null) {
    activeId = parseActiveProviderId(text);
    activeModel = parseActiveModel(text);
  }
  return {
    codexHome: getCodexHome(settings),
    configPath: cfg,
    authPath: authPath(settings),
    configExists: text !== null,
    authExists: fs.existsSync(authPath(settings)),
    activeId,
    activeModel
  };
}
function hasCodexCli() {
  return new Promise(resolve => {
    const cmd = process.platform === 'win32' ? 'where' : 'which';
    execFile(cmd, ['codex'], { timeout: 4000, windowsHide: true }, err => resolve(!err));
  });
}

// 查找 codex 可执行文件候选：PATH 优先，其次常见安装位置（官方安装器目录、npm 全局、~/.codex/bin）
function findCodexCandidates() {
  return new Promise(resolve => {
    const candidates = [];
    const tryExec = (cmd, args, cb) => {
      try {
        execFile(cmd, args, { timeout: 4000, windowsHide: true }, cb);
      } catch (_) { cb(new Error('spawn failed')); }
    };
    const cmd = process.platform === 'win32' ? 'where' : 'which';
    tryExec(cmd, ['codex'], (err, stdout) => {
      if (!err && stdout && String(stdout).trim()) {
        const first = String(stdout).trim().split(/\r?\n/)[0];
        if (first) candidates.push(first);
      }
      // 官方安装器目录（版本哈希子目录）
      const local = process.env.LOCALAPPDATA;
      if (local) {
        try {
          const base = path.join(local, 'OpenAI', 'Codex', 'bin');
          if (fs.existsSync(base)) {
            for (const d of fs.readdirSync(base)) {
              const exe = path.join(base, d, 'codex.exe');
              if (fs.existsSync(exe)) candidates.push(exe);
            }
          }
        } catch (_) { /* ignore */ }
      }
      // npm 全局与 ~/.codex/bin
      const npmDir = path.join(os.homedir(), 'AppData', 'Roaming', 'npm');
      for (const name of ['codex.cmd', 'codex.exe', 'codex']) {
        const p = path.join(npmDir, name);
        if (fs.existsSync(p)) candidates.push(p);
      }
      const homeBin = path.join(os.homedir(), '.codex', 'bin', process.platform === 'win32' ? 'codex.exe' : 'codex');
      if (fs.existsSync(homeBin)) candidates.push(homeBin);
      // 去重 + 真实 exe 优先 + 按修改时间新→旧
      const uniq = [...new Set(candidates)];
      uniq.sort((a, b) => {
        const aExe = /\.exe$/i.test(a) ? 1 : 0;
        const bExe = /\.exe$/i.test(b) ? 1 : 0;
        if (aExe !== bExe) return bExe - aExe;
        try { return fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs; } catch (_) { return 0; }
      });
      resolve(uniq);
    });
  });
}
function codexWorks(exe) {
  if (!exe) return Promise.resolve(false);
  return new Promise(resolve => {
    const isCmd = /\.(cmd|bat)$/i.test(exe);
    const bin = isCmd ? 'cmd.exe' : exe;
    const args = isCmd ? ['/d', '/s', '/c', `"${exe}" --version`] : ['--version'];
    try {
      execFile(bin, args, { timeout: 5000, windowsHide: true }, err => resolve(!err));
    } catch (_) { resolve(false); }
  });
}

// ---------- 备份 ----------
function pad(n) { return String(n).padStart(2, '0'); }
function tsName(d) {
  d = d || new Date();
  return `backup-${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
}
function safeListDir(dir) {
  try { return fs.readdirSync(dir); } catch (_) { return []; }
}
function pruneBackups(settings) {
  const limit = Math.max(1, Number(settings.backupLimit || 20));
  const files = safeListDir(backupsDir());
  const prefixes = [...new Set(files.map(f => f.replace(/\.(toml|auth\.json)$/, '')))].sort().reverse();
  for (const p of prefixes.slice(limit)) {
    for (const ext of ['.toml', '.auth.json']) {
      try { fs.unlinkSync(path.join(backupsDir(), p + ext)); } catch (_) { /* ignore */ }
    }
  }
}
function backupConfig(settings) {
  const dir = backupsDir();
  fs.mkdirSync(dir, { recursive: true });
  const name = tsName();
  const cfg = configPath(settings);
  const auth = authPath(settings);
  const cfgTxt = readTextIfExists(cfg);
  if (cfgTxt !== null) fs.writeFileSync(path.join(dir, name + '.toml'), cfgTxt);
  const authTxt = readTextIfExists(auth);
  if (authTxt !== null) fs.writeFileSync(path.join(dir, name + '.auth.json'), authTxt);
  pruneBackups(settings);
  return { name, toml: cfgTxt !== null, auth: authTxt !== null };
}
function listBackups() {
  const files = safeListDir(backupsDir());
  const map = new Map();
  for (const f of files) {
    const m = f.match(/^(backup-[\d-]+)\.(toml|auth\.json)$/);
    if (!m) continue;
    const e = map.get(m[1]) || { name: m[1], toml: false, auth: false };
    if (m[2] === 'toml') e.toml = true; else e.auth = true;
    map.set(m[1], e);
  }
  return [...map.values()].sort((a, b) => b.name.localeCompare(a.name));
}
function restoreBackup(settings, name) {
  const dir = backupsDir();
  const toml = path.join(dir, name + '.toml');
  const auth = path.join(dir, name + '.auth.json');
  const home = getCodexHome(settings);
  fs.mkdirSync(home, { recursive: true });
  if (fs.existsSync(toml)) fs.copyFileSync(toml, configPath(settings));
  if (fs.existsSync(auth)) fs.copyFileSync(auth, authPath(settings));
}

// ---------- 写入配置 ----------
function writeAuthKey(settings, envKey, apiKey) {
  if (!envKey) return;
  const file = authPath(settings);
  let auth = {};
  const cur = readTextIfExists(file);
  if (cur !== null) { try { auth = JSON.parse(cur); } catch (_) { /* 保留空对象 */ } }
  if (apiKey) auth[envKey] = apiKey;
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(auth, null, 2) + '\n');
}

function activateProvider(id) {
  const settings = loadSettings();
  const providers = loadProviders();
  const p = providers.find(x => x.id === id);
  if (!p) throw new Error(`未找到提供商：${id}`);
  const apiKey = decryptKey(p.apiKey);
  if (!apiKey) throw new Error('该提供商尚未配置 API Key，请先填写并保存');
  backupConfig(settings);
  const home = getCodexHome(settings);
  fs.mkdirSync(home, { recursive: true });
  const cfg = configPath(settings);
  const existing = readTextIfExists(cfg);
  const out = existing === null ? generateConfigToml(p) : mergeConfigToml(existing, p);
  fs.writeFileSync(cfg, out);
  writeAuthKey(settings, p.envKey, apiKey);
  providers.forEach(x => { x.lastActive = (x.id === id); });
  saveProviders(providers);
  return { ok: true };
}

// ---------- 校验 ----------
function validateProvider(p) {
  if (!p || !String(p.name || '').trim()) throw new Error('请填写提供商名称');
  if (!/^[a-zA-Z0-9_-]+$/.test(p.id || '')) throw new Error('ID 只能包含字母、数字、下划线、中划线');
  if (!/^https?:\/\//.test(p.baseUrl || '')) throw new Error('Base URL 必须以 http(s):// 开头');
  if (!String(p.envKey || '').trim()) throw new Error('请填写环境变量名（如 DEEPSEEK_API_KEY）');
  if (!Array.isArray(p.models) || !p.models.length) throw new Error('请至少填写一个模型');
  if (!p.defaultModel) throw new Error('请选择默认模型');
}

// ---------- 状态 ----------
async function buildState() {
  const settings = loadSettings();
  const providers = loadProviders().map(p => ({ ...p, apiKey: decryptKey(p.apiKey) }));
  const codex = detectCodex(settings);
  let codexBin = null;
  for (const c of await findCodexCandidates()) {
    if (await codexWorks(c)) { codexBin = c; break; }
  }
  return {
    providers,
    codex: { ...codex, cli: !!codexBin, codexPath: codexBin },
    settings,
    templates: TEMPLATES,
    dataDir: userDataDir(),
    version: app.getVersion()
  };
}

// ---------- IPC ----------
function providerWithKey(p) {
  const stored = loadProviders().find(x => x.id === p.id);
  return { ...p, apiKey: p.apiKey || (stored ? decryptKey(stored.apiKey) : '') };
}

function registerIpc() {
  ipcMain.handle('state:get', () => buildState());

  ipcMain.handle('providers:save', (e, provider) => {
    validateProvider(provider);
    const providers = loadProviders();
    const clean = { ...provider, apiKey: encryptKey(provider.apiKey || '') };
    const idx = providers.findIndex(x => x.id === provider.id);
    if (idx >= 0) providers[idx] = clean; else providers.push(clean);
    saveProviders(providers);
    return { ok: true, providers: providers.map(p => ({ ...p, apiKey: decryptKey(p.apiKey) })) };
  });

  ipcMain.handle('providers:delete', (e, id) => {
    const providers = loadProviders().filter(x => x.id !== id);
    saveProviders(providers);
    return { ok: true, providers: providers.map(p => ({ ...p, apiKey: decryptKey(p.apiKey) })) };
  });

  ipcMain.handle('providers:test', async (e, p) => testProvider(providerWithKey(p)));
  ipcMain.handle('providers:loadModels', async (e, p) => listModels(providerWithKey(p)));

  ipcMain.handle('providers:activate', async (e, id) => {
    const r = activateProvider(id);
    return { ...r, state: await buildState() };
  });

  ipcMain.handle('config:backupNow', (e) => backupConfig(loadSettings()));
  ipcMain.handle('config:listBackups', () => listBackups());
  ipcMain.handle('config:restoreBackup', async (e, name) => {
    restoreBackup(loadSettings(), name);
    return { ok: true, state: await buildState() };
  });

  ipcMain.handle('settings:save', (e, s) => {
    const cur = loadSettings();
    const next = { ...cur, ...s };
    if (!next.codexHomeOverride || !String(next.codexHomeOverride).trim()) delete next.codexHomeOverride;
    saveSettings(next);
    return { ok: true, settings: next };
  });

  ipcMain.handle('app:openPath', (e, p) => {
    if (!p) return { ok: false };
    try {
      fs.mkdirSync(p, { recursive: true });
      shell.openPath(p);
      return { ok: true };
    } catch (_) { return { ok: false }; }
  });
  ipcMain.handle('app:openExternal', (e, u) => { shell.openExternal(u); return { ok: true }; });
}

// ---------- 窗口 ----------
function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1240,
    height: 800,
    minWidth: 1024,
    minHeight: 680,
    backgroundColor: '#0d1016',
    autoHideMenuBar: true,
    title: 'Codex Switcher',
    icon: path.join(__dirname, 'build', 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });
  mainWindow.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });
  mainWindow.on('closed', () => { mainWindow = null; });
}

// ---------- 生命周期 ----------
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });
  app.whenReady().then(() => {
    registerIpc();
    createWindow();
    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });
  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });
}
