'use strict';
// 回归验证：新构建的 CodexSwitcher 检测 codex 并在切换时写出 wire_api=responses
const http = require('http');
const fs = require('fs');
const path = require('path');

function getJson(url) {
  return new Promise((res, rej) => {
    http.get(url, r => { let d = ''; r.on('data', c => (d += c)); r.on('end', () => { try { res(JSON.parse(d)); } catch (e) { rej(e); } }); }).on('error', rej);
  });
}

(async () => {
  let targets;
  for (let i = 0; i < 20; i++) {
    try { targets = await getJson('http://127.0.0.1:9222/json'); if (targets.length) break; } catch (_) { /* retry */ }
    await new Promise(r => setTimeout(r, 500));
  }
  const page = targets.find(t => t.type === 'page');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  let id = 0;
  const pending = new Map();
  ws.onmessage = ev => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } };
  await new Promise(r => (ws.onopen = r));
  const send = (method, params) => new Promise(resolve => { const mid = ++id; pending.set(mid, resolve); ws.send(JSON.stringify({ id: mid, method, params })); });
  const evalJs = async expr => {
    const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
    if (r.result && r.result.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails.exception));
    return r.result && r.result.result ? r.result.result.value : undefined;
  };

  const st = await evalJs('window.api.getState()');
  console.log('1. codex 检测: cli =', st.codex.cli, '| path =', st.codex.codexPath);
  console.log('2. 当前活跃提供商 =', st.codex.activeId, '| 模型 =', st.codex.activeModel);
  console.log('3. deepseek 模板 wireApi =', st.providers.find(p => p.id === 'deepseek').wireApi);

  const act = await evalJs('window.api.activateProvider("deepseek")');
  console.log('4. 应用内切换 ok =', act.ok);
  const cfg = fs.readFileSync(path.join(process.env.USERPROFILE, '.codex', 'config.toml'), 'utf8');
  console.log('5. 切换后 config.toml 关键行:');
  cfg.split('\n').filter(l => /^(model|wire_api|model_provider)/.test(l.trim())).forEach(l => console.log('   ', l.trim()));
  if (!cfg.includes('wire_api = "responses"')) throw new Error('配置未写 responses!');
  console.log('6. 应用切换写出 wire_api=responses ✓');
  ws.close();
  process.exit(0);
})().catch(e => { console.error('FAILED:', e.message); process.exit(1); });
