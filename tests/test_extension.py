"""The extension's real scripts, run in node against stand-ins for Chrome and the sites (extension_harness.js).
Run: python -m pytest tests"""
import os
import re
import shutil
import subprocess

import pytest

HARNESS = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'extension_harness.js')
CASES = re.findall(r"^  async '([^']+)'\(\)", open(HARNESS, encoding='utf-8').read(), re.M)


@pytest.mark.skipif(not shutil.which('node'), reason='node is not installed')
@pytest.mark.parametrize('case', CASES)
def test_extension(case):
    r = subprocess.run(['node', HARNESS, case], capture_output=True, text=True, encoding='utf-8', timeout=60)
    assert r.returncode == 0, r.stderr
