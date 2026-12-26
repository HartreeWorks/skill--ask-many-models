/**
 * Desktop notification wrapper using alerter (macOS)
 */

import { execSync, spawn } from 'child_process';

const ALERTER = '/opt/homebrew/bin/alerter';

interface NotifyOptions {
  title: string;
  message: string;
  subtitle?: string;
  sound?: string;
  open?: string; // URL or file path to open on click
  group?: string; // Group ID for notification management
}

/**
 * Check if alerter is installed
 */
export function isAlerterInstalled(): boolean {
  try {
    execSync(`test -x ${ALERTER}`, { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

/**
 * Send a desktop notification using alerter.
 *
 * alerter blocks until the notification is clicked, dismissed, or times out,
 * so it runs detached from this process. Click-to-open is handled by reading
 * alerter's activation output in the detached shell.
 */
export function notify(options: NotifyOptions): boolean {
  if (!isAlerterInstalled()) {
    console.warn('alerter not installed. Install with: brew install alerter');
    return false;
  }

  const args: string[] = [
    ALERTER,
    '-title',
    options.title,
    '-message',
    options.message,
    '-timeout',
    '120',
  ];

  if (options.subtitle) {
    args.push('-subtitle', options.subtitle);
  }

  if (options.sound) {
    args.push('-sound', options.sound === 'default' ? 'Glass' : options.sound);
  }

  if (options.group) {
    args.push('-group', options.group);
  }

  try {
    let child;
    if (options.open) {
      // A shell is needed here to capture alerter's activation output and
      // conditionally open the target; all interpolated values are quoted.
      const cmd = args.map(shQuote).join(' ');
      const script = `r=$(${cmd}); case "$r" in @CONTENTCLICKED|@ACTIONCLICKED) open ${shQuote(options.open)};; esac`;
      child = spawn('bash', ['-c', script], { detached: true, stdio: 'ignore' });
    } else {
      child = spawn(args[0], args.slice(1), { detached: true, stdio: 'ignore' });
    }
    child.unref();
    return true;
  } catch {
    // Notifications are non-critical - fail silently
    return false;
  }
}

/**
 * Quote a string for safe use in a bash command
 */
function shQuote(str: string): string {
  return `'${str.replace(/'/g, "'\\''")}'`;
}

/**
 * Send notification when multi-model query completes
 */
export function notifyQueryComplete(
  modelCount: number,
  successCount: number,
  outputDir: string
): void {
  const status =
    successCount === modelCount
      ? 'All models responded'
      : `${successCount}/${modelCount} models responded`;

  notify({
    title: 'Ask Many Models',
    message: status,
    subtitle: 'Query complete',
    sound: 'default',
    open: outputDir,
    group: 'ask-many-models',
  });
}

/**
 * Send notification when async request (deep research) completes
 */
export function notifyAsyncComplete(
  requestId: string,
  model: string,
  outputDir: string
): void {
  notify({
    title: 'Ask Many Models',
    message: `${model} response ready`,
    subtitle: `Request ${requestId.slice(0, 8)}...`,
    sound: 'default',
    open: outputDir,
    group: `ask-many-models-${requestId}`,
  });
}

/**
 * Send error notification
 */
export function notifyError(title: string, message: string): void {
  notify({
    title: 'Ask Many Models - Error',
    message,
    subtitle: title,
    sound: 'Basso',
    group: 'ask-many-models-error',
  });
}

/**
 * Send notification when deep research starts
 */
export function notifyDeepResearchStarted(models: string[]): void {
  notify({
    title: 'Ask Many Models',
    message: `Starting ${models.length} deep research model(s)`,
    subtitle: 'This will take 10-20 minutes',
    sound: 'default',
    group: 'ask-many-models-deep-research',
  });
}

/**
 * Send notification when deep research completes
 */
export function notifyDeepResearchComplete(
  model: string,
  status: 'success' | 'error' | 'timeout',
  outputPath: string
): void {
  const statusMessage = status === 'success'
    ? 'completed successfully'
    : status === 'timeout'
    ? 'timed out'
    : 'failed';

  notify({
    title: 'Ask Many Models - Deep Research',
    message: `${model} ${statusMessage}`,
    subtitle: 'Click to view results',
    sound: status === 'success' ? 'default' : 'Basso',
    open: outputPath,
    group: `ask-many-models-deep-${model}`,
  });
}
