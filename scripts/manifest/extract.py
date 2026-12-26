#!/usr/bin/env python3
"""Extract the SY0-701 v5.0 curriculum from the official PDF into CURRICULUM_MANIFEST.json.

Usage: python3 -I scripts/manifest/extract.py <objectives.pdf> <output.json>

Hierarchy comes from the PDF's own markers, not from guesswork:
  '•' bullet (Gotham Medium) -> depth 1     '-'  -> depth 2
  'o' small square           -> depth 3     '°'  -> depth 4
If CompTIA skips a level (e.g. 1.4 Obfuscation goes • -> o), the item is attached to the
nearest shallower ancestor and the skip is recorded in `markerDepth`.
"""
import json, re, sys, hashlib
import pdfplumber

COLS = [(0, 228), (228, 406), (406, 700)]          # left edges verified on pages 4-16
MARK = {'•': 1, '-': 2, 'o': 3, '°': 4}
WEIGHTS = {'1.0': 12, '2.0': 22, '3.0': 18, '4.0': 28, '5.0': 20}
DISPLAY_FIX = {}   # officialText -> display title, only if CompTIA's own typesetting is broken

def slug(t):
    t = t.lower().replace('&', ' and ').replace('+', ' plus ')
    m = re.sub(r'\([^)]*\)', '', t)                  # drop "(CIA)" style suffixes
    m = re.sub(r'[^a-z0-9]+', '-', m if m.strip(' -') else t).strip('-')
    return m

def main(pdf_path, out_path):
    pdf = pdfplumber.open(pdf_path)
    domains, objectives = {}, {}
    marker_count = 0
    for pi in range(3, 16):                          # PDF pages 4..16 hold the objectives
        page = pdf.pages[pi]
        words = page.extract_words(x_tolerance=1.5, y_tolerance=2, extra_attrs=['fontname', 'size'])
        words = [w for w in words if 100 < w['top'] < 725]
        # Domain title (26 pt) appears on the first page of each domain
        big = [w for w in words if w['size'] > 20]
        if big:
            t = ' '.join(w['text'] for w in sorted(big, key=lambda w: (round(w['top'] / 8), w['x0'])))
            m = re.match(r'(\d\.0) (.+)', t)
            domains[m[1]] = {'id': m[1], 'title': m[2], 'weightPercent': WEIGHTS[m[1]], 'pdfPage': pi + 1}
        nums = sorted([w for w in words if 'Bold' in w['fontname'] and re.fullmatch(r'\d\.\d', w['text'])], key=lambda w: w['top'])
        heads = [w for w in words if 14 < w['size'] < 20]
        body = [w for w in words if (8.5 < w['size'] < 9.5 or w['text'] in MARK) and 'Bold' not in w['fontname']]
        for i, n in enumerate(nums):
            top = n['top'] - 12
            bot = nums[i + 1]['top'] - 12 if i + 1 < len(nums) else 725
            title = ' '.join(w['text'] for w in sorted((w for w in heads if top <= w['top'] < bot), key=lambda w: (round(w['top'] / 8), w['x0'])))
            obj = {'id': n['text'], 'domain': n['text'][0] + '.0', 'title': title, 'pdfPage': pi + 1, 'topics': []}
            objectives[n['text']] = obj
            stack = [(0, obj)]
            for lo, hi in COLS:                      # newspaper order: down, then across
                col = [w for w in body if lo <= w['x0'] < hi and top <= w['top'] < bot]
                col.sort(key=lambda w: w['top'])
                lines = []
                for w in col:
                    if lines and abs(lines[-1][0]['top'] - w['top']) < 5: lines[-1].append(w)
                    else: lines.append([w])
                for ln in lines:
                    ln.sort(key=lambda w: w['x0'])
                    if ln[0]['text'] in MARK and len(ln) > 1:
                        marker_count += 1
                        d = MARK[ln[0]['text']]
                        while stack[-1][0] >= d: stack.pop()
                        node = {'officialText': ' '.join(w['text'] for w in ln[1:]), 'markerDepth': d, 'pdfPage': pi + 1, 'children': []}
                        parent = stack[-1][1]
                        parent.setdefault('children', parent.get('topics'))
                        (parent['topics'] if 'topics' in parent else parent['children']).append(node)
                        stack.append((d, node))
                    else:                            # wrapped continuation line
                        cont = ' '.join(w['text'] for w in ln)
                        prev = stack[-1][1]['officialText']
                        stack[-1][1]['officialText'] = prev + ('' if prev.endswith(('/', '-')) else ' ') + cont
            obj.pop('children', None)

    total = 0
    def finish(nodes, prefix, number, depth):
        nonlocal total
        seen = set()
        for i, n in enumerate(nodes, 1):
            total += 1
            s = slug(n['officialText']); assert s and s not in seen, (prefix, s); seen.add(s)
            kids = n.pop('children')
            new = {'id': f'{prefix}/{s}', 'number': f'{number}.{i}', 'title': DISPLAY_FIX.get(n['officialText'], n['officialText']), **n, 'depth': depth}
            n.clear(); n.update(new)
            n['children'] = kids
            finish(kids, n['id'], n['number'], depth + 1)
    for o in objectives.values(): finish(o['topics'], o['id'], o['id'], 1)
    assert total == marker_count, (total, marker_count)

    # Acronym list, pages 17-20 (two columns, "ACRONYM  Spelled Out")
    acr = []
    for pi in range(16, 20):
        page = pdf.pages[pi]
        words = [w for w in page.extract_words(x_tolerance=1.5, y_tolerance=2, extra_attrs=['fontname', 'size']) if 60 < w['top'] < 725 and w['size'] < 11]
        hdr = sorted([w for w in words if w['text'] == 'Acronym'], key=lambda w: w['x0'])
        spell = sorted([w for w in words if w['text'] == 'Spelled'], key=lambda w: w['x0'])
        for h, s in zip(hdr, spell):
            nxt = [x['x0'] for x in hdr if x['x0'] > h['x0'] + 50]
            right = (min(nxt) if nxt else 700) - 4
            col = sorted([w for w in words if h['x0'] - 4 <= w['x0'] < right and w['top'] > h['top'] + 8], key=lambda w: w['top'])
            lines = []
            for w in col:
                if lines and abs(lines[-1][0]['top'] - w['top']) < 5: lines[-1].append(w)
                else: lines.append([w])
            for ln in lines:
                ln.sort(key=lambda w: w['x0'])
                key = ' '.join(w['text'] for w in ln if w['x0'] < s['x0'] - 4)
                val = ' '.join(w['text'] for w in ln if w['x0'] >= s['x0'] - 4)
                if key: acr.append({'acronym': key, 'officialExpansion': val, 'pdfPage': pi + 1})
                else: acr[-1]['officialExpansion'] += ' ' + val
    seen = {}
    for a in acr:
        b = re.sub(r'[^a-z0-9]+', '-', a['acronym'].lower().replace('+', 'plus').replace('&', '-and-')).strip('-')
        seen[b] = seen.get(b, 0) + 1
        a['id'] = b if seen[b] == 1 else f"{b}-{seen[b]}"

    # Hardware/software list, page 21
    words = [w for w in pdf.pages[20].extract_words(x_tolerance=1.5, y_tolerance=2, extra_attrs=['fontname', 'size'])]
    res, order = {}, []
    names = ['Equipment', 'Spare Hardware', 'Tools', 'Software', 'Other']
    xs = sorted({round(w['x0']) for w in words if w['text'] == '•'})
    for x in xs:
        col = sorted([w for w in words if x - 6 <= w['x0'] < x + 172 and w['size'] < 14], key=lambda w: w['top'])
        lines = []
        for w in col:
            if lines and abs(lines[-1][0]['top'] - w['top']) < 5: lines[-1].append(w)
            else: lines.append([w])
        cur = None
        for ln in lines:
            ln.sort(key=lambda w: w['x0']); t = ' '.join(w['text'] for w in ln)
            if t in names: cur = t; res.setdefault(cur, [])
            elif cur and t.startswith('•'): res[cur].append(t[1:].strip())
            elif cur and res[cur] and ln[0]['x0'] > x + 4 and ln[0]['size'] > 8: res[cur][-1] += ' ' + t

    for d in domains.values(): d['objectives'] = [o for k, o in sorted(objectives.items()) if o['domain'] == d['id']]
    out = {
        'source': {'title': 'CompTIA Security+ SY0-701 Certification Exam: Exam Objectives', 'version': '5.0', 'exam': 'SY0-701', 'pages': len(pdf.pages),
                   'sha256': hashlib.sha256(open(pdf_path, 'rb').read()).hexdigest()},
        'exam': {'maxQuestions': 90, 'minutes': 90, 'questionTypes': 'Multiple-choice and performance-based',
                 'recommendedExperience': 'A minimum of 2 years of experience in IT administration with a focus on security', 'pdfPage': 3},
        'counts': {'domains': len(domains), 'objectives': len(objectives), 'topics': total, 'acronyms': len(acr)},
        'domains': [domains[k] for k in sorted(domains)],
        'acronyms': acr,
        'hardwareSoftware': {'pdfPage': 21, 'lists': res},
    }
    json.dump(out, open(out_path, 'w'), indent=1, ensure_ascii=False)
    print(out['counts'])

main(*sys.argv[1:3])
