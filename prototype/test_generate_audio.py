"""Offline regression checks; never load real credentials or call the provider."""
import base64
import contextlib
import io
import json
from pathlib import Path
import runpy
import sys
import tempfile
import types
import unittest
from unittest.mock import patch

SCRIPT = Path(__file__).with_name('generate_audio.py')
ALIGNMENT = {'alignment': {'characters': ['a'], 'character_start_times_seconds': [0], 'character_end_times_seconds': [1]}}

class GenerationTests(unittest.TestCase):
    def run_case(self, cache, response):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            out = root / 'prototype/output'
            out.mkdir(parents=True)
            for gender in ['male', 'female']:
                if cache != 'missing':
                    (out / f'{gender}.mp3').write_bytes(b'audio' if cache != 'empty' else b'')
                if cache in ('valid', 'empty', 'malformed', 'invalid'):
                    value = json.dumps(ALIGNMENT) if cache != 'invalid' else '{"alignment": {}}'
                    (out / f'{gender}-alignment.json').write_text('{' if cache == 'malformed' else value)
            calls = []
            def request(*args):
                calls.append(args)
                if isinstance(response, Exception):
                    raise response
                return json.loads(json.dumps(response))
            module = types.ModuleType('voices')
            module.ROOT = root
            module.env = {'ELEVENLABS_MALE_VOICE_ID': 'male', 'ELEVENLABS_FEMALE_VOICE_ID': 'female', 'ELEVENLABS_MODEL': 'test'}
            module.request = request
            with patch.dict(sys.modules, {'voices': module}), patch.object(sys, 'argv', [str(SCRIPT)]), contextlib.redirect_stdout(io.StringIO()), contextlib.redirect_stderr(io.StringIO()):
                with self.assertRaises(SystemExit) as result:
                    runpy.run_path(str(SCRIPT), run_name='__main__')
            return result.exception.code, len(calls)

    def test_valid_pair_skips_provider(self):
        self.assertEqual(self.run_case('valid', {}), (0, 0))

    def test_incomplete_pairs_regenerate(self):
        response = {**ALIGNMENT, 'audio_base64': base64.b64encode(b'audio').decode()}
        for cache in ('missing', 'audio_only', 'empty', 'malformed', 'invalid'):
            with self.subTest(cache=cache):
                self.assertEqual(self.run_case(cache, response), (0, 2))

    def test_failures_exit_nonzero(self):
        for response in ({'detail': 'paid_plan_required'}, {**ALIGNMENT, 'audio_base64': '!!!'}, {**ALIGNMENT, 'audio_base64': ''}, {'audio_base64': 'YQ=='}, RuntimeError('network')):
            with self.subTest(response=response):
                self.assertEqual(self.run_case('missing', response), (1, 2))

if __name__ == '__main__':
    unittest.main()
