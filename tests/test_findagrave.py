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


if __name__ == '__main__':
    unittest.main()
