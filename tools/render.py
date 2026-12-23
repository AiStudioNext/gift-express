"""Batch render saved projects or a UTF-8 CSV using the local HTML app.

python tools/render.py plan1.json plan2.json --out videos
python tools/render.py list.csv --out videos --chrome /path/to/chrome
python tools/render.py list.csv --check-only

CSV header: from,to,gift,message,ratio,file,from_image,to_image
The last four columns are optional. Assets must be local to the CSV directory.
Requires Python 3.10+, Playwright for Python and a local Chrome installation.
"""
import argparse
import base64
import csv
import json
from pathlib import Path
import re
import shutil
import sys
import tempfile


APP = Path(__file__).resolve().parents[1] / '双击打开万物皆可送.html'
MIB = 1024 ** 2
PEOPLE = {
    '圣诞老人': 'santa', '聖誕老人': 'santa', '爸爸': 'dad', '妈妈': 'mom', '媽媽': 'mom',
    '你': 'me', '男朋友': 'boy', '女朋友': 'girl', '男友': 'boy', '女友': 'girl',
}
GIFTS = {
    '跑车': 'car', '车': 'car', '汽车': 'car', '跑車': 'car', '車': 'car', '汽車': 'car',
    '私人飞机': 'plane', '飞机': 'plane', '私人飛機': 'plane', '飛機': 'plane',
    '取款机': 'atm', '取款機': 'atm', 'ATM': 'atm', '提款机': 'atm', '提款機': 'atm',
    '显卡': 'gpu', '顯卡': 'gpu', '礼盒': 'box', '禮盒': 'box',
    '男朋友': 'boy', '女朋友': 'girl', '男友': 'boy', '女友': 'girl',
    '橘猫': 'cat', '橘貓': 'cat', '猫': 'cat', '貓': 'cat',
}
REQUIRED = {'from', 'to', 'gift', 'message'}
OPTIONAL = {'ratio', 'file', 'from_image', 'to_image'}


def local_path(value):
    if value.startswith(('//', '\\\\')) or re.match(r'^[a-zA-Z][\w+.-]*://', value):
        raise ValueError('只接受本地路径')
    return Path(value).expanduser()


def jobs(inputs):
    if all(f.suffix.lower() == '.json' for f in inputs):
        for path in inputs:
            yield path.name, path, None
        return
    if len(inputs) != 1 or inputs[0].suffix.lower() != '.csv':
        raise ValueError('请指定多个或单个 JSON 文件，或单个 UTF-8 CSV 文件')
    path = inputs[0]
    with path.open(encoding='utf-8-sig', newline='') as stream:
        reader = csv.DictReader(stream, strict=True)
        columns = reader.fieldnames or []
        if not REQUIRED.issubset(columns) or set(columns) - REQUIRED - OPTIONAL:
            raise ValueError('CSV 必需列 from,to,gift,message，选填列 ratio,file,from_image,to_image')
        if len(columns) != len(set(columns)):
            raise ValueError('CSV 有重复列名')
        for row in reader:
            yield f'{path.name} 第 {reader.line_num} 行', path, row


def asset(folder, name):
    relative = local_path(name)
    if relative.anchor or '..' in relative.parts:
        raise ValueError('素材请使用 CSV 同目录或子目录内的相对路径')
    path = (folder / relative).resolve(strict=True)
    if not path.is_relative_to(folder) or not path.is_file():
        raise ValueError('素材必须位于 CSV 所在目录中')
    return path


def photo(page, path, portrait):
    if path.suffix.lower() not in ('.png', '.jpg', '.jpeg', '.webp') or path.stat().st_size > 35 * MIB:
        raise ValueError('图片须为 35 MB 以内的 PNG、JPG 或 WebP')
    # Use Chrome's local image decoder and the same PNG size as the web editor.
    page.evaluate("""() => {
        const input = document.createElement('input');
        input.type = 'file'; input.id = 'batch-image'; input.hidden = true;
        document.body.appendChild(input);
    }""")
    control = page.locator('#batch-image')
    control.set_input_files(path)
    return control.evaluate("""async (input, portrait) => {
        const file = input.files[0]; input.remove();
        const image = await createImageBitmap(file);
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 720;
        const ctx = canvas.getContext('2d');
        ctx.imageSmoothingQuality = 'high';
        const k = 720 / (portrait ? Math.min : Math.max)(image.width, image.height);
        const w = k * image.width, h = k * image.height;
        ctx.drawImage(image, (720-w)/2, (720-h)/2, w, h);
        image.close();
        return canvas.toDataURL('image/png');
    }""", portrait)


def from_row(page, folder, row):
    if None in row or any(row[key] is None for key in REQUIRED):
        raise ValueError('CSV 列数与表头不一致，请给含逗号的文字加双引号')
    cells = {key: (value or '').strip() for key, value in row.items()}
    for key, limit in [('from', 14), ('to', 14), ('gift', 20), ('message', 28)]:
        value = cells[key]
        if not value and key != 'message':
            raise ValueError(f'{key} 不能为空')
        if len(value.encode('utf-16-le')) > 2 * limit:
            raise ValueError(f'{key} 超过 {limit} 个字符')
        if '\n' in value or '\r' in value:
            raise ValueError(f'{key} 不支持换行')
    ratio = cells.get('ratio') or '3:4'
    if ratio not in ('3:4', '4:3', '9:16'):
        raise ValueError('ratio 仅支持 3:4、4:3 或 9:16')

    def person(key):
        name = cells[key]
        image = cells.get(key + '_image')
        return {'id': PEOPLE.get(name, 'custom'), 'name': name,
                'image': photo(page, asset(folder, image), True) if image else None}

    name = cells['gift']
    gift = {'id': GIFTS.get(name, 'custom'), 'name': name, 'image': None}
    if cells.get('file'):
        path = asset(folder, cells['file'])
        gift['id'] = 'custom'
        if path.suffix.lower() == '.glb':
            if path.stat().st_size > 12 * MIB:
                raise ValueError('GLB 文件不得超过 12 MB')
            data = base64.b64encode(path.read_bytes()).decode('ascii')
            gift.update(glb='data:model/gltf-binary;base64,' + data, angle=0)
        else:
            gift['image'] = photo(page, path, False)
    return dict(version=1, ratio=ratio, multi=False, slot=0, muted=False, captions=True,
                a=person('from'), b=person('to'), gifts=[gift], message=cells['message'])


def import_plan(page, path):
    if path.stat().st_size > 88 * MIB:
        raise ValueError('方案文件超过 88 MB')
    expected = json.loads(path.read_text(encoding='utf-8-sig'))
    page.set_input_files('#local', path.resolve())
    toast = page.locator('#toast')
    toast.wait_for(state='visible')
    message = toast.text_content()
    if message != '已载入方案':
        raise ValueError(message or '方案载入失败')
    # A rejected or transformed import must never render the startup example.
    # Compare the full editor state, including all images, GLB data and options.
    with page.expect_download() as download:
        page.click('#save')
    saved = download.value
    actual = json.loads(saved.path().read_bytes())
    saved.delete()
    if expected != actual:
        raise ValueError('回读结果与输入方案不同，请在编辑器中检查后重新保存')


def render(page, folder, ordinal, timeout):
    with page.expect_download(timeout=timeout) as event:
        page.click('#export')
        error = page.wait_for_function("""() => {
            if (document.querySelector('#ready').open) return {ok: true};
            const t = document.querySelector('#toast');
            if (!t.hidden && !t.textContent.startsWith('方案已保存'))
                return {error: t.textContent};
            return false;
        }""", timeout=timeout).json_value()
        if not error.get('ok'):
            raise RuntimeError(error.get('error') or '导出失败')
    download = event.value
    source = download.path()
    name = re.sub(r'[<>:"/\\|?*\x00-\x1f]', '_', download.suggested_filename)
    ext = Path(name).suffix.lower()
    if ext not in ('.mp4', '.webm') or not source.stat().st_size:
        raise ValueError('浏览器未生成有效视频文件')
    # Exclusive creation also protects older output when two batches overlap.
    number = 1
    while True:
        suffix = '' if number == 1 else f'-{number}'
        dest = folder / f'{ordinal:03}-{Path(name).stem}{suffix}{ext}'
        try:
            target = dest.open('xb')
            break
        except FileExistsError:
            number += 1
    try:
        with target, source.open('rb') as stream:
            shutil.copyfileobj(stream, target)
    except BaseException:
        dest.unlink(missing_ok=True)
        raise
    return dest


def process(browser, path, row, args, ordinal, scratch):
    # A clean page per item also prevents stale toasts or previous photos.
    context = browser.new_context(offline=True, service_workers='block', accept_downloads=True,
                                  viewport={'width': 1440, 'height': 900})
    uri = APP.as_uri()
    context.route('**/*', lambda route: route.continue_() if route.request.url == uri
                  or route.request.url.startswith(('blob:', 'data:')) else route.abort())
    try:
        page = context.new_page()
        page.set_default_timeout(60000)
        page.goto(uri)
        page.wait_for_function("""() => {
            const el = document.querySelector('#loading');
            if (el?.textContent.startsWith('未能')) throw Error(el.textContent);
            return el?.hidden;
        }""")
        if row is not None:
            state = from_row(page, path.resolve().parent, row)
            path = scratch / 'plan.json'
            path.write_text(json.dumps(state, ensure_ascii=False), encoding='utf-8')
        import_plan(page, path)
        if args.check_only:
            return '方案已验证'
        return render(page, args.out, ordinal, args.timeout * 1000)
    finally:
        context.close()


def main():
    cli = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    cli.add_argument('inputs', type=local_path, nargs='+', help='JSON 方案或单个 UTF-8 CSV')
    cli.add_argument('--out', type=local_path, help='输出目录，重名时自动追加序号')
    cli.add_argument('--chrome', type=local_path, help='本机 Chrome 可执行文件')
    cli.add_argument('--timeout', type=int, default=900, help='单条导出超时秒数，默认 900')
    cli.add_argument('--check-only', action='store_true', help='仅导入并逐项核对，不导出视频')
    args = cli.parse_args()
    if not args.check_only and not args.out:
        cli.error('导出视频需要指定 --out 文件夹')
    if args.timeout < 1:
        cli.error('--timeout 必须大于 0')
    if not APP.is_file():
        cli.error('未找到单文件版，请先运行 python tools/build.py')
    try:
        from playwright.sync_api import sync_playwright
    except ImportError:
        cli.error('需要已安装的 Python Playwright 和本机 Chrome')
    if not args.check_only:
        args.out.mkdir(parents=True, exist_ok=True)
    chrome = args.chrome
    if not chrome and sys.platform == 'win32':
        user_chrome = Path.home() / 'AppData/Local/Google/Chrome/Application/chrome.exe'
        if user_chrome.is_file():
            chrome = user_chrome
    options = {'executable_path': str(chrome.resolve())} if chrome else {'channel': 'chrome'}
    count = failures = 0
    with sync_playwright() as pw, tempfile.TemporaryDirectory() as tmp:
        browser = pw.chromium.launch(headless=True, **options, args=[
            '--disable-background-networking', '--no-first-run', '--enable-unsafe-swiftshader'])
        try:
            for count, (label, path, row) in enumerate(jobs(args.inputs), 1):
                print(f'[{count}] {label}', flush=True)
                try:
                    print(process(browser, path, row, args, count, Path(tmp)), flush=True)
                except Exception as exc:
                    failures += 1
                    print(f'[{count}] 失败，{exc}', file=sys.stderr, flush=True)
        finally:
            browser.close()
    if not count:
        raise ValueError('没有可处理的方案')
    print(f'成功 {count-failures}，失败 {failures}')
    return int(bool(failures))


if __name__ == '__main__':
    try:
        sys.exit(main())
    except Exception as exc:
        sys.exit(str(exc))
