import sqlite3, json

class Orders:
    def __init__(self, path: str = "orders.db"):
        self.db = sqlite3.connect(path)
        self.db.execute("CREATE TABLE IF NOT EXISTS orders(id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INT, name TEXT, phone TEXT, items TEXT, total INT, created TEXT DEFAULT CURRENT_TIMESTAMP)")

    def create(self, user_id: int, name: str, phone: str, cart: dict, total: int) -> int:
        cur = self.db.execute("INSERT INTO orders(user_id,name,phone,items,total) VALUES(?,?,?,?,?)",
                              (user_id, name, phone, json.dumps(cart), total))
        self.db.commit()
        return cur.lastrowid
