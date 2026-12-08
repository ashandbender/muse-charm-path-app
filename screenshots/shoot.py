import os
from playwright.sync_api import sync_playwright

OUT = "/home/hatch/workspace/muse-charm-path-app/screenshots"
os.makedirs(OUT, exist_ok=True)

# Board v10 locates on every open, so grant geolocation at Grove Street
# (40.7195, -74.0430) or the board would fall back with its banner instead
# of landing on a station. The fallback path (permission denied) is
# exercised separately, not in these screenshots.
GEO = {"latitude": 40.7195, "longitude": -74.0430}

with sync_playwright() as p:
    b = p.chromium.launch()
    # Desktop
    pg = b.new_page(viewport={"width": 1280, "height": 800},
                    geolocation=GEO, permissions=["geolocation"])
    pg.goto("http://localhost:3000/", wait_until="networkidle")
    pg.wait_for_timeout(2500)
    pg.screenshot(path=f"{OUT}/board-desktop.png")
    pg.close()
    # Charm 480x480
    pg = b.new_page(viewport={"width": 480, "height": 480},
                    geolocation=GEO, permissions=["geolocation"])
    pg.goto("http://localhost:3000/", wait_until="networkidle")
    pg.wait_for_timeout(2500)
    pg.screenshot(path=f"{OUT}/board-charm.png")
    # Station picker open on the Charm size
    try:
        pg.click("text=Change station", timeout=5000)
        pg.wait_for_timeout(800)
        pg.screenshot(path=f"{OUT}/board-charm-picker.png")
    except Exception as e:
        print("picker shot skipped:", e)
    pg.close()
    b.close()
print("done:", sorted(os.listdir(OUT)))
