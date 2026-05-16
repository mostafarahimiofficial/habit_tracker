from pathlib import Path
import sqlite3
from flask import Flask, render_template, jsonify, request, g
from datetime import datetime, date

BASE_DIR = Path(__file__).resolve().parent
DB_PATH = BASE_DIR / "data" / "tracker.db"

app = Flask(__name__, static_folder="static", template_folder="templates")
app.config["JSON_SORT_KEYS"] = False


def get_db():
    db = getattr(g, "_database", None)
    if db is None:
        DB_PATH.parent.mkdir(exist_ok=True)
        db = sqlite3.connect(DB_PATH)
        db.row_factory = sqlite3.Row
        g._database = db
    return db


def init_db():
    DB_PATH.parent.mkdir(exist_ok=True)
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    c.execute(
        """
        CREATE TABLE IF NOT EXISTS topics (
            id INTEGER PRIMARY KEY,
            name TEXT UNIQUE NOT NULL,
            color TEXT NOT NULL,
            created_at TEXT NOT NULL
        )
        """
    )
    c.execute(
        """
        CREATE TABLE IF NOT EXISTS topic_entries (
            id INTEGER PRIMARY KEY,
            topic_id INTEGER NOT NULL,
            note TEXT,
            progress INTEGER NOT NULL,
            entry_date TEXT NOT NULL,
            FOREIGN KEY(topic_id) REFERENCES topics(id) ON DELETE CASCADE
        )
        """
    )
    c.execute(
        """
        CREATE TABLE IF NOT EXISTS habits (
            id INTEGER PRIMARY KEY,
            name TEXT UNIQUE NOT NULL,
            created_at TEXT NOT NULL
        )
        """
    )
    c.execute(
        """
        CREATE TABLE IF NOT EXISTS habit_records (
            id INTEGER PRIMARY KEY,
            habit_id INTEGER NOT NULL,
            record_date TEXT NOT NULL,
            completed INTEGER NOT NULL,
            FOREIGN KEY(habit_id) REFERENCES habits(id) ON DELETE CASCADE,
            UNIQUE(habit_id, record_date)
        )
        """
    )
    conn.commit()
    conn.close()


def query_db(query, args=(), one=False):
    db = get_db()
    cur = db.execute(query, args)
    rv = cur.fetchall()
    cur.close()
    return (rv[0] if rv else None) if one else rv


def serialize_rows(rows):
    return [dict(row) for row in rows]


@app.teardown_appcontext
def close_connection(exception):
    db = getattr(g, "_database", None)
    if db is not None:
        db.close()


@app.route("/")
def index():
    return render_template("index.html")


@app.route("/api/state")
def get_state():
    topics = serialize_rows(query_db("SELECT * FROM topics ORDER BY created_at DESC"))
    entries = serialize_rows(
        query_db(
            "SELECT e.*, t.name AS topic_name, t.color AS topic_color FROM topic_entries e JOIN topics t ON e.topic_id = t.id ORDER BY e.entry_date DESC"
        )
    )
    habits = serialize_rows(query_db("SELECT * FROM habits ORDER BY created_at DESC"))
    records = serialize_rows(query_db("SELECT * FROM habit_records ORDER BY record_date DESC"))
    return jsonify({"topics": topics, "entries": entries, "habits": habits, "records": records})


@app.route("/api/topics", methods=["POST"])
def create_topic():
    data = request.get_json() or {}
    name = data.get("name", "").strip()
    color = data.get("color", "#4f46e5").strip()
    if not name:
        return jsonify({"error": "Topic name is required."}), 400
    try:
        db = get_db()
        db.execute(
            "INSERT INTO topics (name, color, created_at) VALUES (?, ?, ?)",
            (name, color, datetime.utcnow().isoformat()),
        )
        db.commit()
        return jsonify({"success": True})
    except sqlite3.IntegrityError:
        return jsonify({"error": "Topic already exists."}), 400


@app.route("/api/topic-entries", methods=["POST"])
def add_topic_entry():
    data = request.get_json() or {}
    topic_id = data.get("topic_id")
    progress = int(data.get("progress", 0))
    note = data.get("note", "").strip()
    entry_date = data.get("entry_date", date.today().isoformat())
    if not topic_id:
        return jsonify({"error": "Topic selection is required."}), 400
    if progress < 0 or progress > 100:
        return jsonify({"error": "Progress must be between 0 and 100."}), 400
    db = get_db()
    db.execute(
        "INSERT INTO topic_entries (topic_id, note, progress, entry_date) VALUES (?, ?, ?, ?)",
        (topic_id, note, progress, entry_date),
    )
    db.commit()
    return jsonify({"success": True})


@app.route("/api/habits", methods=["POST"])
def create_habit():
    data = request.get_json() or {}
    name = data.get("name", "").strip()
    if not name:
        return jsonify({"error": "Habit name is required."}), 400
    try:
        db = get_db()
        db.execute(
            "INSERT INTO habits (name, created_at) VALUES (?, ?)",
            (name, datetime.utcnow().isoformat()),
        )
        db.commit()
        return jsonify({"success": True})
    except sqlite3.IntegrityError:
        return jsonify({"error": "Habit already exists."}), 400


@app.route("/api/habit-record", methods=["POST"])
def toggle_habit_record():
    data = request.get_json() or {}
    habit_id = data.get("habit_id")
    record_date = data.get("record_date", date.today().isoformat())
    completed = bool(data.get("completed", True))
    if not habit_id:
        return jsonify({"error": "Habit ID is required."}), 400
    db = get_db()
    existing = query_db(
        "SELECT * FROM habit_records WHERE habit_id = ? AND record_date = ?", (habit_id, record_date), one=True
    )
    if existing:
        db.execute(
            "UPDATE habit_records SET completed = ? WHERE id = ?", (1 if completed else 0, existing["id"])
        )
    else:
        db.execute(
            "INSERT INTO habit_records (habit_id, record_date, completed) VALUES (?, ?, ?)",
            (habit_id, record_date, 1 if completed else 0),
        )
    db.commit()
    return jsonify({"success": True})


if __name__ == "__main__":
    init_db()
    app.run(host="0.0.0.0", port=5000, debug=True)
