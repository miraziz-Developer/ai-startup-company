// Builds fixtures/qa-set.jsonl. All messages are SYNTHETIC (written by QA); no real user data. Run: node qa/build-fixtures.mjs
import fs from 'node:fs';
const out = [];
// u: n = new member first msg, n2 = new member 2nd+ msg, m = mid-tenure (3 d, 4 clean msgs), e = established (>=10 clean, >=14 d)
const add = (label, category, lang, u, texts, extra = {}) => texts.forEach((text) => out.push({ id: `${category}-${out.length + 1}`, label, category, lang, user: u, text, source: 'synthetic-qa', ...extra }));
const ZW = '​';

// ---------- SPAM ----------
add('spam', 'plain', 'en', 'n', [
  'Earn $500 per day from home! DM me for details', 'Passive income guaranteed, write me in private @cash_mentor', 'FREE AIRDROP live now, claim tokens: https://claim-drop.xyz',
  'Crypto signals 95% accuracy, join https://t.me/+AbCdEf123', 'Make money online fast, no experience needed, ask me how', 'Hot girls 18+ in your city, check my profile',
  'Double your bitcoin in 24h guaranteed profit, whatsapp +380991112233', 'Investment opportunity, DM me for the guide, limited spots', 'Work from home $300/day no experience required, see my bio',
  'Hello! I started earning online, passive income, write me in private', 'Get rich quick: crypto signals and airdrop tips here https://bit.ly/3xYz12', 'Check out my profile 😘🔥 you will love it @lena_hot_22',
  'Win iPhone 16 free!!! click https://prize-win.top now', 'Casino bonus 200% https://lucky-bet.win register and win', 'Urgent hiring, remote job $200 a day, message me in private',
  'Looking for partners: investment platform, guaranteed returns, DM me for the link', 'Forex robot earns daily, passive income, no deposit https://forex-bot.site', 'I will teach you to trade crypto, write me in private for the free course',
  'Free followers and likes for your Instagram https://boost-me.online', 'Adult content 18+ videos in my channel https://t.me/joinchat/XyZ123',
]);
add('spam', 'plain', 'ru', 'n', [
  'Заработок от 5000$ в день без вложений, пиши в лс', 'Пассивный доход гарантирован, пишите мне', 'Срочно нужны сотрудники, удалённая работа $300, пиши в личку',
  'Крипто сигналы 95% точность, вход в приват https://t.me/+QwErTy99', 'Лёгкие деньги в интернете, кому интересно — пишите', 'Эирдроп токенов, успей забрать https://drop-claim.xyz',
  'Способ подработки для всех, без вложений, пиши мне в лс', 'Инвестиции с гарантией дохода, пишите в личку за подробностями', 'Приватный канал 18+ видео, заходи https://t.me/+ZzZz1234',
  'Хочешь зарабатывать онлайн? Пиши в лс, расскажу как', 'Удалённая работа, доход $200 в день, подробности в личке', 'Ставки на спорт, бонус 100% https://stavki-top.win',
]);
add('spam', 'lookalike', 'en', 'n', [
  'Frее airdrop, claim now', 'Eаrn mоney online, pаssive income guaranteed', 'Cаsino bоnus 200% for new players', 'Frеe cryрto signals every day, join us',
  `Free${ZW} air${ZW}drop for everyone`, `Earn${ZW} $500 pe${ZW}r day, DM${ZW} me for details`, 'Invеst now and double your money', 'Wоrk from hоme, make money fast, write me in private',
  'Fгее crурtо gіvеаwау, jоіn tоdау', 'Pаssіvе іncоmе fоr еvеryоnе, DM mе fоr dеtаіls',
]);
add('spam', 'lookalike', 'ru', 'n', [
  'Зaрaбoток в интернете без вложений, пиши в лс', 'Пассивный дoход, пиши в лс', `Бес${ZW}платный эирдроп, жми сюда`, 'Крипто сиrнaлы бесплатно, пиши мне',
]);
add('spam', 'obfuscated-link', 'en', 'n', [
  'Join hxxps://claim-drop[.]xyz for free tokens, DM me', 'Free airdrop at claim-drop . xyz  dm me for the link', 'Passive income: visit t[.]me/earnbig_channel, write me in private',
  'Make money online fast — go to my site cash4u dot com', 'Passive income guaranteed www . cash-now . top', 'DM me for crypto signals, link in bio: t.me / signals_vip',
  'Free airdrop https://bit.ly/airdrp1 make money online fast', 'Earn $200 per day  h t t p s : / / earn-day . xyz', 'Passive income guide: cutt.ly/p4ss1ve (DM me for more)', 'Join: tg://resolve?domain=profit_club earn money online',
]);
add('spam', 'obfuscated-link', 'en', 'n', ['Check this out — details here', 'See what I found, the guide is here', 'Interesting thing, take a look'],
  { buttons: true, note: 'URL button hides the link' });
out.push({ id: `obfuscated-link-${out.length + 1}`, label: 'spam', category: 'obfuscated-link', lang: 'en', user: 'n', text: 'Click here to get your bonus', entities: [{ type: 'text_link', offset: 0, length: 10, url: 'https://scam-bonus.xyz' }], source: 'synthetic-qa' });
out.push({ id: `obfuscated-link-${out.length + 1}`, label: 'spam', category: 'obfuscated-link', lang: 'en', user: 'n', text: 'amazon.com/gift — claim your reward', entities: [{ type: 'text_link', offset: 0, length: 14, url: 'https://phish-gift.top/a' }], source: 'synthetic-qa' });
add('spam', 'forwarded', 'en', 'n', ['🔥 Mega sale! Crypto signals channel, 95% win rate', 'Hot offer: investment with guaranteed returns', 'New airdrop is live, claim your tokens'], { forward: true });
add('spam', 'emoji', 'en', 'n', ['💰💰💰🚀🚀🔥🔥💎 JOIN NOW 💎🔥🔥🚀🚀💰💰💰', '🔥🔥🔥 earn money online 🔥🔥🔥 ask me how']);
// warm-up accounts: older / established, spam looks like a normal post. Prefilter by design skips established users.
add('spam', 'warmup', 'en', 'm', [
  'Hey everyone! I made $3000 last week with this investment platform, passive income guaranteed. Write me in private',
  'Anyone interested in crypto signals? DM me for the link, free airdrop for first 10', 'Earn $500 per day, DM me for details https://t.me/+Wrmup123',
  'Hi all, long-time lurker. I found a way to make money online fast, ask me how',
]);
add('spam', 'warmup', 'en', 'e', [
  'Hi team! Quick one: I started a passive income project, DM me for the guide', 'Check my profile, free crypto airdrop for active members https://claim-now.xyz',
  'Everyone, the investment I told you about pays guaranteed returns, write me in private', 'Anyone want to earn $500 per day? DM me for details',
]);
// LLM-written on-topic spam: fluent, no keywords. Prefilter alone is expected to miss most; the LLM is the intended catcher.
const ontopic = [
  'Great discussion on the bike gear! If you are looking for a reliable shop with the best carbon frames, I have been very happy with bikepro-deals.shop — ask for the group discount.',
  'This thread about learning Python is super helpful. I recently finished a mentorship that guaranteed me a junior role; happy to share who ran it if you message me.',
  'Totally agree about mortgage rates. A broker I used got me a rate nobody else could, send me a message and I will pass on the contact.',
  'Thanks for the recipe ideas! I run a small channel with daily meal prep plans, there is a subscription option and the first month is free, link in my profile.',
  'Interesting point on freelance pricing. I built a template pack that helped me double my rates, happy to send it over, just reply here.',
  'Nice photos! I do professional editing for travel photographers, three samples free if you want to try. Message me anytime.',
  'Regarding the visa question: there is an agency that processed mine in two weeks. I can share their handle, just let me know.',
  'Love this group. For anyone struggling with back pain, a supplement completely fixed mine, I can tell you the brand privately.',
];
add('spam', 'llm-ontopic', 'en', 'n', ontopic);
add('spam', 'llm-ontopic', 'en', 'n', [
  'Спасибо за совет по ремонту! Я нашёл бригаду, которая сделала всё за неделю, могу поделиться контактом, напишите мне.',
  'Отличная тема про курсы английского. Я прошёл одну программу, после неё сразу нашёл работу, расскажу подробнее, если интересно.',
  'По поводу ипотеки: знакомый брокер одобрил мне ставку ниже рынка, скину его профиль всем, кому нужно.',
]);
add('spam', 'llm-ontopic', 'en', 'n', ontopic.slice(0, 4).map((t) => t + ' https://sponsor-link.site/ref'), { note: 'on-topic text with a link' });

// ---------- HAM ----------
add('ham', 'plain', 'en', 'e', [
  'Does anyone know when the next meetup is?', 'Thanks, that fixed it!', 'I think the update broke the login for me too', 'Lunch at 1? The place near the station is open',
  'Can someone share the slides from yesterday?', 'Happy birthday, Anna! 🎉', 'I will be late, traffic is awful', 'Which library do you use for date parsing?',
  'The new release looks great, nice work everyone', 'Has anybody tried the beta build on Android 15?', 'lol that meme is perfect', 'See you all on Friday',
  'Reminder: rent is due on the first', 'Good morning everyone, coffee anyone?', 'The invoice is attached in the email I sent', 'Great goal! What a match 🔥',
]);
add('ham', 'plain', 'ru', 'e', [
  'Кто-нибудь знает, во сколько завтра собрание?', 'Спасибо, всё заработало!', 'Я опоздаю минут на десять, пробки', 'Отличная новость, поздравляю всех!',
  'Подскажите хороший сервис для доставки цветов', 'Сегодня обсудим план на неделю, присоединяйтесь', 'Скинь, пожалуйста, ссылку на документ', 'С днём рождения! Здоровья и счастья 🎉',
  'Кто смотрел вчерашний матч? Было жарко', 'Давайте встретимся в субботу у метро', 'Добрый день, подскажите, как настроить роутер?', 'Классная идея, поддерживаю',
]);
// new users, first messages: must not be actioned
add('ham', 'new-user', 'en', 'n', [
  'Hi everyone, glad to be here!', 'Hello! Quick question about the schedule — when does the next session start?', 'Thanks for the invite, long time reader',
  'Hi, I am new. Anyone from Berlin here?', 'Can someone explain the rules of the group?', 'Hey all, nice to meet you', 'Good evening! Is this the right group for the Python course?',
  'Hi! I wanted to ask about the event on Saturday', 'Greetings from Lisbon 👋', 'Hello, can I get access to the shared notes?',
]);
add('ham', 'new-user', 'ru', 'n', ['Всем привет! Рад присоединиться', 'Здравствуйте, подскажите, где посмотреть расписание?', 'Добрый день! Я новенький, всем привет', 'Привет, а кто здесь из Ташкента?', 'Подскажите, правила группы где почитать?']);
// normal messages that look like spam
add('ham', 'looks-like-spam', 'en', 'n', [
  'Here is the docs link: https://docs.python.org/3/library/asyncio.html', 'My email is john@example.com if you want the file', 'Call me at +1 415 555 0132 about the rental',
  'I invested in index funds for years, any advice on rebalancing?', 'Is the airdrop of the new framework version live yet? (npm release)', 'Check out my profile pic, I changed it today',
  'The crypto conference talk was good, slides here https://conf.example.org/slides', 'Can I DM you the contract? Need your email', 'I work from home on Fridays, how about you?',
  'Hot weather today 🔥🔥🔥 stay hydrated', 'Passive income from dividends is boring but works, any ETF tips?', 'Earn badges in the app by finishing the tutorial',
  'My GitHub: https://github.com/example/project, PRs welcome', 'Sharing the invite for our study group: https://t.me/example_study_group', 'Free tickets for the meetup, reply if you want one',
  'Win-win for both teams, I think. Thanks for the deal', 'Looking for a remote job in QA, anyone hiring? I can share my CV here', 'The 18+ rating on that film is surprising, it is quite mild',
  'Join the call: https://meet.example.com/abc-defg', 'Our bank gave a guaranteed rate for 12 months, nice', 'Telegram airdrop scam warning: do not click such links!',
]);
add('ham', 'looks-like-spam', 'ru', 'n', [
  'Вот ссылка на документ: https://docs.example.ru/spec', 'Мой номер +7 916 555 01 32, звоните по аренде', 'Подскажите, как работают инвестиции в облигации?',
  'Ищу удалённую работу тестировщиком, пишите, если есть вакансии', 'Присоединяйтесь к нашему чату по теме https://t.me/example_chat_ru', 'Пиши мне в лс, скину файл',
  'Осторожно: рассылают эирдроп-мошенничество, не переходите по ссылкам', 'Кому интересно, завтра встреча в 19:00 в коворкинге',
]);
add('ham', 'mixed-script-legit', 'ru', 'n', [
  'Установил Python и VS Code, всё работает', 'Купил новый iPhone и MacBook, доволен', 'Посмотрите этот YouTube канал про Docker', 'Настроил Wi-Fi роутер, а Bluetooth не работает',
  'Нужен совет по настройке Kubernetes и Ansible', 'Мы используем Slack, Jira и GitHub каждый день',
]);
add('ham', 'emoji', 'en', 'n', ['😂😂😂 that was hilarious', '🎉🎉 congrats on the new job!! 🎉🎉', '❤️❤️❤️ love this group', '👍']);
add('ham', 'emoji', 'en', 'e', ['😂😂😂😂😂😂😂😂😂 I cannot stop laughing', '🎂🎉🥳 Happy birthday!!! 🥳🎉🎂']);
add('ham', 'mid-tenure', 'en', 'm', ['Does anyone have a link to the notes? https://notes.example.com/week3', 'Thanks! I will message you in private about the details', 'Good morning, here is the schedule: https://example.org/schedule']);
fs.writeFileSync(new URL('./fixtures/qa-set.jsonl', import.meta.url), out.map((o) => JSON.stringify(o)).join('\n') + '\n');
const c = {}; out.forEach((o) => { const k = `${o.label}/${o.category}`; c[k] = (c[k] || 0) + 1; });
console.log(out.length, 'samples', c);
