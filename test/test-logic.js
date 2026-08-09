'use strict';
// 逻辑自测：配置生成/合并/解析
const { generateConfigToml, mergeConfigToml, parseActiveProviderId } = require('../lib/codex-config');
const { TEMPLATES, templateToProvider } = require('../lib/templates');

let failed = 0;
function assert(cond, msg) {
  if (cond) console.log('  PASS:', msg);
  else { console.log('  FAIL:', msg); failed++; }
}

// 1. 生成全新配置
const deepseek = templateToProvider(TEMPLATES.find(t => t.id === 'deepseek'));
deepseek.defaultModel = 'deepseek-chat';
deepseek.defaultReasoningModel = 'deepseek-reasoner';
const gen = generateConfigToml(deepseek);
console.log('=== 生成全新配置 ===');
console.log(gen);
assert(gen.includes('model = "deepseek-chat"'), '含 model');
assert(gen.includes('model_reasoning = "deepseek-reasoner"'), '含 model_reasoning');
assert(gen.includes('model_provider = "deepseek"'), '含 model_provider');
assert(gen.includes('[model_providers.deepseek]'), '含提供商小节');
assert(gen.includes('wire_api = "responses"'), '含 wire_api');

// 2. 合并已有配置
const existing = [
  '# 已有配置',
  'model = "gpt-5"',
  'model_reasoning = "gpt-5"',
  'temperature = 0.4',
  '',
  '[model_providers.openai]',
  'name = "OpenAI"',
  'base_url = "https://api.openai.com/v1"',
  'env_key = "OPENAI_API_KEY"',
  '',
  '[mcp_servers.filesystem]',
  'command = "npx"',
  'args = ["-y", "@modelcontextprotocol/server-filesystem", "/tmp"]',
  ''
].join('\n');
console.log('=== 合并已有配置 ===');
const merged = mergeConfigToml(existing, deepseek);
console.log(merged);
assert(merged.includes('model = "deepseek-chat"'), '替换 model');
assert(!merged.includes('gpt-5'), '移除旧模型');
assert(merged.includes('model_provider = "deepseek"'), '写入 model_provider');
assert(merged.includes('temperature = 0.4'), '保留顶层其他设置');
assert(merged.includes('[mcp_servers.filesystem]'), '保留其他小节');
assert(merged.includes('command = "npx"'), '保留其他小节内容');
assert(merged.includes('[model_providers.openai]'), '保留其他提供商小节');
assert(merged.includes('[model_providers.deepseek]'), '写入本提供商小节');
assert(parseActiveProviderId(merged) === 'deepseek', '解析活跃提供商');

// 3. 保留多个提供商小节的场景
const multi = [
  'model = "a"',
  '[model_providers.aa]',
  'name = "A"',
  'base_url = "https://a.com"',
  '',
  '[model_providers.bb]',
  'name = "B"',
  'base_url = "https://b.com"'
].join('\n');
const merged2 = mergeConfigToml(multi, deepseek);
assert(merged2.includes('model_providers.aa') && merged2.includes('model_providers.bb') && merged2.includes('model_providers.deepseek'), '保留其他提供商小节并新增');

// 4. 不写 model_provider 的开关
deepseek.useModelProviderKey = false;
const gen2 = generateConfigToml(deepseek);
assert(!gen2.includes('model_provider ='), 'useModelProviderKey=false 时不写 model_provider');

console.log(failed === 0 ? '\nALL TESTS PASSED' : `\n${failed} TEST(S) FAILED`);
process.exit(failed ? 1 : 0);
