TEXTS = {
    "uz": {
        "demo": "🧪 Bu MirAI'ning DEMO botidir (haqiqiy do'kon emas). Buyurtmalar real bajarilmaydi.",
        "choose_lang": "Tilni tanlang / Выберите язык:",
        "menu": "Asosiy menyu:",
        "catalog": "🌸 Katalog", "cart": "🛒 Savatcha", "lang": "🌐 Til",
        "add": "➕ Savatga", "back": "⬅️ Orqaga",
        "added": "Savatga qo'shildi ✅",
        "cart_empty": "Savatcha bo'sh.",
        "total": "Jami", "currency": "so'm",
        "checkout": "✅ Buyurtma berish", "clear": "🗑 Tozalash",
        "ask_name": "Ismingizni yozing:",
        "ask_phone": "Telefon raqamingizni yozing (masalan +998901234567):",
        "bad_phone": "Raqam noto'g'ri. Qaytadan yozing (+998XXXXXXXXX):",
        "done": "Rahmat! Buyurtma №{id} qabul qilindi (demo). Tez orada bog'lanamiz.",
        "cleared": "Savatcha tozalandi.",
        "admin_new": "🆕 DEMO buyurtma №{id}\nMijoz: {name}\nTel: {phone}\n{items}\nJami: {total} so'm",
    },
    "ru": {
        "demo": "🧪 Это ДЕМО-бот MirAI (не настоящий магазин). Заказы реально не выполняются.",
        "choose_lang": "Tilni tanlang / Выберите язык:",
        "menu": "Главное меню:",
        "catalog": "🌸 Каталог", "cart": "🛒 Корзина", "lang": "🌐 Язык",
        "add": "➕ В корзину", "back": "⬅️ Назад",
        "added": "Добавлено в корзину ✅",
        "cart_empty": "Корзина пуста.",
        "total": "Итого", "currency": "сум",
        "checkout": "✅ Оформить заказ", "clear": "🗑 Очистить",
        "ask_name": "Напишите ваше имя:",
        "ask_phone": "Напишите номер телефона (например +998901234567):",
        "bad_phone": "Неверный номер. Повторите (+998XXXXXXXXX):",
        "done": "Спасибо! Заказ №{id} принят (демо). Скоро свяжемся.",
        "cleared": "Корзина очищена.",
        "admin_new": "🆕 ДЕМО-заказ №{id}\nКлиент: {name}\nТел: {phone}\n{items}\nИтого: {total} сум",
    },
}

def t(lang: str, key: str, **kw) -> str:
    s = TEXTS.get(lang, TEXTS["uz"])[key]
    return s.format(**kw) if kw else s
