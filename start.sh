#!/usr/bin/env bash
# Starts Prepify with Python. The first run installs what it needs into .venv, in this folder only.
cd "$(dirname "$0")" || exit 1

PY=
for p in python3 python; do
  if "$p" -c 'import sys; sys.exit(sys.version_info < (3, 10))' >/dev/null 2>&1; then PY=$p; break; fi
done
if [ -z "$PY" ]; then
  echo "Prepify needs Python 3.10 or newer. Get it from https://www.python.org/downloads/ and run this again."
  exit 1
fi

if ! .venv/bin/python -m pip --version >/dev/null 2>&1; then
  echo "Setting up Prepify. This happens only once and can take a few minutes..."
  if ! "$PY" -m venv --clear .venv; then
    echo "Setup didn't finish. On Ubuntu or Debian, run: sudo apt install python3-venv"
    exit 1
  fi
fi
if ! cmp -s requirements.txt .venv/installed.txt; then
  echo "Installing what Prepify needs..."
  if ! .venv/bin/python -m pip install --quiet --disable-pip-version-check -r requirements.txt; then
    echo "Setup didn't finish. Check your internet connection, then run this again."
    exit 1
  fi
  cp requirements.txt .venv/installed.txt
fi
exec .venv/bin/python src/app.py
