"""Local front end for optional Wan generation. Python 3.10+, stdlib only."""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import argparse
import json
import os
import re
import secrets
import threading
import webbrowser
import wan

ROOT = Path(__file__).resolve().parents[1]
PAGE = ROOT / '双击打开万物皆可送.html'
DEMO = ROOT / 'examples' / '圣诞惊喜-实拍剪辑.mp4'
LIMIT = 24 * 1024 * 1024
ID = re.compile(r'[A-Za-z0-9_-]{5,128}')


class Local(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def check(self):
        return self.headers.get('Host') == self.server.local

    def start(self, mime, size, status=200):
        self.send_response(status)
        self.send_header('Content-Type', mime)
        self.send_header('Cache-Control', 'no-store')
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.send_header('X-Frame-Options', 'DENY')
        self.send_header('Referrer-Policy', 'no-referrer')
        self.send_header('Content-Security-Policy', "default-src 'none'; style-src 'self' 'unsafe-inline'; script-src 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' blob:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'")
        self.send_header('Content-Length', str(size))
        self.end_headers()

    def reply(self, obj, status=200):
        data = json.dumps(obj, ensure_ascii=False).encode()
        self.start('application/json; charset=utf-8', len(data), status)
        self.wfile.write(data)

    def do_GET(self):
        if not self.check():
            return self.reply({}, 403)
        if self.path == '/':
            config = dict(nonce=self.server.nonce, demo=DEMO.is_file(),
                          key=bool(os.getenv('DASHSCOPE_API_KEY')))
            meta = '<script>window.GiftLocal=' + json.dumps(config) + '</script>'
            page = PAGE.read_text('utf8').replace('</head>', meta+'</head>', 1).encode()
            self.start('text/html; charset=utf-8', len(page))
            self.wfile.write(page)
            return
        if self.path == '/sample.mp4' and DEMO.is_file():
            return self.video(DEMO)
        return self.reply({}, 404)

    def video(self, file):
        with file.open('rb') as src:
            self.start('video/mp4', file.stat().st_size)
            while data := src.read(1024 * 512):
                self.wfile.write(data)

    def do_POST(self):
        if (not self.check() or self.headers.get('Origin') != 'http://'+self.server.local
                or self.headers.get('X-Gift-Session') != self.server.nonce
                or self.headers.get_content_type() != 'application/json'):
            return self.reply({}, 403)
        try:
            n = int(self.headers.get('Content-Length', '-1'))
            if not 0 < n <= LIMIT:
                return self.reply({'error':'请缩小参考图再试'}, 413)
            data = json.loads(self.rfile.read(n))
            if not isinstance(data, dict):
                raise ValueError('请求格式无效')
            self.handle_job(data)
        except (BrokenPipeError, ConnectionResetError):
            pass
        except (RuntimeError, ValueError) as exc:
            self.reply({'error':str(exc)[:480]}, 400)
        except Exception:
            self.reply({'error':'处理失败，请检查网络连接、模型权限或成片目录的可用空间。已有任务请用编号继续查询。'}, 500)

    def handle_job(self, data):
        key = str(data.get('key') or os.getenv('DASHSCOPE_API_KEY', '')).strip()
        workspace = str(data.get('workspace') or os.getenv('GIFT_WAN_WORKSPACE','')).strip()
        if not key or len(key)>512 or not re.fullmatch(r'[!-~]+',key):
            raise ValueError('请填写北京地域的百炼 API Key')
        if workspace and not re.fullmatch(r'llm-[a-zA-Z0-9-]{1,90}', workspace):
            raise ValueError('业务空间 ID 应以 llm- 开头，也可以留空')
        if self.path == '/create':
            if data.get('confirmed') is not True:
                raise ValueError('尚未确认发送')
            ticket = str(data.get('ticket',''))
            if not re.fullmatch(r'[a-f0-9]{32}', ticket):
                raise ValueError('请重新打开生成窗口')
            if not isinstance(data.get('prompt'), str) or not 1 <= len(data['prompt'].strip()) <= 4000:
                raise ValueError('请检查分镜文字')
            if data.get('ratio') not in ('3:4','9:16','4:3') or data.get('duration') not in (12,26):
                raise ValueError('请检查规格')
            imgs = data.get('images')
            if not isinstance(imgs,list) or len(imgs)>6 or any(not isinstance(v,str) or len(v)>3300000 or not v.startswith('data:image/png;base64,') for v in imgs):
                raise ValueError('参考图格式错误')
            if data.get('resolution') not in ('720P','1080P') or type(data.get('audio')) is not bool:
                raise ValueError('请检查声音和分辨率')
            with self.server.lock:
                if ticket in self.server.used:
                    raise ValueError('此请求已提交过，请检查任务编号')
                self.server.used.add(ticket)
            params = {k:data[k] for k in ('ratio','duration','resolution','prompt','audio','images')}
            job = wan.submit(key, workspace, **params)
            if not ID.fullmatch(job):
                raise ValueError('服务返回的编号异常，请在百炼控制台查看订单')
            print('Wan task ID',job,flush=True)
            return self.reply({'id':job})
        if self.path not in ('/status','/video'):
            return self.reply({}, 404)
        job = str(data.get('id',''))
        if not ID.fullmatch(job):
            raise ValueError('请填写正确的任务编号')
        result = wan.query(key,workspace,job)
        if self.path == '/status':
            return self.reply({'state':result['state'], 'message':result.get('message','')})
        if result['state'] != 'succeeded':
            raise ValueError('此任务还没有完成')
        with self.server.files:
            out = self.server.out
            out.mkdir(exist_ok=True, parents=True)
            file = out / ('Wan-'+job+'.mp4')
            if not file.is_file():
                wan.download(result['url'],file)
            print('Saved',file,flush=True)
        return self.video(file)


def create(port=0, out=ROOT/'videos'):
    httpd = ThreadingHTTPServer(('127.0.0.1',port),Local)
    httpd.local = '127.0.0.1:'+str(httpd.server_port)
    httpd.nonce = secrets.token_hex(32)
    httpd.used = set()
    httpd.lock = threading.Lock()
    httpd.files = threading.Lock()
    httpd.out = Path(out)
    return httpd


if __name__ == '__main__':
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--no-browser', action='store_true')
    cli.add_argument('--port', type=int, default=0)
    args = cli.parse_args()
    if not PAGE.exists():
        raise SystemExit('请先执行 python tools/build.py')
    with create(args.port) as srv:
        url = 'http://'+srv.local+'/'
        print('万物皆可送 · 真人版',url,flush=True)
        print('保持窗口打开。按 Ctrl+C 结束本地服务。',flush=True)
        if not args.no_browser:
            webbrowser.open(url)
        try:
            srv.serve_forever()
        except KeyboardInterrupt:
            pass
