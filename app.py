"""
NoteFlow - Backend Application
Flask REST API with SQLite database & Real-time Event Streaming.
"""

import os
import json
import sqlite3
import threading
from queue import Queue, Empty
from datetime import datetime, timezone
from flask import Flask, request, jsonify, render_template, Response, stream_with_context

app = Flask(__name__, template_folder="frontend", static_folder="frontend", static_url_path="")
app.config["DATABASE"] = os.path.join(os.path.dirname(os.path.abspath(__file__)), "database.db")

DEFAULT_CATEGORIES = ["Personal", "Work", "Study", "Ideas", "Projects", "Other"]

# Shared subscriber state for the SSE stream.
subscribers = []
subscribers_lock = threading.Lock()


def broadcast_event(event_type, payload=None):
    """Broadcast an event payload to all connected SSE clients."""
    msg = json.dumps({
        "type": event_type,
        "data": payload,
        "timestamp": now_iso()
    })
    with subscribers_lock:
        for q in list(subscribers):
            try:
                q.put_nowait(msg)
            except Exception:
                pass


def get_db():
    """Returns a database connection with Row factory enabled."""
    conn = sqlite3.connect(app.config["DATABASE"])
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    return conn


def now_iso():
    """Return current UTC time in ISO 8601 format."""
    return datetime.now(timezone.utc).isoformat()


def row_to_dict(row):
    """Convert a sqlite3.Row to a standard serializable dictionary."""
    if not row:
        return None
    data = dict(row)

    # Accept both JSON tags and legacy comma-separated values.
    tags_val = data.get("tags")
    if tags_val:
        try:
            parsed = json.loads(tags_val)
            if isinstance(parsed, list):
                data["tags"] = [str(t).strip() for t in parsed if str(t).strip()]
            else:
                data["tags"] = [str(tags_val).strip()]
        except (json.JSONDecodeError, TypeError):
            data["tags"] = [t.strip() for t in str(tags_val).split(",") if t.strip()]
    else:
        data["tags"] = []
    data["is_pinned"] = bool(data.get("is_pinned", 0))
    data["is_favorite"] = bool(data.get("is_favorite", 0))
    data["is_archived"] = bool(data.get("is_archived", 0))
    data["is_deleted"] = bool(data.get("is_deleted", 0))
    return data


def init_db():
    """Initialize SQLite database tables and seed starter notes if empty."""
    conn = get_db()
    cursor = conn.cursor()

    cursor.execute("""
    CREATE TABLE IF NOT EXISTS notes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        content TEXT NOT NULL,
        category TEXT DEFAULT 'Other',
        tags TEXT DEFAULT '[]',
        color TEXT DEFAULT NULL,
        is_pinned INTEGER DEFAULT 0,
        is_favorite INTEGER DEFAULT 0,
        is_archived INTEGER DEFAULT 0,
        is_deleted INTEGER DEFAULT 0,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
    );
    """)

    # Seed starter notes only for a new, empty database.
    cursor.execute("SELECT COUNT(*) FROM notes")
    count = cursor.fetchone()[0]
    if count == 0:
        seed_notes = [
            (
                "Welcome to NoteFlow! 🚀",
                "NoteFlow is your high-performance workspace designed for speed, clarity, and focus.\n\n"
                "Key capabilities:\n"
                "• Instant real-time multi-tab synchronization and live updates\n"
                "• Live auto-save as you write with zero data loss\n"
                "• Instant search and smart categorization\n"
                "• Pin important thoughts to keep them top-of-mind\n"
                "• Mark items as favorites for rapid access\n"
                "• Color-code notes to visually separate projects\n"
                "• Safe trash bin with one-click restore and permanent deletion\n\n"
                "Try creating your first note using the '+ Add Note' button in the top bar or press Ctrl/Cmd + N!",
                "Ideas",
                json.dumps(["welcome", "guide", "realtime"]),
                "#e0f2fe",
                1,
                1,
                0,
                0,
                now_iso(),
                now_iso()
            ),
            (
                "Design Systems & Architecture 🎨",
                "Building resilient web applications requires strict separation of concerns:\n\n"
                "1. Data Layer: Parameterized SQLite queries with ACID integrity\n"
                "2. Real-time Gateway: Server-Sent Events (SSE) broadcasting instant changes across clients\n"
                "3. Presentation: Fluid typography, accessible contrast, responsive CSS Grid, and zero layout jumps.\n\n"
                "Consistency across both light and dark themes ensures an eye-friendly reading experience.",
                "Work",
                json.dumps(["engineering", "architecture", "css"]),
                "#fef3c7",
                0,
                1,
                0,
                0,
                now_iso(),
                now_iso()
            ),
            (
                "Weekly Learning Roadmap 📚",
                "Goals for this week:\n"
                "✓ Explore CSS Custom Properties and View Transitions API\n"
                "✓ Deep dive into Web Performance Metrics (LCP, CLS, INP)\n"
                "✓ Build elegant keyboard shortcuts for rapid note navigation\n"
                "✓ Practice SQL index optimization on SQLite full-text search",
                "Study",
                json.dumps(["study", "goals", "weekly"]),
                "#dcfce7",
                0,
                0,
                0,
                0,
                now_iso(),
                now_iso()
            )
        ]

        cursor.executemany("""
        INSERT INTO notes (
            title, content, category, tags, color,
            is_pinned, is_favorite, is_archived, is_deleted,
            created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, seed_notes)

    conn.commit()
    conn.close()
init_db()

@app.route("/")
def index():
    """Serves the main single-page application dashboard."""
    return render_template("index.html")

@app.route("/api/stream")
def sse_stream():
    """
    Real-time Server-Sent Events stream for connected clients.
    Broadcasts live updates whenever any note is created, modified, or deleted.
    """
    def generate():
        q = Queue(maxsize=100)
        with subscribers_lock:
            subscribers.append(q)
        try:
            # Heartbeats keep idle browser connections open.
            yield f"data: {json.dumps({'type': 'connected', 'data': {'message': 'Real-time synchronization established'}})}\n\n"
            while True:
                try:
                    msg = q.get(timeout=20)
                    yield f"data: {msg}\n\n"
                except Empty:
                    yield ": keepalive\n\n"
        except GeneratorExit:
            pass
        finally:
            with subscribers_lock:
                if q in subscribers:
                    subscribers.remove(q)

    return Response(
        stream_with_context(generate()),
        mimetype="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "X-Accel-Buffering": "no",
            "Connection": "keep-alive"
        }
    )

@app.route("/api/notes", methods=["GET"])
def get_notes():
    """
    List notes with multi-criteria filtering, search, and sorting.
    Query parameters:
    - category: string (category filter)
    - tag: string (tag filter)
    - view: 'all' | 'pinned' | 'favorites' | 'archived' | 'trash' (default 'all')
    - sort: 'newest' | 'oldest' | 'updated' | 'az' | 'za' (default 'newest')
    - q: search keyword
    """
    try:
        view = request.args.get("view", "all").strip().lower()
        category = request.args.get("category", "").strip()
        tag = request.args.get("tag", "").strip()
        sort_by = request.args.get("sort", "newest").strip().lower()
        query = request.args.get("q", "").strip()

        # Build SQL filters from the requested view and search parameters.
        conditions = []
        params = []
        if view == "trash":
            conditions.append("is_deleted = 1")
        else:
            conditions.append("is_deleted = 0")
            if view == "pinned":
                conditions.append("is_pinned = 1 AND is_archived = 0")
            elif view == "favorites":
                conditions.append("is_favorite = 1 AND is_archived = 0")
            elif view == "archived":
                conditions.append("is_archived = 1")
            else:
                conditions.append("is_archived = 0")
        if category and category.lower() != "all":
            conditions.append("LOWER(category) = LOWER(?)")
            params.append(category)
        if tag:
            conditions.append("LOWER(tags) LIKE ?")
            params.append(f"%{tag.lower()}%")
        if query:
            conditions.append(
                "(LOWER(title) LIKE ? OR LOWER(content) LIKE ? OR LOWER(category) LIKE ? OR LOWER(tags) LIKE ?)"
            )
            term = f"%{query.lower()}%"
            params.extend([term, term, term, term])
        sort_map = {
            "newest": "created_at DESC",
            "oldest": "created_at ASC",
            "updated": "updated_at DESC",
            "az": "LOWER(title) ASC",
            "za": "LOWER(title) DESC",
        }
        order_clause = sort_map.get(sort_by, "created_at DESC")
        if view in ["all", "favorites"]:
            order_by = f"is_pinned DESC, {order_clause}"
        else:
            order_by = order_clause

        where_clause = " WHERE " + " AND ".join(conditions) if conditions else ""
        sql = f"SELECT * FROM notes{where_clause} ORDER BY {order_by}"

        conn = get_db()
        cursor = conn.cursor()
        cursor.execute(sql, params)
        rows = cursor.fetchall()
        conn.close()

        notes = [row_to_dict(row) for row in rows]
        return jsonify({"success": True, "data": notes}), 200

    except sqlite3.Error as e:
        return jsonify({"success": False, "error": f"Database error: {str(e)}"}), 500
    except Exception as e:
        return jsonify({"success": False, "error": f"Unexpected error: {str(e)}"}), 500


@app.route("/api/notes/<int:note_id>", methods=["GET"])
def get_note(note_id):
    """Retrieve single note detail by ID."""
    try:
        conn = get_db()
        cursor = conn.cursor()
        cursor.execute("SELECT * FROM notes WHERE id = ?", (note_id,))
        row = cursor.fetchone()
        conn.close()

        if not row:
            return jsonify({"success": False, "error": "Note not found."}), 404

        return jsonify({"success": True, "data": row_to_dict(row)}), 200

    except sqlite3.Error as e:
        return jsonify({"success": False, "error": f"Database error: {str(e)}"}), 500


@app.route("/api/notes", methods=["POST"])
def create_note():
    """Create a new note with server-side validation and broadcast real-time event."""
    try:
        data = request.get_json(silent=True)
        if not data:
            return jsonify({"success": False, "error": "Invalid request: missing JSON body."}), 400

        title = str(data.get("title", "")).strip()
        content = str(data.get("content", "")).strip()

        if not title:
            return jsonify({"success": False, "error": "Title is required and cannot be empty."}), 400
        if not content:
            return jsonify({"success": False, "error": "Content is required and cannot be empty."}), 400

        category = str(data.get("category", "Other")).strip() or "Other"
        raw_tags = data.get("tags", [])
        if isinstance(raw_tags, str):
            tags_list = [t.strip() for t in raw_tags.split(",") if t.strip()]
        elif isinstance(raw_tags, list):
            tags_list = [str(t).strip() for t in raw_tags if str(t).strip()]
        else:
            tags_list = []
        tags_json = json.dumps(tags_list)

        color = data.get("color")
        if color:
            color = str(color).strip()
            if not color or color.lower() in ["null", "none", "transparent"]:
                color = None

        is_pinned = 1 if data.get("is_pinned") in [True, 1, "1"] else 0
        is_favorite = 1 if data.get("is_favorite") in [True, 1, "1"] else 0
        now = now_iso()

        conn = get_db()
        cursor = conn.cursor()
        cursor.execute("""
        INSERT INTO notes (
            title, content, category, tags, color,
            is_pinned, is_favorite, is_archived, is_deleted,
            created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, 0, 0, ?, ?)
        """, (title, content, category, tags_json, color, is_pinned, is_favorite, now, now))

        new_id = cursor.lastrowid
        conn.commit()

        cursor.execute("SELECT * FROM notes WHERE id = ?", (new_id,))
        new_row = cursor.fetchone()
        conn.close()

        note_data = row_to_dict(new_row)
        broadcast_event("note_created", note_data)

        return jsonify({"success": True, "data": note_data}), 201

    except sqlite3.Error as e:
        return jsonify({"success": False, "error": f"Database error: {str(e)}"}), 500
    except Exception as e:
        return jsonify({"success": False, "error": f"Internal server error: {str(e)}"}), 500


@app.route("/api/notes/<int:note_id>", methods=["PUT"])
def update_note(note_id):
    """Update note fields, update updated_at timestamp, and broadcast real-time event."""
    try:
        data = request.get_json(silent=True)
        if not data:
            return jsonify({"success": False, "error": "Invalid request: missing JSON body."}), 400

        conn = get_db()
        cursor = conn.cursor()
        cursor.execute("SELECT * FROM notes WHERE id = ?", (note_id,))
        existing = cursor.fetchone()

        if not existing:
            conn.close()
            return jsonify({"success": False, "error": "Note not found."}), 404

        title = str(data.get("title", existing["title"])).strip()
        content = str(data.get("content", existing["content"])).strip()

        if not title:
            conn.close()
            return jsonify({"success": False, "error": "Title cannot be empty."}), 400
        if not content:
            conn.close()
            return jsonify({"success": False, "error": "Content cannot be empty."}), 400

        category = str(data.get("category", existing["category"])).strip() or "Other"

        if "tags" in data:
            raw_tags = data["tags"]
            if isinstance(raw_tags, str):
                tags_list = [t.strip() for t in raw_tags.split(",") if t.strip()]
            elif isinstance(raw_tags, list):
                tags_list = [str(t).strip() for t in raw_tags if str(t).strip()]
            else:
                tags_list = []
            tags_json = json.dumps(tags_list)
        else:
            tags_json = existing["tags"]

        color = data.get("color", existing["color"])
        if color:
            color = str(color).strip()
            if not color or color.lower() in ["null", "none", "transparent"]:
                color = None

        is_pinned = existing["is_pinned"]
        if "is_pinned" in data:
            is_pinned = 1 if data["is_pinned"] in [True, 1, "1"] else 0

        is_favorite = existing["is_favorite"]
        if "is_favorite" in data:
            is_favorite = 1 if data["is_favorite"] in [True, 1, "1"] else 0

        now = now_iso()

        cursor.execute("""
        UPDATE notes SET
            title = ?,
            content = ?,
            category = ?,
            tags = ?,
            color = ?,
            is_pinned = ?,
            is_favorite = ?,
            updated_at = ?
        WHERE id = ?
        """, (title, content, category, tags_json, color, is_pinned, is_favorite, now, note_id))

        conn.commit()

        cursor.execute("SELECT * FROM notes WHERE id = ?", (note_id,))
        updated_row = cursor.fetchone()
        conn.close()

        note_data = row_to_dict(updated_row)
        broadcast_event("note_updated", note_data)

        return jsonify({"success": True, "data": note_data}), 200

    except sqlite3.Error as e:
        return jsonify({"success": False, "error": f"Database error: {str(e)}"}), 500
    except Exception as e:
        return jsonify({"success": False, "error": f"Internal server error: {str(e)}"}), 500


@app.route("/api/notes/<int:note_id>", methods=["DELETE"])
def delete_note(note_id):
    """Soft delete: moves note to Trash and broadcasts real-time event."""
    try:
        conn = get_db()
        cursor = conn.cursor()
        cursor.execute("SELECT * FROM notes WHERE id = ?", (note_id,))
        existing = cursor.fetchone()

        if not existing:
            conn.close()
            return jsonify({"success": False, "error": "Note not found."}), 404

        now = now_iso()
        cursor.execute("UPDATE notes SET is_deleted = 1, updated_at = ? WHERE id = ?", (now, note_id))
        conn.commit()

        cursor.execute("SELECT * FROM notes WHERE id = ?", (note_id,))
        deleted_row = cursor.fetchone()
        conn.close()

        note_data = row_to_dict(deleted_row)
        broadcast_event("note_deleted", note_data)

        return jsonify({
            "success": True,
            "message": "Note moved to trash.",
            "data": note_data
        }), 200

    except sqlite3.Error as e:
        return jsonify({"success": False, "error": f"Database error: {str(e)}"}), 500


@app.route("/api/notes/<int:note_id>/pin", methods=["POST"])
def toggle_pin(note_id):
    """Toggle is_pinned state (0 <-> 1) and broadcast real-time event."""
    try:
        conn = get_db()
        cursor = conn.cursor()
        cursor.execute("SELECT is_pinned FROM notes WHERE id = ? AND is_deleted = 0", (note_id,))
        row = cursor.fetchone()

        if not row:
            conn.close()
            return jsonify({"success": False, "error": "Active note not found."}), 404

        new_val = 0 if row["is_pinned"] else 1
        now = now_iso()
        cursor.execute("UPDATE notes SET is_pinned = ?, updated_at = ? WHERE id = ?", (new_val, now, note_id))
        conn.commit()

        cursor.execute("SELECT * FROM notes WHERE id = ?", (note_id,))
        updated = cursor.fetchone()
        conn.close()

        note_data = row_to_dict(updated)
        broadcast_event("note_pinned", note_data)

        return jsonify({
            "success": True,
            "message": "Note pinned." if new_val else "Note unpinned.",
            "data": note_data
        }), 200

    except sqlite3.Error as e:
        return jsonify({"success": False, "error": f"Database error: {str(e)}"}), 500


@app.route("/api/notes/<int:note_id>/favorite", methods=["POST"])
def toggle_favorite(note_id):
    """Toggle is_favorite state (0 <-> 1) and broadcast real-time event."""
    try:
        conn = get_db()
        cursor = conn.cursor()
        cursor.execute("SELECT is_favorite FROM notes WHERE id = ? AND is_deleted = 0", (note_id,))
        row = cursor.fetchone()

        if not row:
            conn.close()
            return jsonify({"success": False, "error": "Active note not found."}), 404

        new_val = 0 if row["is_favorite"] else 1
        now = now_iso()
        cursor.execute("UPDATE notes SET is_favorite = ?, updated_at = ? WHERE id = ?", (new_val, now, note_id))
        conn.commit()

        cursor.execute("SELECT * FROM notes WHERE id = ?", (note_id,))
        updated = cursor.fetchone()
        conn.close()

        note_data = row_to_dict(updated)
        broadcast_event("note_favorited", note_data)

        return jsonify({
            "success": True,
            "message": "Note added to favorites." if new_val else "Note removed from favorites.",
            "data": note_data
        }), 200

    except sqlite3.Error as e:
        return jsonify({"success": False, "error": f"Database error: {str(e)}"}), 500


@app.route("/api/notes/<int:note_id>/archive", methods=["POST"])
def toggle_archive(note_id):
    """Toggle is_archived state (0 <-> 1) and broadcast real-time event."""
    try:
        conn = get_db()
        cursor = conn.cursor()
        cursor.execute("SELECT is_archived FROM notes WHERE id = ? AND is_deleted = 0", (note_id,))
        row = cursor.fetchone()

        if not row:
            conn.close()
            return jsonify({"success": False, "error": "Active note not found."}), 404

        new_val = 0 if row["is_archived"] else 1
        now = now_iso()
        cursor.execute("UPDATE notes SET is_archived = ?, updated_at = ? WHERE id = ?", (new_val, now, note_id))
        conn.commit()

        cursor.execute("SELECT * FROM notes WHERE id = ?", (note_id,))
        updated = cursor.fetchone()
        conn.close()

        note_data = row_to_dict(updated)
        broadcast_event("note_archived", note_data)

        return jsonify({
            "success": True,
            "message": "Note archived." if new_val else "Note unarchived.",
            "data": note_data
        }), 200

    except sqlite3.Error as e:
        return jsonify({"success": False, "error": f"Database error: {str(e)}"}), 500


@app.route("/api/notes/<int:note_id>/restore", methods=["POST"])
def restore_note(note_id):
    """Restore a soft-deleted note from Trash and broadcast real-time event."""
    try:
        conn = get_db()
        cursor = conn.cursor()
        cursor.execute("SELECT * FROM notes WHERE id = ? AND is_deleted = 1", (note_id,))
        existing = cursor.fetchone()

        if not existing:
            conn.close()
            return jsonify({"success": False, "error": "Note not found in trash."}), 404

        now = now_iso()
        cursor.execute("UPDATE notes SET is_deleted = 0, updated_at = ? WHERE id = ?", (now, note_id))
        conn.commit()

        cursor.execute("SELECT * FROM notes WHERE id = ?", (note_id,))
        restored = cursor.fetchone()
        conn.close()

        note_data = row_to_dict(restored)
        broadcast_event("note_restored", note_data)

        return jsonify({
            "success": True,
            "message": "Note restored from trash.",
            "data": note_data
        }), 200

    except sqlite3.Error as e:
        return jsonify({"success": False, "error": f"Database error: {str(e)}"}), 500


@app.route("/api/notes/<int:note_id>/permanent", methods=["DELETE"])
def permanent_delete_note(note_id):
    """Permanently delete a note row from SQLite and broadcast real-time event."""
    try:
        conn = get_db()
        cursor = conn.cursor()
        cursor.execute("SELECT id FROM notes WHERE id = ?", (note_id,))
        existing = cursor.fetchone()

        if not existing:
            conn.close()
            return jsonify({"success": False, "error": "Note not found."}), 404

        cursor.execute("DELETE FROM notes WHERE id = ?", (note_id,))
        conn.commit()
        conn.close()

        broadcast_event("note_permanent_deleted", {"id": note_id})

        return jsonify({
            "success": True,
            "message": "Note permanently deleted.",
            "data": {"id": note_id}
        }), 200

    except sqlite3.Error as e:
        return jsonify({"success": False, "error": f"Database error: {str(e)}"}), 500


@app.route("/api/trash/empty", methods=["DELETE"])
def empty_trash():
    """Permanently delete all notes marked as is_deleted = 1 and broadcast real-time event."""
    try:
        conn = get_db()
        cursor = conn.cursor()
        cursor.execute("DELETE FROM notes WHERE is_deleted = 1")
        deleted_count = cursor.rowcount
        conn.commit()
        conn.close()

        broadcast_event("trash_emptied", {"deleted_count": deleted_count})

        return jsonify({
            "success": True,
            "message": f"Trash emptied. {deleted_count} note(s) permanently deleted.",
            "data": {"deleted_count": deleted_count}
        }), 200

    except sqlite3.Error as e:
        return jsonify({"success": False, "error": f"Database error: {str(e)}"}), 500


@app.route("/api/search", methods=["GET"])
def search_notes():
    """
    Unified multi-field search across title, content, category, and tags.
    """
    try:
        query = request.args.get("q", "").strip()
        if not query:
            return jsonify({"success": True, "data": []}), 200

        term = f"%{query.lower()}%"
        conn = get_db()
        cursor = conn.cursor()
        cursor.execute("""
        SELECT * FROM notes
        WHERE is_deleted = 0 AND is_archived = 0 AND (
            LOWER(title) LIKE ? OR
            LOWER(content) LIKE ? OR
            LOWER(category) LIKE ? OR
            LOWER(tags) LIKE ?
        )
        ORDER BY is_pinned DESC, updated_at DESC
        """, (term, term, term, term))

        rows = cursor.fetchall()
        conn.close()

        return jsonify({"success": True, "data": [row_to_dict(r) for r in rows]}), 200

    except sqlite3.Error as e:
        return jsonify({"success": False, "error": f"Database error: {str(e)}"}), 500


@app.route("/api/categories", methods=["GET"])
def get_categories():
    """
    List categories with live count of active, non-archived, non-deleted notes.
    Always includes predefined standard categories plus any custom categories used.
    """
    try:
        conn = get_db()
        cursor = conn.cursor()
        cursor.execute("""
        SELECT category, COUNT(*) as count
        FROM notes
        WHERE is_deleted = 0 AND is_archived = 0
        GROUP BY category
        """)
        rows = cursor.fetchall()
        conn.close()

        counts = {r["category"]: r["count"] for r in rows if r["category"]}
        result = []
        seen = set()

        for cat in DEFAULT_CATEGORIES:
            result.append({
                "name": cat,
                "count": counts.get(cat, 0)
            })
            seen.add(cat.lower())

        for cat, count in counts.items():
            if cat.lower() not in seen:
                result.append({
                    "name": cat,
                    "count": count
                })
                seen.add(cat.lower())

        return jsonify({"success": True, "data": result}), 200

    except sqlite3.Error as e:
        return jsonify({"success": False, "error": f"Database error: {str(e)}"}), 500


@app.route("/api/stats", methods=["GET"])
def get_stats():
    """
    Return global statistics: total active notes, pinned, favorites, archived, and trash counts.
    """
    try:
        conn = get_db()
        cursor = conn.cursor()
        cursor.execute("SELECT COUNT(*) FROM notes WHERE is_deleted = 0 AND is_archived = 0")
        total_active = cursor.fetchone()[0]
        cursor.execute("SELECT COUNT(*) FROM notes WHERE is_deleted = 0 AND is_archived = 0 AND is_pinned = 1")
        pinned = cursor.fetchone()[0]
        cursor.execute("SELECT COUNT(*) FROM notes WHERE is_deleted = 0 AND is_archived = 0 AND is_favorite = 1")
        favorites = cursor.fetchone()[0]
        cursor.execute("SELECT COUNT(*) FROM notes WHERE is_deleted = 0 AND is_archived = 1")
        archived = cursor.fetchone()[0]
        cursor.execute("SELECT COUNT(*) FROM notes WHERE is_deleted = 1")
        trash = cursor.fetchone()[0]

        conn.close()

        return jsonify({
            "success": True,
            "data": {
                "total": total_active,
                "pinned": pinned,
                "favorites": favorites,
                "archived": archived,
                "trash": trash
            }
        }), 200

    except sqlite3.Error as e:
        return jsonify({"success": False, "error": f"Database error: {str(e)}"}), 500


if __name__ == "__main__":
    port = int(os.environ.get("PORT", 5000))
    app.run(host="127.0.0.1", port=port, debug=True, threaded=True)
