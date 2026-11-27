// Usage: BOT_TOKEN=... WEBHOOK_SECRET=... node scripts/set-webhook.mjs https://<worker>.workers.dev/webhook
// Stop the local long-polling bot first; pending updates (kept 24h by Telegram) are delivered to the webhook.
const [url] = process.argv.slice(2);
const { BOT_TOKEN, WEBHOOK_SECRET } = process.env;
if (!url || !BOT_TOKEN || !WEBHOOK_SECRET) { console.error('need url arg, BOT_TOKEN, WEBHOOK_SECRET'); process.exit(1); }
const api = async (m, body) => (await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/${m}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body || {}) })).json();
console.log('setWebhook', JSON.stringify(await api('setWebhook', { url, secret_token: WEBHOOK_SECRET, max_connections: 1, allowed_updates: ['message', 'edited_message', 'callback_query', 'my_chat_member', 'chat_member', 'pre_checkout_query'] })));
const info = (await api('getWebhookInfo')).result;
console.log('getWebhookInfo', JSON.stringify({ url: info.url, pending: info.pending_update_count, last_error_date: info.last_error_date, last_error_message: info.last_error_message, max_connections: info.max_connections, allowed_updates: info.allowed_updates }));
