"""Check that every tab, image, dataset and code link on the site really loads.

Usage
-----
    npm run build
    python tools/check_site.py                 # checks the local build in dist/
    python tools/check_site.py https://thiyagu-17.github.io/ml-project/   # checks the live site

The local check serves dist/ the way GitHub Pages does: under /ml-project/ and
with case-sensitive file names (Windows ignores case, GitHub Pages does not).

Each tab is opened in headless Chrome. For every tab the script checks that
  - the tab renders and is marked active,
  - no "undefined", "NaN" or loading/error text is left on the page,
  - figure captions are numbered in order and have at least two sentences,
  - every image, CSV, JSON and Python file it links to downloads and opens.

Needs Google Chrome plus the pandas and Pillow packages.
"""

from __future__ import annotations

import http.server
import io
import json
import os
import re
import subprocess
import sys
import threading
import urllib.parse
import urllib.request
from html.parser import HTMLParser
from pathlib import Path

import pandas as pd
from PIL import Image

Image.MAX_IMAGE_PIXELS = None  # the full decision-tree image is deliberately large

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / "dist"
BASE = "/ml-project/"
PORT = 4318
TABS = ["Introduction", "DataPrep_EDA", "Clustering", "PCA", "NaiveBayes", "DecTrees",
        "Regression", "AdaBoost", "GradientBoosting", "XGBoost", "Conclusions", "About Me"]
BAD_TEXT = ["could not be loaded", "Loading ", "undefined", "NaN", "[object", "Infinity"]
CHROME_PATHS = [
    r"C:\Program Files\Google\Chrome\Application\chrome.exe",
    r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/usr/bin/google-chrome",
]


def exact_case_exists(root: Path, relative: str) -> bool:
    current = root
    for part in [p for p in relative.split("/") if p]:
        if not current.is_dir() or part not in os.listdir(current):
            return False
        current = current / part
    return True


class PagesHandler(http.server.SimpleHTTPRequestHandler):
    def translate_path(self, path):
        path = urllib.parse.unquote(urllib.parse.urlsplit(path).path)
        relative = path[len(BASE):] if path.startswith(BASE) else "__missing__"
        relative = relative or "index.html"
        if not exact_case_exists(DIST, relative):
            return str(DIST / "__missing__")
        return str(DIST.joinpath(*relative.split("/")))

    def log_message(self, *args):
        pass


class Collector(HTMLParser):
    def __init__(self):
        super().__init__()
        self.images, self.links, self.captions, self.text = [], [], [], []
        self._in_caption = False

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == "img":
            self.images.append(attrs.get("src", ""))
        if tag == "a" and attrs.get("href"):
            self.links.append(attrs["href"])
        if tag == "figcaption":
            self._in_caption = True
            self.captions.append("")

    def handle_endtag(self, tag):
        if tag == "figcaption":
            self._in_caption = False

    def handle_data(self, data):
        self.text.append(data)
        if self._in_caption:
            self.captions[-1] += data


def main() -> int:
    site = sys.argv[1] if len(sys.argv) > 1 else f"http://127.0.0.1:{PORT}{BASE}"
    if not site.endswith("/"):
        site += "/"
    chrome = next((p for p in CHROME_PATHS if os.path.exists(p)), None)
    if chrome is None:
        print("Google Chrome was not found; edit CHROME_PATHS in this script.")
        return 2
    if len(sys.argv) == 1:
        if not (DIST / "index.html").exists():
            print("dist/ is missing: run `npm run build` first.")
            return 2
        server = http.server.ThreadingHTTPServer(("127.0.0.1", PORT), PagesHandler)
        threading.Thread(target=server.serve_forever, daemon=True).start()
    print(f"Checking {site}\n")

    checked, problems, external = {}, [], set()

    def check_url(url, where):
        if url in checked:
            return
        try:
            with urllib.request.urlopen(url, timeout=90) as reply:
                body = reply.read()
        except Exception as error:  # noqa: BLE001
            checked[url] = "FAILED"
            problems.append(f"{where}: {url} -> {error}")
            return
        note = f"{len(body):,} bytes"
        path = urllib.parse.urlsplit(url).path.lower()
        try:
            if not body:
                raise ValueError("file is empty")
            if path.endswith((".png", ".jpg", ".jpeg")):
                Image.open(io.BytesIO(body)).verify()
            elif path.endswith(".csv"):
                frame = pd.read_csv(io.BytesIO(body), low_memory=False)
                note += f", {frame.shape[0]:,} rows x {frame.shape[1]} columns, " \
                        f"{int(frame.isna().sum().sum()):,} empty cells"
            elif path.endswith(".json"):
                json.loads(body)
            elif path.endswith(".py"):
                compile(body.decode("utf-8"), path, "exec")
        except Exception as error:  # noqa: BLE001
            problems.append(f"{where}: {url} could not be opened: {error}")
        checked[url] = note

    for tab in TABS:
        html = subprocess.run(
            [chrome, "--headless=new", "--disable-gpu", "--virtual-time-budget=12000",
             "--dump-dom", site + "#" + urllib.parse.quote(tab)],
            capture_output=True, text=True, encoding="utf-8", timeout=180).stdout
        page = Collector()
        page.feed(html)
        text = " ".join(page.text)
        active = re.search(r'class="tab-button active"[^>]*>([^<]+)<', html)
        if not active or active.group(1).strip() != tab:
            problems.append(f"{tab}: tab did not open (active tab: {active.group(1) if active else None})")
        for marker in BAD_TEXT:
            for match in re.finditer(re.escape(marker), text):
                context = text[max(0, match.start() - 60): match.end() + 40].replace("\n", " ")
                problems.append(f"{tab}: suspicious text {marker!r}: ...{context}...")
        numbers = [int(m.group(1)) for c in page.captions
                   for m in [re.match(r"\s*Figure (\d+):", c)] if m]
        if numbers and numbers != list(range(1, len(numbers) + 1)):
            problems.append(f"{tab}: figure numbers out of order {numbers}")
        for caption in page.captions:
            if len(re.findall(r"[.!?](?=\s|$)", caption.strip())) < 2:
                problems.append(f"{tab}: caption with fewer than two sentences: {caption[:70]}")
        for src in page.images:
            check_url(urllib.parse.urljoin(site, src), tab)
        for href in page.links:
            if href.startswith("#"):
                continue
            absolute = urllib.parse.urljoin(site, href)
            if absolute.startswith(site):
                check_url(absolute, tab)
            else:
                external.add(absolute)
        print(f"  {tab:<18} {len(page.images):>2} images  {len(page.captions):>2} captions  "
              f"{len(page.links):>2} links", flush=True)

    print(f"\nFiles opened: {len(checked)}")
    for url, note in sorted(checked.items()):
        if url.lower().endswith(".csv"):
            print(f"  {url.replace(site, ''):<46} {note}")
    print(f"\nExternal links (not opened by this script): {len(external)}")
    for url in sorted(external):
        print(f"  {url}")
    print(f"\nPROBLEMS: {len(problems)}")
    for problem in problems:
        print(f"  - {problem}")
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main())
