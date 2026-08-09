'use strict';
// Codex CLI 配置文件生成与合并逻辑（纯 Node，可独立测试）

function esc(v) {
  return String(v == null ? '' : v).replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

// 生成完整的新 config.toml
function generateConfigToml(p) {
  const L = [];
  L.push(`model = "${esc(p.defaultModel)}"`);
  if (p.defaultReasoningModel) L.push(`model_reasoning = "${esc(p.defaultReasoningModel)}"`);
  if (p.useModelProviderKey !== false) L.push(`model_provider = "${esc(p.id)}"`);
  L.push('');
  L.push(`[model_providers.${esc(p.id)}]`);
  L.push(`name = "${esc(p.name)}"`);
  L.push(`base_url = "${esc(p.baseUrl)}"`);
  L.push(`env_key = "${esc(p.envKey)}"`);
  L.push(`wire_api = "${esc(p.wireApi || 'chat')}"`);
  return `# Managed by Codex Switcher (${new Date().toISOString()})\n` + L.join('\n') + '\n';
}

// 在已有 config.toml 基础上合并：
//  - 替换顶层 model / model_reasoning / model_provider
//  - 保留其它顶层配置和其它小节（如 [mcp_servers]）
//  - 覆盖当前提供商的 [model_providers.X] 小节，保留其它提供商小节
function mergeConfigToml(existing, p) {
  const lines = String(existing || '').split(/\r?\n/);
  const kept = [];
  let inSection = null; // null=顶层, 'other'=非 model_providers 小节, 其他值=model_providers.<key>
  let buf = [];
  const flush = () => {
    // 保留：非 model_providers 小节，或其它提供商的 model_providers 小节；丢弃当前提供商旧小节
    if (inSection && inSection !== p.id) kept.push(...buf);
    buf = [];
  };
  for (const line of lines) {
    const t = line.trim();
    if (t.startsWith('[') && t.endsWith(']')) {
      flush();
      const m = t.match(/^\[model_providers\.([^\]]+)\]$/);
      if (m) {
        inSection = m[1];
        buf = [line];
      } else {
        inSection = 'other';
        buf = [line];
      }
    } else if (inSection === null) {
      if (!/^(model|model_reasoning|model_provider)\s*=/.test(t) && !t.startsWith('# Managed by Codex Switcher')) kept.push(line);
    } else {
      buf.push(line);
    }
  }
  flush();

  const providerLines = [
    `[model_providers.${esc(p.id)}]`,
    `name = "${esc(p.name)}"`,
    `base_url = "${esc(p.baseUrl)}"`,
    `env_key = "${esc(p.envKey)}"`,
    `wire_api = "${esc(p.wireApi || 'chat')}"`
  ];

  let out = `# Managed by Codex Switcher (${new Date().toISOString()})\n`;
  out += `model = "${esc(p.defaultModel)}"\n`;
  if (p.defaultReasoningModel) out += `model_reasoning = "${esc(p.defaultReasoningModel)}"\n`;
  if (p.useModelProviderKey !== false) out += `model_provider = "${esc(p.id)}"\n`;
  out += '\n';
  const keptText = kept.join('\n').replace(/\n{3,}/g, '\n\n').trim();
  if (keptText) out += keptText + '\n\n';
  out += providerLines.join('\n') + '\n';
  return out;
}

function parseActiveProviderId(text) {
  const m = String(text || '').match(/^model_provider\s*=\s*"([^"]+)"/m);
  return m ? m[1] : null;
}

function parseActiveModel(text) {
  const m = String(text || '').match(/^model\s*=\s*"([^"]+)"/m);
  return m ? m[1] : null;
}

module.exports = { generateConfigToml, mergeConfigToml, parseActiveProviderId, parseActiveModel };
