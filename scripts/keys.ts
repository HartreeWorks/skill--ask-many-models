/**
 * API key profiles
 *
 * Keys live in `.env` (no profile) or `.env.<profile>` in the skill directory.
 * Choose a profile with `--keys <profile>` or the AMM_KEYS environment
 * variable. A named profile loads only its own file and clears any provider
 * keys inherited from the shell, so a provider missing from the profile fails
 * instead of silently billing another account.
 *
 * If data/user-defaults.json defines `key_profiles` ({ name: "when to use" }),
 * queries refuse to run until a profile is chosen.
 */

import { config as dotenvConfig } from 'dotenv';
import { existsSync, readdirSync, readFileSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';

const SKILL_DIR = join(dirname(fileURLToPath(import.meta.url)), '..');

export const API_KEY_VARS = [
  'OPENAI_API_KEY',
  'ANTHROPIC_API_KEY',
  'GOOGLE_GENERATIVE_AI_API_KEY',
  'GEMINI_API_KEY',
  'XAI_API_KEY',
  'MISTRAL_API_KEY',
  'OPENROUTER_API_KEY',
];

const PROVIDER_KEY_VARS: Record<string, string[]> = {
  openai: ['OPENAI_API_KEY'],
  'openai-deep': ['OPENAI_API_KEY'],
  anthropic: ['ANTHROPIC_API_KEY'],
  google: ['GOOGLE_GENERATIVE_AI_API_KEY'],
  'gemini-deep': ['GEMINI_API_KEY', 'GOOGLE_GENERATIVE_AI_API_KEY'],
  xai: ['XAI_API_KEY'],
  mistral: ['MISTRAL_API_KEY'],
  openrouter: ['OPENROUTER_API_KEY'],
};

// Error message when the active profile has no key for this provider
export function missingKeyError(provider: string): string | undefined {
  const vars = PROVIDER_KEY_VARS[provider];
  if (!vars || vars.some((name) => process.env[name])) return undefined;
  return `${vars[0]} is not set in key profile ${selectedKeyProfile() ?? 'default (.env)'}`;
}

export function selectedKeyProfile(argv: string[] = process.argv): string | undefined {
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--keys') return argv[i + 1];
    if (argv[i].startsWith('--keys=')) return argv[i].slice('--keys='.length);
  }
  return process.env.AMM_KEYS || undefined;
}

export function availableKeyProfiles(): string[] {
  return readdirSync(SKILL_DIR)
    .filter((f) => f.startsWith('.env.') && f !== '.env.example')
    .map((f) => f.slice('.env.'.length));
}

// Routing rules from data/user-defaults.json, if any
export function keyProfileRules(): Record<string, string> | undefined {
  const path = join(SKILL_DIR, 'data', 'user-defaults.json');
  if (!existsSync(path)) return undefined;
  const rules = JSON.parse(readFileSync(path, 'utf-8')).key_profiles;
  return rules && Object.keys(rules).length > 0 ? rules : undefined;
}

export function loadApiKeys(profile: string | undefined = selectedKeyProfile()): void {
  if (!profile) {
    dotenvConfig({ path: join(SKILL_DIR, '.env'), override: true, quiet: true });
    return;
  }

  const path = join(SKILL_DIR, `.env.${profile}`);
  if (!existsSync(path)) {
    console.error(`Unknown key profile "${profile}". Available: ${availableKeyProfiles().join(', ') || 'none'}`);
    process.exit(1);
  }
  for (const name of API_KEY_VARS) delete process.env[name];
  dotenvConfig({ path, override: true, quiet: true });
}

// Exit with guidance when profiles are configured but none was chosen
export function requireKeyProfileIfConfigured(profile: string | undefined = selectedKeyProfile()): void {
  const rules = keyProfileRules();
  if (!rules || profile) return;
  console.error('Choose an API key profile with --keys <profile>:');
  for (const [name, useWhen] of Object.entries(rules)) {
    console.error(`  ${name}: ${useWhen}`);
  }
  process.exit(1);
}
