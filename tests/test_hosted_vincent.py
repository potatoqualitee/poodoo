import base64
import hashlib
import io
import json
import lzma
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

from scripts import hosted_vincent as hosted


class HostedTests(unittest.TestCase):
    def test_survey_parts_and_integrity(self):
        survey = b'Sample transcript'
        encoded = base64.b64encode(lzma.compress(survey)).decode()
        digest = hashlib.sha256(survey).hexdigest()
        self.assertEqual(hosted.unpack(encoded[:12], encoded[12:], digest), survey)
        with self.assertRaises(ValueError):
            hosted.unpack(encoded[:12], encoded[12:], 'wrong')

    def test_feed_request(self):
        with patch.object(hosted, 'build_opener') as opener:
            opener.return_value.open.return_value = io.BytesIO(b'{"data":[]}')
            self.assertEqual(hosted.fetch_page(2, 'sample'), {'data': []})
            request = opener.return_value.open.call_args.args[0]
            self.assertEqual(request.host, 'websites.tukios.com')
            self.assertEqual(request.get_header('Authorization'), 'Bearer sample')

    def test_cached_portrait(self):
        with tempfile.TemporaryDirectory() as tmp:
            folder = Path(tmp)
            key = 'a' * 64
            entry = {'matches':[dict(photoKey=key, photo='YWJj')]}
            hosted.restore_portraits(folder, {'0,1':[entry]})
            self.assertEqual((folder/(key+'.jpg')).read_bytes(), b'abc')
            entry['matches'][0]['photoKey'] = '../other'
            with self.assertRaises(ValueError):
                hosted.restore_portraits(folder, {'0,1':[entry]})
