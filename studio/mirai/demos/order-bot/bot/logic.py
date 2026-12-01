import re
from .catalog import CATALOG

PHONE_RE = re.compile(r"^\+?\d{9,15}$")

def valid_phone(s: str) -> bool:
    return bool(PHONE_RE.match(re.sub(r"[\s\-()]", "", s)))

def add_item(cart: dict, pid: str) -> dict:
    if pid not in CATALOG:
        raise KeyError(pid)
    cart = dict(cart)
    cart[pid] = cart.get(pid, 0) + 1
    return cart

def cart_total(cart: dict) -> int:
    return sum(CATALOG[p]["price"] * q for p, q in cart.items())

def fmt_money(n: int) -> str:
    return f"{n:,}".replace(",", " ")

def fmt_items(cart: dict, lang: str) -> str:
    return "\n".join(f"• {CATALOG[p]['name'][lang]} × {q} = {fmt_money(CATALOG[p]['price'] * q)}" for p, q in cart.items())
