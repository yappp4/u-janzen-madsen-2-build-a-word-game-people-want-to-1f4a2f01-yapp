#!/usr/bin/env python3
# SPDX-License-Identifier: MIT
# CHAINFALL — screenshot capture: serves game/ locally, opens each scene
# from shots.json in headless Chromium at 1280x720, waits for the page to
# set window.__shotReady, and saves a JPEG into screenshots/.
# Usage: python3 scripts/capture-shots.py [--port 8091]
import argparse
import json
import subprocess
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SHOTS = json.loads((ROOT / "shots.json").read_text())
OUT = ROOT / "screenshots"


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--port", type=int, default=8091)
    args = parser.parse_args()
    server = subprocess.Popen(
        ["node", "serve.ts", "--port", str(args.port)],
        cwd=ROOT,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    try:
        from playwright.sync_api import sync_playwright

        with sync_playwright() as p:
            browser = p.chromium.launch()
            page = browser.new_page(viewport={"width": 1280, "height": 720})
            errors = []
            page.on("pageerror", lambda e: errors.append(str(e)))
            page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
            for shot in SHOTS:
                url = f"http://127.0.0.1:{args.port}/{shot['query']}"
                page.goto(url)
                try:
                    page.wait_for_function("window.__shotReady === true", timeout=15000)
                except Exception:
                    print(f"TIMEOUT waiting for shotReady: {shot['name']}", flush=True)
                time.sleep(0.3)
                target = OUT / shot["name"]
                page.screenshot(path=str(target), type="jpeg", quality=82)
                print(f"{shot['name']}: {target.stat().st_size} bytes", flush=True)
            browser.close()
            if errors:
                print("PAGE ERRORS:", file=sys.stderr)
                for error in errors:
                    print(f"  {error}", file=sys.stderr)
                return 1
        return 0
    finally:
        server.terminate()
        server.wait(timeout=10)


if __name__ == "__main__":
    raise SystemExit(main())
