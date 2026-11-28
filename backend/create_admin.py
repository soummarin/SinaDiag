"""
CLI helper to create or promote an administrator account safely in SQLite.
Usage:
  python create_admin.py --email admin@hopital.dz --first-name Admin --last-name SinaDiag
"""

import argparse
import getpass
import os
import sys

from dotenv import load_dotenv

from database import get_conn, init_db, next_id, utc_now_iso
from security import hash_password, is_valid_email


def main() -> int:
    load_dotenv(os.path.join(os.path.dirname(__file__), ".env"))
    init_db()

    parser = argparse.ArgumentParser(description="Create or promote a SinaDiag admin user")
    parser.add_argument("--email", required=True, help="Admin email address")
    parser.add_argument("--first-name", default="Admin", help="First name")
    parser.add_argument("--last-name", default="SinaDiag", help="Last name")
    parser.add_argument("--password", default=None, help="Password (prompted securely if omitted)")
    args = parser.parse_args()

    email = args.email.strip()
    if not is_valid_email(email):
        print("Error: Invalid email address.", file=sys.stderr)
        return 1

    with get_conn() as conn:
        existing = conn.execute("SELECT id, role FROM users WHERE email = ?", (email,)).fetchone()
        if existing:
            conn.execute(
                "UPDATE users SET is_admin = 1, role = 'Médecin chef', is_active = 1, updated_at = ? WHERE id = ?",
                (utc_now_iso(), existing["id"]),
            )
            print(f"Promoted existing user {existing['id']} ({email}) to admin (Médecin chef).")
            return 0

        password = args.password or getpass.getpass("Admin password (min 8 chars): ")
        if len(password) < 8:
            print("Error: Password must be at least 8 characters.", file=sys.stderr)
            return 1

        now = utc_now_iso()
        uid = next_id(conn, "U")
        full_name = f"{args.first_name} {args.last_name}".strip()
        conn.execute(
            """
            INSERT INTO users (
                id, first_name, last_name, full_name, email, password_hash,
                role, is_admin, is_active, two_fa_enabled, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, 1, 1, 0, ?, ?)
            """,
            (uid, args.first_name, args.last_name, full_name, email, hash_password(password), "Médecin chef", now, now),
        )
        print(f"Created admin user {uid} ({email}).")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
