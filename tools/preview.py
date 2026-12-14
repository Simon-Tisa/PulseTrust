"""Local, read-only preview. Serve only the self-contained PulseTrust file."""
from pathlib import Path
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlsplit
file=Path(__file__).resolve().parents[1]/"release"/"PulseTrust.html"
class Handler(BaseHTTPRequestHandler):
    def do_GET(self):
        if urlsplit(self.path).path not in ("/","/PulseTrust.html"):
            self.send_error(404)
            return
        data=file.read_bytes()
        self.send_response(200)
        self.send_header("Content-Type","text/html; charset=utf-8")
        self.send_header("Cache-Control","no-store")
        self.send_header("Content-Length",str(len(data)))
        self.end_headers()
        self.wfile.write(data)

if __name__=="__main__":
    server=ThreadingHTTPServer(("127.0.0.1",0), Handler)
    print("http://127.0.0.1:"+str(server.server_port)+"/",flush=True)
    server.serve_forever()

