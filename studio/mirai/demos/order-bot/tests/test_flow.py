"""Handlerlar oqimi: Telegram'siz, soxta Bot bilan."""
from aiogram import Dispatcher
from aiogram.types import Update
from bot.handlers import build_router
from bot.storage import Orders

def upd(i, **kw):
    return Update.model_validate({"update_id": i, **kw})

def msg(i, text):
    return upd(i, message={"message_id": i, "date": 0, "chat": {"id": 5, "type": "private"},
                           "from": {"id": 5, "is_bot": False, "first_name": "T"}, "text": text})

def cb(i, data):
    return upd(i, callback_query={"id": str(i), "chat_instance": "x", "data": data,
                                  "from": {"id": 5, "is_bot": False, "first_name": "T"},
                                  "message": {"message_id": i, "date": 0, "chat": {"id": 5, "type": "private"}}})

async def test_full_order(tmp_path):
    from aiogram import Bot
    bot = Bot("123456:TESTTOKEN")
    sent = []
    async def fake(b, m, *a, **k):
        return await _rec(sent, m)
    bot.session.make_request = fake
    orders = Orders(str(tmp_path / "o.db"))
    dp = Dispatcher(); dp.include_router(build_router(orders, 999))
    for u in [msg(1, "/start"), cb(2, "l:ru"), cb(3, "add:rose"), cb(4, "add:tulip"), cb(5, "cart"),
              cb(6, "co"), msg(7, "Ali"), msg(8, "bad"), msg(9, "+998901234567")]:
        await dp.feed_update(bot, u)
    admin = [m for m in sent if getattr(m, "chat_id", None) == 999]
    assert len(admin) == 1 and "DEMO" in admin[0].text
    assert "630 000" in admin[0].text
    row = orders.db.execute("SELECT name, total FROM orders").fetchall()
    assert row == [("Ali", 630000)]

async def _rec(sent, m):
    sent.append(m)
    from aiogram.types import Message
    if type(m).__name__ in ("SendMessage",):
        return Message.model_validate({"message_id": 1, "date": 0, "chat": {"id": 5, "type": "private"}, "text": "x"})
    return True
