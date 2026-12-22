#!/usr/bin/env python3
"""QUAL-03A read-only GitHub evidence lookup; never authorizes promotions."""
import argparse
import io
import json
import os
from pathlib import Path
import subprocess
import sys
import urllib.error
import urllib.parse
import urllib.request
import zipfile

API = 'https://api.github.com'
ROOT = Path(__file__).resolve().parents[2]
EVIDENCE_FILE = (ROOT / 'qual-03-evidence.json').resolve()


def checked_output(raw):
    """Allow writing only the expected evidence file at repository root."""
    candidate = Path(raw)
    if not candidate.is_absolute():
        candidate = ROOT / candidate
    if candidate.resolve() != EVIDENCE_FILE:
        raise ValueError('Unexpected evidence output path')
    return EVIDENCE_FILE


class EvidenceRequestError(Exception):
    def __init__(self, stage, status):
        self.stage = stage
        self.status = status
        super().__init__(f'GitHub evidence request failed at {stage}: HTTP {status}')


class NoRedirect(urllib.request.HTTPRedirectHandler):
    """Prevent automatic forwarding of API credentials to artifact storage."""

    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def request(url, token, stage):
    """Read GitHub API data, following artifact redirects without credentials."""
    parsed = urllib.parse.urlsplit(url)
    if parsed.scheme != 'https' or parsed.hostname != 'api.github.com':
        raise ValueError('Authenticated GitHub request must target api.github.com over HTTPS')
    req = urllib.request.Request(url, headers={
        'Authorization': 'Bearer ' + token,
        'Accept': 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        'User-Agent': 'yebenes-qual03a',
    })
    opener = urllib.request.build_opener(NoRedirect)
    try:
        with opener.open(req, timeout=20) as response:
            return response.read()
    except urllib.error.HTTPError as exc:
        if stage == 'download_report_artifact' and exc.code in (301, 302, 303, 307, 308):
            location = exc.headers.get('Location', '')
            redirect = urllib.parse.urljoin(url, location)
            target = urllib.parse.urlsplit(redirect)
            if not location or target.scheme != 'https' or not target.hostname or target.username or target.password:
                raise ValueError('Invalid HTTPS artifact redirect') from None
            # Never send GitHub credentials, cookies or signed URLs to logs.
            clean_req = urllib.request.Request(redirect, headers={'User-Agent': 'yebenes-qual03a'})
            try:
                with urllib.request.urlopen(clean_req, timeout=30) as response:
                    return response.read()
            except urllib.error.HTTPError as redirected_error:
                raise EvidenceRequestError(stage, redirected_error.code) from None
        raise EvidenceRequestError(stage, exc.code) from None


def git(*args):
    return subprocess.check_output(['git', *args], text=True).strip()


def quality_run_sources():
    """Legacy standalone and unified caller; reusable job artifacts belong to caller."""
    return ('develop-frontend-preview.yml', 'code-quality.yml')


def quality_run_candidates(payload):
    return [run for run in payload.get('workflow_runs', [])
            if run.get('status') == 'completed' and run.get('conclusion') == 'success'
            and run.get('head_sha')]


def evaluate(mode, repository, token):
    source = 'test' if mode == 'TEST_TO_DEMO' else 'develop'
    ref = 'origin/' + source
    tree = git('rev-parse', ref + '^{tree}')
    if not repository or not token:
        return {'status': 'ERROR', 'source': source, 'tree_sha': tree, 'reason': 'Missing GitHub API configuration'}
    base = f'{API}/repos/{repository}'
    # A successful caller run is insufficient: require its quality artifact and
    # exact Git tree match. Legacy standalone runs remain valid historical evidence.
    for workflow in quality_run_sources():
        for page in range(1, 4):
            url = base + '/actions/workflows/' + workflow + '/runs?' + urllib.parse.urlencode({
                'branch': 'develop', 'event': 'push', 'per_page': 100, 'page': page})
            runs = quality_run_candidates(json.loads(request(url, token, 'list_quality_runs')))
            if not runs:
                break
            for run in runs:
                commit = run['head_sha']
                commit_data = json.loads(request(base + '/git/commits/' + commit, token, 'read_commit_tree'))
                if commit_data.get('tree', {}).get('sha') != tree:
                    continue
                artifacts = json.loads(request(base + f"/actions/runs/{run['id']}/artifacts?per_page=100", token, 'list_run_artifacts')).get('artifacts', [])
                match = next((a for a in artifacts if a.get('name') == 'qual-01-reports' and not a.get('expired')), None)
                if not match:
                    continue
                data = request(match['archive_download_url'], token, 'download_report_artifact')
                with zipfile.ZipFile(io.BytesIO(data)) as z:
                    names = z.namelist()
                    comparison_name = next((n for n in names if n.endswith('qual-02-comparison.json')), None)
                    eslint_name = next((n for n in names if n.endswith('eslint-report.json')), None)
                    if not comparison_name or not eslint_name:
                        continue
                    comparison = json.loads(z.read(comparison_name))
                    eslint = json.loads(z.read(eslint_name))
                    if not isinstance(eslint, list):
                        raise ValueError('Invalid ESLint report')
                    status = comparison.get('status', 'ERROR')
                    if status not in ('PASS', 'REGRESSION', 'INCONCLUSIVE', 'ERROR'):
                        status = 'ERROR'
                    return {'status': status, 'source': source, 'tree_sha': tree,
                            'run_url': run.get('html_url'),
                            'reason': 'QUAL-02A artifact matched by Git tree; cognitive analysis not certified'}
    return {'status': 'INCONCLUSIVE', 'source': source, 'tree_sha': tree,
            'reason': 'No matching completed quality artifact found in unified or legacy runs'}


def main():
    p = argparse.ArgumentParser()
    p.add_argument('--mode', choices=['DRY_RUN', 'DEVELOP_TO_TEST', 'TEST_TO_DEMO'], required=True)
    p.add_argument('--output', required=True)
    args = p.parse_args()
    try:
        result = evaluate(args.mode, os.getenv('GH_REPOSITORY', ''), os.getenv('GH_TOKEN', ''))
    except (OSError, ValueError, KeyError, urllib.error.URLError, zipfile.BadZipFile, subprocess.CalledProcessError, EvidenceRequestError) as exc:
        result = {'status': 'ERROR', 'reason': str(exc)}
    checked_output(args.output).write_text(json.dumps(result, indent=2) + '\n')
    print('QUAL-03A:', result['status'], result.get('reason', ''))
    return 0  # Observational only.


if __name__ == '__main__':
    sys.exit(main())
