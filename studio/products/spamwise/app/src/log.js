// Structured logs: event name + IDs/reasons only. NEVER pass message text here.
export function createLogger(sink = (line) => console.log(line)) {
  const emit = (level, event, fields = {}) => sink(JSON.stringify({ t: new Date().toISOString(), level, event, ...fields }));
  return {
    info: (e, f) => emit('info', e, f),
    warn: (e, f) => emit('warn', e, f),
    error: (e, f) => emit('error', e, f),
  };
}
