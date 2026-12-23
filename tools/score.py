"""Rebuild the local AAC track after editing src/score.js. Requires Node.js and FFmpeg."""
from pathlib import Path
from subprocess import check_output
from base64 import b64encode


def encode(root, frames):
    js = """
        const score = require('./src/score.js');
        if (score.rate !== 32000 || score.fps !== 30) throw Error('Unexpected score settings');
        process.stdout.write(Buffer.from(score.render(process.argv[1] === '787').buffer));
    """
    pcm = check_output(['node', '-e', js, str(frames)], cwd=root)
    samples = round(frames * 32000 / 30)
    if len(pcm) != samples * 4:
        raise RuntimeError(f'The score should have {samples} samples.')
    track = check_output([
        'ffmpeg', '-nostdin', '-v', 'error', '-f', 'f32le', '-ar', '32000',
        '-ac', '1', '-i', 'pipe:0', '-c:a', 'aac', '-profile:a', 'aac_low',
        '-b:a', '112k', '-f', 'adts', 'pipe:1'
    ], input=pcm)

    # Strip ADTS headers and one 1024-sample FFmpeg encoder priming frame.
    # Store each remaining AAC-LC packet with a big-endian 16-bit length.
    framed = bytearray()
    count = pos = 0
    while pos < len(track):
        header = track[pos:pos+7]
        if len(header) < 7 or header[:2] != b'\xff\xf1':
            raise ValueError('Expected MPEG-4 ADTS without CRC.')
        length = ((header[3] & 3) << 11) | (header[4] << 3) | (header[5] >> 5)
        if length <= 7 or pos + length > len(track):
            raise ValueError('Invalid ADTS packet.')
        if count:
            framed.extend((length - 7).to_bytes(2, 'big'))
            framed.extend(track[pos+7:pos+length])
        pos += length
        count += 1
    expected = (samples + 1023) // 1024 + 1
    if count != expected:
        raise ValueError(f'Expected {expected} packets including priming, found {count}.')
    print(f'{frames} video frames, {len(framed)} bytes of framed AAC')
    return b64encode(framed)


def build():
    root = Path(__file__).resolve().parents[1]
    dest = root / 'src' / 'audio-data.js'
    tracks = b'// Built by tools/score.py\nwindow.GiftAAC="' + encode(root, 360) + b'";\n'
    tracks += b'window.GiftAACMulti="' + encode(root, 787) + b'";\n'
    dest.write_bytes(tracks)


if __name__ == '__main__':
    build()
