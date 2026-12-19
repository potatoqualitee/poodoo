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

    def test_order(self):
        from scripts.survey_cards import associate
        info = dict(regions={'x':dict(s=900,n=972,axes=[20])},
                    layouts={'paired':{'A':'x'}},rows={'A':[3]})
        self.assertEqual(associate(info, [[16,8],[16,80],[100,80]], {'A-1-1':'a','A-1-3':'b'}),
                         {'16,80':['a'],'16,8':['b']})
