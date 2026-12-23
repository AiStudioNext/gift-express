"""Offline browser regression and optional demo render. Run after build.py."""
import argparse
import json
from pathlib import Path
import subprocess
import tempfile

from playwright.sync_api import sync_playwright

PROJECT = Path(__file__).resolve().parents[1]
DEMOS = {
    'santa': ('圣诞四连送', '3:4', 787),
    'dad': ('爸爸送你跑车', '4:3', 360),
    'mom': ('妈妈送你男朋友', '9:16', 360),
}


def click_download(page, selector, dest, timeout=30000):
    with page.expect_download(timeout=timeout) as event:
        page.locator(selector).click()
    event.value.save_as(dest)
    assert dest.is_file() and dest.stat().st_size > 0


def verify(file, ratio, frames):
    output = subprocess.check_output([
        'ffprobe', '-v', 'error', '-show_streams', '-of', 'json', str(file)])
    streams = json.loads(output)['streams']
    video, audio = [next(s for s in streams if s['codec_type'] == k)
                    for k in ['video', 'audio']]
    assert video['codec_name'] == 'h264' and audio['codec_name'] == 'aac'
    assert int(video['nb_frames']) == frames and video['r_frame_rate'] == '30/1'
    assert (video['width'], video['height']) == {
        '3:4': (1080, 1440), '4:3': (1440, 1080), '9:16': (1080, 1920)}[ratio]
    assert abs(float(audio['duration'])-frames/30) < .002
    subprocess.run(['ffmpeg', '-xerror', '-loglevel', 'error', '-i', str(file),
                    '-map', '0', '-f', 'null', '-'], check=True)
    print(file.name, frames, 'frames. Full audio and video decode OK.', flush=True)


def test(args, tmp):
    with sync_playwright() as pw:
        config = {'executable_path': str(args.chrome)} if args.chrome else {'channel': 'chrome'}
        browser = pw.chromium.launch(headless=True, **config,
            args=['--disable-background-networking', '--no-first-run', '--enable-unsafe-swiftshader'])
        page = browser.new_page(viewport={'width': 1440, 'height': 900}, accept_downloads=True)
        issues = []
        page.on('pageerror', lambda err: issues.append(str(err)))
        page.on('request', lambda r: issues.append(r.url) if r.url.startswith('http') else None)
        page.set_default_timeout(20000)
        page.goto(args.file.resolve().as_uri())
        page.locator('#loading').wait_for(state='hidden')
        page.click('#a')
        page.click('#people [data-id=dad]')
        page.fill('#nickname', '阿亮')
        page.click('#setPerson')
        page.click('#swap')
        assert page.locator('#b b').inner_text() == '阿亮'
        page.click('#choices [data-id=custom]')
        page.fill('#giftName', '全年奶茶')
        page.click('#plain')
        page.click('#setGift')
        page.fill('#message', '开心每一天')
        page.click('#prompt')
        assert '全年奶茶' in page.input_value('#text')
        page.keyboard.press('Escape')
        page.click('#choices [data-id=custom]')
        page.set_input_files('#glb', PROJECT/'examples'/'crystal.glb')
        page.locator('#rotate').wait_for()
        page.click('#rotate')
        page.fill('#giftName', '水晶摆件')
        page.click('#setGift')
        click_download(page, '#save', tmp/'state.json')
        page.reload()
        page.locator('#loading').wait_for(state='hidden')
        page.set_input_files('#local', tmp/'state.json')
        page.wait_for_function("document.getElementById('current').textContent === '水晶摆件'")
        click_download(page, '#save', tmp/'again.json')
        before = json.loads((tmp/'state.json').read_bytes())
        after = json.loads((tmp/'again.json').read_bytes())
        assert before == after, [k for k in before if before[k] != after[k]]
        click_download(page, '#still', tmp/'cover.png')
        assert (tmp/'cover.png').read_bytes()[:8] == b'\x89PNG\r\n\x1a\n'
        page.click('#export')
        page.click('#cancel')
        page.locator('#encoding').wait_for(state='hidden')
        assert not page.is_visible('#ready')
        print('Local GLB, roles, text, project round trip, still, cancel OK.', flush=True)
        if args.demo:
            args.demo.mkdir(exist_ok=True, parents=True)
            for key in args.presets:
                name, ratio, frames = DEMOS[key]
                page.click('[data-preset='+key+']')
                page.click('[data-value="'+ratio+'"]')
                if key == 'santa':
                    page.click('#slots button:nth-child(3)')
                    assert page.locator('#current').inner_text() == '取款机'
                dest = args.demo / (name+'.mp4')
                print('Exporting', name, ratio, flush=True)
                click_download(page, '#export', dest, timeout=900000)
                page.locator('#ready [data-close]').click()
                verify(dest, ratio, frames)
        for w, h in [(320, 540), (393, 852), (820, 1180), (1366, 768)]:
            page.set_viewport_size({'width': w, 'height': h})
            assert page.evaluate('document.documentElement.scrollWidth') <= w
        browser.close()
        assert not issues, issues
        print('Responsive sizes and zero remote requests OK.', flush=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--chrome', type=Path)
    parser.add_argument('--file', type=Path, default=PROJECT/'双击打开万物皆可送.html')
    parser.add_argument('--demo', type=Path, help='Optional output folder for all three example videos')
    parser.add_argument('--presets', nargs='+', choices=list(DEMOS), default=list(DEMOS))
    with tempfile.TemporaryDirectory() as scratch:
        test(parser.parse_args(), Path(scratch))
