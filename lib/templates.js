'use strict';
// 内置提供商模板（以国内大模型为主，全部为 OpenAI 兼容接口）

const TEMPLATES = [
  {
    id: 'deepseek', name: 'DeepSeek', icon: '深', color: '#4D6BFE',
    baseUrl: 'https://api.deepseek.com', envKey: 'DEEPSEEK_API_KEY', wireApi: 'responses',
    models: ['deepseek-chat', 'deepseek-reasoner', 'deepseek-v4-flash', 'deepseek-v4-pro'],
    reasoningModels: ['deepseek-reasoner', 'deepseek-v4-pro']
  },
  {
    id: 'moonshot', name: 'Kimi（月之暗面）', icon: 'K', color: '#10A37F',
    baseUrl: 'https://api.moonshot.cn/v1', envKey: 'MOONSHOT_API_KEY', wireApi: 'responses',
    models: ['kimi-latest', 'kimi-thinking-preview', 'kimi-k2-turbo-preview', 'moonshot-v1-128k'],
    reasoningModels: ['kimi-thinking-preview']
  },
  {
    id: 'zhipu', name: '智谱 GLM', icon: '智', color: '#3B82F6',
    baseUrl: 'https://open.bigmodel.cn/api/paas/v4', envKey: 'ZHIPU_API_KEY', wireApi: 'responses',
    models: ['glm-4.7', 'glm-4.6', 'glm-4.5', 'glm-4.5-air', 'glm-4.5-flash', 'glm-4-plus', 'glm-4-flash'],
    reasoningModels: ['glm-4.7', 'glm-4.6', 'glm-4.5']
  },
  {
    id: 'qwen', name: '通义千问 Qwen', icon: '通', color: '#615CED',
    baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1', envKey: 'DASHSCOPE_API_KEY', wireApi: 'responses',
    models: ['qwen3-coder-plus', 'qwen3-coder', 'qwen3-max', 'qwen3-plus', 'qwen3-235b-a22b', 'qwen-max-latest', 'qwen-plus-latest'],
    reasoningModels: ['qwen3-max']
  },
  {
    id: 'doubao', name: '豆包（火山方舟）', icon: '豆', color: '#3370FF',
    baseUrl: 'https://ark.cn-beijing.volces.com/api/v3', envKey: 'ARK_API_KEY', wireApi: 'responses',
    models: ['doubao-seed-1-6', 'doubao-pro-32k', 'doubao-lite-32k'],
    reasoningModels: ['doubao-seed-1-6']
  },
  {
    id: 'siliconflow', name: '硅基流动 SiliconFlow', icon: '硅', color: '#00C4B4',
    baseUrl: 'https://api.siliconflow.cn/v1', envKey: 'SILICONFLOW_API_KEY', wireApi: 'responses',
    models: ['deepseek-ai/DeepSeek-V3.2', 'deepseek-ai/DeepSeek-R1', 'Qwen/Qwen3-Coder-480B-A35B', 'Qwen/Qwen3-235B-A22B'],
    reasoningModels: ['deepseek-ai/DeepSeek-R1']
  },
  {
    id: 'yi', name: '零一万物 Yi', icon: '零', color: '#7C3AED',
    baseUrl: 'https://api.lingyiwanwu.com/v1', envKey: 'LINGYIWANWU_API_KEY', wireApi: 'responses',
    models: ['yi-lightning', 'yi-large'],
    reasoningModels: []
  },
  {
    id: 'minimax', name: 'MiniMax 海螺', icon: 'M', color: '#E8604C',
    baseUrl: 'https://api.minimax.chat/v1', envKey: 'MINIMAX_API_KEY', wireApi: 'responses',
    models: ['MiniMax-Text-01', 'MiniMax-M2'],
    reasoningModels: []
  },
  {
    id: 'stepfun', name: '阶跃星辰 StepFun', icon: '阶', color: '#F59E0B',
    baseUrl: 'https://api.stepfun.com/v1', envKey: 'STEPFUN_API_KEY', wireApi: 'responses',
    models: ['step-2-16k', 'step-2-mini', 'step-1-8k'],
    reasoningModels: ['step-2-16k']
  },
  {
    id: 'baidu', name: '百度千帆 ERNIE', icon: '百', color: '#2932E1',
    baseUrl: 'https://qianfan.baidubce.com/v2', envKey: 'BAIDU_API_KEY', wireApi: 'responses',
    models: ['ernie-4.5-turbo-128k', 'ernie-4.5-8k', 'ernie-x1-32k-preview', 'deepseek-r1', 'deepseek-v3'],
    reasoningModels: ['ernie-x1-32k-preview']
  },
  {
    id: 'hunyuan', name: '腾讯混元 Hunyuan', icon: '混', color: '#00D26A',
    baseUrl: 'https://api.hunyuan.cloud.tencent.com/v1', envKey: 'HUNYUAN_API_KEY', wireApi: 'responses',
    models: ['hunyuan-turbos-latest', 'hunyuan-turbo-latest', 'hunyuan-standard-latest', 'hunyuan-code-8k'],
    reasoningModels: ['hunyuan-turbos-latest']
  },
  {
    id: 'baichuan', name: '百川智能 Baichuan', icon: '百', color: '#D97706',
    baseUrl: 'https://api.baichuan-ai.com/v1', envKey: 'BAICHUAN_API_KEY', wireApi: 'responses',
    models: ['Baichuan4', 'Baichuan4-Turbo'],
    reasoningModels: []
  },
  {
    id: 'openai', name: 'OpenAI', icon: 'O', color: '#10A37F',
    baseUrl: 'https://api.openai.com/v1', envKey: 'OPENAI_API_KEY', wireApi: 'responses',
    models: ['gpt-5', 'gpt-5-mini', 'gpt-4.1', 'o3'],
    reasoningModels: ['gpt-5', 'o3']
  },
  {
    id: 'openrouter', name: 'OpenRouter 聚合', icon: 'R', color: '#8B5CF6',
    baseUrl: 'https://openrouter.ai/api/v1', envKey: 'OPENROUTER_API_KEY', wireApi: 'responses',
    models: ['openai/gpt-5', 'deepseek/deepseek-chat', 'anthropic/claude-sonnet-4'],
    reasoningModels: []
  }
];

function templateToProvider(t) {
  return {
    id: t.id,
    name: t.name,
    icon: t.icon || t.id.slice(0, 1).toUpperCase(),
    color: t.color || '#5B8CFF',
    baseUrl: t.baseUrl,
    envKey: t.envKey,
    wireApi: t.wireApi || 'responses',
    models: (t.models || []).slice(),
    reasoningModels: (t.reasoningModels || []).slice(),
    defaultModel: (t.models || [])[0] || '',
    defaultReasoningModel: (t.reasoningModels || [])[0] || '',
    useModelProviderKey: true,
    apiKey: '',
    builtin: true
  };
}

module.exports = { TEMPLATES, templateToProvider };
