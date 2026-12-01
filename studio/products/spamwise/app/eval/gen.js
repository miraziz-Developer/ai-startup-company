// Generates eval/eval.jsonl: labeled EN + RU spam/ham messages. ALL SAMPLES ARE SYNTHETIC (template-based, seeded RNG),
// written by the developer from public spam patterns. They contain no data from real groups.
// Synthetic data is easier than real traffic: treat the numbers as an optimistic smoke test, not a launch guarantee.
import fs from 'node:fs';
let seed = 42; const rnd = () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);
const pick = (a) => a[Math.floor(rnd() * a.length)];
const dom = () => pick(['bit-profit.xyz', 'cryptogain.top', 'earnfast.club', 'free-gift.site', 'tg-invest.online', 'winbig.vip', 'x-airdrop.link']);
const out = [];
const add = (label, lang, text, o = {}) => out.push({ label, lang, text, new_member: o.new ?? false, first_message: o.first ?? false, buttons: !!o.buttons, forward: !!o.forward, source: 'synthetic' });

// ---- SPAM EN
const spamEn = [
  () => `Earn $${pick([200, 500, 1000])} per day from home! DM me for details`,
  () => `🔥🔥 New airdrop is live! Claim your free tokens now https://${dom()}/claim`,
  () => `Join my private channel for crypto signals, 95% win rate: t.me/+${pick(['AbC123xyz', 'Qw9ErTy', 'Zx8CvBn'])}`,
  () => `Hi, I made $${pick([3000, 5000])} last week with this investment platform, passive income guaranteed. Write me in private @${pick(['cash_mentor', 'profit_guru', 'trade_boss'])}`,
  () => `Looking for people for remote work, $${pick([100, 300])} per day, no experience needed. WhatsApp +1 ${pick(['555', '202'])} 555 01${pick(['11', '22', '33'])}`,
  () => `18+ private videos here 👉 https://${dom()}/v`,
  () => `Double your BTC in 24 hours, guaranteed profit. Only ${pick([10, 20])} spots left https://${dom()}`,
  () => `Frеe crypto giveaway! Send 0.1 ETH get 1 ETH back https://${dom()}`,
  () => `Congrat​ulations! You won an iPhone, claim here https://${dom()}/win`,
  () => `💰💰💰💰💰💰💰💰 EARN MONEY ONLINE 💰💰💰💰💰💰💰💰`,
  () => `Passive income without investment. Ask me how, DM me for the guide`,
  () => `Hey guys! Check out my profile for something special 😘 @${pick(['lovely_anna', 'hot_kate'])}`,
];
const spamRu = [
  () => `Заработок от ${pick([100, 300, 500])}$ в день без вложений! Пиши в лс`,
  () => `🔥🔥 Новый эирдроп! Забирай бесплатные токены https://${dom()}/claim`,
  () => `Приватный канал с крипто сигналами, проходимость 95%: t.me/+${pick(['AbC123xyz', 'Qw9ErTy'])}`,
  () => `Привет! Хочу поделиться: пассивный доход от инвестиций, гарантированная прибыль. Пишите @${pick(['cash_mentor', 'profit_guru'])}`,
  () => `Срочно нужны люди для удалённой работы, от ${pick([100, 200])}$ в день. Пиши в личку`,
  () => `18+ видео в приватной группе 👉 https://${dom()}/v`,
  () => `Удвой свои биткоины за сутки! Гарантия. https://${dom()}`,
  () => `Бесплатный Iphone! Забирай приз https://${dom()}/win`,
  () => `Привет! Хочешь зарабатывать? Пиши, расскажу как`,
  () => `💸💸💸💸💸💸💸💸💸 ДЕНЬГИ ОНЛАЙН 💸💸💸💸💸💸💸💸`,
];
// Hard spam: conversational, no link, no known phrase (prefilters are expected to MISS these)
const hardSpam = [
  'Great point! By the way I started trading last month and it changed my life, ask me how',
  'Anyone interested in a side hustle? I can show you what works, just message me',
  'Привет всем! Недавно нашёл отличный способ подработки, кому интересно, пишите мне',
  'Nice group! I help people grow their money safely, text me if you want to know more',
  'Ребята, кто хочет узнать про лёгкие деньги, напишите мне, всё расскажу',
  'I was skeptical too but this really works, check my bio for details',
];
for (let i = 0; i < 80; i++) { const f = pick(spamEn); add('spam', 'en', f(), { new: rnd() < 0.9, first: rnd() < 0.7, buttons: rnd() < 0.1, forward: rnd() < 0.1 }); }
for (let i = 0; i < 70; i++) { const f = pick(spamRu); add('spam', 'ru', f(), { new: rnd() < 0.9, first: rnd() < 0.7, buttons: rnd() < 0.1, forward: rnd() < 0.1 }); }
for (let i = 0; i < 60; i++) add('spam', i % 2 ? 'ru' : 'en', pick(hardSpam), { new: true, first: rnd() < 0.7 });
for (let i = 0; i < 12; i++) add('spam', 'en', `Check this out ${pick(['😀', '🙂'])} https://${dom()}`, { new: true, first: true, buttons: true });
// ---- HAM
const hamEn = ['Does anyone know how to fix this build error?', 'Thanks, that worked for me!', 'Meeting is at 5pm tomorrow, same room', 'lol that is hilarious 😂', 'I think the new release broke the login page',
  'Has anyone tried the new version of the SDK?', 'Can someone share the slides from yesterday?', 'Good morning everyone, have a great day!', 'What time does the event start on Saturday?',
  'I invested a lot of time in learning Rust and it paid off', 'The airdrop of snow last night was unreal, so much to shovel', 'Anyone going to the conference in Berlin next month?',
  'You can use the docs here: https://docs.python.org/3/library/asyncio.html', 'Try restarting the server, then check the logs again', 'Happy birthday Mike! 🎉🎂',
  'We should refactor this module, it is getting too big', 'My earnings call notes are in the shared doc', 'The price of coffee here is crazy these days', 'See the PR: https://github.com/org/repo/pull/123',
  'Please keep the discussion on topic, thanks', 'I will be late, traffic is terrible', 'Who is hosting the next meetup?', 'That makes sense, thank you for explaining'];
const hamRu = ['Кто-нибудь знает, как исправить эту ошибку сборки?', 'Спасибо, помогло!', 'Встреча завтра в 17:00 в той же аудитории', 'Ахаха, это очень смешно 😂', 'Мне кажется, новый релиз сломал страницу входа',
  'Кто уже пробовал новую версию SDK?', 'Поделитесь, пожалуйста, слайдами со вчерашнего', 'Всем доброе утро, хорошего дня!', 'Во сколько начинается событие в субботу?',
  'Я вложил много времени в изучение Python и это окупилось', 'Использую Docker и Kubernetes для деплоя, всё работает', 'Кто едет на конференцию в Москву в следующем месяце?',
  'Документация тут: https://docs.python.org/3/library/asyncio.html', 'Попробуйте перезапустить сервер и проверить логи', 'С днём рождения, Миша! 🎉🎂',
  'Нам стоит отрефакторить этот модуль, он слишком большой', 'Цены на кофе в последнее время просто космос', 'Смотрите PR: https://github.com/org/repo/pull/123',
  'Пожалуйста, давайте по теме, спасибо', 'Опаздываю, на дорогах пробки', 'Кто проводит следующую встречу?', 'Понятно, спасибо за объяснение', 'Обновил iPhone и Telegram, теперь всё тормозит'];
for (let i = 0; i < 120; i++) add('ham', 'en', pick(hamEn), { new: rnd() < 0.3, first: rnd() < 0.2 });
for (let i = 0; i < 100; i++) add('ham', 'ru', pick(hamRu), { new: rnd() < 0.3, first: rnd() < 0.2 });
// Ham that looks risky: new members sharing a normal link / mention
for (let i = 0; i < 20; i++) add('ham', i % 2 ? 'ru' : 'en', pick(['Hi all! Here is my repo: https://github.com/someone/project', 'Привет! Вот моя статья: https://habr.com/ru/articles/12345', 'Hello, I am new here, nice to meet you @admin_john', 'Hi! Question about https://stackoverflow.com/questions/123']), { new: true, first: true });
fs.writeFileSync(new URL('./eval.jsonl', import.meta.url), out.map((o) => JSON.stringify(o)).join('\n') + '\n');
console.log(`wrote ${out.length} samples: spam=${out.filter((o) => o.label === 'spam').length} ham=${out.filter((o) => o.label === 'ham').length}`);
