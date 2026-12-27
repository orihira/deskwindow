"""HTTPS pose receiver for GitHub Pages. Run with Python 3 and cryptography."""
import argparse
import datetime
import ipaddress
import json
import math
import secrets
import socket
import ssl
import struct
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from cryptography import x509
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import rsa
from cryptography.x509.oid import NameOID

parser = argparse.ArgumentParser()
parser.add_argument("--ip", required=True, help="PC LAN IPv4 address")
parser.add_argument("--port", type=int, default=8765)
parser.add_argument("--origin", default="https://YOURNAME.github.io")
args = parser.parse_args()
ip = ipaddress.ip_address(args.ip)
root = Path(__file__).resolve().parent
certfile, keyfile = root / "relay-cert.pem", root / "relay-key.pem"
if not certfile.exists() or not keyfile.exists():
    key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    name = x509.Name([x509.NameAttribute(NameOID.COMMON_NAME, "DeskWindow local relay")])
    now = datetime.datetime.now(datetime.timezone.utc)
    cert = (x509.CertificateBuilder().subject_name(name).issuer_name(name)
            .public_key(key.public_key()).serial_number(x509.random_serial_number())
            .not_valid_before(now - datetime.timedelta(days=1))
            .not_valid_after(now + datetime.timedelta(days=365))
            .add_extension(x509.SubjectAlternativeName([x509.IPAddress(ip)]), critical=False)
            .add_extension(x509.BasicConstraints(ca=True, path_length=0), critical=True)
            .sign(key, hashes.SHA256()))
    keyfile.write_bytes(key.private_bytes(serialization.Encoding.PEM, serialization.PrivateFormat.PKCS8, serialization.NoEncryption()))
    certfile.write_bytes(cert.public_bytes(serialization.Encoding.PEM))
    (root / "relay-cert.cer").write_bytes(cert.public_bytes(serialization.Encoding.DER))
tokenfile = root / "relay-token.txt"
if not tokenfile.exists():
    tokenfile.write_text(secrets.token_urlsafe(24), encoding="utf-8")
token = tokenfile.read_text(encoding="utf-8").strip()
udp = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)

class Handler(BaseHTTPRequestHandler):
    def end_headers(self):
        if self.headers.get("Origin") == args.origin:
            self.send_header("Access-Control-Allow-Origin", args.origin)
            self.send_header("Access-Control-Allow-Methods", "POST, OPTIONS")
            self.send_header("Access-Control-Allow-Headers", "Content-Type")
            self.send_header("Access-Control-Allow-Private-Network", "true")
            self.send_header("Vary", "Origin")
        super().end_headers()
    def do_OPTIONS(self):
        self.send_response(204 if self.headers.get("Origin") == args.origin else 403)
        self.end_headers()
    def do_POST(self):
        try:
            if self.path != "/pose" or self.headers.get("Origin") != args.origin:
                raise ValueError()
            length = int(self.headers.get("Content-Length", 0))
            if not 0 < length <= 2048: raise ValueError()
            data = json.loads(self.rfile.read(length))
            if not secrets.compare_digest(str(data["key"]), token): raise ValueError()
            p = data["pose"]
            if len(p) != 7 or not all(isinstance(v, (int, float)) and math.isfinite(v) and abs(v)<100 for v in p):
                raise ValueError()
            udp.sendto(struct.pack("<7f", *p), ("127.0.0.1", 9000))
            self.send_response(200)
        except (ValueError, KeyError, TypeError, OverflowError, OSError):
            self.send_response(400)
        self.end_headers()
    def log_message(self, *args): pass

server = ThreadingHTTPServer((args.ip, args.port), Handler)
ctx = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
ctx.load_cert_chain(certfile, keyfile)
server.socket = ctx.wrap_socket(server.socket, server_side=True)
print(f"Relay https://{args.ip}:{args.port}  |  token: {token}", flush=True)
server.serve_forever()
