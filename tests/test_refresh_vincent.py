import json
from pathlib import Path
import tempfile
import subprocess
import unittest
from unittest.mock import patch

from scripts import refresh_vincent as sync


def record(i):
    return dict(id=str(i), display_name='Sample Example', first_name='Sample',
                last_name='Example', is_published=True, date_of_birth='1900-01-01',
                date_of_death='1980-01-02', obituary_text='Sample text',
                public_url='https://www.vincentfuneralhome.net/obituaries/sample')


class RefreshTests(unittest.TestCase):
    def test_complete_feed_and_local_additions(self):
        def fetch(n):
            return dict(data=[record(n)], total=2, last_page=2)
        feed = sync.collect(fetch, 0)
        self.assertEqual(len(sync.combine([record(1), record(3)], feed)), 3)
        with self.assertRaises(ValueError):
            sync.collect(lambda n: fetch(1), 0)
        with self.assertRaises(ValueError):
            sync.collect(lambda n: dict(fetch(n), total=3), 0)

    def test_no_loss(self):
        old = {'1,2':[dict(text='Sample', matches=[dict(url='example', photo='image')])]}
        for candidate in [{}, {'1,2':[]}, {'1,2':[dict(text='Sample', matches=[])]},
                          {**old, '3,4':[dict(text='Other', matches=[])]}]:
            with self.assertRaises(ValueError):
                sync.checked_update(old, candidate)
        unavailable = {'1,2':[dict(text='Sample', matches=[dict(url='example')])]}
        self.assertEqual(sync.checked_update(old, unavailable), old)

    def test_new_picture_and_newer_local_export(self):
        original = record(1)
        updated = dict(original, default_image='https://cdn.tukioswebsites.com/sample.jpg')
        self.assertEqual(sync.combine([updated], [original], True), [updated])
        self.assertEqual(sync.combine([original], [updated]), [updated])
        with tempfile.TemporaryDirectory() as temp:
            path = Path(temp)
            with patch.object(sync.cache_portraits, 'build_opener') as opener, \
                 patch.object(sync.cache_portraits, 'thumbnail', return_value=b'small'):
                self.assertTrue(sync.cache_portraits.fetch(updated['default_image'], path))
                self.assertTrue(sync.cache_portraits.fetch(updated['default_image'], path))
                self.assertEqual(opener.call_count, 1)
                self.assertFalse(sync.cache_portraits.fetch('https://example.invalid/photo', path))
                self.assertEqual(next(path.glob('*.jpg')).read_bytes(), b'small')

    def test_refresh_and_repeat(self):
        with tempfile.TemporaryDirectory() as temp:
            folder = Path(temp)
            (folder/'holros.txt').write_text('A    1    +    Example    Sample    Jan. 1, 1900    Jan. 2, 1980\n')
            local = folder/'local.json'
            sync.save(local, {'records':[record(1)]})
            target = folder/sync.PUBLIC
            target.parent.mkdir()
            sync.save(target, {'1,2':[dict(text='Sample Example',reported=True,
                                          birth='1900-01-01',death='1980-01-02',matches=[])]})

            def directory(stage, portraits):
                return {'1,2':[sync.survey_cards.cards(stage, portraits)['A-1-1']]}

            config = {'export': str(local)}
            with patch.object(sync, 'ROOT', folder), patch.object(sync.survey_cards,'directory',directory), \
                 patch.object(sync,'download',return_value=[record(1)]) as fetch, \
                 patch.object(sync,'publish',side_effect=lambda folder, data, old: sync.save(target,data)) as publish:
                def run():
                    return sync.run(folder, config, online=True, push=True)
                self.assertEqual(run()['result'], 'published')
                self.assertEqual(run()['result'], 'unchanged')
                sync.save(local, {'records':[record(1),dict(record(2),is_published=False)]})
                self.assertEqual(run()['local'], 2)
                self.assertEqual(fetch.call_count,1)
                self.assertEqual(publish.call_count,1)
                self.assertEqual(len(json.loads(target.read_bytes())['1,2'][0]['matches']),1)
                self.assertFalse((folder/'memorials.sqlite').exists())

    def test_only_directory_is_pushed_and_failed_push_retries(self):
        with tempfile.TemporaryDirectory() as temp:
            folder = Path(temp)
            remote = folder/'upstream.git'
            repo = folder/'checkout'
            repo.mkdir()
            with patch.object(sync, 'ROOT', repo), patch.object(sync, 'REMOTE', str(remote)):
                git = sync.git
                git('init', '--bare', '--initial-branch=main', str(remote))
                git('init', '--initial-branch=main')
                git('config', 'user.name', 'Test')
                git('config', 'user.email', 'test@example.invalid')
                git('config', 'commit.gpgsign', 'false')
                git('remote', 'add', 'origin', str(remote))
                path = repo/sync.PUBLIC
                path.parent.mkdir()
                sync.save(path, {'old': 1})
                git('add', '.')
                git('commit', '-m', 'Initial')
                git('push', 'origin', 'main')
                (repo/'other').write_text('unrelated')
                git('add', 'other')

                def offline(*args):
                    if args[0] == 'push':
                        raise subprocess.CalledProcessError(1, 'git')
                    return git(*args)

                with patch.object(sync, 'git', offline), self.assertRaises(subprocess.CalledProcessError):
                    sync.publish(folder, {'new': 1}, path.read_bytes())
                sync.send_pending(folder)
                self.assertEqual(git('diff', '--cached', '--name-only'), b'other')
                self.assertEqual(git('rev-parse', 'HEAD'), git('rev-parse', 'origin/main'))
                self.assertEqual(git('diff', '--name-only', 'HEAD^', 'HEAD'), sync.PUBLIC.as_posix().encode())
