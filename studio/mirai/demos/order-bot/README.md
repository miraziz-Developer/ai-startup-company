# MirAI demo: Telegram buyurtma boti (gul do'koni)

> ⚠️ Bu **DEMO**: MirAI o'z imkoniyatlarini ko'rsatish uchun yaratgan namuna. Haqiqiy mijoz yoki do'kon emas; katalog va narxlar uydirma-namuna.

Imkoniyatlar: katalog → savatcha → buyurtma (ism, telefon) → SQLite'ga saqlash → admin chatga xabarnoma. Tillar: o'zbek / rus. Python 3.11+, aiogram 3.

## Ishga tushirish
```bash
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env   # BOT_TOKEN (@BotFather) va ADMIN_CHAT_ID ni to'ldiring
python main.py
```
`ADMIN_CHAT_ID` — buyurtma xabari boradigan chat/shaxs ID (admin avval botga /start yozgan bo'lishi kerak). `.env` hech qachon gitga qo'shilmaydi.

## Testlar
```bash
pip install pytest pytest-asyncio && pytest -q
```
Telegram'siz ishlaydi (soxta API bilan to'liq buyurtma oqimi tekshiriladi).

## Tuzilma
`bot/catalog.py` mahsulotlar · `bot/texts.py` uz/ru matnlar · `bot/logic.py` savatcha/telefon · `bot/storage.py` SQLite · `bot/handlers.py` oqim.
