#!/usr/bin/env python3
"""Local, read-only smoke tests for the conservative QUAL-03A consolidation."""
from pathlib import Path
from html.parser import HTMLParser
import json, re

ROOT=Path(__file__).resolve().parents[2]
class Elements(HTMLParser):
    def __init__(self): super().__init__();self.tags=[]
    def handle_starttag(self,tag,attrs): self.tags.append((tag,dict(attrs)))

p=Elements();p.feed((ROOT/'index.html').read_text(encoding='utf-8'))
roles=[d for tag,d in p.tags if tag=='article' and 'quick-filter' in d.get('class','').split()]
assert len(roles)==11, len(roles)
assert all(d.get('role')=='button' and d.get('tabindex')=='0' for d in roles)
for target in ['searchInput','clubCategoryFilter','statusFilter','medicalSearch','medicalFilter','coachSearch','coachCategoryFilter','coachTeamFilter','coachRoleFilter','coachMedicalFilter','coachDelegateFilter','coachLicenseFilter','coachBenchFilter','coachPlayerFilter','coachStatusFilter','returnMessage']:
    found=[d for _,d in p.tags if d.get('id')==target]
    assert len(found)==1 and (found[0].get('aria-label') or found[0].get('aria-labelledby')),target
assert '/ aria-label=' not in (ROOT/'index.html').read_text(encoding='utf-8')
app=(ROOT/'app.js').read_text(encoding='utf-8')
assert "all_keys.sort((a,b)=>a.localeCompare(b))" in app
assert "filter(Boolean).sort((a,b)=>a.localeCompare(b)).join('|')" in app
assert 'setAttribute(\'aria-pressed\'' in app
assert "No se pudo completar el cambio de pagina" in app
css=(ROOT/'styles.css').read_text(encoding='utf-8')
assert r'\n/* V96.4.1' not in css
edge=(ROOT/'supabase/functions/gestionar-acceso/index.ts').read_text(encoding='utf-8')
assert 'function isValidContactEmail(email: string): boolean {' in edge
assert "if (!isValidContactEmail(newEmail)) {" in edge
assert "const parts = email.split('@')" in edge
assert "parts.length !== 2 || parts[0].length === 0" in edge
assert "const dot = domain.indexOf('.', 1)" in edge
assert "dot >= 1 && dot < domain.length - 1" in edge
assert 'newEmail.length > 254' not in edge

for f in ['scripts/release/analyze-promotion.sh','scripts/release/validate-frontend-version.sh']:
    text=(ROOT/f).read_text(encoding='utf-8')
    assert not re.search(r'(?<!\[)\[\s+(?:-n|-z|-e|-f|\"\$)', text), f
v=json.loads((ROOT/'version.json').read_text(encoding='utf-8'))['version']
for f in ['app.js','index.html','sw.js']:
    assert v in (ROOT/f).read_text(encoding='utf-8'),(f,v)
print('PASS QUAL-03A: 11 accesos rapidos, 16 campos nominados, shell, CSS, JS, TS, version')
