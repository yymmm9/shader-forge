import argparse
import json
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent
CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"


def capture(html_path: Path, out_dir: Path, times: list[float], prefix: str) -> list[dict]:
    out_dir.mkdir(parents=True, exist_ok=True)
    results = []
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(
            headless=True,
            executable_path=CHROME,
            args=["--use-angle=swiftshader"],
        )
        page = browser.new_page(viewport={"width": 360, "height": 620})
        console_errors = []
        page.on(
            "console",
            lambda message: console_errors.append(message.text)
            if message.type == "error"
            else None,
        )
        for t in times:
            page.goto(f"{html_path.resolve().as_uri()}?t={t}")
            page.wait_for_function(
                "window.__shaderReady === true || document.body.dataset.shaderError",
                timeout=10000,
            )
            shader_error = page.evaluate("document.body.dataset.shaderError || null")
            ready = page.evaluate("window.__shaderReady === true")
            label = str(t).replace(".", "p")
            out = out_dir / f"{prefix}-t{label}.png"
            page.locator("#c").screenshot(path=str(out))
            results.append(
                {
                    "time": t,
                    "path": str(out),
                    "bytes": out.stat().st_size,
                    "ready": ready,
                    "shaderError": shader_error,
                }
            )
        browser.close()
    if console_errors:
        results.append({"consoleErrors": console_errors[:8]})
    return results


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--html", default=str(ROOT / "ink-preview.html"))
    parser.add_argument("--out", default=str(ROOT / "v2"))
    parser.add_argument("--prefix", default="v2")
    parser.add_argument("--times", default="0,4,8,12,15.9")
    args = parser.parse_args()
    times = [float(part) for part in args.times.split(",") if part]
    results = capture(Path(args.html), Path(args.out), times, args.prefix)
    print(json.dumps(results, indent=2))


if __name__ == "__main__":
    main()
