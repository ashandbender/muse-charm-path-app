import os
from playwright.sync_api import sync_playwright

OUT = "/home/hatch/workspace/muse-charm-path-app/screenshots"
os.makedirs(OUT, exist_ok=True)

with sync_playwright() as p:
    b = p.chromium.launch()
    # Desktop
    pg = b.new_page(viewport={"width": 1280, "height": 800})
    pg.goto("http://localhost:3000/", wait_until="networkidle")
    pg.wait_for_timeout(2500)
    pg.screenshot(path=f"{OUT}/board-desktop.png")
    pg.close()
    # Charm 480x480
    pg = b.new_page(viewport={"width": 480, "height": 480})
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
