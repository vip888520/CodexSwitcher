'use strict';
// 端到端测试：通过 CDP 驱动真实运行的 Electron 应用
// 前置：应用需以 --remote-debugging-port=9222 启动，且 CODEX_HOME 指向临时目录
const http = require('http');
const fs = require('fs');
const path = require('path');

const CODEX_HOME = process.env.CODEX_HOME;
const PORT = process.env.CDP_PORT || '9222';

function getJson(url) {
  return new Promise((resolve, reject) => {
    http.get(url, res => {
      let d = '';
      res.on('data', c => (d += c));
      res.on('end', () => { try { resolve(JSON.parse(d)); } catch (e) { reject(e); } });
    }).on('error', reject);
  });
}

async function main() {
  console.log('CODEX_HOME =', CODEX_HOME);
  let targets;
  for (let i = 0; i < 20; i++) {
    try { targets = await getJson(`http://127.0.0.1:${PORT}/json`); if (targets.length) break; } catch (_) { /* retry */ }
    await new Promise(r => setTimeout(r, 500));
  }
  const page = (targets || []).find(t => t.type === 'page');
  if (!page) throw new Error('找不到页面 target');

  const ws = new WebSocket(page.webSocketDebuggerUrl);
  let id = 0;
  const pending = new Map();
  ws.onmessage = ev => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
  };
  await new Promise(r => (ws.onopen = r));

  function send(method, params) {
    return new Promise(resolve => {
      const mid = ++id;
      pending.set(mid, resolve);
      ws.send(JSON.stringify({ id: mid, method, params }));
    });
  }
  async function evalJs(expr) {
    const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
    if (r.result && r.result.exceptionDetails) {
      throw new Error('页面 JS 错误: ' + JSON.stringify(r.result.exceptionDetails.exception || r.result.exceptionDetails.text));
    }
    return r.result && r.result.result ? r.result.result.value : undefined;
  }

  // 1. 初始状态
  const st = await evalJs('window.api.getState()');
  console.log('PASS: 初始状态 providers =', st.providers.length);
  if (st.providers.length !== 14) throw new Error('模板数量不对');

  // 2. 保存 DeepSeek（带假 Key）
  const saved = await evalJs(`(async () => {
    const s = await window.api.getState();
    const p = s.providers.find(x => x.id === 'deepseek');
    p.apiKey = 'sk-e2e-test-123456';
    return window.api.saveProvider(p);
  })()`);
  console.log('PASS: 保存 DeepSeek Key ok =', saved.ok);

  // 3. 切换 DeepSeek
  const act1 = await evalJs('window.api.activateProvider("deepseek")');
  console.log('PASS: 切换到 DeepSeek ok =', act1.ok);

  // 4. 校验 config.toml / auth.json
  const cfg = fs.readFileSync(path.join(CODEX_HOME, 'config.toml'), 'utf8');
  const auth = JSON.parse(fs.readFileSync(path.join(CODEX_HOME, 'auth.json'), 'utf8'));
  console.log('--- config.toml ---');
  console.log(cfg);
  if (!cfg.includes('model = "deepseek-chat"')) throw new Error('config.toml 缺少 model');
  if (!cfg.includes('[model_providers.deepseek]')) throw new Error('config.toml 缺少提供商小节');
  if (auth.DEEPSEEK_API_KEY !== 'sk-e2e-test-123456') throw new Error('auth.json 未写入 Key');
  console.log('PASS: config.toml 与 auth.json 均正确');

  // 5. 再切换 Qwen → 应产生 DeepSeek 配置备份
  const saved2 = await evalJs(`(async () => {
    const s = await window.api.getState();
    const p = s.providers.find(x => x.id === 'qwen');
    p.apiKey = 'sk-e2e-qwen-key';
    await window.api.saveProvider(p);
    return window.api.activateProvider('qwen');
  })()`);
  console.log('PASS: 切换到 Qwen ok =', saved2.ok);

  const appData = path.join(process.env.APPDATA, 'CodexSwitcher', 'backups');
  const bfiles = fs.existsSync(appData) ? fs.readdirSync(appData) : [];
  console.log('PASS: 备份文件 =', bfiles);
  if (bfiles.length === 0) throw new Error('切换后未生成备份');

  // 6. 恢复备份 → 回滚到 DeepSeek 配置
  const bkName = bfiles[0].replace(/\.(toml|auth\.json)$/, '');
  const restored = await evalJs(`window.api.restoreBackup("${bkName}")`);
  console.log('PASS: 恢复备份 ok =', restored.ok);
  const cfgAfter = fs.readFileSync(path.join(CODEX_HOME, 'config.toml'), 'utf8');
  if (!cfgAfter.includes('deepseek-chat')) throw new Error('恢复后配置未回滚');
  console.log('PASS: 恢复后 config.toml 回到 deepseek-chat');

  console.log('\nE2E ALL PASSED');
  ws.close();
  process.exit(0);
}

main().catch(e => { console.error('E2E FAILED:', e.message); process.exit(1); });
