import pytest
from bot.logic import add_item, cart_total, valid_phone, fmt_items
from bot.catalog import CATALOG
from bot.texts import TEXTS
from bot.storage import Orders

def test_cart_total():
    c = add_item(add_item({}, "rose"), "rose")
    assert c == {"rose": 2}
    assert cart_total(c) == 700_000

def test_unknown_item():
    with pytest.raises(KeyError):
        add_item({}, "nope")

def test_phone():
    assert valid_phone("+998 90 123-45-67")
    assert not valid_phone("abc") and not valid_phone("123")

def test_langs_have_same_keys():
    assert TEXTS["uz"].keys() == TEXTS["ru"].keys()
    for p in CATALOG.values():
        assert {"uz", "ru"} <= p["name"].keys()

def test_items_format():
    assert "Qizil atirgul" in fmt_items({"rose": 1}, "uz")
    assert "Красные" in fmt_items({"rose": 1}, "ru")

def test_orders_storage(tmp_path):
    o = Orders(str(tmp_path / "t.db"))
    assert o.create(1, "A", "+998901234567", {"rose": 1}, 350000) == 1
    assert o.create(1, "A", "+998901234567", {"rose": 1}, 350000) == 2
