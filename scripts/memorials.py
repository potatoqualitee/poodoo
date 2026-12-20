"""Build the private memorial research database. No network access."""
import argparse
import csv
import hashlib
import io
import json
import re
import sqlite3
import tempfile
import unicodedata
from contextlib import closing
from datetime import date
from html import unescape
from pathlib import Path

if __package__:
    from .survey_geometry import index_survey, export as export_geometry
else:
    from survey_geometry import index_survey, export as export_geometry

REVIEW = Path(__file__).resolve().parents[1] / "review"
FIELDS = "id,first_name,last_name,maiden_name,birth,death,section,row,plot".split(",")
MONTHS = "jan feb mar apr may jun jul aug sep oct nov dec".split()
# The transcription sometimes doubles the period or writes "4,1970" and "4. 1970".
DATE = re.compile(r"\b([A-Za-z]{3,9})\.{0,2}\s*(\d{1,2})(?:,\s*|\.\s+|,?\s+)(\d{4})\b")
SITE = r"holy rosary (?:roman )?(?:catholic )?(?:church )?(?:cemetery|cemetary|mausoleum)\b"


def clean(value):
    return " ".join(re.findall(r"[a-z0-9]+", unicodedata.normalize(
        "NFKD", value or "").encode("ascii", "ignore").decode().lower()))


def evidence(record):
    text = clean(unescape(re.sub("<[^>]+>", " ", record.get("obituary_text") or "")))
    for service in record.get("services") or []:
        if re.search(SITE, clean(service.get("venue_name"))) and clean(service.get("city")) == "kaplan":
            return "Kaplan cemetery service"
    if re.search(SITE + r" (?:located )?(?:in |of |at )?kaplan\b", text):
        return "Kaplan cemetery mention"
    if re.search(SITE, text):
        return "cemetery mention, check town"
    if "holy rosary" in text:
        return "other mention"
    return None


def survey_entry(line):
    prefix = re.match(r"^([A-P])    (\d*)\s*(\+)?\s*", line)
    section, row, mark = prefix.groups()
    body = line[prefix.end():]
    dates = list(DATE.finditer(body))
    names = re.split(r"\s{2,}|\b\d", body[:dates[0].start()] if dates else body, maxsplit=1)
    last = names[0].strip()
    first = names[1].split()[0] if len(names) > 1 and names[1].strip() else ""
    birth = death = None
    # A single date aligned with the birth column is only a matching clue.
    if len(dates) == 2 or (len(dates) == 1 and 35 <= prefix.end() + dates[0].start() <= 48):
        try:
            parsed = [date(int(y), MONTHS.index(m[:3].lower()) + 1, int(d)).isoformat()
                      for m, d, y in (d.groups() for d in dates)]
            birth = parsed[0]
            death = parsed[1] if len(parsed) == 2 else None
        except ValueError:
            pass
    return section, row or None, int(bool(mark)), first, last, birth, death


def build(folder, export, register=None):
    inputs = {"survey": (folder / "holros.txt").read_bytes(), "vincent": export.read_bytes()}
    if register:
        inputs["parish"] = register.read_bytes()
    target = folder / "memorials.sqlite"
    with tempfile.TemporaryDirectory(dir=folder) as temp:
        stage = Path(temp) / target.name
        with closing(sqlite3.connect(stage)) as db:
            db.executescript("""
                CREATE TABLE sources(source TEXT PRIMARY KEY, sha256 TEXT);
                CREATE TABLE entries(source TEXT, id TEXT, section TEXT, row_number TEXT,
                    plot TEXT, reported INTEGER, first_name TEXT, last_name TEXT, maiden TEXT,
                    birth TEXT, death TEXT, raw TEXT, PRIMARY KEY(source,id));
                CREATE TABLE obits(id TEXT PRIMARY KEY NOT NULL, display_name TEXT,
                    first_name TEXT, last_name TEXT, birth TEXT, death TEXT, url TEXT,
                    image_ref TEXT, cover_ref TEXT, evidence TEXT, published INTEGER, raw TEXT);
                CREATE INDEX by_name ON obits(last_name,first_name);
                CREATE INDEX by_birth ON obits(birth);
                CREATE INDEX by_death ON obits(death);
                CREATE INDEX by_section ON entries(section,row_number);
                CREATE VIRTUAL TABLE search USING fts5(source, id UNINDEXED, content);
                CREATE TABLE candidates(source TEXT, entry_id TEXT, obit_id TEXT,
                    reason TEXT, status TEXT DEFAULT 'review', PRIMARY KEY(source,entry_id,obit_id));
            """)
            for key, data in inputs.items():
                db.execute("INSERT INTO sources VALUES (?,?)", (key, hashlib.sha256(data).hexdigest()))
            for n, line in enumerate(inputs["survey"].decode("latin1").splitlines(), 1):
                if re.match("^[A-P]    ", line):
                    section, row, mark, first, last, birth, death = survey_entry(line)
                    db.execute("INSERT INTO entries VALUES (?,?,?,?,?,?,?,?,?,?,?,?)",
                               ("survey", str(n), section, row, None, mark, first, last, None, birth, death, line))
            if register:
                rows = csv.DictReader(io.StringIO(inputs["parish"].decode("utf-8-sig")))
                if rows.fieldnames != FIELDS:
                    raise ValueError("Check parish CSV header")
                for r in rows:
                    if None in r or None in r.values() or not r["id"].strip():
                        raise ValueError("Missing parish fields or ID")
                    for field in ("birth", "death"):
                        if r[field]:
                            date.fromisoformat(r[field])
                    db.execute("INSERT INTO entries VALUES (?,?,?,?,?,?,?,?,?,?,?,?)",
                               ("parish", r["id"], r["section"], r["row"], r["plot"], 1,
                                r["first_name"], r["last_name"], r["maiden_name"],
                                r["birth"], r["death"], json.dumps(r)))
                if not db.execute("SELECT 1 FROM entries WHERE source='parish'").fetchone():
                    raise ValueError("Empty parish file")
            for r in json.loads(inputs["vincent"].decode("utf-8-sig"))["records"]:
                if not r["id"]:
                    raise ValueError("Missing obituary ID")
                db.execute("INSERT INTO obits VALUES (?,?,?,?,?,?,?,?,?,?,?,?)",
                           (r["id"], r["display_name"], r.get("first_name"), r.get("last_name"),
                            r.get("date_of_birth"), r.get("date_of_death"), r.get("public_url"),
                            r.get("default_image"), r.get("cover_photo"), evidence(r),
                            r.get("is_published"), json.dumps(r, ensure_ascii=False)))
                db.execute("INSERT INTO search VALUES (?,?,?)",
                           ("vincent", r["id"], r["display_name"] + " " + (r.get("obituary_text") or "")))
            db.execute("INSERT INTO search SELECT source,id,raw FROM entries")
            db.create_function("norm", 1, clean)
            db.execute("""
                INSERT INTO candidates(source,entry_id,obit_id,reason)
                SELECT e.source,e.id,o.id,
                    CASE WHEN e.birth=o.birth AND e.death=o.death THEN 'both dates'
                         WHEN e.death=o.death THEN 'death and name'
                         ELSE 'birth and name' END
                FROM entries e JOIN obits o ON
                    (length(e.birth)=10 AND e.birth=o.birth) OR
                    (length(e.death)=10 AND e.death=o.death)
                WHERE norm(e.first_name)!='' AND
                    (norm(e.first_name)=norm(o.first_name) OR
                     norm(o.first_name) LIKE norm(e.first_name)||' %') AND
                    (norm(o.last_name) IN (norm(e.last_name),norm(e.maiden))
                     OR instr(' '||norm(o.display_name)||' ',' '||norm(e.last_name)||' ')>0)
                    AND norm(e.last_name)!='' AND norm(o.last_name)!=''
            """)
            counts = {table: db.execute("SELECT count(*) FROM " + table).fetchone()[0]
                      for table in ("entries", "obits", "candidates")}
            if not counts["obits"] or not db.execute("SELECT 1 FROM entries WHERE source='survey'").fetchone():
                raise ValueError("Empty source")
            index_survey(db)
            export_geometry(db, Path(temp))
            db.commit()
            if db.execute("PRAGMA integrity_check").fetchone()[0] != "ok":
                raise ValueError("Database check failed")
        stage.replace(target)
        for output in Path(temp).iterdir():
            output.replace(folder / output.name)
    return counts


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("export", type=Path)
    args = parser.parse_args()
    parish = REVIEW / "parish.csv"
    try:
        print(build(REVIEW, args.export, parish if parish.exists() else None))
    except Exception as error:
        raise SystemExit(f"Import failed ({type(error).__name__}). Check local sources and database access.") from None
