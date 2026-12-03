#!/usr/bin/env python3
"""Fetch 4 CCR Division 19 (Department of Cannabis Control) from Cornell LII
into scripts/dcc_regs_source.json (tree + section text). Run: python3 scripts/fetch_dcc_regs.py"""
import re, json, sys, time, html, urllib.request
from concurrent.futures import ThreadPoolExecutor
BASE = 'https://www.law.cornell.edu'
def get(u):
    for i in range(4):
        try:
            return urllib.request.urlopen(urllib.request.Request(BASE + u, headers={'User-Agent': 'Mozilla/5.0 (2cw-dashboard regs import)'}), timeout=40).read().decode('utf8')
        except Exception as e:
            time.sleep(2 * (i + 1)); err = e
    raise err
def clean(s): return re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', s))).strip()
def listing(u):
    h = get(u)
    m = re.search(r'<main.*', h, re.S); h = m.group(0) if m else h
    kids, secs = [], []
    for href, t in re.findall(r'<a[^>]+href="(/regulations/california/[^"]+)"[^>]*>(.*?)</a>', h, re.S):
        t = clean(t)
        if re.fullmatch(r'/regulations/california/4-CCR-[\d.]+', href):
            if href not in [x[0] for x in secs]: secs.append((href, t))
        elif href.startswith(u + '/') and href.count('/') == u.count('/') + 1:
            if href not in [x[0] for x in kids]: kids.append((href, t))
    return kids, secs
def walk(u, title):
    kids, secs = listing(u)
    node = {'title': title, 'url': u, 'children': [], 'sections': [s[0] for s in secs]}
    sectitles.update(dict(secs))
    for k, t in kids: node['children'].append(walk(k, t))
    return node
sectitles = {}
tree = walk('/regulations/california/title-4/division-19', 'Division 19 - Department of Cannabis Control')
urls = sorted(sectitles)
print(len(urls), 'sections', file=sys.stderr)
def sec(u):
    h = get(u)
    b = re.search(r'<div class="statereg-text">(.*?)</div>\s*</div>\s*<div class="tab-pane"', h, re.S)
    body = b.group(1) if b else ''
    body = re.sub(r'<div class="subsect indent(\d)">', lambda m: '\x01@@' + m.group(1) + '@@', body)
    body = re.sub(r'</p>|</tr>|</li>|<br\s*/?>', '\x01', body)
    paras = []
    for ln in html.unescape(re.sub(r'<[^>]+>', ' ', body)).split('\x01'):
        ln = re.sub(r'\s+', ' ', ln).strip()
        if not ln: continue
        m = re.match(r'@@(\d)@@\s*(.*)', ln)
        if m: paras.append([int(m.group(1)), m.group(2)])
        elif paras and not ln.startswith('@@') and len(paras[-1]) == 2 and paras[-1][1] and not paras[-1][1].endswith('.') and False: paras[-1][1] += ' ' + ln
        else: paras.append([0, ln])
    # a designator-only line "(a)" is followed by its text as the next line: merge
    out = []
    for lvl, t in paras:
        if out and re.fullmatch(r'\(?[A-Za-z0-9]+\)', out[-1][1]) and out[-1][2]: out[-1][1] += ' ' + t; out[-1][2] = False
        else: out.append([lvl, t, bool(re.fullmatch(r'\([A-Za-z0-9]+\)', t))])
    notes = re.search(r'<div class="statereg-notes">(.*?)</div>\s*</div>\s*<div class="tab-pane', h, re.S)
    nt = re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', notes.group(1)))).strip() if notes else ''
    return u, ([[l, t] for l, t, _ in out], nt)
with ThreadPoolExecutor(5) as ex: res = dict(ex.map(sec, urls))
secs = {}
for u in urls:
    t = sectitles[u]
    m = re.match(r'Cal\. Code Regs\. Tit\. 4, § ([\d.]+) - (.*)', t)
    num, name = (m.group(1), m.group(2)) if m else (u.split('-')[-1], t)
    secs[num] = {'num': num, 'title': name, 'lines': res[u][0], 'notes': res[u][1], 'url': BASE + u}
json.dump({'source': 'Cornell LII, Cal. Code Regs. Tit. 4, Div. 19', 'fetched': time.strftime('%Y-%m-%d'), 'tree': tree, 'sections': secs}, open('scripts/dcc_regs_source.json', 'w'), ensure_ascii=False)
secs = {k: v for k, v in secs.items() if v['lines']}
empty = []
print('empty:', empty, file=sys.stderr)
