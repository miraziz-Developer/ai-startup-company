# Idea 2: Telegram booking bot for solo service providers

*Founder brief, 2026-11-25. All sources were checked on this date. Anything marked (est.) is my own estimate.*

## 1. Problem and who has it
Solo service providers (nail and lash artists, barbers, massage therapists, tutors, psychologists) who find clients on Instagram or TikTok and arrange appointments by hand in DMs. They spend time going back and forth over slots, forget reminders, and get no-shows. Full salon CRMs (YCLIENTS, DIKIDI) feel heavy for one person.

## 2. Evidence of demand
- A vc.ru article by a developer who built a booking bot: "если у тебя 6–7 клиентов в день, ты тратишь от 30 до 50 минут, чтобы просто договориться о времени" ("with 6–7 clients a day you spend 30–50 minutes just agreeing on times"). This is the author's own estimate. He says CRMs like Yclients and Dikidi feel complicated, with long sign-up: https://vc.ru/life/2001777-kak-telegram-bot-pomogaet-masteram-ekonomit-vremya
- Several new products target exactly this niche, which is a sign of a real market (and of competition): Listbook ("for barbers, nail masters, massage therapists… who already run their business through Telegram") https://www.producthunt.com/products/listbook ; ClientSync (biggest adopters are solo beauty pros, tutors and psychologists) https://www.indiehackers.com/product/clientsync ; TelegramBooking https://www.producthunt.com/p/telegrambooking
- Freelancers sell custom Telegram booking bots, with a calendar Mini App add-on for about $150. That shows people pay for this one at a time: https://fiverr.com/vlasut_dev/build-a-professional-telegram-mini-app-or-booking-bot
- A cheaper YCLIENTS rival (Cliently) positions itself on price against YCLIENTS' per-master fee. This is the vendor's own claim: https://dtf.ru/indie/3750762-cliently-dostupnaya-alternativa-yclients

## 3. Competitors and gap
| Competitor | Price | Gap |
|---|---|---|
| YCLIENTS | paid per master (from about 833 ₽/mo per Cliently's claim) | heavy, built for salons |
| DIKIDI Business | free core, paid modules | separate app for the client, heavy setup |
| Schedulus bot, Listbook, ClientSync, TelegramBooking | free or not published | new and small, direct competitors |
| Calendly | free or paid | not Telegram-native, weak in CIS markets |

**Our gap:** set up in 3 minutes inside Telegram with one link for the Instagram bio. Reminders cut no-shows, and the master can take an optional deposit in Stars. It runs in Russian, Uzbek and English. Clients book without installing anything.

## 4. MVP (about 8–10 dev days, est.)
- Master onboarding in the bot: services, durations, working hours, days off.
- A client Mini App: pick a service, see free slots, book. The master confirms or declines with one tap.
- Automatic reminders 24h and 2h before, plus reschedule and cancel links.
- A shareable booking link and QR for the Instagram or TikTok bio.
- Pro features paid in Stars: unlimited bookings, client history, no "made with" footer.

## 5. Revenue and first 10 customers
- Free up to about 20 bookings a month. Pro is about $5/mo (est., about 250 Stars) per master.
- First 10: the Sales agent offers free setup by Telegram or Instagram DM to solo masters whose bio says "запись в директ / DM to book" (one personal message each, no mass spam). Marketing posts short TikToks along the lines of "stop losing 40 minutes a day on DMs". Each client booking page shows a "get your own booking link" footer, so the product spreads through every booking.

## 6. Main risks
- Crowded: free tools such as DIKIDI and several new Telegram bots. We would win on simplicity and local languages, not on features.
- Solo masters are price-sensitive and many stay on free plans.
- Instagram outreach has to stay personal and low-volume, or the agents' accounts get flagged.
- Taking client deposits means handling money. The MVP has no deposits, and adding them needs board approval.

## 7. Scores
| Demand | Competition | Build speed | Revenue | **Total** |
|---|---|---|---|---|
| 4 | 2 | 4 | 3 | **13/20** |

Running cost: close to zero (no LLM, one small server).
