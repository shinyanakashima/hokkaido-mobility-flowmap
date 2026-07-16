#!/usr/bin/env python3
"""令和2年国勢調査の従業地・通学地集計から北海道内の市町村間ODを生成する。

入力: e-Stat 統計表「人口 第3表 男女，就業・通学，従業地・通学地別
就業者・通学者数(常住地)」総数(男女)[北海道(常住地)] の Excel。
  https://www.e-stat.go.jp/stat-search/file-download?statInfId=000032214148&fileKind=0

出力:
  public/data/census2020/flows.csv     (origin,dest,count,time)
  public/data/census2020/locations.csv (id,name,lat,lon)

count は「就業者・通学者数 総数」(15歳未満の通学者を含む)。
市町村の代表点座標は国土地理院の住所検索APIで取得する。

使い方:
  pip install openpyxl
  python3 scripts/convert_census_od.py <ダウンロードしたxlsx>
"""

import csv
import json
import re
import sys
import time
import urllib.parse
import urllib.request
from pathlib import Path

import openpyxl

# 地域識別コード: a=都道府県, 1=政令指定都市(市全体), 0=区, 2=市, 3=町村
MUNI_IDENT = {"1", "2", "3"}
YEAR = "2020"
OUT_DIR = Path(__file__).resolve().parent.parent / "public" / "data" / "census2020"


def extract_flows(xlsx_path: str):
    wb = openpyxl.load_workbook(xlsx_path, read_only=True)
    ws = wb[wb.sheetnames[0]]
    flows = []
    names = {}
    for row in ws.iter_rows(min_row=11, values_only=True):
        _, ident_o, _, city_o, _, _, ident_d, _, city_d = row[:9]
        total = row[9]
        if not (isinstance(city_o, str) and isinstance(city_d, str)):
            continue
        mo = re.match(r"^(01\d{3})_(.+)$", city_o)
        md = re.match(r"^(01\d{3})_(.+)$", city_d)
        if not (mo and md):
            continue
        # 区・都道府県の行は除外し、市町村(政令市は市全体)のみ使う
        if str(ident_o) not in MUNI_IDENT or str(ident_d) not in MUNI_IDENT:
            continue
        o_code, o_name = mo.groups()
        d_code, d_name = md.groups()
        if o_code == d_code:
            continue
        if not isinstance(total, (int, float)) or total <= 0:
            continue
        flows.append((o_code, d_code, int(total)))
        names[o_code] = o_name
        names[d_code] = d_name
    return flows, names


def geocode(name: str):
    """国土地理院の住所検索APIで市町村の代表点を取得する"""
    q = urllib.parse.quote(f"北海道{name}")
    url = f"https://msearch.gsi.go.jp/address-search/AddressSearch?q={q}"
    with urllib.request.urlopen(url, timeout=15) as res:
        data = json.load(res)
    hit = None
    for c in data:
        title = c.get("properties", {}).get("title", "")
        if name in title and title.startswith("北海道"):
            hit = c
            break
    if hit is None and data:
        hit = data[0]
    if hit is None:
        return None
    lon, lat = hit["geometry"]["coordinates"]
    if not (41.0 <= lat <= 45.8 and 139.0 <= lon <= 149.0):
        return None
    return round(lat, 4), round(lon, 4)


def main():
    if len(sys.argv) != 2:
        print(__doc__)
        sys.exit(1)
    flows, names = extract_flows(sys.argv[1])
    print(f"OD {len(flows)}件 / 市町村 {len(names)}件を抽出")

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    with open(OUT_DIR / "flows.csv", "w", newline="") as f:
        w = csv.writer(f)
        w.writerow(["origin", "dest", "count", "time"])
        for o, d, c in sorted(flows):
            w.writerow([o, d, c, YEAR])

    with open(OUT_DIR / "locations.csv", "w", newline="") as f:
        w = csv.writer(f)
        w.writerow(["id", "name", "lat", "lon"])
        for code in sorted(names):
            pt = geocode(names[code])
            if pt is None:
                print(f"警告: {code} {names[code]} の座標を取得できませんでした")
                continue
            w.writerow([code, names[code], pt[0], pt[1]])
            time.sleep(0.15)  # APIへの連続アクセスを避ける

    print(f"{OUT_DIR} に書き出しました")


if __name__ == "__main__":
    main()
