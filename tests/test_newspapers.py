"""Synthetic checks for the newspaper harvest store, notice extraction and matching."""
import base64
import csv
import gzip
import json
import sqlite3
import tempfile
import unittest
from contextlib import closing
from pathlib import Path

from scripts import newspapers, obituaries
from scripts.memorials import build as build_memorials
from scripts.survey_cards import cards

KH = 'kaplan_herald_usa_louisiana_kaplan_{}_english_{}'
AM = 'abbeville_meridional_usa_louisiana_abbeville_{}_english_{}'


def lines(*paragraphs, size=9):
    """Synthetic OCR lines: [x, y, w, h, text], one paragraph per line, with headings larger."""
    out, y = [], 10
    for text in paragraphs:
        h = 16 if text.startswith('#') else size
        out.append([20, y, 300, h, text.lstrip('#')])
        y += h + 2
    return out


def batch(number, entries):
    payload = base64.b64encode(gzip.compress(json.dumps(entries).encode())).decode()
    return json.dumps([{'type': 'text', 'text': f'"H1:{number}:{payload}"\n\n(captured at origin)'}])


SAMPLE_SURVEY = (
    'A    1    +    Example    Alma    Jan. 5, 1890    Mar. 3, 1952\n'
    'A    1    +    Sample    Joseph    Feb. 2, 1900    Jun. 8, 1961\n'
    'A    2    +    Twin    Paul    Apr. 1, 1901    Jun. 1, 1961\n'
    'A    2    +    Twin    Paul    May 1, 1920    Jun. 1, 1961\n'
    'A    3    +    Datewrong    Leo    Jan. 1, 1910    Jan. 1, 1970\n'
    'A    4    +    Openstone    Ruby    May 2, 1921\n'
)
VINCENT = dict(records=[dict(id='v-1', first_name='Clara', middle_name='M.', last_name='Model', display_name='Clara M. Model',
                             date_of_birth='1932-03-12', date_of_death='2014-06-08', is_published=True,
                             public_url='https://www.vincentfuneralhome.net/obituaries/clara-model',
                             obituary_text='<p>Burial in Holy Rosary Cemetery in Kaplan.</p>')])


class StoreTests(unittest.TestCase):
    def test_page_ids_urls_and_legacy(self):
        self.assertEqual(newspapers.parse_page_id(KH.format('19610607', '2')), ('kaplan_herald', '1961-06-07', '2'))
        self.assertIsNone(newspapers.parse_page_id('kaplan_herald_usa_louisiana_kaplan_19611307_english_2'))
        self.assertIsNone(newspapers.parse_page_id('../etc/passwd'))
        self.assertEqual(newspapers.viewer_url(KH.format('19610607', '2'), 'holy rosary cemetery'),
                         'https://vermilion.advantage-preservation.com/viewer/?k=%22holy%20rosary%20cemetery%22&i=f&fn='
                         + KH.format('19610607', '2') + '&df=1&dt=1')
        with self.assertRaises(ValueError):
            newspapers.viewer_url('x" onmouseover="alert(1)')
        with tempfile.TemporaryDirectory() as temp:
            path = Path(temp) / 'pages.csv'
            path.write_text('issue_date,publication,page_as_indexed,search_phrases,source_url\n'
                            '1997-02-05,Kaplan Herald,2,kaplan cemetery,https://vermilion.advantage-preservation.com/viewer/?k=x&fn='
                            + KH.format('19970205', '2') + '&df=51&dt=60\n', encoding='utf-8')
            with closing(newspapers.connect(Path(temp) / 'store.sqlite')) as db:
                self.assertEqual(newspapers.import_legacy(db, path), 1)
                self.assertEqual(newspapers.import_legacy(db, path), 1)
                self.assertEqual(db.execute('SELECT count(*), max(legacy) FROM pages').fetchone(), (1, 1))

    def test_ingest_is_idempotent_and_records_failures(self):
        with tempfile.TemporaryDirectory() as temp:
            folder = Path(temp)
            with closing(newspapers.connect(folder / 'store.sqlite')) as db:
                newspapers.queue_searches(db, ['holy rosary cemetery'])
                entries = [
                    dict(kind='search', phrase='holy rosary cemetery', page=1, total=12, years={'1961': 2},
                         hits=[dict(fn=KH.format('19610607', '2'), publication='Kaplan Herald', page='2', snippet='buried in Holy Rosary')]),
                    dict(kind='page', id=KH.format('19610607', '2'), pubdate='1', width=600, height=900,
                         lines=lines('Services for Joseph Sample, 61, were held.')),
                    dict(kind='fail', target='page', id=AM.format('19610610', '3'), error='HTTP 500'),
                    dict(kind='page', id='not a page', lines=[]),
                ]
                (folder / 'b1.txt').write_text(batch(1, entries), encoding='utf-8')
                for _ in range(2):
                    newspapers.ingest(db, folder / 'b1.txt')
                self.assertEqual(db.execute('SELECT status, result_pages, pages_done FROM searches').fetchone(), ('partial', 2, 1))
                self.assertEqual(db.execute("SELECT count(*) FROM pages WHERE status='fetched'").fetchone()[0], 1)
                self.assertEqual(db.execute('SELECT count(*) FROM page_fts').fetchone()[0], 1)
                self.assertEqual(db.execute("SELECT count(*) FROM events WHERE kind='rejected'").fetchone()[0], 2)
                # A folder scan skips batches that are already imported.
                self.assertEqual(newspapers.scan(db, folder), [])
                (folder / 'b2.txt').write_text(batch(2, [dict(kind='search', phrase='holy rosary cemetery', page=2, total=12, hits=[])]), encoding='utf-8')
                self.assertEqual([n for n, _ in newspapers.scan(db, folder)], [2])
                self.assertEqual(db.execute('SELECT status FROM searches').fetchone()[0], 'complete')


class ExtractionTests(unittest.TestCase):
    def test_page_with_several_notices(self):
        page = lines(
            '#OBITUARIES',
            '#Alma Example',
            'Funeral services for Mrs. Alma Example, 62, were held Thursday at Holy Rosary Catholic Church.',
            'She died March 3, 1952 at her home. Burial was in Holy Rosary Cemetery in Kaplan.',
            'Survivors include two sons.',
            'Services for Joseph Sample, 61, will be held Saturday, June 10, 1961.',
            'He died June 8, 1961. Entombment will be in Holy Rosary Mausoleum.',
            'Funeral services for Ida Other, 80, were held at Holy Rosary Catholic Church.',
            'She died Monday. Burial was in Cossinade Cemetery.',
            'In loving memory of Rita Remember who died ten years ago today.',
            'Rites for Nora Elsewhere, 70, were held. She died at Lafayette General. Burial was in Graceland Cemetery.',
            'Continued on page 8',
        )
        found = list(obituaries.articles_for(KH.format('19610614', '2'), page))
        self.assertEqual(len(found), 5)
        alma, joseph, ida, rita, nora = (a['facts'] for a in found)
        self.assertEqual((alma['name_raw'], alma['age'], alma['death'], alma['burial_class']),
                         ('Alma Example', 62, '1952-03-03', 'holy_rosary_burial_confirmed'))
        self.assertEqual(alma['heading_name'], 'Alma Example', 'the larger-type heading names the notice')
        self.assertEqual(found[0]['start'], 1, 'heading line joins the notice')
        self.assertEqual(joseph['burial_class'], 'holy_rosary_entombment_planned')
        self.assertEqual(joseph['cemetery_raw'], 'Holy Rosary Mausoleum')
        self.assertEqual(ida['burial_class'], 'holy_rosary_church_burial_elsewhere')
        self.assertEqual(found[3]['kind'], 'memorial')
        self.assertEqual(nora['burial_class'], 'other_cemetery')
        self.assertEqual(nora['continued_pages'], ['8'])
        self.assertEqual(found[0]['kind'], 'obituary')

    def test_real_layouts(self):
        """Wrapped names, hyphenation, letter-spaced headings, datelines and old headlines."""
        page = lines(
            '#Lionel Sample',
            '#1918-1996',
            'Funeral services for Lionel Sample. 78. were held at 11 a.m on Sunday, December 1, 1996 at Vincent Funeral',
            'Home. Mr Sample died at 9 25 p m on Nov 29, 1996 at Lafayette General. Bunal was in the Kaplan Catholic Ceme\xad',
            'tery with Vincent Funeral Home in charge.',
            'Funeral services will be held Monday for Helen',
            'Example Model, 78, who died Saturday. Burial will be at Holy',
            'Rosary Cemetery in Kaplan.',
            '#D or a Sampl e L an d ry',
            'KAPLAN \ufffd A Mass of Christian Burial was held for Dora Sample Landry, 80, who died Friday, December',
            '25, 2020. She was laid to rest at Abshire Cemetery. A brother was laid to rest at Holy Rosary Cemetery.',
        )
        lionel, helen, dora = (a['facts'] for a in obituaries.articles_for(KH.format('19961204', '2'), page))
        self.assertEqual((lionel['name_raw'], lionel['age'], lionel['years'], lionel['death'], lionel['burial_class']),
                         ('Lionel Sample', 78, '1918-1996', '1996-11-29', 'holy_rosary_burial_confirmed'))
        self.assertEqual((helen['name_raw'], helen['age'], helen['burial_class']),
                         ('Helen Example Model', 78, 'holy_rosary_burial_planned'), 'a name wrapped onto a new line stays in its notice')
        self.assertEqual((dora['name_raw'], dora['death'], dora['burial_class'], dora['cemetery_raw']),
                         ('Dora Sample Landry', '2020-12-25', 'other_cemetery', 'Abshire Cemetery'), 'the first burial statement decides')
        old = [[400, 46, 151, 11, 'MRS. ALBERT EXAMPLE DIES'], [20, 60, 180, 11, 'A sheriff sale notice is printed'],
               [400, 60, 151, 11, '"Funeral services for Mrs. Albert'], [20, 72, 180, 11, 'in this column of the page.'],
               [400, 72, 151, 11, 'Example who died at 5:15 Saturday'], [400, 84, 151, 11, 'morning, February 25, were held.'],
               [400, 96, 151, 11, 'She was laid to rest in the Holy'], [400, 108, 151, 11, 'Rosary cemetery."']]
        found = list(obituaries.articles_for(AM.format('19340310', '3'), old))
        self.assertEqual(len(found), 1)
        facts = found[0]['facts']
        self.assertEqual((facts['name_raw'], facts['death'], facts['death_basis'], facts['burial_class']),
                         ('Mrs. Albert Example', '1934-02-25', 'year from issue date', 'holy_rosary_burial_confirmed'))
        self.assertNotIn('sheriff', found[0]['text'], 'old pages are read column by column')

    def test_clean_name(self):
        self.assertEqual(obituaries.clean_name('Houma funeral services set for Tom Jay Example, 29'), 'Tom Jay Example')
        self.assertEqual(obituaries.clean_name("Ida V. Model's"), 'Ida V. Model')
        self.assertEqual(obituaries.clean_name('Monday funeral hold for Wiggins'), None)
        self.assertEqual(obituaries.clean_name('Mr. Joseph L. Example'), 'Mr. Joseph L. Example')

    def test_middle_names(self):
        stone = lambda given: {'source': 'survey', 'family': 'sample', 'given': given, 'birth': '1934-06-17'}
        notice = lambda name: {'name_raw': name, 'age': 63, 'burial_class': 'holy_rosary_burial_confirmed'}
        self.assertEqual(obituaries.judge(notice('John Bennett Sample'), '1997-06-12', stone(['john', 'm']))[0], 'conflict')
        self.assertEqual(obituaries.judge(notice('Edna Marie Doe Sample'), '1997-06-12', stone(['edna', 'd']))[0], 'verified',
                         'a maiden initial agrees with the maiden name')
        self.assertEqual(obituaries.judge(notice('John Sample'), '1997-06-12', stone(['john', 'm']))[0], 'verified')
        self.assertIsNone(obituaries.judge(notice('Aline Marie Sample'), '1997-06-12', stone(['rose', 'marie'])),
                          'a shared middle name does not make first names compatible')

    def test_ocr_variants_and_tense(self):
        cls = lambda t: obituaries.classify_burial(t)[0]
        self.assertEqual(cls('Burial will follow in Holy Rosary Cemetary.'), 'holy_rosary_burial_planned')
        self.assertEqual(cls('Interment was in the Kaplan Catholic Cemetery.'), 'holy_rosary_burial_confirmed')
        self.assertEqual(cls('He was laid to rest in Our Lady of the Most Holy Rosary Cemetery.'), 'holy_rosary_burial_confirmed')
        self.assertEqual(cls('Burial was in Kaplan Cemetery.'), 'probable_kaplan_cemetery')
        self.assertEqual(cls('He visited Holy Rosary Cemetery often. Burial was in Abshire Cemetery.'), 'other_cemetery')
        self.assertEqual(cls('A memorial service will be held at a later date.'), 'memorial_service_only')
        self.assertEqual(cls('The family chose cremation.'), 'cremation')

    def test_names(self):
        self.assertEqual(obituaries.split_name('Joseph "Bud" A. Sample Jr.'),
                         dict(given=['joseph', 'a'], family='sample', nick=['bud'], maiden=[], suffix='jr', middle=['a']))
        self.assertEqual(obituaries.split_name('Mary (Example) Model')['maiden'], ['example'])
        self.assertEqual(obituaries.given_compatible(['bill'], ['william']), 1)
        self.assertEqual(obituaries.given_compatible(['j'], ['joseph']), 1)
        self.assertEqual(obituaries.given_compatible(['paul'], ['peter']), 0)
        self.assertTrue(obituaries.lev1('broussard', 'brousard'))


class BuildTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        root = self.root = Path(self.temp.name)
        (root / 'holros.txt').write_text(SAMPLE_SURVEY, encoding='latin1')
        (root / 'vincent.json').write_text(json.dumps(VINCENT))
        build_memorials(root, root / 'vincent.json')
        with closing(sqlite3.connect(root / 'research.sqlite')) as db:
            db.execute('CREATE TABLE va (va_id TEXT, display_name TEXT, birth TEXT, death TEXT, cemetery_as_recorded TEXT, source_url TEXT)')
            db.execute("INSERT INTO va VALUES ('9','Joseph Sample','1900-02-02','1961-06-08','KAPLAN CEMETERY','https://www.data.va.gov/resource/3u66-fxug.json?decedent_id=9')")
            db.commit()
        pages = {
            KH.format('19520305', '2'): ['Funeral services for Mrs. Alma Example, 62, were held. She died March 3, 1952. Burial was in Holy Rosary Cemetery.'],
            KH.format('19610614', '2'): ['Services for Joseph Sample, 61, were held. He died June 8, 1961. Burial was in Kaplan Catholic Cemetery.',
                                         'Services for Paul Twin were held. He died June 1, 1961. Burial was in Holy Rosary Cemetery.',
                                         'Services for Leo Datewrong, 40, were held. He died February 2, 1970. Burial was in Holy Rosary Cemetery.'],
            # The same notice printed twice in one issue.
            KH.format('19610614', '10'): ['Services for Joseph Sample, 61, were held. He died June 8, 1961. Burial was in Kaplan Catholic Cemetery.'],
            AM.format('19610610', '3'): ['Services for Joseph Sample, 61, were held. He died June 8, 1961. Burial was in Kaplan Catholic Cemetery.'],
            KH.format('20140611', '2'): ['Funeral services will be held for Clara M. Model, 82, who passed away on June 8, 2014. Burial will be in Holy Rosary Cemetery. Continued on page 6'],
            KH.format('20140611', '6'): ['She is survived by her son.'],
            AM.format('20140612', '3'): ['Funeral services for Clara Model, 82, will be held. Burial will be in Holy Rosary Cemetery. She was born March 12, 1932.'],
            KH.format('19800102', '2'): ['Services for Newcomer Person, 77, were held. He died December 30, 1979. Burial was in Holy Rosary Cemetery in Kaplan.'],
            # A stone cut with a birth date only, and a surname shared with someone else.
            KH.format('19990310', '2'): ['#Ruby Openstone', '#1921-1999', 'Funeral services for Ruby Openstone, 77, were held. Burial was in Holy Rosary Cemetery.'],
            KH.format('19990317', '2'): ['Services for A. Example, 80, were held. Burial was in Holy Rosary Cemetery.'],
        }
        with closing(newspapers.connect(root / 'store.sqlite')) as db:
            entries = [dict(kind='page', id=pid, pubdate='1', width=600, height=900, lines=lines(*texts)) for pid, texts in pages.items()]
            (root / 'b.txt').write_text(batch(1, entries), encoding='utf-8')
            newspapers.ingest(db, root / 'b.txt')
        self.paths = dict(store=root / 'store.sqlite', memorials=root / 'memorials.sqlite', research=root / 'research.sqlite',
                          target=root / 'holy-rosary-db' / 'memorial-research.sqlite', reports=root / 'reports',
                          decisions=root / 'decisions.csv')

    def tearDown(self):
        self.temp.cleanup()

    def run_build(self):
        obituaries.build(**self.paths)
        return sqlite3.connect(self.paths['target'])

    def test_matching_people_sources_and_export(self):
        with closing(self.run_build()) as db:
            status = dict(db.execute("SELECT a.name_raw || ' ' || a.published, m.status FROM matches m JOIN articles a USING(article_id) WHERE m.target LIKE 'survey:%' OR m.target LIKE 'vincent:%'"))
            self.assertEqual(status['Mrs. Alma Example 1952-03-05'], 'verified')
            self.assertEqual(status['Joseph Sample 1961-06-14'], 'verified')
            self.assertEqual(status['Joseph Sample 1961-06-10'], 'verified')
            self.assertEqual(status['Clara M. Model 2014-06-11'], 'verified')
            self.assertEqual(status['Clara Model 2014-06-12'], 'verified', 'birth date corroborates the second paper')
            self.assertEqual(status['Paul Twin 1961-06-14'], 'uncertain', 'two people share the name and date')
            self.assertEqual(status['Leo Datewrong 1961-06-14'], 'uncertain')
            self.assertEqual(status['Ruby Openstone 1999-03-10'], 'verified', 'name, birth year and burial agree with an open stone')
            self.assertEqual(status['A. Example 1999-03-17'], 'uncertain')
            # The same text in two papers stays two sources and is marked as shared.
            self.assertEqual(sorted(set(db.execute('SELECT relation FROM copies').fetchall())),
                             [('same issue, another page',), ('shared text in another publication',)])
            joseph = db.execute("SELECT count(*) FROM person_sources WHERE person_id='survey:2' AND status='verified' AND relation='newspaper'").fetchone()[0]
            self.assertEqual(joseph, 3)
            self.assertEqual(db.execute("SELECT count(*) FROM person_sources WHERE person_id='survey:2' AND relation='va'").fetchone()[0], 1)
            new = db.execute('SELECT display_name, burial_evidence FROM people WHERE new_from_newspapers=1').fetchall()
            self.assertEqual(new, [('Newcomer Person', 'holy_rosary_burial_confirmed'), ('A. Example', 'holy_rosary_burial_confirmed')],
                             'a surname-only match does not claim a notice')
            # Continuation pages are linked when the page is in the cache.
            self.assertEqual(db.execute("SELECT page_label, status FROM continuations").fetchall(), [('6', 'fetched')])
        with (self.paths['reports'] / 'uncertain-matches.csv').open(encoding='utf-8') as f:
            self.assertGreaterEqual(len(list(csv.DictReader(f))), 2)
        exported = cards(self.root, research=self.paths['target'])
        self.assertEqual([s['published'] for s in exported['A-1-2']['newspapers']], ['1961-06-10', '1961-06-14'])
        self.assertEqual({s['publisher'] for s in exported['A-1-2']['newspapers']}, {'Kaplan Herald', 'Abbeville Meridional'})
        # The second printing in the same issue stays linked under the first.
        self.assertEqual(exported['A-1-2']['newspapers'][1]['page'], '2')
        self.assertEqual(exported['A-1-2']['newspapers'][1]['continued'], [dict(page='10', url=newspapers.viewer_url(KH.format('19610614', '10')), repeat=True)])
        self.assertEqual(exported['A-1-1']['newspapers'][0]['category'], 'death_notice')
        self.assertNotIn('newspapers', exported['A-2-1'])
        self.assertNotIn('newspapers', exported['A-2-2'])
        self.assertEqual([s['published'] for s in exported['A-4-1']['newspapers']], ['1999-03-10'])
        for entry in exported.values():
            for source in entry.get('newspapers', []):
                self.assertTrue(source['url'].startswith('https://vermilion.advantage-preservation.com/viewer/?fn='))
                self.assertEqual(set(source) - {'continued'}, {'id', 'type', 'category', 'publisher', 'published', 'page', 'url'})

    def test_rerun_and_manual_decisions(self):
        with closing(self.run_build()) as db:
            first = db.execute('SELECT * FROM matches ORDER BY 1,2').fetchall()
            article = db.execute("SELECT article_id FROM articles WHERE name_raw='Paul Twin'").fetchone()[0]
        with closing(self.run_build()) as db:
            self.assertEqual(db.execute('SELECT * FROM matches ORDER BY 1,2').fetchall(), first)
        self.paths['decisions'].write_text(f'article_id,target,decision,note\n{article},survey:3,verified,checked stone\n'
                                           f'{article},survey:4,rejected,other person\n', encoding='utf-8')
        with closing(self.run_build()) as db:
            self.assertEqual(db.execute("SELECT target, status, decided_by FROM matches WHERE article_id=? ORDER BY 1", (article,)).fetchall(),
                             [('survey:3', 'verified', 'manual'), ('survey:4', 'rejected', 'manual')])
        self.assertIn('newspapers', cards(self.root, research=self.paths['target'])['A-2-1'])
        self.assertNotIn('newspapers', cards(self.root)['A-2-1'], 'the published directory never carries newspapers')

    def test_reviewed_notice_overrides_another_cemetery(self):
        with closing(self.run_build()) as db:
            leo = db.execute("SELECT article_id FROM articles WHERE name_raw='Leo Datewrong'").fetchone()[0]
        self.paths['decisions'].write_text(f'article_id,target,decision,note\n{leo},survey:5,verified,two notices in one segment\n',
                                           encoding='utf-8')
        with closing(self.run_build()) as db:
            # As if the burial had been read from a neighbouring notice in the same segment.
            db.execute("UPDATE articles SET burial_class='other_cemetery'")
            db.commit()
        exported = cards(self.root, research=self.paths['target'])
        self.assertEqual([s['published'] for s in exported['A-3-1']['newspapers']], ['1961-06-14'], 'reviewed by hand')
        self.assertNotIn('newspapers', exported['A-1-1'], 'matched by rule, still waits for review')


class PublishTests(unittest.TestCase):
    def test_directory_people_carry_only_citations(self):
        from scripts.survey_cards import published_newspapers
        cite = [dict(id='np-1', url='https://vermilion.advantage-preservation.com/viewer/?fn=x')]
        papers = {'1,2': [dict(text='Alma Example', reported=True, birth='1890-01-01', newspapers=cite),
                          dict(text='Survey Only', reported=False, newspapers=cite)],
                  '3,4': [dict(text='Clara Model', reported=True, newspapers=cite)]}
        published = {'1,2': [dict(text='Alma Example', reported=True, matches=[])]}
        self.assertEqual(published_newspapers(papers, published), {
            '1,2': [dict(text='Alma Example', newspapers=cite), dict(text='Survey Only', reported=False, newspapers=cite)],
            '3,4': [dict(text='Clara Model', reported=True, newspapers=cite)]})


if __name__ == '__main__':
    unittest.main()
