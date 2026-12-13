#!/usr/bin/env python3
"""Freight Class Lab — LTL landed cost page, end to end.

  * density → class on the 13-band scale, and the badge says which band
  * linehaul + fuel surcharge + accessorials are all in the freight total
  * MPF is 0.3464% with the FY2027 floor, flat $2.77 on an informal entry
  * the CSV downloads with the landed cost per unit
  * a ?class= / #cube= link from the Tariff Desk fills the page

    LD_LIBRARY_PATH=/workspace/tmp/libs/usr/lib/x86_64-linux-gnu python3 tests/e2e_landed.py
"""
import functools
import http.server
import json
import socketserver
import sys
import threading
from pathlib import Path

from playwright.sync_api import sync_playwright

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
OUT = HERE / "out"
OUT.mkdir(parents=True, exist_ok=True)
EXE = "/workspace/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome"

checks = []


def check(name, ok, detail=""):
    checks.append({"name": name, "pass": bool(ok), "detail": str(detail)})
    print(("PASS " if ok else "FAIL ") + name + ("" if ok else "  → " + str(detail)))


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def serve():
    socketserver.ThreadingTCPServer.allow_reuse_address = True
    handler = functools.partial(Quiet, directory=str(ROOT))
    httpd = socketserver.ThreadingTCPServer(("127.0.0.1", 0), handler)
    httpd.daemon_threads = True
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd


def main():
    httpd = serve()
    base = "http://127.0.0.1:%d" % httpd.server_address[1]
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=EXE, args=["--no-sandbox"])
        page = browser.new_page(viewport={"width": 1400, "height": 1000}, accept_downloads=True)
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)

        page.goto(base + "/landed-cost/", wait_until="load")
        page.wait_for_function("document.documentElement.dataset.landedReady === '1'", timeout=15000)

        # example: 2400 lb / 180 ft³ = 13.33 pcf → Class 85
        check("the density class is 85 at 13.33 pcf", page.inner_text("#cls").strip() == "85", page.inner_text("#cls"))
        check("the band wording is shown", "12 but less than 15" in page.inner_text("#band"), page.inner_text("#band"))

        r = page.evaluate("() => window.LC.compute()")
        check("freight includes the fuel surcharge and accessorials",
              abs(r["freightTotal"] - (980 + 980 * 0.32 + 150)) < 0.01, r["freightTotal"])
        check("MPF is at the FY2027 floor for $2,760 of goods", abs(r["mpf"]["amount"] - 34.58) < 0.01, r["mpf"])
        check("duty is 31.5% of the goods value", abs(r["duty"] - 2760 * 0.315) < 0.01, r["duty"])
        check("landed cost is the sum of every line",
              abs(r["landed"] - (r["value"] + r["duty"] + r["mpf"]["amount"] + r["freightTotal"] + r["insurance"] + r["broker"])) < 0.01,
              r["landed"])
        check("per-unit cost divides by the unit count", abs(r["perUnit"] - r["landed"] / 240) < 0.01, r["perUnit"])

        # the class must move with the density
        page.fill("#weight", "4800")
        page.wait_for_timeout(150)
        check("doubling the weight moves the class down to 65", page.inner_text("#cls").strip() == "65", page.inner_text("#cls"))
        page.fill("#weight", "900")
        page.wait_for_timeout(150)
        check("a light pallet lands in a higher class (175)", page.inner_text("#cls").strip() == "175", page.inner_text("#cls"))

        # informal entry
        page.fill("#weight", "2400")
        page.fill("#units", "50")
        page.fill("#unit-cost", "20")
        page.wait_for_timeout(200)
        r = page.evaluate("() => window.LC.compute()")
        check("a $1,000 entry is informal at a flat $2.77", r["entry"] == "informal" and abs(r["mpf"]["amount"] - 2.77) < 0.01, r["mpf"])

        # CSV
        page.eval_on_selector("#csv-btn", "e => e.click()")
        with page.expect_download() as info:
            page.eval_on_selector("#csv-btn", "e => e.click()")
        path = OUT / "ltl-landed.csv"
        info.value.save_as(str(path))
        text = path.read_text("utf-8")
        check("the CSV carries the landed cost per unit", "landed_per_unit_usd" in text and "freight_class" in text, text[:120])
        check("the CSV names the CBP fee year", "FY2027" in text, text[-80:])

        # deep link from the Tariff Desk
        page.goto(base + "/landed-cost/?cube=100&weight=2000&freight=700&units=100&cost=12", wait_until="load")
        page.wait_for_function("document.documentElement.dataset.landedReady === '1'")
        check("a link fills the cube and weight", page.input_value("#cube") == "100" and page.input_value("#weight") == "2000",
              (page.input_value("#cube"), page.input_value("#weight")))
        check("the linked shipment gets its class", page.inner_text("#cls").strip() == "70", page.inner_text("#cls"))
        page.goto(base + "/landed-cost/#f=12&u=100&c=20", wait_until="load")
        page.wait_for_function("document.documentElement.dataset.landedReady === '1'")
        check("the Tariff Desk short keys fill the same fields",
              page.input_value("#freight") == "12" and page.input_value("#units") == "100" and page.input_value("#unit-cost") == "20",
              (page.input_value("#freight"), page.input_value("#units"), page.input_value("#unit-cost")))

        check("no JavaScript errors", not errors, errors[:3])
        browser.close()
    httpd.shutdown()

    failed = [c for c in checks if not c["pass"]]
    (OUT / "landed-results.json").write_text(json.dumps({"checks": checks}, indent=2), "utf-8")
    print("\n%d checks, %d failed" % (len(checks), len(failed)))
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
