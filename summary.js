const finite = value => typeof value === 'number' && Number.isFinite(value) && value >= 0;
function compact(value) {
  for (const [size, suffix] of [[1e9, 'B'], [1e6, 'M'], [1e3, 'k']]) {
    if (value >= size) return `${(value / size).toFixed(1).replace(/\.0$/, '')}${suffix}`;
  }
  return String(Math.round(value));
}
function duration(ms) {
  const seconds = Math.max(0, Math.floor(ms / 1000));
  if (seconds >= 3600) return `${Math.floor(seconds / 3600)}h${Math.floor(seconds % 3600 / 60)}m`;
  if (seconds >= 60) return `${Math.floor(seconds / 60)}m${seconds % 60}s`;
  return `${seconds}s`;
}
function sum(messages, getter) {
  const values = messages.map(getter).filter(finite);
  return values.length ? values.reduce((a, b) => a + b, 0) : undefined;
}

export function runSummary(run, expanded, now = Date.now()) {
  const messages = run.messages ?? [];
  const kinds = new Map();
  for (const part of run.parts) kinds.set(part.tool ?? 'tool', (kinds.get(part.tool ?? 'tool') ?? 0) + 1);
  const errors = run.parts.filter(p => p.state.status === 'error').length;
  const failed = run.error || errors > 0;
  const status = failed ? '!' : run.complete ? '✓' : '◌';
  const title = `${expanded ? '▾' : '▸'} ${status} Run (${run.parts.length} calls · ${messages.length} turns)`
    + (kinds.size ? ` · ${[...kinds].map(([name, count]) => `${name} ×${count}`).join(' · ')}` : '')
    + (errors ? ` · ${errors} lỗi` : '')
    + (!run.complete && !run.error ? ' · đang chạy' : '')
    + (run.partial ? ' · lịch sử chưa đủ' : '');

  const metrics = [];
  const starts = messages.map(m => m.time?.created).filter(finite);
  const start = finite(run.userTime) ? run.userTime : starts.length ? Math.min(...starts) : undefined;
  const ends = messages.map(m => m.time?.completed).filter(finite);
  const end = run.complete || run.error ? (ends.length ? Math.max(...ends) : undefined) : now;
  if (finite(start) && finite(end) && end >= start) metrics.push(`${run.complete || run.error ? 'took' : 'elapsed'} ${duration(end - start)}`);
  const tokenValues = [
    ['↑', m => m.tokens?.input], ['↓', m => m.tokens?.output],
    ['R', m => m.tokens?.cache?.read], ['W', m => m.tokens?.cache?.write],
    ['think ', m => m.tokens?.reasoning],
  ].flatMap(([label, getter]) => {
    const value = sum(messages, getter);
    return value === undefined || (['W', 'think '].includes(label) && value === 0) ? [] : [`${label}${compact(value)}`];
  });
  if (tokenValues.length) metrics.push(`tok ${tokenValues.join(' ')}`);
  const cost = sum(messages, m => m.cost);
  if (cost !== undefined) metrics.push(`$${cost.toFixed(3)}`);
  if (finite(start)) metrics.push(`at ${new Date(start).toLocaleString('sv-SE', {hour12: false})}`);

  const models = [...new Set(messages.filter(m => m.modelID).map(m => `${m.providerID ? m.providerID + '/' : ''}${m.modelID}`))];
  const tasks = run.parts.filter(p => p.tool === 'task');
  const sessions = new Set(tasks.map(p => p.state.metadata?.sessionId ?? p.state.metadata?.sessionID).filter(Boolean));
  const modelLine = [models.length ? `model ${models.join(' → ')}` : '',
    tasks.length ? `subagents ${tasks.length} calls${sessions.size ? ` · ${sessions.size} session${sessions.size === 1 ? '' : 's'}` : ''}` : '',
  ].filter(Boolean).join(' · ');
  return {title, metrics: metrics.join(' · '), models: modelLine, status: failed ? 'error' : run.complete ? 'success' : 'running'};
}
