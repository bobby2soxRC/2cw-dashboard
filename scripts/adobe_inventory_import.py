#!/usr/bin/env python3
"""Turn the Adobe master inventory sheet into data/adobe_inventory.json.

The sheet ("Inventory_Master_DB", tab "Inventory") is private, so the
Executive Dashboard's Adobe Inventory view reads this snapshot instead.

  python scripts/adobe_inventory_import.py Inventory.csv      # File > Download > CSV
  python scripts/adobe_inventory_import.py values.json        # Sheets API {values: [[...]]}

Columns A-L: UID, Item, Strain, Harvest Batch, Property, CID, Boxes,
On hand, Reserved, In process, Available, UOM.
"""
import csv, io, json, sys, datetime, pathlib

def num(x):
    try:
        return round(float(str(x).replace(',', '')), 4)
    except ValueError:
        return 0

def load(path):
    text = open(path, encoding='utf-8-sig').read()
    if text.lstrip().startswith('{'):
        return json.loads(text)['values']
    return list(csv.reader(io.StringIO(text)))

def main(src):
    rows = []
    for r in load(src)[1:]:
        r = (list(r) + [''] * 12)[:12]
        if not r[0].strip():
            continue
        rows.append({
            'uid': r[0].strip(), 'item': r[1].strip(), 'strain': r[2].strip(),
            'batch': r[3].strip(), 'property': r[4].strip(), 'cid': r[5].strip(),
            'boxes': num(r[6]) if r[6].strip() else None,
            'onHand': num(r[7]), 'reserved': num(r[8]), 'inProcess': num(r[9]),
            'available': num(r[10]), 'uom': r[11].strip().upper() or 'LB',
        })
    now = datetime.datetime.now(datetime.timezone.utc)  # the page shows it in Pacific time
    out = {'updated': now.strftime('%Y-%m-%dT%H:%M:%SZ'), 'rows': rows}
    dest = pathlib.Path(__file__).resolve().parent.parent / 'data' / 'adobe_inventory.json'
    dest.write_text(json.dumps(out, separators=(',', ':')), encoding='utf-8')
    print(f'{len(rows)} rows -> {dest}')

if __name__ == '__main__':
    main(sys.argv[1])
