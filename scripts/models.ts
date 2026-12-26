/**
 * Model definitions and Vercel AI SDK provider setup
 */

import { openai } from '@ai-sdk/openai';
import { google } from '@ai-sdk/google';
import { xai } from '@ai-sdk/xai';
import { createAnthropic } from '@ai-sdk/anthropic';
import { mistral } from '@ai-sdk/mistral';
import { createOpenAICompatible } from '@ai-sdk/openai-compatible';
import type { LanguageModel } from 'ai';

export interface ModelConfig {
  provider: 'openai' | 'google' | 'xai' | 'anthropic' | 'mistral' | 'openrouter' | 'openai-deep' | 'gemini-deep';
  display_name?: string;
  reasoning?: boolean;
  reasoning_effort?: 'low' | 'medium' | 'high' | 'xhigh' | 'max';
  model_id: string;
  type: 'api' | 'browser';
  max_tokens?: number;
  requires_browser?: boolean;
  async?: boolean;
  url?: string;
  mode?: string;
  typical_duration_minutes?: number;
  slow?: boolean;
  timeout_seconds?: number;
  deep_research?: boolean;
  poll_interval_ms?: number;
  web_search?: boolean;
  /** Model accepts image input. Single source of truth — do not duplicate. */
  vision?: boolean;
  /** OpenRouter provider routing, merged over the zero-data-retention default */
  openrouter_provider?: Record<string, unknown>;
}

export interface PresetConfig {
  description: string;
  models: string[];
  timeout_seconds?: number;
  async?: boolean;
  requires_browser?: boolean;
}

export interface Config {
  presets: Record<string, PresetConfig>;
  models: Record<string, ModelConfig>;
  defaults: {
    preset: string;
    synthesis_depth: string;
    max_tokens: number;
  };
  synthesis_depths: Record<string, string>;
}

/**
 * Create a Vercel AI SDK model instance from config
 */
export function createModel(modelName: string, config: Config): LanguageModel | null {
  const modelConfig = config.models[modelName];

  if (!modelConfig) {
    console.error(`Unknown model: ${modelName}`);
    return null;
  }

  if (modelConfig.type === 'browser') {
    // Browser-based models are handled separately by Claude
    return null;
  }

  switch (modelConfig.provider) {
    case 'openai':
      return openai.responses(modelConfig.model_id);
    case 'google':
      return google(modelConfig.model_id);
    case 'xai':
      return xai.responses(modelConfig.model_id);
    case 'anthropic': {
      const anthropicProvider = createAnthropic({
        baseURL: 'https://api.anthropic.com/v1',
      });
      return anthropicProvider(modelConfig.model_id);
    }
    case 'mistral':
      return mistral(modelConfig.model_id);
    case 'openrouter':
      return createOpenAICompatible({
        name: 'openrouter',
        baseURL: 'https://openrouter.ai/api/v1',
        apiKey: process.env.OPENROUTER_API_KEY,
        headers: { 'X-Title': 'ask-many-models' },
      }).chatModel(modelConfig.model_id);
    case 'openai-deep':
    case 'gemini-deep':
      // Deep research models are handled separately, not via Vercel AI SDK
      return null;
    default:
      console.error(`Unknown provider: ${modelConfig.provider}`);
      return null;
  }
}

/**
 * Get models for a preset, separating API and browser models
 */
export function getPresetModels(presetName: string, config: Config): {
  apiModels: string[];
  browserModels: string[];
} {
  const preset = config.presets[presetName];

  if (!preset) {
    throw new Error(`Unknown preset: ${presetName}`);
  }

  const apiModels: string[] = [];
  const browserModels: string[] = [];

  for (const modelName of preset.models) {
    const modelConfig = config.models[modelName];
    if (!modelConfig) {
      console.warn(`Unknown model in preset: ${modelName}`);
      continue;
    }

    if (modelConfig.type === 'browser' || modelConfig.requires_browser) {
      browserModels.push(modelName);
    } else {
      apiModels.push(modelName);
    }
  }

  return { apiModels, browserModels };
}

/**
 * Check if a preset requires browser capabilities
 */
export function presetRequiresBrowser(presetName: string, config: Config): boolean {
  const { browserModels } = getPresetModels(presetName, config);
  return browserModels.length > 0;
}

/**
 * List available presets
 */
export function listPresets(config: Config): void {
  console.log('\nAvailable presets:\n');
  for (const [name, preset] of Object.entries(config.presets)) {
    const { apiModels, browserModels } = getPresetModels(name, config);
    const browserNote = browserModels.length > 0 ? ' (requires --chrome)' : '';
    console.log(`  ${name}${browserNote}`);
    console.log(`    ${preset.description}`);
    console.log(`    Models: ${preset.models.join(', ')}`);
    console.log('');
  }
}

/**
 * Print the interactive selection menu.
 *
 * This is the single source of truth for what the skill offers the user —
 * both lists are rendered from models.json, so adding or renaming a model or
 * preset there is the only edit needed.
 */
export function printMenu(config: Config, options: { pick?: boolean } = {}): void {
  if (options.pick) {
    console.log('\nAvailable models:\n');
    const names = Object.keys(config.models);
    names.forEach((name, i) => {
      const model = config.models[name];
      const tags: string[] = [];
      if (model.vision) tags.push('vision');
      if (model.slow) tags.push('slow');
      if (model.deep_research) tags.push('deep research');
      if (model.type === 'browser') tags.push('requires --chrome');
      const tagNote = tags.length > 0 ? ` [${tags.join(', ')}]` : '';
      console.log(`  ${i + 1}. ${name} — ${model.display_name ?? name} (${model.provider})${tagNote}`);
    });
    console.log('\nEnter numbers (e.g. 1,2,5). Add SYS for a custom system prompt (e.g. "1,3 SYS"):\n');
    return;
  }

  console.log('\nWhich models should I query?\n');
  const presetNames = Object.keys(config.presets);
  presetNames.forEach((name, i) => {
    const preset = config.presets[name];
    const recommended = name === config.defaults.preset ? '  ← default' : '';
    const models = preset.models
      .map(m => config.models[m]?.display_name ?? m)
      .join(', ');
    console.log(`  ${i + 1}. ${name} — ${preset.description}${recommended}`);
    console.log(`     ${models}`);
  });
  console.log(`  ${presetNames.length + 1}. pick — choose individual models`);
  console.log('\nTo use a custom system prompt, add SYS after the number (e.g. "1 SYS").');
  console.log(`\nEnter a number (1-${presetNames.length + 1}):\n`);
}

/**
 * Check if a model is a deep research model
 */
export function isDeepResearchModel(modelName: string, config: Config): boolean {
  const modelConfig = config.models[modelName];
  return modelConfig?.deep_research === true;
}

/**
 * Get deep research models from a list
 */
export function getDeepResearchModels(modelNames: string[], config: Config): string[] {
  return modelNames.filter(name => isDeepResearchModel(name, config));
}

/**
 * Get non-deep research models from a list
 */
export function getQuickModels(modelNames: string[], config: Config): string[] {
  return modelNames.filter(name => !isDeepResearchModel(name, config));
}

/**
 * List available models
 */
export function listModels(config: Config): void {
  console.log('\nAvailable models:\n');

  console.log('API models:');
  for (const [name, model] of Object.entries(config.models)) {
    if (model.type === 'api') {
      console.log(`  ${name} (${model.provider})`);
    }
  }

  console.log('\nBrowser models (require --chrome):');
  for (const [name, model] of Object.entries(config.models)) {
    if (model.type === 'browser') {
      const asyncNote = model.async ? ' [async]' : '';
      console.log(`  ${name} (${model.provider})${asyncNote}`);
    }
  }
}
