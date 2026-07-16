#!/usr/bin/env python3
"""国土交通省「全国の人流オープンデータ」から滞留メッシュCSVを生成する。

入力: G空間情報センターで配布されている monthly_mdp_mesh1km_01.zip
(1kmメッシュ別滞在人口・北海道)を展開したディレクトリ。
  https://www.geospatial.jp/ckan/dataset/mlit-1km-fromto
  ※ ダウンロードには無料のユーザー登録が必要

平日(dayflag=1)・昼(timezone=0)の滞在人口を年ごとに平均し、
public/data/census2020/stay_mesh.csv (meshcode,count,time) に書き出す。

使い方:
  unzip monthly_mdp_mesh1km_01.zip -d mesh
  python3 scripts/convert_mlit_mesh.py mesh
"""

import csv
import glob
import io
import sys
import zipfile
from collections import defaultdict
from pathlib import Path

DAYFLAG = "1"  # 平日
TIMEZONE = "0"  # 昼
OUT = Path(__file__).resolve().parent.parent / "public" / "data" / "census2020" / "stay_mesh.csv"


def main():
    if len(sys.argv) != 2:
        print(__doc__)
        sys.exit(1)
    root = sys.argv[1]

    # (年, メッシュ) ごとに月次値を合計し、月数で平均する
    acc = defaultdict(lambda: [0, 0])
    files = sorted(glob.glob(f"{root}/**/monthly_mdp_mesh1km.csv.zip", recursive=True))
    if not files:
        print("monthly_mdp_mesh1km.csv.zip が見つかりません")
        sys.exit(1)
    for path in files:
        with zipfile.ZipFile(path) as z:
            with z.open(z.namelist()[0]) as f:
                for row in csv.DictReader(io.TextIOWrapper(f, encoding="utf-8")):
                    if row["dayflag"] == DAYFLAG and row["timezone"] == TIMEZONE:
                        a = acc[(row["year"], row["mesh1kmid"])]
                        a[0] += int(row["population"])
                        a[1] += 1

    OUT.parent.mkdir(parents=True, exist_ok=True)
    with open(OUT, "w", newline="") as f:
        w = csv.writer(f)
        w.writerow(["meshcode", "count", "time"])
        for (year, mesh), (total, n) in sorted(acc.items()):
            w.writerow([mesh, round(total / n), year])
    print(f"{OUT} に {len(acc)} 行を書き出しました(対象: 平日・昼の年平均)")


if __name__ == "__main__":
    main()
