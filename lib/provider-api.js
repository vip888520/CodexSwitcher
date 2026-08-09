'use strict';
// 提供商 API 测试与模型列表拉取（OpenAI 兼容接口）

function normUrl(base) {
  return String(base || '').trim().replace(/\/+$/, '');
}

function candidates(base, suffix) {
  const b = normUrl(base);
  if (!b) return [];
  const list = [b + suffix];
  if (!/\/v[0-9]+(\/|$)/.test(b)) list.push(b + '/v1' + suffix);
  return [...new Set(list)];
}

function errMsg(data, status) {
  if (data && data.error) {
    const e = data.error;
    return (e.message || e.code || JSON.stringify(e)).slice(0, 300);
  }
  if (data && data.message) return String(data.message).slice(0, 300);
  return `HTTP ${status}`;
}

async function chatRequest(p, timeoutMs = 25000) {
  const urls = candidates(p.baseUrl, '/chat/completions');
  let lastErr = null;
  for (const url of urls) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    const start = Date.now();
    try {
      const res = await fetch(url, {
        method: 'POST',
        signal: ctrl.signal,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${p.apiKey}`
        },
        body: JSON.stringify({
          model: p.defaultModel || (p.models && p.models[0]) || 'unknown',
          messages: [{ role: 'user', content: 'ping' }],
          max_tokens: 8
        })
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        return { ok: true, model: data.model || p.defaultModel, latencyMs: Date.now() - start };
      }
      if (res.status === 404) {
        lastErr = new Error(`404 未找到接口（已尝试 ${url}）`);
        continue;
      }
      throw new Error(`API 错误 ${res.status}: ${errMsg(data, res.status)}`);
    } catch (e) {
      if (e.name === 'AbortError') throw new Error('请求超时（25 秒），请检查网络或 Base URL');
      if (e instanceof TypeError) {
        lastErr = new Error(`网络错误：无法连接 ${url}`);
        continue;
      }
      throw e;
    } finally {
      clearTimeout(timer);
    }
  }
  throw lastErr || new Error('连接失败');
}

async function testProvider(p) {
  if (!p.baseUrl) throw new Error('请先填写 Base URL');
  if (!p.apiKey) throw new Error('请先填写 API Key');
  const r = await chatRequest(p);
  return { ok: true, model: r.model, latencyMs: r.latencyMs };
}

async function listModels(p) {
  if (!p.baseUrl) throw new Error('请先填写 Base URL');
  if (!p.apiKey) throw new Error('请先填写 API Key');
  const urls = candidates(p.baseUrl, '/models');
  let lastErr = null;
  for (const url of urls) {
    try {
      const res = await fetch(url, { headers: { Authorization: `Bearer ${p.apiKey}` } });
      const data = await res.json().catch(() => ({}));
      if (res.status === 404) {
        lastErr = new Error('该提供商不支持 /models 接口，请手动填写模型名');
        continue;
      }
      if (!res.ok) throw new Error(`API 错误 ${res.status}: ${errMsg(data, res.status)}`);
      const ids = (data.data || []).map(m => m && m.id).filter(Boolean);
      if (!ids.length) throw new Error('接口返回了空模型列表');
      return ids;
    } catch (e) {
      if (e instanceof TypeError) {
        lastErr = new Error(`网络错误：无法连接 ${url}`);
        continue;
      }
      throw e;
    }
  }
  throw lastErr || new Error('获取模型列表失败');
}

module.exports = { testProvider, listModels };
