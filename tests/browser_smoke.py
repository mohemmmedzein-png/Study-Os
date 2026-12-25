"""End-to-end Chromium tests of both the local server and standalone demo."""
from pathlib import Path
import os
import socket
import subprocess
import sys
import tempfile
import time
import urllib.request
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent


def wait_server(url, proc):
    for _ in range(100):
        if proc.poll() is not None:
            raise RuntimeError("StudyOS server stopped")
        try:
            with urllib.request.urlopen(url + "/api/status", timeout=1) as response:
                if response.status == 200:
                    return
        except OSError:
            time.sleep(.1)
    raise RuntimeError("Server did not start")


def study_workflow(page, base, demo=False):
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(base)
    page.get_by_role("heading", name="Overview").wait_for()
    if not demo:
        page.get_by_role("button", name="Try sample workspace").click()
        page.get_by_role("heading", name="Learning science • sample").wait_for()
    else:
        page.locator("#main .subject-card").first.click()
        page.get_by_role("heading", name="Learning science • sample").wait_for()
    page.get_by_role("button", name="Notebook", exact=True).click()
    page.once("dialog", lambda d: d.accept())
    page.get_by_role("button", name="Master notes", exact=True).click()
    page.wait_for_function("document.querySelector('#notes').value.includes('Master notes')")
    page.get_by_role("button", name="Save notes").click()
    page.get_by_text("Notebook saved.", exact=True).wait_for()
    page.get_by_role("button", name="Tutor", exact=True).click()
    page.get_by_label("Ask about this subject").fill("active recall")
    page.get_by_role("button", name="Find answer").click()
    page.get_by_role("heading", name="Retrieved evidence").wait_for()
    page.get_by_role("button", name="Flashcards", exact=True).click()
    page.get_by_role("button", name="Generate cloze").click()
    page.get_by_text("new cloze cards created.", exact=False).wait_for()
    page.get_by_role("button", name="Review", exact=True).click()
    page.get_by_role("button", name="Reveal answer").click()
    page.get_by_role("button", name="Good Normal interval").click()
    page.get_by_text("Review saved.", exact=True).wait_for()
    page.get_by_role("button", name="Overview", exact=False).click()
    page.get_by_role("heading", name="Overview").wait_for()
    page.locator("#toast").wait_for(state="hidden", timeout=7000)
    target=ROOT/"artifacts"
    target.mkdir(exist_ok=True)
    page.screenshot(path=str(target/("demo.png" if demo else "dashboard.png")))
    page.set_viewport_size({"width":390,"height":844})
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), "Mobile horizontal overflow"
    page.get_by_role("button", name="Toggle navigation").click()
    page.get_by_role("button", name="Knowledge library").click()
    page.get_by_role("heading", name="Your subjects").wait_for()
    assert not errors, errors


def main():
    with tempfile.TemporaryDirectory() as tmp, socket.socket() as s:
        s.bind(("127.0.0.1", 0)); port=s.getsockname()[1]
        s.close()
        base=f"http://127.0.0.1:{port}"
        env={**os.environ,"STUDYOS_DB":str(Path(tmp)/"browser.db"),"STUDYOS_AI_URL":"","STUDYOS_AI_MODEL":""}
        proc=subprocess.Popen([sys.executable,"-m","uvicorn","studyos:app","--host","127.0.0.1","--port",str(port)],cwd=ROOT,env=env)
        try:
            wait_server(base,proc)
            with sync_playwright() as p:
                browser=p.chromium.launch(headless=True)
                page=browser.new_page(viewport={"width":1440,"height":1000},device_scale_factor=1)
                study_workflow(page,base)
                page.close()
                page=browser.new_page(viewport={"width":1440,"height":1000},device_scale_factor=1)
                study_workflow(page,(ROOT/"docs/index.html").resolve().as_uri(),demo=True)
                browser.close()
        finally:
            proc.terminate()
            proc.wait(timeout=15)
    print("Local app and standalone demo browser workflows passed.")

if __name__=="__main__":
    main()
