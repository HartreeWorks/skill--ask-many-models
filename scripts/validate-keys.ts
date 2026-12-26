#!/usr/bin/env npx tsx
/**
 * Validate API keys by making simple test requests
 * Returns JSON with validation results for each provider
 */

import { loadApiKeys } from './keys.js';
loadApiKeys();

interface ValidationResult {
  provider: string;
  valid: boolean;
  error?: string;
}

async function validateOpenAI(): Promise<ValidationResult> {
  const key = process.env.OPENAI_API_KEY;
  if (!key || key === 'sk-...' || key.length < 20) {
    return { provider: 'openai', valid: false, error: 'No valid key configured' };
  }

  try {
    const response = await fetch('https://api.openai.com/v1/models', {
      headers: { 'Authorization': `Bearer ${key}` }
    });

    if (response.ok) {
      return { provider: 'openai', valid: true };
    } else if (response.status === 401) {
      return { provider: 'openai', valid: false, error: 'Invalid API key' };
    } else {
      return { provider: 'openai', valid: false, error: `HTTP ${response.status}` };
    }
  } catch (e) {
    return { provider: 'openai', valid: false, error: String(e) };
  }
}

async function validateGoogle(): Promise<ValidationResult> {
  const key = process.env.GOOGLE_GENERATIVE_AI_API_KEY || process.env.GEMINI_API_KEY;
  if (!key || key === '...' || key.length < 20) {
    return { provider: 'google', valid: false, error: 'No valid key configured' };
  }

  try {
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${key}`);

    if (response.ok) {
      return { provider: 'google', valid: true };
    } else if (response.status === 400 || response.status === 401 || response.status === 403) {
      return { provider: 'google', valid: false, error: 'Invalid API key' };
    } else {
      return { provider: 'google', valid: false, error: `HTTP ${response.status}` };
    }
  } catch (e) {
    return { provider: 'google', valid: false, error: String(e) };
  }
}

async function validateXAI(): Promise<ValidationResult> {
  const key = process.env.XAI_API_KEY;
  if (!key || key === '...' || key.length < 20) {
    return { provider: 'xai', valid: false, error: 'No valid key configured' };
  }

  try {
    const response = await fetch('https://api.x.ai/v1/models', {
      headers: { 'Authorization': `Bearer ${key}` }
    });

    if (response.ok) {
      return { provider: 'xai', valid: true };
    } else if (response.status === 401) {
      return { provider: 'xai', valid: false, error: 'Invalid API key' };
    } else {
      return { provider: 'xai', valid: false, error: `HTTP ${response.status}` };
    }
  } catch (e) {
    return { provider: 'xai', valid: false, error: String(e) };
  }
}

async function validateAnthropic(): Promise<ValidationResult> {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key || key === '...' || key.length < 20) {
    return { provider: 'anthropic', valid: false, error: 'No valid key configured' };
  }

  try {
    // Anthropic doesn't have a /models endpoint, so we make a minimal completion request
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'x-api-key': key,
        'anthropic-version': '2023-06-01',
        'content-type': 'application/json'
      },
      body: JSON.stringify({
        model: 'claude-haiku-5-5',
        max_tokens: 1,
        messages: [{ role: 'user', content: 'Hi' }]
      })
    });

    if (response.ok) {
      return { provider: 'anthropic', valid: true };
    } else if (response.status === 401) {
      return { provider: 'anthropic', valid: false, error: 'Invalid API key' };
    } else {
      // Could be rate limit or other issue, but key format is valid
      const body = await response.json().catch(() => ({}));
      if (body.error?.type === 'authentication_error') {
        return { provider: 'anthropic', valid: false, error: 'Invalid API key' };
      }
      // Assume valid if we got a non-auth error
      return { provider: 'anthropic', valid: true };
    }
  } catch (e) {
    return { provider: 'anthropic', valid: false, error: String(e) };
  }
}

async function validateMistral(): Promise<ValidationResult> {
  const key = process.env.MISTRAL_API_KEY;
  if (!key || key === '...' || key.length < 20) {
    return { provider: 'mistral', valid: false, error: 'No valid key configured' };
  }

  try {
    const response = await fetch('https://api.mistral.ai/v1/models', {
      headers: { 'Authorization': `Bearer ${key}` }
    });

    if (response.ok) {
      return { provider: 'mistral', valid: true };
    } else if (response.status === 401) {
      return { provider: 'mistral', valid: false, error: 'Invalid API key' };
    } else {
      return { provider: 'mistral', valid: false, error: `HTTP ${response.status}` };
    }
  } catch (e) {
    return { provider: 'mistral', valid: false, error: String(e) };
  }
}

async function validateOpenRouter(): Promise<ValidationResult> {
  const key = process.env.OPENROUTER_API_KEY;
  if (!key || key === 'sk-or-...' || key.length < 20) {
    return { provider: 'openrouter', valid: false, error: 'No valid key configured' };
  }

  try {
    const response = await fetch('https://openrouter.ai/api/v1/key', {
      headers: { 'Authorization': `Bearer ${key}` }
    });

    if (response.ok) {
      return { provider: 'openrouter', valid: true };
    } else if (response.status === 401) {
      return { provider: 'openrouter', valid: false, error: 'Invalid API key' };
    } else {
      return { provider: 'openrouter', valid: false, error: `HTTP ${response.status}` };
    }
  } catch (e) {
    return { provider: 'openrouter', valid: false, error: String(e) };
  }
}

async function main() {
  const args = process.argv.slice(2);
  const provider = args.find((a, i) => !a.startsWith('--keys') && args[i - 1] !== '--keys');

  let results: ValidationResult[];

  if (provider) {
    // Validate single provider
    switch (provider) {
      case 'openai':
        results = [await validateOpenAI()];
        break;
      case 'google':
        results = [await validateGoogle()];
        break;
      case 'xai':
        results = [await validateXAI()];
        break;
      case 'anthropic':
        results = [await validateAnthropic()];
        break;
      case 'mistral':
        results = [await validateMistral()];
        break;
      case 'openrouter':
        results = [await validateOpenRouter()];
        break;
      default:
        console.error(`Unknown provider: ${provider}`);
        process.exit(1);
    }
  } else {
    // Validate all providers in parallel
    results = await Promise.all([
      validateOpenAI(),
      validateGoogle(),
      validateXAI(),
      validateAnthropic(),
      validateMistral(),
      validateOpenRouter()
    ]);
  }

  console.log(JSON.stringify(results, null, 2));

  // Exit with error if any validation failed
  const anyFailed = results.some(r => !r.valid);
  process.exit(anyFailed ? 1 : 0);
}

main().catch(e => {
  console.error(e);
  process.exit(1);
});
