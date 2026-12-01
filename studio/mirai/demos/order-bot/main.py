import asyncio, os, sys
from aiogram import Bot, Dispatcher
from dotenv import load_dotenv
from bot.handlers import build_router
from bot.storage import Orders

async def main():
    load_dotenv()
    token, admin = os.getenv("BOT_TOKEN"), os.getenv("ADMIN_CHAT_ID")
    if not token or not admin:
        sys.exit("BOT_TOKEN va ADMIN_CHAT_ID .env faylida bo'lishi kerak (.env.example'ga qarang).")
    dp = Dispatcher()
    dp.include_router(build_router(Orders(), int(admin)))
    await dp.start_polling(Bot(token))

if __name__ == "__main__":
    asyncio.run(main())
