"""Local dev server for the prototype with caching off. Run from Prototype/: python3 tools/serve.py"""
import http.server
import socketserver


class NoCache(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def log_message(self, *a):
        pass


socketserver.ThreadingTCPServer.allow_reuse_address = True
socketserver.ThreadingTCPServer.daemon_threads = True
with socketserver.ThreadingTCPServer(("127.0.0.1", 5174), NoCache) as s:
    print("serving http://localhost:5174", flush=True)
    s.serve_forever()
