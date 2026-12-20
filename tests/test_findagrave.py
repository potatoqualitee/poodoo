"""Synthetic checks for reading hand-saved Find a Grave search pages."""
import csv
import sqlite3
import tempfile
import unittest
from contextlib import closing
from pathlib import Path

from scripts import findagrave

PAGE = """Skip to main content
Example Cemetery Memorials
Page
2
of 9
Skip past search results
Page 3

Alma Ovelton “T B” Example
31 Aug 1927 – 8 Aug 1993
Plot info: Section C, Row 10


Dr Jed Wilson Sample Jr.
VVeteran
Flowers have been left.
16 Feb 1877 – 15 Nov 1954
No grave photo
Paul Sample
1898 – 1962
Plot info: Section E, Row C, Column 12

Page 5
Recently Deceased
Rita Mae Example Sample
22 Sep 1945 – 3 Oct 2026
Are you a close relative of Rita?

Infant Daughter Example
Birth and death dates unknown.
Plot info: Catacomb

Leo Example
20 Jun 1949 – 8 Sep

Nora Example
17 ??? 1917 – Dec 2014
Plot info: O-14

Ida Example
Jan 1900 – unknown
Plot info: Mausoleum, East Wall, Row B, Crypt 103



Not finding the correct memorial in Example Cemetery? Add a memorial
Memorials
"""


class Parse(unittest.TestCase):
    def setUp(self):
        self.rows, self.pages, self.problems = findagrave.parse(PAGE, 'a.txt')
        self.by = {r['name']: r for r in self.rows}

    def test_every_memorial_is_read_once(self):
        self.assertEqual(len(self.rows), 8)
        self.assertEqual(self.pages, {3, 5})
        self.assertEqual(self.problems, [])

    def test_names_flags_and_dates(self):
        r = self.by['Dr Jed Wilson Sample Jr.']
        self.assertEqual((r['given'], r['surnames']), ('Jed', 'Wilson Sample'))
        self.assertEqual((r['veteran'], r['flowers'], r['no_photo']), (1, 1, 0))
        self.assertEqual((r['birth'], r['death']), ('1877-02-16', '1954-11-15'))
        # "No grave photo" directly after a date line belongs to the next memorial.
        self.assertEqual(self.by['Paul Sample']['no_photo'], 1)
        self.assertEqual(self.by['Alma Ovelton “T B” Example']['nickname'], 'T B')
        self.assertEqual(self.by['Rita Mae Example Sample']['recent'], 1)
        self.assertEqual(self.by['Leo Example']['death'], '')
        self.assertEqual(self.by['Nora Example']['birth'], '1917')
        self.assertEqual(self.by['Nora Example']['death'], '2014-12')
        self.assertEqual(self.by['Ida Example']['death'], '')
        self.assertEqual(self.by['Infant Daughter Example']['dates_raw'],
                         'Birth and death dates unknown.')

    def test_plots(self):
        self.assertEqual(
            [self.by[n][k] for n, k in [('Alma Ovelton “T B” Example', 'section'),
                                        ('Alma Ovelton “T B” Example', 'row')]], ['C', '10'])
        e = self.by['Paul Sample']
        self.assertEqual((e['section'], e['row'], e['column']), ('E', 'C', '12'))
        self.assertEqual(self.by['Infant Daughter Example']['plot_kind'], 'catacomb')
        self.assertEqual((self.by['Nora Example']['section'], self.by['Nora Example']['row']),
                         ('O', '14'))
        ida = self.by['Ida Example']
        self.assertEqual((ida['plot_kind'], ida['section']), ('mausoleum', ''))
        for raw, want in [('Section A Row 18', ('A', '18')), ('Section: A Row: 18', ('A', '18')),
                          ('Sec A, Row 2', ('A', '2')), ('Section B; Row 7', ('B', '7')),
                          ('Plot: Section C, Row 10', ('C', '10')), ('C16', ('C', '16')),
                          ('Southwest Section, Lot 696', ('', ''))]:
            got = findagrave.parse_plot(raw)
            self.assertEqual((got['section'], got['row']), want, raw)


class Spreadsheet(unittest.TestCase):
    def test_formula_like_cells_are_quoted(self):
        self.assertEqual(findagrave.cell('=HYPERLINK(1)'), "'=HYPERLINK(1)")
        self.assertEqual(findagrave.cell('@SUM(A1)'), "'@SUM(A1)")
        self.assertEqual(findagrave.cell('Section C, Row 10'), 'Section C, Row 10')
        self.assertEqual(findagrave.cell(3), 3)


class Build(unittest.TestCase):
    def test_folder_merges_repeats_and_compares_with_the_survey(self):
        with tempfile.TemporaryDirectory() as tmp:
            folder = Path(tmp)
            (folder / 'one.txt').write_text(PAGE, encoding='utf-8')
            (folder / 'two.txt').write_text(PAGE.replace('Page 5', 'Page 7'), encoding='utf-8')
            memorials = folder / 'memorials.sqlite'
            with closing(sqlite3.connect(memorials)) as db, db:
                db.execute('CREATE TABLE entries(source, id, section, row_number, plot, reported,'
                           ' first_name, last_name, maiden, birth, death, raw)')
                db.executemany('INSERT INTO entries VALUES (?,?,?,?,?,?,?,?,?,?,?,?)', [
                    ('survey', '1', 'C', '10', None, 1, 'Alma', 'Example', None,
                     '1927-08-31', '1993-08-08', ''),
                    ('survey', '2', 'A', '1', None, 1, 'Jed', 'Sample', None,
                     '1877-02-16', '1954-11-15', ''),
                ])
            # A worklist saved beside the pages is not an export.
            (folder / 'photo-worklist.csv').write_text('key,memorial_id,url\n1,2,x\n', encoding='utf-8')
            stats = findagrave.build(folder, memorials)
            self.assertEqual(stats['memorials'], 8)
            # Find a Grave can hold two identical memorials; one paste keeps both.
            twin = PAGE.replace('Leo Example\n', 'Leo Example\n20 Jun 1949 – 8 Sep\n\nLeo Example\n')
            (folder / 'one.txt').write_text(twin, encoding='utf-8')
            stats = findagrave.build(folder, memorials)
            self.assertEqual(stats['memorials'], 9)
            self.assertEqual(stats['missing_pages'], [1, 2, 4, 6])
            self.assertEqual((stats['survey_matches'], stats['plot_compared'],
                              stats['plot_agrees']), (2, 1, 1))
            with open(folder / 'findagrave.csv', encoding='utf-8') as fh:
                self.assertEqual(len(list(csv.DictReader(fh))), 9)
            self.assertIn('Missing pages up to the last one read: 1-2, 4, 6',
                          (folder / 'coverage.txt').read_text(encoding='utf-8'))


class Publish(unittest.TestCase):
    def row(self, name, given, surnames, birth, death, section, row, column='', kind='ground'):
        return dict(name=name, given=given, surnames=surnames, birth=birth, death=death,
                    dates_raw=f'{birth} – {death}', section=section, row=row, column=column,
                    plot_kind=kind)

    def test_later_burials_take_unnamed_stones_in_their_row(self):
        survey = [('1', 'C', '2', 'Alma', 'Example', '1927-08-31', '1993-08-08'),
                  ('2', 'C', '2', 'Leo', 'Sample', '1949-06-20', None)]
        rows = [
            self.row('Alma Example', 'Alma', 'Example', '1927-08-31', '1993-08-08', 'C', '2'),
            # Pre-cut in the survey with a birth date only: already shown.
            self.row('Leo Sample', 'Leo', 'Sample', '1949-06-20', '2010-01-02', 'C', '2'),
            self.row('Rita Example', 'Rita', 'Example', '1945-09-22', '2004-10-03', 'C', '2'),
            self.row('Ida Example', 'Ida', 'Example', '1900', '2001', 'C', '2'),
            self.row('Paul Sample', 'Paul', 'Sample', '1930-01-01', '2002-02-02', 'E', 'C', '12'),
            self.row('Nora Example', 'Nora', 'Example', '1950-01-01', '2003-03-03', 'C', '9'),
            self.row('Old Example', 'Old', 'Example', '1900-01-01', '1950-01-01', 'C', '2'),
        ]
        people = findagrave.newcomers(rows, survey)
        self.assertEqual([r['name'] for r in people],
                         ['Rita Example', 'Ida Example', 'Paul Sample', 'Nora Example'])
        lines = {('C', 1): [(10, 1), (20, 1), (30, 1), (40, 1)]}
        out, skipped = findagrave.place(people, lines, {'1,10', '1,30'},
                                        {'E': {'key': '5,5'}})
        self.assertEqual([r['name'] for r in skipped], ['Nora Example'])
        self.assertEqual(out['1,20'], [{'text': 'Ida Example', 'reported': True,
                                        'dates': '1900 – 2001', 'findagrave': 'Section C, Row 2'}])
        self.assertEqual(out['1,40'][0]['birth'], '1945-09-22')
        self.assertEqual(out['5,5'][0]['findagrave'], 'Section E, Row C, Column 12')


class Surname(unittest.TestCase):
    """Later burials matched to reviewed stones by the family name read on them."""
    def person(self, name, death, plot='', section='', row='', kind=''):
        given, *rest = name.split()
        return dict(key='memorial ' + name, name=name, given=given, surnames=' '.join(rest),
                    birth='1940-01-01', death=death, dates_raw='', plot_raw=plot,
                    plot_kind=kind, section=section, row=row, column='', cenotaph='0')

    def line(self, key, surname, panels=2, confidence='high', notes='', pano=1):
        return dict(key=key, surname=surname, panels=panels, confidence=confidence,
                    notes=notes, pano=pano, batch='B01')

    def test_readings_keep_trusted_lines_only(self):
        rows = [self.line('1,1', 'ROBINSON / TURNER'), self.line('2,2', 'HEBERT', confidence='low'),
                self.line('3,3', 'LANDRY', notes='This may be a duplicate of the next key.'),
                self.line('4,4', 'MIRE', pano=7), self.line('5,5', 'DUHON'), self.line('5,5', 'DOUCET'),
                self.line('9,9', 'GUIDRY')]
        read = findagrave.readings(rows, {'1,1', '2,2', '3,3', '4,4', '5,5'}, {'7': {'offset': 'east'}}, {})
        # Low confidence, a suspected duplicate, an offset pose, two readings that disagree
        # and an unmapped key all drop out.
        self.assertEqual(read, {'1,1': {'names': {'robinson', 'turner'}, 'panels': 2}})

    def test_stone_takes_only_candidates_that_fit_its_panels(self):
        rows = [
            self.person('Ann Bell', '2010-05-01'),
            self.person('Roy Bell', '2015-02-03'),
            # A plot note elsewhere, a catacomb and an earlier death are not candidates.
            self.person('Lee Bell', '2012-01-01', 'Section C, Row 3', 'C', '3', 'ground'),
            self.person('Max Bell', '2001-01-01', 'Catacomb', kind='catacomb'),
            self.person('Old Bell', '1980-01-01'),
            # Maiden name only: the stone carries the family name.
            self.person('Eve Bell Cole', '2011-01-01'),
            self.person('Ida Dore', '2005-01-01'), self.person('Joe Dore', '2006-01-01'),
            self.person('Kim Dore', '2007-01-01'),
            self.person('Sam Fay', '2018-01-01'), self.person('Tom Fay', '2024-03-01'),
            self.person('Ada Gray', '2009-01-01'), self.person('Al Hale', '2003-01-01'),
        ]
        read = {'1,1': {'names': {'bell'}, 'panels': 2},
                '2,2': {'names': {'dore'}, 'panels': 2},
                '3,3': {'names': {'fay'}, 'panels': 2},
                '4,4': {'names': {'gray'}, 'panels': 1}, '5,5': {'names': {'gray'}, 'panels': 1},
                '6,6': {'names': {'hale'}, 'panels': 2}, '7,7': {'names': {'hale'}, 'panels': 2}}
        out = findagrave.by_surname(rows, [], read, {}, {}, {'6,6': '7,7', '7,7': '6,6'})
        self.assertEqual({k: [r['name'] for r in v] for k, v in out.items()}, {
            '1,1': ['Ann Bell', 'Roy Bell'],
            # Three Dores for two panels: ambiguous. Two Grays stones: ambiguous.
            # Tom Fay died after the June 2022 panoramas, so only Sam is placed.
            '3,3': ['Sam Fay'],
            # A shared monument is one stone, on its first key.
            '6,6': ['Al Hale']})

    def test_unresolved_stones_still_block_other_matches(self):
        rows = [self.person('Ann Bell', '2010-05-01')]
        stone = {'names': {'bell'}, 'panels': 2}
        for key in ('1820,819', '2013,1572', '2035,1536'):
            with self.subTest(key=key):
                self.assertEqual(findagrave.by_surname(rows, [], {key: stone}, {}, {}, {}), {})
                self.assertEqual(findagrave.by_surname(rows, [], {key: stone, '1,1': stone}, {}, {}, {}), {})

    def test_other_families_use_panels_and_combined_names_block_placement(self):
        read = {'1,1': {'names': {'bell'}, 'panels': 2}}
        rows = [self.person('Ann Bell', '2010-05-01')]
        here = {'1,1': ['Joe Cole', 'Infant daughter of Sam Cole']}
        self.assertEqual(findagrave.by_surname(rows, [], read, {}, here, {}), {})
        rows.append(self.person('Roy&Sue Bell', '2024-01-01'))
        self.assertEqual(findagrave.by_surname(rows, [], read, {}, {}, {}), {})

    def test_survey_people_fill_panels_and_rows_must_agree(self):
        rows = [self.person('Ann Bell', '2010-05-01'),
                self.person('Roy Cole', '2004-01-01', 'Section C, Row 2', 'C', '2', 'ground'),
                self.person('Ida Cole', '2008-01-01', 'Assumption Section, Row 15')]
        read = {'1,1': {'names': {'bell'}, 'panels': 2}, '2,2': {'names': {'cole'}, 'panels': 2}}
        where = {'1,1': ('C', '1'), '2,2': ('C', '2')}
        out = findagrave.by_surname(rows, [], read, where, {'1,1': ['Joe Bell Sr.', 'Unmarked']}, {})
        self.assertEqual(out['1,1'][0]['name'], 'Ann Bell')
        # In a survey row, a note naming a newer section points elsewhere.
        self.assertEqual([r['name'] for r in out['2,2']], ['Roy Cole'])
        out = findagrave.by_surname(rows, [], {**read, '1,1': {'names': {'bell'}, 'panels': 1}},
                                    where, {'1,1': ['Joe Bell Sr.']}, {})
        self.assertNotIn('1,1', out)
        entry = findagrave.entry(out['2,2'][0], 'surname')
        self.assertEqual((entry['findagrave'], entry['stone']), ('Section C, Row 2', 'surname'))
        self.assertNotIn('findagrave', findagrave.entry(rows[0], 'surname'))


class Name(unittest.TestCase):
    """Later burials matched to a stone by the full name and both dates read on it."""
    person = Surname.person
    def read(self, key, given, family, death, birth='1940-01-01', confidence='high'):
        return dict(key=key, given=given, family=family, birth=birth, death=death, confidence=confidence)

    def test_name_and_both_dates_must_match_one_later_burial(self):
        rows = [self.person('Ann Bell', '2010-05-01'),
                self.person('Roy Bell', '2015-02-03', 'Section C, Row 2', 'C', '2', 'ground'),
                # Two memorials with the same name and dates: ambiguous.
                self.person('Ida Cole', '2005-01-01'), self.person('Ida Cole', '2005-01-01'),
                self.person('Old Dore', '1990-01-01'), self.person('New Dore', '2023-01-01'),
                self.person('Max Fay', '2001-01-01', 'Catacomb', kind='catacomb'),
                self.person('Sam Gray', '2002-01-01')]
        rows[-1]['cenotaph'] = '1'
        survey = [('1', 'C', '9', 'Ann', 'Bell', '1940-01-01', None)]
        where = {'1,1': ('C', '2'), '2,2': ('C', '3')}
        read = [self.read('1,1', 'Roy', 'BELL', '2015-02-03'), self.read('2,2', 'Roy', 'Bell', '2015-02-03'),
                self.read('3,3', 'Ann', 'Bell', '2010-05-01'), self.read('4,4', 'Ida', 'Cole', '2005-01-01'),
                self.read('5,5', 'Old', 'Dore', '1990-01-01'), self.read('6,6', 'New', 'Dore', '2023-01-01'),
                self.read('7,7', 'Max', 'Fay', '2001-01-01'), self.read('8,8', 'Sam', 'Gray', '2002-01-01'),
                self.read('9,9', 'Roy', 'Bell', '2015-02-04'),
                self.read('10,10', 'Roy', 'Bell', '2015-02-03', confidence='low')]
        out = findagrave.by_name(rows, survey, read, where)
        # Roy's note names row C 2, so only the stone in that row takes him. Ann is
        # already in the survey; the rest are ambiguous, too early or late, in the
        # catacomb, a cenotaph, misdated or a low reading.
        self.assertEqual({k: [r['name'] for r in v] for k, v in out.items()}, {'1,1': ['Roy Bell']})
        self.assertEqual(findagrave.entry(out['1,1'][0], 'name')['stone'], 'name')


EXPORT = """\ufeffmemorial_id,name,birth,death,plot,veteran,flowers,grave_photo,url
11,Alma “T B” Example,31 Aug 1927,8 Aug 1993,"Section C, Row 10",Y,,Y,https://www.findagrave.com/memorial/11/alma-example
12,Leo Sample,20 Jun 1949,2 Jan 2010,,,Y,N,https://www.findagrave.com/memorial/12/leo-sample
13,Ida Example,Birth and death dates unknown.,,Catacomb,,,N,https://example.com/memorial/13/ida
14,Nora Example,1917,,,,,Y,https://www.findagrave.com/memorial/14/nora-example
15,Alma Example,1 Jan 1930,8 Aug 1993,,,,Y,https://www.findagrave.com/memorial/15/alma-example
"""


class Export(unittest.TestCase):
    def rows(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / 'export.csv'
            path.write_text(EXPORT, encoding='utf-8')
            return findagrave.read_export(path)

    def test_export_fields(self):
        alma, leo, ida, nora, _ = self.rows()
        self.assertEqual((alma['key'], alma['given'], alma['nickname'], alma['veteran']),
                         ('memorial 11', 'Alma', 'T B', 1))
        self.assertEqual((alma['section'], alma['row'], alma['death']), ('C', '10', '1993-08-08'))
        self.assertEqual((leo['no_photo'], leo['flowers']), (1, 1))
        # Only a findagrave.com memorial link for that memorial ID is kept.
        self.assertEqual((ida['url'], ida['dates_raw'], ida['plot_kind']),
                         ('', 'Birth and death dates unknown.', 'catacomb'))
        self.assertEqual((nora['birth'], nora['death'], nora['dates_raw']), ('1917', '', '1917 – unknown'))

    def test_export_replaces_copied_pages(self):
        with tempfile.TemporaryDirectory() as tmp:
            folder = Path(tmp)
            (folder / 'pages.txt').write_text(PAGE, encoding='utf-8')
            (folder / 'export.csv').write_text(EXPORT, encoding='utf-8')
            stats = findagrave.build(folder, folder / 'none.sqlite')
            self.assertEqual((stats['memorials'], stats['exports']), (5, 1))
            stats = findagrave.build(folder, folder / 'none.sqlite')  # its own output is not re-read
            self.assertEqual(stats['memorials'], 5)

    def test_survey_links_are_one_to_one(self):
        survey = [('1', 'C', '10', 'Alma', 'Example', '1927-08-31', '1993-08-08'),
                  ('2', 'C', '11', 'Leo', 'Sample', '1949-06-20', None),
                  ('3', 'D', '1', 'Nora', 'Example', None, None)]
        links = findagrave.link_survey(self.rows(), survey)
        # Memorial 15 shares the death date but its birth disagrees, so 11 alone links line 1.
        self.assertEqual(links, {'1': 'https://www.findagrave.com/memorial/11/alma-example',
                                 '2': 'https://www.findagrave.com/memorial/12/leo-sample'})
        twins = survey + [('4', 'C', '12', 'Alma', 'Example', None, '1993-08-08')]
        self.assertNotIn('1', findagrave.link_survey(self.rows(), twins))


if __name__ == '__main__':
    unittest.main()
