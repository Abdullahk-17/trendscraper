"""
Real-browser helper for sites that block plain HTTP requests (bot checks).
Uses your installed Google Chrome through Playwright as a normal (non-headless) window,
parked off-screen so it doesn't get in the way. Cookies are kept in data/browser-profile
between runs, so the site sees a returning visitor rather than a brand-new one every day.
Set SHOW_BROWSER=1 in .env to see the window (handy for debugging).
"""
from __future__ import annotations

import os
from contextlib import contextmanager
import tempfile
from pathlib import Path

from playwright.sync_api import sync_playwright

PROFILE = Path(__file__).resolve().parent.parent / "data" / "browser-profile"


@contextmanager
def real_browser():
    show = os.getenv("SHOW_BROWSER", "0") == "1"
    args = ["--disable-blink-features=AutomationControlled"]
    if not show:
        args += ["--window-position=-2400,-2400", "--window-size=1366,900"]
    PROFILE.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as p:
        kwargs = dict(headless=False, args=args, locale="en-GB", chromium_sandbox=True,
                      viewport={"width": 1366, "height": 900},
                      ignore_default_args=["--enable-automation"])
        ctx = None
        attempts = [
            (str(PROFILE), {"channel": "chrome"}),                              # your Chrome, shared profile
            (tempfile.mkdtemp(prefix="trend-profile-"), {"channel": "chrome"}),  # profile locked by a crashed run
            (tempfile.mkdtemp(prefix="trend-profile-"), {}),                     # Playwright's bundled Chromium
        ]
        last = None
        for profile, extra in attempts:
            try:
                ctx = p.chromium.launch_persistent_context(profile, **extra, **kwargs)
                break
            except Exception as e:
                last = e
        if ctx is None:
            raise last
        page = ctx.pages[0] if ctx.pages else ctx.new_page()
        try:
            yield page
        finally:
            ctx.close()
