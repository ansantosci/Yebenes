#!/usr/bin/env python3
"""Summarize observational static-analysis reports without changing release gates."""
import argparse
import json
from collections import Counter
from pathlib import Path


def classify(exit_code, report_exists, readable=True, findings=0, fatal=False):
    """Informative status; never converts analyzer failures into PASS."""
    if exit_code in ('', 'not-run', None):
        return 'NOT RUN'
    if not report_exists:
        return 'ERROR (missing report)'
    if not readable or fatal:
        return 'ERROR (invalid report or fatal diagnostics)'
    if exit_code == '0':
        return 'FINDINGS' if findings else 'PASS'
    if exit_code == '1' and findings:
        return 'FINDINGS (exit 1)'
    return f'ERROR (exit {exit_code})'


def json_report(path):
    if not path.exists():
        return False, False, [], True
    try:
        data = json.loads(path.read_text(encoding='utf-8'))
        if not isinstance(data, list) or not all(isinstance(item, dict) and isinstance(item.get('messages'), list) for item in data):
            raise ValueError('invalid ESLint JSON shape')
        fatal = any(item.get('fatalErrorCount', 0) or any(m.get('fatal') for m in item['messages']) for item in data)
        return True, True, data, bool(fatal)
    except (ValueError, OSError, TypeError):
        return True, False, [], True


def main():
    parser = argparse.ArgumentParser()
    for key in ('install', 'eslint', 'cognitive', 'actionlint', 'shellcheck'):
        parser.add_argument('--' + key, default='not-run')
    args = parser.parse_args()
    print('# QUAL-01C — Informative code quality')
    print('This run is observational and does not authorize or block promotion.\n')
    print(f'Analyzer installation: **{args.install}**')
    print('| Tool | Exit code | Status | Findings / diagnostics |')
    print('|---|---|---|---|')
    for tool, filename, rule in (
        ('ESLint', 'eslint-report.json', None),
        ('Cognitive complexity (optional)', 'cognitive-report.json', 'sonarjs/cognitive-complexity'),
    ):
        code = args.eslint if tool == 'ESLint' else args.cognitive
        exists, readable, data, fatal = json_report(Path(filename))
        messages = [m for f in data for m in f['messages']]
        findings = sum(m.get('ruleId') == rule for m in messages) if rule else len(messages)
        status = classify(code, exists, readable, len(messages), fatal)
        info = f'{findings} findings' if readable else ('Unreadable report' if exists else 'No report generated')
        print(f'| {tool} | {code or "not-run"} | **{status}** | {info} |')
        if tool == 'ESLint':
            cyclomatic = sum(m.get('ruleId') == 'complexity' for m in messages)
            print_cyclomatic = f'Cyclomatic baseline: **{cyclomatic}** (threshold 15).' if readable else 'Cyclomatic baseline unavailable: missing/invalid ESLint report.'
    for tool in ('actionlint', 'shellcheck'):
        path = Path(f'{tool}-report.txt')
        exists = path.exists()
        lines = [line for line in path.read_text(encoding='utf-8', errors='replace').splitlines() if line.strip()] if exists else []
        code = getattr(args, tool)
        # Text output is diagnostic evidence, not proof that the tool completed successfully.
        status = classify(code, exists, True, len(lines))
        print(f'| {tool} | {code or "not-run"} | **{status}** | {len(lines)} nonempty report lines |')
    print('\n' + print_cyclomatic)
    version_file = Path('analyzer-versions.txt')
    if version_file.exists():
        print('\nAnalyzer versions:')
        print('```')
        print(version_file.read_text(encoding='utf-8', errors='replace').strip())
        print('```')
    print('\nDownload the `qual-01-reports` artifact for details. Status is informative; analyzer failures are not PASS.')


if __name__ == '__main__':
    main()
