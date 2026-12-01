from aiogram import Router, F, Bot
from aiogram.filters import CommandStart, Command
from aiogram.fsm.context import FSMContext
from aiogram.fsm.state import State, StatesGroup
from aiogram.types import Message, CallbackQuery, InlineKeyboardMarkup, InlineKeyboardButton as B

from .catalog import CATALOG
from .texts import t
from .logic import add_item, cart_total, fmt_items, fmt_money, valid_phone
from .storage import Orders

class Checkout(StatesGroup):
    name = State()
    phone = State()

def build_router(orders: Orders, admin_chat_id: int) -> Router:
    r = Router()

    async def lang_of(state: FSMContext) -> str:
        return (await state.get_data()).get("lang", "uz")

    def menu_kb(l):
        return InlineKeyboardMarkup(inline_keyboard=[[B(text=t(l, "catalog"), callback_data="cat"), B(text=t(l, "cart"), callback_data="cart")],
                                                     [B(text=t(l, "lang"), callback_data="lang")]])

    def lang_kb():
        return InlineKeyboardMarkup(inline_keyboard=[[B(text="🇺🇿 O'zbekcha", callback_data="l:uz"), B(text="🇷🇺 Русский", callback_data="l:ru")]])

    @r.message(CommandStart())
    async def start(m: Message, state: FSMContext):
        await state.clear()
        await m.answer(t("uz", "demo") + "\n\n" + t("uz", "choose_lang"), reply_markup=lang_kb())

    @r.callback_query(F.data == "lang")
    async def lang(c: CallbackQuery):
        await c.message.answer(t("uz", "choose_lang"), reply_markup=lang_kb())
        await c.answer()

    @r.callback_query(F.data.startswith("l:"))
    async def set_lang(c: CallbackQuery, state: FSMContext):
        l = c.data[2:]
        await state.update_data(lang=l)
        await c.message.answer(t(l, "menu"), reply_markup=menu_kb(l))
        await c.answer()

    @r.callback_query(F.data == "cat")
    async def catalog(c: CallbackQuery, state: FSMContext):
        l = await lang_of(state)
        rows = [[B(text=f"{p['name'][l]} — {fmt_money(p['price'])} {t(l, 'currency')}", callback_data=f"add:{pid}")] for pid, p in CATALOG.items()]
        await c.message.answer(t(l, "catalog"), reply_markup=InlineKeyboardMarkup(inline_keyboard=rows))
        await c.answer()

    @r.callback_query(F.data.startswith("add:"))
    async def add(c: CallbackQuery, state: FSMContext):
        l = await lang_of(state)
        cart = add_item((await state.get_data()).get("cart", {}), c.data[4:])
        await state.update_data(cart=cart)
        await c.answer(t(l, "added"))

    @r.callback_query(F.data == "cart")
    async def show_cart(c: CallbackQuery, state: FSMContext):
        d = await state.get_data(); l = d.get("lang", "uz"); cart = d.get("cart", {})
        if not cart:
            await c.message.answer(t(l, "cart_empty"))
        else:
            kb = InlineKeyboardMarkup(inline_keyboard=[[B(text=t(l, "checkout"), callback_data="co"), B(text=t(l, "clear"), callback_data="clr")]])
            await c.message.answer(f"{fmt_items(cart, l)}\n\n{t(l, 'total')}: {fmt_money(cart_total(cart))} {t(l, 'currency')}", reply_markup=kb)
        await c.answer()

    @r.callback_query(F.data == "clr")
    async def clear(c: CallbackQuery, state: FSMContext):
        l = await lang_of(state)
        await state.update_data(cart={})
        await c.message.answer(t(l, "cleared")); await c.answer()

    @r.callback_query(F.data == "co")
    async def checkout(c: CallbackQuery, state: FSMContext):
        d = await state.get_data(); l = d.get("lang", "uz")
        if not d.get("cart"):
            await c.message.answer(t(l, "cart_empty")); return await c.answer()
        await state.set_state(Checkout.name)
        await c.message.answer(t(l, "ask_name")); await c.answer()

    @r.message(Checkout.name, F.text)
    async def got_name(m: Message, state: FSMContext):
        l = await lang_of(state)
        await state.update_data(name=m.text.strip()[:100])
        await state.set_state(Checkout.phone)
        await m.answer(t(l, "ask_phone"))

    @r.message(Checkout.phone, F.text)
    async def got_phone(m: Message, state: FSMContext, bot: Bot):
        d = await state.get_data(); l = d.get("lang", "uz")
        if not valid_phone(m.text):
            return await m.answer(t(l, "bad_phone"))
        cart = d["cart"]; total = cart_total(cart); phone = m.text.strip()
        oid = orders.create(m.from_user.id, d["name"], phone, cart, total)
        await m.answer(t(l, "done", id=oid), reply_markup=menu_kb(l))
        # admin xabarnomasi — admin uchun doim o'zbekcha
        await bot.send_message(admin_chat_id, t("uz", "admin_new", id=oid, name=d["name"], phone=phone,
                                                items=fmt_items(cart, "uz"), total=fmt_money(total)))
        await state.set_state(None)
        await state.update_data(cart={})

    return r
