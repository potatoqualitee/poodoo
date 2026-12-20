import json
import sqlite3
import tempfile
import unittest
from contextlib import closing
from pathlib import Path

from scripts.memorials import FIELDS, build, evidence, survey_entry


class MemorialTests(unittest.TestCase):
    def test_context(self):
        self.assertEqual(survey_entry("A    1         Example    Sample          May 1, 1900")[5:],
                         ("1900-05-01", None))
        self.assertEqual(evidence({"obituary_text": "Holy Rosary Roman Catholic Cemetery"}),
                         "cemetery mention, check town")
        self.assertEqual(evidence({"obituary_text": "Holy Rosary Church"}), "other mention")
        self.assertEqual(evidence({"obituary_text": "Holy Rosary Cemetery in Kaplan."}),
                         "Kaplan cemetery mention")
        self.assertEqual(evidence({"services": [{"venue_name": "Holy Rosary Mausoleum",
                                                 "city": "Kaplan"}]}), "Kaplan cemetery service")
        self.assertEqual(survey_entry("E        +    Test    Fictional    1930")[:3], ("E", None, 1))

    def test_survey_date_typing(self):
        # The transcription doubles a period, drops the space after a comma or types a period for it.
        for first, second in [("Jul.. 2, 1901", "Mar. 4, 1970"), ("Jul. 2, 1901", "Mar. 4,1970"),
                              ("Jul. 2, 1901", "Mar. 4. 1970"), ("Jul. 2, 1901", "Mar 4. 1970")]:
            line = f"A    1    +    Example    Sample          {first}    {second}"
            self.assertEqual(survey_entry(line)[5:], ("1901-07-02", "1970-03-04"), line)
        self.assertEqual(survey_entry("C    1    +     Example Jr.    Sample Ray Jul.. 2, 1967    Jul. 16,  1967")[3:],
                         ("Sample", "Example Jr.", "1967-07-02", "1967-07-16"))

    def test_refresh(self):
        with tempfile.TemporaryDirectory() as temp:
            folder = Path(temp)
            (folder / "holros.txt").write_text(
                "A    1         Example    Sample    Jan. 1, 1900    Jan. 2, 1980\n")
            export = folder / "export.json"
            record = dict(id="1", first_name="Sample", last_name="Example",
                          display_name="Sample Example", date_of_birth="1900-01-01",
                          date_of_death="1980-01-02")
            export.write_text(json.dumps({"records": [record]}))
            parish = folder / "parish.csv"
            parish.write_text(",".join(FIELDS) + "\np,Sample,Other,Example,,1980-01-02,A,1,2\n")
            for _ in range(2):
                self.assertEqual(build(folder, export, parish), dict(entries=2, obits=1, candidates=2))
            export.write_text('{"records":[]}')
            with self.assertRaises(ValueError):
                build(folder, export, parish)
            with closing(sqlite3.connect(folder / "memorials.sqlite")) as db:
                self.assertEqual(db.execute("SELECT reported FROM entries WHERE source='survey'").fetchone(), (0,))
                self.assertEqual(db.execute("SELECT count(*) FROM search WHERE search MATCH 'Sample'").fetchone(), (3,))
                self.assertEqual(db.execute("SELECT DISTINCT status FROM candidates").fetchall(), [("review",)])

class SurveyTests(unittest.TestCase):
    def test_runs(self):
        from scripts.survey_geometry import alignments
        points = [(x,y) for x in (2,6) for y in (0,2,4,6,8,17,19)]
        self.assertEqual(list(alignments(points)), [(2,0,8,5),(6,0,8,5)])

    def test_geometry(self):
        from scripts.survey_geometry import map_features, index_survey
        features = list(map_features(dict(blocks=[[1,2,3,4]], sparse=[]), [[8,16]]))
        self.assertEqual(features[1]["properties"]["east_m"], 19)
        self.assertEqual(features[1]["properties"]["north_m"], 970)
        self.assertEqual(features[1]["geometry"]["coordinates"], [-92.2858181, 30.0119383])
        with closing(sqlite3.connect(":memory:")) as db:
            db.executescript("""
                CREATE TABLE entries(section,row_number,id,reported,source);
                INSERT INTO entries VALUES ('K','1','10',1,'survey'),('K','1','9',0,'survey'),
                    ('E',NULL,'5',1,'survey'),('K','1','8',1,'parish');
            """)
            index_survey(db)
            self.assertEqual(db.execute("SELECT * FROM survey_rows").fetchall(), [('K',1,2,1,9,10)])
            self.assertEqual(db.execute("SELECT transcript_position FROM survey_order WHERE line_id='10'").fetchone(), (2,))
