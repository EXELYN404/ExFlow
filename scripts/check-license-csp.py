#!/usr/bin/env python3
"""Fails when the WebView CSP would block calls to the configured license server.

The license gate runs in the WebView, so a host missing from `connect-src`
silently turns activation into "Kode lisensi tidak dikenal" from the local engine.
"""
import json
import os
import sys
import urllib.parse

server = os.environ.get("VITE_LICENSE_SERVER_URL", "").strip()
if not server:
    print("VITE_LICENSE_SERVER_URL is not set; the app would fall back to local licensing")
    sys.exit(1)

host = urllib.parse.urlparse(server).hostname
csp = json.load(open("src-tauri/tauri.conf.json"))["app"]["security"]["csp"]
if host not in csp:
    print(f"CSP connect-src must allow {host}; activation would be blocked", file=sys.stderr)
    print(f"csp: {csp}", file=sys.stderr)
    sys.exit(1)

print(f"CSP allows {host}")
