"""Loading the PDF library: only the expected file is accepted, and a failure is reported. Run: python -m pytest tests"""
import json
import os
import shutil
import subprocess

import pytest

PDF_JS = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'src', 'static', 'pdf.js')
RUN = """
const code = require('fs').readFileSync(process.argv[1], 'utf8');
let tag;
const window = {}, document = { createElement: () => (tag = {}), head: { appendChild() {} } };
const load = new Function('window', 'document', code + '; return loadJsPdf;')(window, document);
(async () => {
  const failed = load().catch(e => e.message);
  tag.onerror();
  const message = await failed;
  const again = load();                       // a second click starts over
  window.jspdf = { jsPDF: 'library' };
  tag.onload();
  console.log(JSON.stringify({ tag, message, again: await again }));
})();
"""


@pytest.mark.skipif(not shutil.which('node'), reason='node is not installed')
def test_the_pdf_library_is_checked_and_failure_is_said():
    r = subprocess.run(['node', '-e', RUN, PDF_JS], capture_output=True, text=True, encoding='utf-8', timeout=60)
    assert r.returncode == 0, r.stderr
    out = json.loads(r.stdout)
    assert '/2.5.1/' in out['tag']['src'] and out['tag']['integrity'].startswith('sha512-')
    assert out['tag']['crossOrigin'] == 'anonymous'
    assert 'could not be loaded' in out['message'] and out['again'] == 'library'
