"""Adapt the MIT-licensed independent calculator to local JSON over stdin/stdout."""
import json
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent / 'numerologist'))
from ziwei_cli import build_output  # noqa: E402

if __name__ == '__main__':
    try:
        result = build_output(json.load(sys.stdin))
        print(json.dumps(result, ensure_ascii=False))
    except Exception as exc:
        print(json.dumps({'error': str(exc)}, ensure_ascii=False))
        raise SystemExit(1)
