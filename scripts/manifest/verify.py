#!/usr/bin/env python3
"""Independent check of CURRICULUM_MANIFEST.json against the PDF. Shares no parsing code with extract.py:
it uses poppler's pdftotext (a different engine) and compares marker counts and word multisets per page.
Usage: python3 -I scripts/manifest/verify.py <objectives.pdf> <manifest.json>"""
import json, re, subprocess, sys, collections
pdf, man = sys.argv[1:3]
m = json.load(open(man)); bad = 0
def text(p): return subprocess.run(['pdftotext', '-raw', '-f', str(p), '-l', str(p), pdf, '-'], capture_output=True, text=True).stdout
def walk(ns):
    for n in ns: yield n; yield from walk(n['children'])
norm = lambda s: collections.Counter(re.sub(r'[^A-Za-z0-9]', '', s).lower())       # letters only: immune to wraps
objs = [o for d in m['domains'] for o in d['objectives']]
assert [d['weightPercent'] for d in m['domains']] == [12, 22, 18, 28, 20] and len(objs) == 28
for pg in range(4, 17):
    t = text(pg); lines = t.splitlines()
    here = [o for o in objs if o['pdfPage'] == pg]; topics = [n for o in here for n in walk(o['topics'])]
    pdf_marks = {'•': sum(l.startswith('•') for l in lines), '-': sum(bool(re.match(r'- ', l)) for l in lines),
                 'o': sum(bool(re.match(r'\s*o(\s|$)', l)) for l in lines), '°': sum(bool(re.match(r'\s*°', l)) for l in lines)}
    man_marks = {k: sum(n['markerDepth'] == d for n in topics) for k, d in {'•': 1, '-': 2, 'o': 3, '°': 4}.items()}
    dom = ' '.join(d['id'] + d['title'] for d in m['domains'] if any(o['domain'] == d['id'] for o in here))
    body = '\n'.join(re.sub(r'^\s*(o|°)(\s|$)', '', l) for l in lines if not re.search(r'Copyright ©|Exam Objectives Version', l))
    a, b = norm(body), norm(dom + ''.join(o['id'] + o['title'] for o in here) + ''.join(n['officialText'] for n in topics))
    ok = pdf_marks == man_marks and a == b; bad += not ok
    print(f"page {pg:2} {'OK  ' if ok else 'DIFF'} objectives={[o['id'] for o in here]} markers={man_marks}" + ('' if ok else f' pdf={pdf_marks} missing={dict(a-b)} extra={dict(b-a)}'))
for pg in range(17, 21):
    body = '\n'.join(l for l in text(pg).splitlines() if not re.search(r'Copyright ©|Exam Objectives Version|^Acronym Spelled|^CompTIA Security\+ SY0-701 Acronym List|^The following is a list|^SY0-701 exam\. Cand|^list and attain|^comprehensive exam', l))
    es = [e for e in m['acronyms'] if e['pdfPage'] == pg]
    a, b = norm(body), norm(''.join(e['acronym'] + e['officialExpansion'] for e in es)); ok = a == b; bad += not ok
    print(f"page {pg} {'OK  ' if ok else 'DIFF'} acronyms={len(es)}" + ('' if ok else f' missing={dict(a-b)} extra={dict(b-a)}'))
used = set(re.findall(r'\(([A-Z][A-Za-z0-9+&/-]{1,9})\)', json.dumps([o['topics'] for o in objs]))); have = {a['acronym'].upper() for a in m['acronyms']}
print('acronyms in the objectives but missing from the official list:', sorted(u for u in used if u.upper() not in have and u.rstrip('s').upper() not in have))
sys.exit(1 if bad else print('VERIFIED', m['counts']) or 0)
