"""Offline protocol tests. Run with python tools/test_wan.py, no cloud account needed."""
import base64
import io
import json
from pathlib import Path
import struct
import tempfile
import unittest
from unittest.mock import patch
import zlib

if __package__:
    from . import wan
else:
    import wan


KEY = 'offline-example'
TASK = '0385dc79-5ff8-4d82-bcb6-000000000000'
URL = 'https://dashscope-result-bj.oss-cn-beijing.aliyuncs.com/xxx/test.mp4?Signature=test%2Bvalue'


def png(alpha):
    """240 px solid red RGBA PNG with transparency and a private metadata chunk."""
    def chunk(name, data):
        return struct.pack('>I', len(data)) + name + data + struct.pack('>I', zlib.crc32(name + data))
    rgb = bytes([255, 0, 0, alpha])
    # First row uses Sub, the rest use Up.
    raw = b'\1' + rgb + bytes(239 * 4) + (b'\2' + bytes(240 * 4)) * 239
    data = b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', 240, 240, 8, 6, 0, 0, 0))
    data += chunk(b'tEXt', b'note\0private') + chunk(b'IDAT', zlib.compress(raw)) + chunk(b'IEND', b'')
    return 'data:image/png;base64,' + base64.b64encode(data).decode()


class WanTest(unittest.TestCase):
    def setUp(self):
        network = patch('wan.http.client.HTTPSConnection' if not __package__
                        else __package__ + '.wan.http.client.HTTPSConnection')
        self.https = network.start()
        self.addCleanup(network.stop)
        self.request = self.https.return_value.request
        tmp = tempfile.TemporaryDirectory()
        self.dest = Path(tmp.name) / 'video.mp4'
        self.addCleanup(tmp.cleanup)

    def reply(self, payload, status=200, length=None):
        response = self.https.return_value.getresponse.return_value.__enter__.return_value
        buf = payload if isinstance(payload, bytes) else json.dumps(payload).encode()
        response.read.side_effect = io.BytesIO(buf).read
        response.status = status
        response.getheader.return_value = str(length if length is not None else len(buf))

    def test_no_images(self):
        self.reply({'output': dict(task_id=TASK, task_status='PENDING')})
        result = wan.submit(KEY, '', prompt='爸爸送你一辆车', duration=12, ratio='4:3', images=[])
        self.assertEqual(result, TASK)
        self.assertEqual(self.https.call_args.args[0], 'dashscope.aliyuncs.com')
        args, kwargs = self.request.call_args
        self.assertEqual(args, ('POST', '/api/v1/services/aigc/video-generation/video-synthesis'))
        self.assertEqual(kwargs['headers']['Authorization'], 'Bearer ' + KEY)
        self.assertEqual(kwargs['headers']['X-DashScope-Async'], 'enable')
        self.assertEqual(kwargs['headers']['Content-Type'], 'application/json')
        payload = json.loads(kwargs['body'])
        self.assertEqual(payload['input'], dict(prompt='爸爸送你一辆车'))
        self.assertEqual(payload['model'], 'wan3.0-video')
        self.assertEqual(payload['parameters'], dict(resolution='720P', ratio='4:3', audio=True,
                                                      duration=12, prompt_extend=False))

    def test_six_references(self):
        self.reply({'output': dict(task_id=TASK, task_status='PENDING')})
        values = [255, 178, 128, 96, 32, 0]
        wan.submit(KEY, 'llm-mock', prompt='图1给图2送图3至图6的礼物', ratio='3:4',
                   duration=26, audio=False, resolution='1080P', images=[png(n) for n in values])
        self.assertEqual(self.https.call_args.args[0], 'llm-mock.cn-beijing.maas.aliyuncs.com')
        payload = json.loads(self.request.call_args.kwargs['body'])
        self.assertFalse(payload['parameters']['audio'])
        self.assertEqual(payload['parameters']['duration'], 26)
        self.assertEqual(len(payload['input']['media']), 6)
        for item, alpha in zip(payload['input']['media'], values):
            self.assertEqual(item['type'], 'reference_image')
            data = base64.b64decode(item['url'].split(',')[1])
            self.assertNotIn(b'private', data)
            self.assertEqual(data[25], 2)
            rgb = bytes([255, 255 - alpha, 255 - alpha])
            self.assertEqual(zlib.decompress(data[41:]), (b'\0' + rgb * 240) * 240)

    def test_invalid_input(self):
        for images in [['data:image/png;base64,AA=='], [png(255)] * 7, ['https://example.org/p.png']]:
            with self.assertRaises(ValueError):
                wan.submit(KEY, '', prompt='测试', duration=12, ratio='9:16', images=images)
        with self.assertRaises(ValueError):
            wan.query(KEY, 'other.region', TASK)
        self.https.assert_not_called()

    def test_timeout_is_never_retried(self):
        self.request.side_effect = TimeoutError(KEY)
        with self.assertRaisesRegex(RuntimeError, '重复计费') as err:
            wan.submit(KEY, '', prompt='测试', duration=12, ratio='9:16', images=[])
        self.assertNotIn(KEY, str(err.exception))
        self.request.assert_called_once()

    def test_query_states(self):
        for status in ('PENDING', 'RUNNING', 'SUCCEEDED', 'FAILED', 'UNKNOWN', 'CANCELED'):
            self.reply({'output': dict(task_id=TASK, task_status=status, video_url=URL, message=KEY)})
            result = wan.query(KEY, 'llm-mock', TASK)
            self.assertEqual(self.request.call_args.args, ('GET', '/api/v1/tasks/' + TASK))
            self.assertEqual(set(result), {'state', 'url', 'message'})
            self.assertNotIn(KEY, result['message'])
            self.assertEqual(result['url'], URL if status == 'SUCCEEDED' else '')
            expected = {'PENDING': 'pending', 'RUNNING': 'pending', 'SUCCEEDED': 'succeeded'}
            self.assertEqual(result['state'], expected.get(status, 'failed'))

    def test_redirect_and_untrusted_results(self):
        for value in ('https://example.org/example.mp4', URL.replace('https:', 'http:')):
            with self.assertRaises(ValueError):
                wan.download(value, self.dest)
        self.https.assert_not_called()
        self.reply(b'', 302)
        with self.assertRaises(RuntimeError):
            wan.download(URL, self.dest)
        self.request.assert_called_once()
        self.assertFalse(self.dest.exists())

    def test_local_save(self):
        def box(kind, payload):
            return struct.pack('>I4s', len(payload) + 8, kind) + payload
        data = box(b'ftyp', b'isom\0\0\0\0') + box(b'moov', b'header') + box(b'mdat', b'frames')
        self.reply(data, length=len(data)+1)
        with self.assertRaises(RuntimeError):
            wan.download(URL, self.dest)
        self.assertEqual(list(self.dest.parent.iterdir()), [])
        self.reply(data)
        wan.download(URL, self.dest)
        self.assertEqual(self.request.call_args.args, ('GET', '/xxx/test.mp4?Signature=test%2Bvalue'))
        self.assertNotIn('Authorization', self.request.call_args.kwargs.get('headers', {}))
        with self.assertRaises(ValueError):
            wan.download(URL, self.dest)
        self.assertEqual(self.dest.read_bytes(), data)


if __name__ == '__main__':
    unittest.main()
