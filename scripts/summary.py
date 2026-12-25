"""Runs sql/summary.sql over data/filings.csv with the SQLite that comes with Python: python3 scripts/summary.py"""
import csv, json, sqlite3
from pathlib import Path
root = Path(__file__).resolve().parent.parent
rows = list(csv.DictReader(open(root / "data/filings.csv")))
db = sqlite3.connect(":memory:")
number = {"total", "approved", "denied", "approved_pct", "denied_pct", "appeals", "overturned", "upheld", "overturned_pct", "mean", "median"}
db.execute("CREATE TABLE filings (%s)" % ", ".join(f"{c} {'REAL' if c in number else 'TEXT'}" for c in rows[0]))
db.executemany(f"INSERT INTO filings VALUES ({','.join('?' * len(rows[0]))})", [[v if v != "" else None for v in r.values()] for r in rows])
cur = db.execute((root / "sql/summary.sql").read_text())
out = [dict(zip([c[0] for c in cur.description], r)) for r in cur]
(root / "data/summary.json").write_text(json.dumps(out, indent=1) + "\n")
for r in out:
    print(r)
