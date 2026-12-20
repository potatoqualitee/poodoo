import json
import tempfile
import unittest
from pathlib import Path

from scripts.memorials import build
from scripts.survey_cards import cards, trusted


class CardTests(unittest.TestCase):
    def test_private_cards(self):
        with tempfile.TemporaryDirectory() as temp:
            folder = Path(temp)
            (folder/'holros.txt').write_text('A    1    +    Example    Sample    Jan. 1, 1900    Jan. 2, 1980\n')
            export = folder/'records.json'
            record = dict(obituary_text='<p>One &amp; two.</p><p>Three.</p>', first_name='Sample', last_name='Example', display_name='Sample Example',
                          date_of_birth='1900-01-01', date_of_death='1980-01-02',
                          public_url='https://www.vincentfuneralhome.net/obituaries/example')
            export.write_text(json.dumps(dict(records=[
                dict(record,id='1',is_published=True), dict(record,id='2',is_published=False),
                dict(record,id='3',is_published=True,date_of_death='1981-01-02')])))
            build(folder, export)
            card = cards(folder)['A-1-1']
            self.assertTrue(card['reported'])
            self.assertEqual(card['matches'], [dict(name='Sample Example',birth='1900-01-01',death='1980-01-02',obituary='One & two.\n\nThree.',url=record['public_url'])])
            self.assertFalse(trusted('https://example.com@evil.test', 'example.com'))

    def test_infant_of_parent(self):
        # The parent's name sits in the last column, after any dates.
        lines = ['I    1    +    Infant Girl of                    Sample Example',
                 'I    2    +    Infant daughter of  Nov. 25, 1954   Nov. 25, 1954  Sample Example',
                 'J    1    +    Example Infant of                    Sample Example',
                 'J    2    +    Infant Girl of            1946    1946    Sample Example',
                 'A    1    +    Example    Sample          Jul.. 2, 1901    Mar. 4,1970',
                 'A    2    +    Example    Sample Ray Jul.. 2, 1967    Jul. 16,  1967']
        with tempfile.TemporaryDirectory() as temp:
            folder = Path(temp)
            (folder/'holros.txt').write_text('\n'.join(lines) + '\n')
            export = folder/'records.json'
            export.write_text(json.dumps(dict(records=[dict(id='1', is_published=True, first_name='Other',
                last_name='Person', display_name='Other Person', date_of_death='1990-01-01')])))
            build(folder, export)
            found = {key: (c['text'], c.get('birth'), c.get('death')) for key, c in cards(folder).items()}
        self.assertEqual(found, {
            'I-1-1': ('Infant Girl of Sample Example', None, None),
            'I-2-1': ('Infant daughter of Sample Example', '1954-11-25', '1954-11-25'),
            'J-1-1': ('Example Infant of Sample Example', None, None),
            'J-2-1': ('Infant Girl of Sample Example', None, None),
            'A-1-1': ('Sample Example', '1901-07-02', '1970-03-04'),
            'A-2-1': ('Sample Ray Example', '1967-07-02', '1967-07-16')})

    def test_mausoleum_sections(self):
        # E to H have no row numbers; they keep survey order and their years. As on the
        # ground rows, someone not yet buried in 1997 waits for a death date or a record.
        lines = ['A    1    +    Example    Ground    Jan. 1, 1900    Jan. 2, 1980',
                 'H        +    Example    Sample        1920    1988    ',
                 'H             Example    Other        1919        ',
                 'G        +    Example    Dated    Sep. 21, 1907    Apr. 29, 1987']
        with tempfile.TemporaryDirectory() as temp:
            folder = Path(temp)
            (folder/'holros.txt').write_text('\n'.join(lines) + '\n')
            export = folder/'records.json'
            export.write_text(json.dumps(dict(records=[dict(id='1', is_published=True, first_name='Other',
                last_name='Person', display_name='Other Person', date_of_death='1990-01-01')])))
            build(folder, export)
            found = cards(folder)
        self.assertEqual({k: (c['text'], c['reported'], c.get('birth'), c.get('years')) for k, c in found.items()}, {
            'A-1-1': ('Ground Example', True, '1900-01-01', None),
            'H-0-1': ('Sample Example', True, None, ['1920', '1988']),
            'G-0-1': ('Dated Example', True, '1907-09-21', None)})

    def test_mausoleum_placement(self):
        from scripts.survey_cards import mausoleums
        sections = {'H': {'key': '1324,384'}, 'E': {'key': '1236,1240'}}
        entries = {'H-0-2': 'b', 'H-0-1': 'a', 'E-0-1': 'c', 'A-1-1': 'ground', 'H-0-10': 'd'}
        self.assertEqual(mausoleums(sections, entries), {'1324,384': ['a', 'b', 'd'], '1236,1240': ['c']})

    def test_order(self):
        from scripts.survey_cards import associate
        info = dict(regions={'x':dict(s=900,n=972,axes=[20])},
                    layouts={'paired':{'A':'x'}},rows={'A':[3]})
        self.assertEqual(associate(info, [[16,8],[16,80],[100,80]], {'A-1-1':'a','A-1-3':'b'}),
                         {'16,80':['a'],'16,8':['b']})
