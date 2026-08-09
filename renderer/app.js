'use strict';
// Codex Switcher — 渲染进程逻辑
const bridge = window.api;
const $ = id => document.getElementById(id);

let state = { providers: [], codex: null, settings: {}, templates: [] };
let editing = null;   // 当前编辑中的提供商（副本）
let isNew = false;
let selectedId = null;
let confirmCb = null;
let backupList = [];

/* ---------------- 初始化 ---------------- */
async function init() {
  state = await bridge.getState();
  renderAll();
  bindEvents();
}

/* ---------------- 渲染 ---------------- */
function renderAll() {
  renderStatus();
  renderList();
  renderDetail();
  renderFooter();
}

function renderStatus() {
  const c = state.codex || {};
  const chip = $('codexStatus');
  const parts = [];
  if (c.cli) parts.push('✓ Codex CLI 已安装');
  else parts.push('✕ 未检测到 Codex CLI');
  if (c.activeId) parts.push(`当前：${c.activeId}`);
  else if (c.configExists) parts.push('当前：默认配置');
  else parts.push('尚未生成配置');
  chip.textContent = parts.join(' · ');
  chip.className = 'status-chip ' + (c.cli ? 'ok' : c.configExists ? 'warn' : 'warn');
}

function renderList() {
  const list = $('providerList');
  $('providerCount').textContent = state.providers.length;
  list.innerHTML = '';
  for (const p of state.providers) {
    const card = document.createElement('div');
    card.className = 'provider-card' +
      (p.id === selectedId ? ' selected' : '') +
      (p.id === (state.codex || {}).activeId ? ' active' : '');
    card.innerHTML = `
      <div class="avatar" style="background:${p.color || '#5B8CFF'}">${esc(p.icon || '?')}</div>
      <div class="card-info">
        <div class="name">${esc(p.name)}${p.id === (state.codex || {}).activeId ? '<span class="badge active">使用中</span>' : ''}</div>
        <div class="model">${esc(p.defaultModel || '未配置模型')}</div>
      </div>
      ${p.apiKey ? '' : '<span class="badge nokey">未填 Key</span>'}
    `;
    card.addEventListener('click', () => selectProvider(p.id));
    list.appendChild(card);
  }
}

function renderDetail() {
  const empty = $('detailEmpty');
  const form = $('detailForm');
  if (!editing) {
    empty.classList.remove('hidden');
    form.classList.add('hidden');
    return;
  }
  empty.classList.add('hidden');
  form.classList.remove('hidden');

  const p = editing;
  $('fAvatar').style.background = p.color || '#5B8CFF';
  $('fAvatar').textContent = p.icon || '?';
  $('fNameTitle').textContent = p.name || '新提供商';
  $('fIdTag').textContent = p.id ? `id: ${p.id}` : '';
  $('fBuiltinTag').textContent = p.builtin ? '内置模板' : '自定义';
  $('fTemplateWrap').classList.toggle('hidden', !isNew);
  if (isNew) renderTemplateSelect();
  syncFormToFields();
}

function renderTemplateSelect() {
  const sel = $('fTemplate');
  sel.innerHTML = '<option value="">— 选择模板快速填充 —</option>' +
    state.templates.map(t => `<option value="${esc(t.id)}">${esc(t.name)}</option>`).join('');
}

function renderFooter() {
  $('cfgPath').textContent = (state.codex && state.codex.configPath) || '-';
  const cliNote = $('cliPathNote');
  if (state.codex && state.codex.cli && state.codex.codexPath) {
    cliNote.textContent = 'Codex CLI：' + state.codex.codexPath;
  } else {
    cliNote.textContent = '未检测到 Codex CLI（请在设置里确认已安装）';
  }
  $('versionTag').textContent = 'v' + (state.version || '1.0.0');
}

/* ---------------- 表单同步 ---------------- */
function fieldVal(id) { return $(id).value.trim(); }

function syncFormToFields() {
  const p = editing;
  $('fName').value = p.name || '';
  $('fId').value = p.id || '';
  $('fId').readOnly = !isNew;
  $('fBaseUrl').value = p.baseUrl || '';
  $('fApiKey').value = p.apiKey || '';
  $('fEnvKey').value = p.envKey || '';
  $('fWireApi').value = p.wireApi || 'chat';
  $('fModels').value = (p.models || []).join('\n');
  $('fReasoningModels').value = (p.reasoningModels || []).join('\n');
  $('fUseModelProviderKey').checked = p.useModelProviderKey !== false;
  refreshSelects();
}

function refreshSelects() {
  const models = parseLines($('fModels').value);
  const reasoning = parseLines($('fReasoningModels').value);

  const dm = $('fDefaultModel');
  dm.innerHTML = models.map(m => `<option value="${esc(m)}">${esc(m)}</option>`).join('');
  if (editing && editing.defaultModel) dm.value = editing.defaultModel;
  if (!dm.value && models.length) dm.value = models[0];

  const rm = $('fReasoningModel');
  rm.innerHTML = '<option value="">— 无 —</option>' +
    reasoning.map(m => `<option value="${esc(m)}">${esc(m)}</option>`).join('');
  if (editing && editing.defaultReasoningModel) rm.value = editing.defaultReasoningModel;
  else rm.value = reasoning.length ? reasoning[0] : '';
}

function formToProvider() {
  const p = { ...editing };
  p.name = fieldVal('fName');
  p.baseUrl = fieldVal('fBaseUrl');
  p.apiKey = $('fApiKey').value;
  p.envKey = fieldVal('fEnvKey');
  p.wireApi = $('fWireApi').value;
  p.models = parseLines($('fModels').value);
  p.reasoningModels = parseLines($('fReasoningModels').value);
  p.defaultModel = $('fDefaultModel').value || p.models[0] || '';
  p.defaultReasoningModel = $('fReasoningModel').value || '';
  p.useModelProviderKey = $('fUseModelProviderKey').checked;
  if (isNew) p.id = fieldVal('fId');
  return p;
}

function parseLines(text) {
  return String(text || '').split(/\r?\n/).map(s => s.trim()).filter(Boolean);
}

function esc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

/* ---------------- 操作 ---------------- */
function selectProvider(id) {
  if (editing && isNew) {
    confirmAction('放弃当前编辑？', '当前的新建内容尚未保存。', () => openExisting(id), '放弃并切换');
    return;
  }
  openExisting(id);
}

function openExisting(id) {
  selectedId = id;
  isNew = false;
  const src = state.providers.find(p => p.id === id);
  editing = src ? JSON.parse(JSON.stringify(src)) : null;
  renderAll();
}

function openNew() {
  selectedId = null;
  isNew = true;
  editing = {
    id: '', name: '', icon: '新', color: '#5B8CFF',
    baseUrl: '', envKey: '', wireApi: 'responses',
    models: [], reasoningModels: [],
    defaultModel: '', defaultReasoningModel: '',
    useModelProviderKey: true, apiKey: '', builtin: false
  };
  renderAll();
  $('fName').focus();
}

function applyTemplate(tplId) {
  const t = state.templates.find(x => x.id === tplId);
  if (!t) return;
  editing = {
    ...JSON.parse(JSON.stringify(t)),
    apiKey: '', id: t.id
  };
  renderDetail();
}

async function saveProvider(silent) {
  const p = formToProvider();
  try {
    const res = await bridge.saveProvider(p);
    state.providers = res.providers;
    selectedId = p.id;
    isNew = false;
    editing = JSON.parse(JSON.stringify(state.providers.find(x => x.id === p.id)));
    renderAll();
    if (!silent) toast('已保存：' + p.name, 'success');
    return true;
  } catch (e) {
    toast(e.message || '保存失败', 'error');
    return false;
  }
}

async function doSwitch() {
  if (isNew || !editing || !editing.id) {
    const saved = await saveProvider(true);
    if (!saved) return;
  } else {
    const saved = await saveProvider(true);
    if (!saved) return;
  }
  try {
    const res = await bridge.activateProvider(editing.id);
    if (res.state) state = { ...state, ...res.state };
    toast(`已切换到 ${editing.name}（${editing.defaultModel}），重启 codex 会话后生效`, 'success');
    renderAll();
  } catch (e) {
    toast(e.message || '切换失败', 'error');
  }
}

async function doTest() {
  const p = formToProvider();
  if (!p.apiKey) { toast('请先填写 API Key', 'error'); return; }
  const btn = $('btnTest');
  btn.disabled = true; btn.textContent = '测试中…';
  try {
    const r = await bridge.testProvider(p);
    toast(`✓ 连接成功 · ${r.model} · ${r.latencyMs}ms`, 'success');
  } catch (e) {
    toast('✕ ' + (e.message || '连接失败'), 'error');
  } finally {
    btn.disabled = false; btn.textContent = '⚡ 测试连接';
  }
}

async function doLoadModels() {
  const p = formToProvider();
  if (!p.apiKey) { toast('请先填写 API Key', 'error'); return; }
  const btn = $('btnLoadModels');
  btn.disabled = true; btn.textContent = '拉取中…';
  try {
    const ids = await bridge.loadModels(p);
    $('fModels').value = ids.join('\n');
    editing.models = ids;
    refreshSelects();
    toast(`已拉取 ${ids.length} 个模型`, 'success');
  } catch (e) {
    toast('✕ ' + (e.message || '拉取失败'), 'error');
  } finally {
    btn.disabled = false; btn.textContent = '📋 拉取模型列表';
  }
}

function doDelete() {
  const p = editing;
  confirmAction(`删除提供商「${p.name}」？`,
    '仅删除应用内配置，不会改动已生成的 config.toml。',
    async () => {
      const res = await bridge.deleteProvider(p.id);
      state.providers = res.providers;
      editing = null; selectedId = null;
      renderAll();
      toast('已删除：' + p.name, 'info');
    }, '删除');
}

/* ---------------- 备份 ---------------- */
async function refreshBackups() {
  backupList = await bridge.listBackups();
  const sel = $('backupSelect');
  sel.innerHTML = backupList.length
    ? backupList.map(b => `<option value="${b.name}">${b.name}${b.toml ? ' ·配置' : ''}${b.auth ? ' ·Key' : ''}</option>`).join('')
    : '<option value="">（暂无备份）</option>';
  $('btnBackupRestore').disabled = !backupList.length;
}

async function doBackupNow() {
  const r = await bridge.backupNow();
  toast(`已备份${r.toml ? ' config.toml' : ''}${r.auth ? ' auth.json' : ''} → ${r.name}`, 'success');
  refreshBackups();
}

function doRestore() {
  const name = $('backupSelect').value;
  if (!name) return;
  confirmAction('恢复该备份？',
    '将用备份覆盖当前 config.toml / auth.json。',
    async () => {
      const res = await bridge.restoreBackup(name);
      if (res.state) state = { ...state, ...res.state };
      renderAll();
      toast('已恢复备份：' + name, 'success');
    }, '恢复');
}

/* ---------------- 设置 ---------------- */
function openSettings() {
  const s = state.settings || {};
  $('sCodexHome').value = s.codexHomeOverride || '';
  $('sBackupLimit').value = s.backupLimit || 20;
  $('settingsModal').classList.remove('hidden');
}

async function saveSettings() {
  const s = {
    codexHomeOverride: $('sCodexHome').value.trim(),
    backupLimit: Math.min(100, Math.max(1, parseInt($('sBackupLimit').value, 10) || 20))
  };
  const res = await bridge.saveSettings(s);
  state.settings = res.settings;
  state = { ...state, codex: (await bridge.getState()).codex };
  $('settingsModal').classList.add('hidden');
  renderAll();
  toast('设置已保存', 'success');
}

/* ---------------- 通用 ---------------- */
function toast(msg, type = 'info') {
  const box = document.createElement('div');
  box.className = 'toast ' + type;
  box.textContent = msg;
  $('toasts').appendChild(box);
  setTimeout(() => {
    box.classList.add('out');
    setTimeout(() => box.remove(), 320);
  }, 3200);
}

function confirmAction(title, text, cb, okLabel) {
  $('confirmTitle').textContent = title;
  $('confirmText').textContent = text;
  $('btnConfirmOk').textContent = okLabel || '确定';
  confirmCb = cb;
  $('confirmModal').classList.remove('hidden');
}

/* ---------------- 事件绑定 ---------------- */
function bindEvents() {
  $('btnAdd').addEventListener('click', openNew);
  $('btnToggleKey').addEventListener('click', () => {
    const el = $('fApiKey');
    el.type = el.type === 'password' ? 'text' : 'password';
  });
  $('fTemplate').addEventListener('change', e => applyTemplate(e.target.value));
  $('fModels').addEventListener('input', refreshSelects);
  $('fReasoningModels').addEventListener('input', refreshSelects);
  $('fName').addEventListener('input', () => {
    $('fNameTitle').textContent = $('fName').value || '新提供商';
  });
  $('fColor') && $('fColor').addEventListener('input', () => {
    editing.color = $('fColor').value;
    $('fAvatar').style.background = editing.color;
  });
  $('btnSave').addEventListener('click', () => saveProvider(false));
  $('btnSwitch').addEventListener('click', doSwitch);
  $('btnTest').addEventListener('click', doTest);
  $('btnLoadModels').addEventListener('click', doLoadModels);
  $('btnDelete').addEventListener('click', doDelete);

  $('btnBackup').addEventListener('click', () => {
    $('backupPanel').classList.toggle('hidden');
    if (!$('backupPanel').classList.contains('hidden')) refreshBackups();
  });
  $('btnBackupClose').addEventListener('click', () => $('backupPanel').classList.add('hidden'));
  $('btnBackupNow').addEventListener('click', doBackupNow);
  $('btnBackupRestore').addEventListener('click', doRestore);

  $('btnSettings').addEventListener('click', openSettings);
  $('btnSettingsSave').addEventListener('click', saveSettings);
  $('btnSettingsCancel').addEventListener('click', () => $('settingsModal').classList.add('hidden'));
  $('btnOpenCodexDir').addEventListener('click', () => {
    bridge.openPath(state.codex && state.codex.codexHome);
  });
  $('btnOpenDataDir').addEventListener('click', () => {
    bridge.openPath(state.dataDir || null);
  });

  $('btnConfirmCancel').addEventListener('click', () => {
    $('confirmModal').classList.add('hidden');
    confirmCb = null;
  });
  $('btnConfirmOk').addEventListener('click', () => {
    $('confirmModal').classList.add('hidden');
    const cb = confirmCb;
    confirmCb = null;
    if (cb) cb();
  });

  // 关闭弹窗：点遮罩
  for (const mask of document.querySelectorAll('.modal-mask')) {
    mask.addEventListener('click', e => {
      if (e.target === mask) mask.classList.add('hidden');
    });
  }
}

init();
