"""Notify IndexNow of eligible public Pages changes. No write access to GitHub."""
from concurrent.futures import ThreadPoolExecutor
from datetime import date, datetime, timedelta, timezone
from html.parser import HTMLParser
import json
import os
from pathlib import Path
import re
import urllib.request as http
from urllib.parse import urlsplit
from xml.etree import ElementTree as xml

HOST = "smilemaskl.github.io"
BASE = "https://" + HOST + "/"
MAPS = {BASE + sub + "sitemap.xml" for sub in (
    "", "benefit-hunter/", "emergency-qr/", "PulseGuard/", "pixelbatch/", "ai-trend-factory-showcase/")}
KST = timezone(timedelta(hours=9))
API = "https://api.github.com/repos/SmileMaskL/smilemaskl.github.io/actions/workflows/"


class Direct(http.HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


def read(url, payload=None):
    headers = {"User-Agent": "SmileMaskL-IndexNow/2.0"}
    if payload is not None:
        headers["Content-Type"] = "application/json; charset=utf-8"
    req = http.Request(url, data=payload, headers=headers)
    with http.build_opener(Direct).open(req, timeout=12) as res:
        raw = res.read(2_500_001)
        if len(raw) > 2_500_000 or res.status not in (200, 202):
            raise ValueError("response")
        return res.status, raw, res.headers.get("X-Robots-Tag", "")


def parse(url):
    data = read(url)[1]
    if b"<!DOCTYPE" in data.upper() or b"<!ENTITY" in data.upper():
        raise ValueError("invalid XML")
    return xml.fromstring(data)


def safe(v):
    p = urlsplit(v)
    return (v.startswith(BASE) and p.netloc == HOST and not p.query and not p.fragment
            and bool(re.fullmatch(r"/[A-Za-z0-9._/-]*", p.path)) and ".." not in p.path
            and not re.search(r"/(?:log|threads-callback|private|admin|login|register|api)(/|$)", p.path, re.I))


def discover():
    index = parse(BASE+"sitemap-index.xml")
    maps = [node.text for node in index.findall("{*}sitemap/{*}loc")]
    if len(maps) != len(MAPS) or set(maps) != MAPS:
        raise ValueError("unexpected sitemap set")
    values = {}
    with ThreadPoolExecutor(4) as pool:
        for source, root in zip(maps, pool.map(parse, maps)):
            nodes = root.findall("{*}url")
            if not nodes:
                raise ValueError("empty map")
            for n in nodes:
                address = n.findtext("{*}loc", "")
                if (not safe(address) or address in values
                        or not address.startswith(source.removesuffix("sitemap.xml"))):
                    raise ValueError("invalid entry")
                values[address] = date.fromisoformat(n.findtext("{*}lastmod", "")[:10])
    return values


class Check(HTMLParser):
    def __init__(self):
        super().__init__()
        self.canonical = []
        self.robots = []

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == "link" and a.get("rel") == "canonical":
            self.canonical.append(a.get("href"))
        if tag == "meta" and a.get("name", "").lower() in ("robots", "googlebot", "bingbot", "yeti"):
            self.robots.append(a.get("content", ""))


def public(v):
    if not safe(v):
        return False
    code, data, x = read(v)
    chk = Check()
    chk.feed(data.decode("utf-8-sig"))
    return (code == 200 and chk.canonical == [v] and
            not re.search(r"\b(?:none|noindex)\b", " ".join(chk.robots+[x]), re.I))


def send(urls):
    if not urls:
        print("NO_CHANGES")
        return
    if len(urls) > 150 or len(set(urls)) != len(urls) or not all(map(safe, urls)):
        raise ValueError("bad list")
    keys = [p for p in Path(".").glob("*.txt") if re.fullmatch("[a-f0-9]{32}", p.stem)]
    if len(keys) != 1 or keys[0].read_text("utf8").strip() != keys[0].stem:
        raise ValueError("key file")
    loc = BASE+keys[0].name
    if read(loc)[1].decode("utf-8-sig").strip() != keys[0].stem:
        raise ValueError("domain verification")
    with ThreadPoolExecutor(5) as pool:
        if not all(pool.map(public, urls)):
            raise ValueError("check canonical or visibility")
    body = dict(host=HOST, key=keys[0].stem, keyLocation=loc, urlList=urls)
    code = read("https://api.indexnow.org/indexnow", json.dumps(body).encode())[0]
    print("INDEXNOW", code, "ACCEPTED" if code == 200 else "VALIDATION_PENDING", len(urls))
    return code


def after_previous():
    # lastmod is day-precision. Process a full KST day after it closes and
    # catch up if a schedule was skipped. Exclude the current run.
    url = API + "ping-search-engines.yml/runs?event=schedule&status=success&per_page=5"
    rows = json.loads(read(url)[1])["workflow_runs"]
    days = [datetime.fromisoformat(r["run_started_at"].replace("Z", "+00:00")).astimezone(KST).date()
            for r in rows if r["head_branch"] == "main" and r["conclusion"] == "success"
            and r["event"] == "schedule" and str(r["id"]) != os.environ.get("GITHUB_RUN_ID")]
    # Initial catch-up was accepted on 2026-12-28. Do not replay its entries.
    return max(days + [date(2026, 12, 29)])


def check_inventory(values):
    paths = read(BASE+"sitemap-pages.txt")[1].decode("utf-8-sig").splitlines()
    if len(paths) != len(values) or set(paths) != set(values):
        raise ValueError("text and XML sitemap URLs differ")
    robots = read(BASE+"robots.txt")[1].decode("utf-8-sig")
    advertised = set(re.findall(r"(?im)^sitemap:[ \t]*(\S+)", robots))
    if not {BASE+"sitemap-pages.txt", BASE+"sitemap-index.xml", *MAPS} <= advertised:
        raise ValueError("sitemap missing from robots")
    def check_one(address):
        try:
            return public(address)
        except (OSError, ValueError):
            return False
    with ThreadPoolExecutor(4) as pool:
        failures = [v for v, ok in zip(values, pool.map(check_one, values)) if not ok]
    for url in failures:
        print("CHECK_VISIBILITY_OR_CANONICAL", url)
    if failures:
        raise ValueError("visibility")
    print("INVENTORY_VERIFIED", len(values))


def main():
    values = discover()
    print("SITEMAPS", len(MAPS), "PUBLIC_PATHS", len(values))
    check_inventory(values)
    if (os.environ.get("GITHUB_EVENT_NAME") != "schedule"
            or os.environ.get("GITHUB_REPOSITORY") != "SmileMaskL/smilemaskl.github.io"
            or os.environ.get("GITHUB_REF") != "refs/heads/main"):
        print("PREVIEW_ONLY")
        return
    today = datetime.now(KST).date()
    since = after_previous()
    send(sorted(v for v, stamp in values.items() if since <= stamp < today))


if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        print("INDEXNOW_CHECK_FAILED", type(exc).__name__, getattr(exc, "code", ""))
        raise SystemExit(1)
