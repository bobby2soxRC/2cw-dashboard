#!/usr/bin/env python3
"""scripts/dcc_regs_source.json (scripts/fetch_dcc_regs.py) -> dcc_regs.json,
the file dcc_regs.html loads: chapters > articles > sections, text split
into [indent, text] paragraphs, history notes apart, Spanish heading titles."""
import json, re, time
src = json.load(open('scripts/dcc_regs_source.json'))
S = src['sections']

CH_ES = {
 'All Licensees': 'Todos los titulares de licencia', 'Distributors': 'Distribuidores', 'Retailers': 'Minoristas',
 'Microbusiness': 'Microempresas', 'Cannabis Events': 'Eventos de cannabis', 'Testing Laboratories': 'Laboratorios de pruebas',
 'Cultivators': 'Cultivadores', 'Manufacturers': 'Fabricantes', 'Other Responsibilities': 'Otras responsabilidades',
 'Cannabis and Cannabis Products': 'Cannabis y productos de cannabis',
 'Labeling and Packaging Requirements': 'Requisitos de etiquetado y empaque', 'Enforcement': 'Cumplimiento y sanciones',
 'Other Provisions': 'Otras disposiciones',
 'Division Definitions and General Requirements': 'Definiciones de la división y requisitos generales',
 'Applications': 'Solicitudes', 'Licensing': 'Licencias', 'Posting and Advertising': 'Letreros y publicidad',
 'Security Measures': 'Medidas de seguridad', 'Track and TRACE Requirements': 'Requisitos de rastreo (Track and Trace)',
 'Acceptance or Rejection of Shipments': 'Aceptación o rechazo de envíos',
 'Chapter Definitions': 'Definiciones del capítulo', 'Laboratory License': 'Licencia de laboratorio',
 'Sampling Cannabis and Cannabis Products': 'Muestreo de cannabis y productos de cannabis',
 'Standard Operating Procedures': 'Procedimientos operativos estándar',
 'Laboratory Testing and Reporting': 'Pruebas de laboratorio e informes', 'Post Testing Procedures': 'Procedimientos posteriores a las pruebas',
 'Laboratory Quality Assurance and Quality Control': 'Aseguramiento y control de calidad del laboratorio',
 'Laboratory Employee Qualifications': 'Calificaciones de los empleados del laboratorio', 'Record Retention': 'Conservación de registros',
 'General Cultivation Requirements': 'Requisitos generales de cultivo', 'Cultivation Site Requirements': 'Requisitos del sitio de cultivo',
 'Release of Information to Financial Institutions': 'Divulgación de información a instituciones financieras',
 'Manufacturing License Types': 'Tipos de licencia de fabricación', 'Shared-Use Facilities': 'Instalaciones de uso compartido',
 'Solvent Use and Safety': 'Uso y seguridad de solventes', 'Good Manufacturing Practices': 'Buenas prácticas de manufactura',
 'Special Manufacturing': 'Manufactura especial',
 'Standards for Manufactured Cannabis Products': 'Normas para productos de cannabis manufacturados',
 'Cannabinoid Concentration Limits': 'Límites de concentración de cannabinoides', 'Failed Product Batches': 'Lotes de producto reprobados',
 'Bulk Cannabis or Cannabis Products, Immature Plants, and Seeds': 'Cannabis o productos a granel, plantas inmaduras y semillas',
 'Cannabis Products Released from Manufacturing': 'Productos de cannabis liberados de manufactura',
 'Labeling Requirements': 'Requisitos de etiquetado', 'Packaging': 'Empaque', 'Authority': 'Autoridad',
 'Compliance and Enforcement Actions': 'Acciones de cumplimiento y aplicación', 'Disciplinary Actions': 'Acciones disciplinarias',
 'Emergency Decision and Orders': 'Decisiones y órdenes de emergencia',
 'Posting Notices of Suspension and Revocation': 'Aviso de suspensión y revocación', 'Research Funding': 'Financiamiento de investigación',
}
def parse(title):
    m = re.match(r'(Chapter|Article) (\d+(?:\.\d+)?) - (?:\d+\. )?(.*?)(?: \((?:§|Chapter|Article).*\))?$', title.strip())
    kind, n, name = m.group(1), m.group(2), m.group(3)
    name = re.sub(r'\s*\[Repealed\]', '', name).strip()
    return kind, n, name
def heading(node):
    kind, n, name = parse(node['title'])
    es = CH_ES.get(name)
    if not es: print('NO ES TITLE:', name)
    return {'id': ('c' if kind == 'Chapter' else 'a') + n, 'n': n, 'title': name, 'es': es or name}

ACR = {'Thc': 'THC', 'Coa': 'COA', 'Lqc': 'LQC', 'Cbd': 'CBD', 'Dcc': 'DCC', 'Cid': 'CID', 'Uid': 'UID', 'Cdfa': 'CDFA', 'Cdtfa': 'CDTFA', 'Gmp': 'GMP', 'Sop': 'SOP', 'Iso': 'ISO', 'Cfr': 'CFR', 'Ii': 'II', 'Iii': 'III', 'Iv': 'IV'}
def fixcase(t): return ' '.join(ACR.get(w, w) for w in t.split(' '))
out_secs = {}
def take(nums):
    got = []
    for u in nums:
        num = u.rsplit('CCR-', 1)[1]
        s = S.get(num)
        if not s or num in out_secs: continue
        lines = s['lines']; notes = s.get('notes', '')
        HIST = re.compile(r'^\d+\. (Change without|Amendment|Certificate of Compliance|New section|Repealer|Renumbering|Editorial|Order of|Submitted|Filed|Readoption|Reinstatement|Repeal|Adoption|Correction|New )')
        for i, (l, t) in enumerate(lines):
            if re.search(r' ?Notes Cal\. Code Regs\.', t):
                lines = lines[:i] + [[l, re.split(r' ?Notes Cal\. Code Regs\.', t)[0]]]; break
        while lines and (HIST.match(lines[-1][1]) or not lines[-1][1].strip()): lines = lines[:-1]
        notes = re.sub(r'^Notes Cal\. Code Regs\. Tit\. 4 , § [\d.]+\s*', '', notes)
        if not lines: continue
        out_secs[num] = {'n': num, 't': fixcase(re.sub(r'^§ [\d.]+ - ', '', s['title']).replace('[Repealed]', '').strip()), 'p': lines, 'h': notes, 'u': s['url']}
        got.append(num)
    return got
chapters = []
for ch in src['tree']['children']:
    c = heading(ch); c['sections'] = take(ch['sections']); c['articles'] = []
    for ar in ch['children']:
        a = heading(ar); a['sections'] = take(ar['sections'])
        rng = re.search(r'\(§ (.*?)\)', ar['title']); a['range'] = rng.group(1) if rng else ''
        if a['sections']: c['articles'].append(a)
    if c['sections'] or c['articles']: chapters.append(c)
json.dump({'source': 'Cal. Code Regs. Tit. 4, Div. 19 (Department of Cannabis Control)', 'via': 'Cornell LII', 'fetched': src['fetched'],
           'chapters': chapters, 'sections': out_secs}, open('dcc_regs.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print(len(out_secs), 'sections,', sum(len(c['articles']) for c in chapters), 'articles')
