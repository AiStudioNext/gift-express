"""万相 3.0 北京区异步视频接口，仅使用 Python 3.10+ 标准库。

submit 只调用一次，及时保存任务 ID。约每 15 秒调用 query，成功时把
result['url'] 直接交给 download，临时签名地址请勿写入日志或返回给网页。
接口文档 https://help.aliyun.com/zh/model-studio/wan3-video-generation-api-reference
地域说明 https://help.aliyun.com/zh/model-studio/regions/
"""
import base64
import http.client
import json
import os
from pathlib import Path
import re
import ssl
import struct
import tempfile
import zlib
from urllib.parse import urlsplit


__all__ = ['submit', 'query', 'download']
_MIB = 1024 * 1024
_CREATE = '/api/v1/services/aigc/video-generation/video-synthesis'
_OSS = 'dashscope-result-bj.oss-cn-beijing.aliyuncs.com'
_ID = re.compile(r'[A-Za-z0-9][A-Za-z0-9_-]{0,127}')
_UNCERTAIN = '未确认是否创建成功，请先在百炼控制台核对任务，避免重复计费。'
_PNG = b'\x89PNG\r\n\x1a\n'
_PREFIX = 'data:image/png;base64,'


def _host(key, workspace):
    if not isinstance(key, str) or not re.fullmatch(r'[!-~]{1,512}', key):
        raise ValueError('请检查北京地域的百炼 API Key。')
    if workspace in ('', None):
        return 'dashscope.aliyuncs.com'
    if not isinstance(workspace, str) or not re.fullmatch(r'llm-[a-z0-9][a-z0-9-]{0,57}[a-z0-9]|llm-[a-z0-9]', workspace):
        raise ValueError('请输入北京地域的业务空间 ID，例如 llm-xxx。')
    return workspace + '.cn-beijing.maas.aliyuncs.com'


def _chunk(tag, data):
    return struct.pack('>I', len(data)) + tag + data + struct.pack('>I', zlib.crc32(tag + data))


def _flatten(raw, w, h):
    """Undo PNG row filters, composite the editor's RGBA on white and emit RGB."""
    stride = w * 4
    prev = bytearray(stride)
    pixels = bytearray()
    for row in range(h):
        pos = row * (stride + 1)
        kind = raw[pos]
        line = bytearray(raw[pos + 1:pos + 1 + stride])
        if kind == 2:
            line = bytearray((a + b) & 255 for a, b in zip(line, prev))
        elif kind:
            for i in range(stride):
                left = line[i-4] if i >= 4 else 0
                up = prev[i]
                if kind == 1:
                    predictor = left
                elif kind == 3:
                    predictor = (left + up) // 2
                else:  # PNG Paeth
                    corner = prev[i-4] if i >= 4 else 0
                    a, b = abs(up - corner), abs(left - corner)
                    c = abs(left + up - 2 * corner)
                    predictor = left if a <= b and a <= c else up if b <= c else corner
                line[i] = (line[i] + predictor) & 255
        prev = line
        rgb = bytearray(line)
        if line[3::4].count(255) != w:
            for i in range(0, stride, 4):
                alpha = line[i+3]
                if alpha != 255:
                    for j in range(i, i+3):
                        rgb[j] = 255 - ((255 - line[j]) * alpha + 127) // 255
        del rgb[3::4]
        pixels.append(0)  # Unfiltered scanline
        pixels.extend(rgb)
    return zlib.compress(pixels, 3)


def _reference(value):
    # Validate the project PNG, remove metadata and never send external links.
    if not isinstance(value, str) or not value.startswith(_PREFIX) or len(value) > 28 * _MIB:
        raise ValueError('请使用编辑器导出的 PNG 参考图。')
    try:
        png = base64.b64decode(value[len(_PREFIX):], validate=True)
        if len(png) > 20 * _MIB or not png.startswith(_PNG):
            raise ValueError
        compressed = bytearray()
        pos, header, finished = 8, None, False
        while pos < len(png):
            size, kind = struct.unpack_from('>I4s', png, pos)
            end = pos + size + 8
            crc, = struct.unpack_from('>I', png, end)
            if zlib.crc32(png[pos+4:end]) != crc:
                raise ValueError
            data = png[pos+8:end]
            if kind == b'IHDR' and pos == 8:
                header = data
            elif kind == b'IDAT':
                compressed.extend(data)
            elif kind == b'IEND':
                finished = not size and end + 4 == len(png)
                break
            elif not kind[0] & 32 or kind in (b'tRNS', b'acTL'):
                raise ValueError
            pos = end + 4
        if not finished or not header:
            raise ValueError
        w, h, bits, color, method, filt, interlace = struct.unpack('>IIBBBBB', header)
        if (bits != 8 or color not in (2, 6) or method or filt or interlace
                or min(w, h) < 240 or max(w, h) > min(8000, 8 * min(w, h))):
            raise ValueError
        stride = w * (4 if color == 6 else 3) + 1
        if stride * h > 32 * _MIB:
            raise ValueError
        decoder = zlib.decompressobj()
        raw = decoder.decompress(compressed, stride * h + 1)
        if len(raw) != stride*h or not decoder.eof or decoder.unused_data or max(raw[::stride]) > 4:
            raise ValueError
        if color == 6:
            compressed = _flatten(raw, w, h)
            header = struct.pack('>IIBBBBB', w, h, 8, 2, 0, 0, 0)
        result = _PNG + _chunk(b'IHDR', header) + _chunk(b'IDAT', bytes(compressed)) + _chunk(b'IEND', b'')
        if len(result) > 20 * _MIB:
            raise ValueError
        return _PREFIX + base64.b64encode(result).decode('ascii')
    except (ValueError, struct.error, zlib.error):
        raise ValueError('请用编辑器重新裁切为 720 × 720 的 RGB 或 RGBA 静态 PNG。') from None


def _reason(code, status=0):
    if code in ('InvalidApiKey', 'AccessDenied') or status in (401, 403):
        return '请检查北京地域的密钥、业务空间和模型使用权限。'
    if code in ('DataInspectionFailed', 'InputDataInspectionFailed', 'OutputDataInspectionFailed'):
        return '素材或生成内容未通过审核，请检查图片和描述。'
    if code in ('Arrearage', 'AllocationQuota.FreeTierOnly') or status == 402:
        return '请在百炼控制台检查账户余额和可用额度。'
    if status == 429:
        return '已达到请求限额，请稍后查看任务状态。'
    if status == 413:
        return '请求过大，请缩小参考图或使用专属业务空间。'
    if code == 'InvalidParameter' or status == 400:
        return '请核对视频参数、参考图和提示词。'
    if status == 404:
        return '未找到任务或模型，请核对业务空间和任务编号。'
    return '请在百炼控制台查看任务详情。'


def _api(host, key, path, body=None):
    # A fresh HTTPS connection performs exactly one request. No redirects,
    # authorization forwarding, endpoint fallback or automatic POST retries.
    create = body is not None
    headers = {'Authorization': 'Bearer ' + key, 'Accept': 'application/json'}
    if create:
        headers.update({'Content-Type': 'application/json', 'X-DashScope-Async': 'enable'})
    uncertain = _UNCERTAIN if create else '查询未完成，请稍后用原任务编号查询。'
    try:
        connection = http.client.HTTPSConnection(host, timeout=120, context=ssl.create_default_context())
        try:
            connection.request('POST' if create else 'GET', path, body=body, headers=headers)
            with connection.getresponse() as response:
                status = response.status
                data = response.read(_MIB + 1)
        finally:
            connection.close()
    except (OSError, http.client.HTTPException, ValueError):
        raise RuntimeError('百炼连接中断。' + uncertain) from None
    try:
        payload = json.loads(data) if len(data) <= _MIB else None
    except (ValueError, RecursionError):
        payload = None
    if not isinstance(payload, dict):
        payload = {}
    if not 200 <= status < 300 or payload.get('code'):
        message = _reason(payload.get('code'), status)
        if create and (status >= 500 or status < 400 or status == 408):
            message += _UNCERTAIN
        raise RuntimeError('百炼请求未完成。' + message)
    if not isinstance(payload.get('output'), dict):
        raise RuntimeError(uncertain)
    return payload['output']


def submit(key, workspace, *, prompt, ratio, duration, images, resolution='720P', audio=True) -> str:
    """一次付费提交。images 中的 PNG 按顺序对应图1、图2等，空列表走文生视频。"""
    host = _host(key, workspace)
    if not isinstance(prompt, str) or not prompt.strip() or len(prompt) > 20000:
        raise ValueError('请填写不超过 20000 个字符的提示词。')
    if ratio not in ('3:4', '4:3', '9:16') or resolution not in ('480P', '720P', '1080P'):
        raise ValueError('请选择有效的画幅与分辨率。')
    if type(duration) is not int or duration not in (12, 26) or type(audio) is not bool:
        raise ValueError('时长应为 12 或 26 秒，声音选项应为布尔值。')
    if not isinstance(images, list) or len(images) > 6:
        raise ValueError('参考图列表最多包含 6 张图片。')
    content = {'prompt': prompt}
    if images:
        content['media'] = [{'type': 'reference_image', 'url': _reference(img)} for img in images]
    params = dict(resolution=resolution, ratio=ratio, duration=duration, audio=audio, prompt_extend=False)
    try:
        body = json.dumps(dict(model='wan3.0-video', input=content, parameters=params),
                          ensure_ascii=False, separators=(',', ':')).encode('utf-8')
    except UnicodeError:
        raise ValueError('提示词含有不完整的字符，请重新输入。') from None
    if len(body) > (128 if workspace else 16) * _MIB:
        raise ValueError('请求过大，请缩小参考图或填写北京业务空间 ID。')
    output = _api(host, key, _CREATE, body)
    task_id = output.get('task_id')
    if not isinstance(task_id, str) or not _ID.fullmatch(task_id):
        raise RuntimeError(_UNCERTAIN)
    return task_id


def _target(url):
    error = '返回的视频地址不符合北京区下载规则，请在百炼控制台查看结果。'
    if not isinstance(url, str) or not re.fullmatch(r'[!-~]{1,16384}', url) or '\\' in url:
        raise ValueError(error)
    try:
        parts = urlsplit(url)
    except ValueError:
        raise ValueError(error) from None
    if (parts.scheme != 'https' or parts.netloc.lower() not in (_OSS, _OSS + ':443')
            or '#' in url or not parts.path.lower().endswith('.mp4') or parts.path.startswith('//')):
        raise ValueError(error)
    return parts.path + ('?' + parts.query if parts.query else '')


def query(key, workspace, task_id) -> dict:
    """查询一次。url 仅在成功时返回，签名地址与任务编号均有有效期。"""
    host = _host(key, workspace)
    if not isinstance(task_id, str) or not _ID.fullmatch(task_id):
        raise ValueError('请检查任务编号。')
    data = _api(host, key, '/api/v1/tasks/' + task_id)
    if data.get('task_id') != task_id:
        raise RuntimeError('返回的任务编号与请求不符，请核对原任务。')
    status = data.get('task_status')
    if status in ('PENDING', 'RUNNING'):
        return dict(state='pending', url='', message='正在排队' if status == 'PENDING' else '正在生成')
    if status == 'SUCCEEDED':
        url = data.get('video_url')
        _target(url)
        return dict(state='succeeded', url=url, message='视频已生成')
    if status == 'FAILED':
        return dict(state='failed', url='', message='生成失败。' + _reason(data.get('code')))
    if status in ('CANCELED', 'UNKNOWN'):
        msg = '任务已取消' if status == 'CANCELED' else '任务不存在或已超过 24 小时'
        return dict(state='failed', url='', message=msg)
    raise RuntimeError('暂未取得可识别的任务状态，请稍后用原任务编号查询。')


def _mp4(stream, total):
    """Validate top-level MP4 box boundaries and required media payload."""
    offset = 0
    boxes = set()
    while offset + 8 <= total:
        stream.seek(offset)
        size, tag = struct.unpack('>I4s', stream.read(8))
        if offset == 0 and tag != b'ftyp':
            return False
        header = 8
        if size == 1:
            size, = struct.unpack('>Q', stream.read(8))
            header = 16
        elif not size:
            size = total - offset
        if size < header or offset + size > total:
            return False
        if size > header:
            boxes.add(tag)
        offset += size
    return offset == total and {b'ftyp', b'moov', b'mdat'} <= boxes


def download(url, dest) -> None:
    """流式下载到新的本地 MP4。只接受北京区结果地址，不传 API Key。"""
    path = _target(url)
    try:
        dest = Path(dest)
    except TypeError:
        raise ValueError('请指定本地 MP4 文件名。') from None
    if (dest.suffix.lower() != '.mp4' or str(dest).startswith(('\\\\', '//'))
            or ':' in dest.name or '\x00' in str(dest)):
        raise ValueError('请指定本地 MP4 文件名。')
    cap = 512 * _MIB
    try:
        if dest.exists() or dest.is_symlink():
            raise FileExistsError
        dest.parent.mkdir(parents=True, exist_ok=True)
        # The output name is published only after a complete, validated stream.
        with tempfile.TemporaryDirectory(dir=dest.parent) as tmp:
            partial = Path(tmp) / 'video.part'
            connection = http.client.HTTPSConnection(_OSS, timeout=120, context=ssl.create_default_context())
            try:
                connection.request('GET', path)
                with connection.getresponse() as response, partial.open('w+b') as stream:
                    if response.status != 200:
                        raise RuntimeError('下载失败，请核对结果链接是否已过期。')
                    length = response.getheader('Content-Length')
                    if length is not None and not 0 < int(length) <= cap:
                        raise RuntimeError('视频为空或超过 512 MiB。')
                    total = 0
                    while block := response.read(_MIB):
                        total += len(block)
                        if total > cap:
                            raise RuntimeError('视频超过 512 MiB。')
                        stream.write(block)
                    if (length is not None and total != int(length)) or not _mp4(stream, total):
                        raise RuntimeError('下载结果不是完整的 MP4，请重新获取原任务结果。')
            finally:
                connection.close()
            if os.name == 'nt':
                partial.rename(dest)  # Windows rename never replaces an existing file.
            else:
                os.link(partial, dest)
    except FileExistsError:
        raise ValueError('同名文件已存在，请另选文件名。') from None
    except (OSError, ValueError, http.client.HTTPException, struct.error):
        raise RuntimeError('视频下载或保存失败，请检查网络和本地目录。') from None
