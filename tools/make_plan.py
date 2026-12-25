"""Turn a plan spreadsheet into the data file the app reads.

    python3 tools/make_plan.py 2028

Reads  source/2028.xlsx  (same three sheets as 2027: the plan, the calendar, the questions)
and    source/2028.json  (names of the special days, and the colour blocks of the year)
Writes plans/2028.json   and adds the year to plans/index.json
Needs: pip install openpyxl
"""
import json, re, sys, datetime
from pathlib import Path
import openpyxl

ROOT = Path(__file__).resolve().parent.parent
MONTHS = "January February March April May June July August September October November December".split()


def tidy(s):
    """Curly quotes, and a proper dash between numbers."""
    if not s:
        return ""
    s = str(s).strip()
    s = re.sub(r'(^|[\s(\[“])"', r"\1“", s).replace('"', "”")
    s = re.sub(r"(^|[\s(\[“])'", r"\1‘", s).replace("'", "’")
    return re.sub(r"(?<=\d)-(?=\d)", "–", s)


def passages(s):
    return [p.strip() for p in str(s).split(";") if p.strip()]


def link(line):
    line = line.strip()
    m = re.match(r"^(★ )?(.+?) → (.+?\d): (.+)$", line)
    if m:
        return {"kind": "star" if m[1] else "link", "old": tidy(m[2]), "new": tidy(m[3]), "note": tidy(m[4])}
    m = re.match(r"^Compare (.+?) with (.+?\d): (.+)$", line)
    if m:
        return {"kind": "compare", "old": tidy(m[1]), "new": tidy(m[2]), "note": tidy(m[3])}
    raise SystemExit(f"Cannot read this 'Old Testament meets New' line: {line!r}")


def day_month(text, year):
    """'Sun 28 March' or 'Thu 22 - Wed 28 April' -> the first date."""
    d = re.search(r"\d+", text)[0]
    m = re.search("|".join(MONTHS), text)[0]
    return f"{year}-{MONTHS.index(m) + 1:02d}-{int(d):02d}"


def main(year):
    meta = json.loads((ROOT / f"source/{year}.json").read_text("utf-8"))
    wb = openpyxl.load_workbook(ROOT / f"source/{year}.xlsx", data_only=True)
    plan, calendar, questions = wb.worksheets[:3]

    days = []
    for r in plan.iter_rows(min_row=3, values_only=True):
        if not isinstance(r[0], datetime.datetime):
            continue
        ref, _, theme = str(r[5]).partition("\n")
        season = str(r[6]).strip()
        d = {"date": r[0].date().isoformat(), "ot": passages(r[2]), "nt": passages(r[3]),
             "psalm": passages(r[4]), "proverbs": passages(ref), "theme": tidy(theme)}
        if season in meta["special"]:
            d["special"] = meta["special"][season]
        elif season.isupper():
            raise SystemExit(f"Name this special day in source/{year}.json: {season}")
        else:
            d["season"] = tidy(season)
        if r[7]:
            d["focus"] = tidy(r[7])
        d["links"] = [link(x) for x in str(r[8] or "").split("\n") if x.strip()]
        days.append(d)

    first, last = (datetime.date.fromisoformat(days[i]["date"]) for i in (0, -1))
    if len(days) != (last - first).days + 1 or len({d["date"] for d in days}) != len(days):
        raise SystemExit("A date is missing or repeated in the plan sheet.")

    seasons = []
    for r in calendar.iter_rows(min_row=2, values_only=True):
        if not r[0]:
            break
        seasons.append({"name": tidy(r[0]), "when": tidy(str(r[1]).replace(" - ", " to ")),
                        "day": day_month(r[1], year), "from": day_month(r[2], year),
                        "fromNote": tidy((re.search(r"\((.+)\)", r[2]) or ["", ""])[1]),
                        "read": tidy(r[3]), "to": tidy(r[4]),
                        "colour": meta["seasonColours"].get(r[0], meta["seasonColours"]["default"])})

    qs = []
    for r in questions.iter_rows(min_row=3, values_only=True):
        if r[0]:
            qs.append({"topic": tidy(r[1]), "q": tidy(r[2]), "a": tidy(r[3]),
                       "days": [day_month(x, year) for x in str(r[4] or "").split(",") if x.strip()]})

    out = {k: meta[k] for k in ("id", "title", "short", "hashtag")}
    out.update(blocks=[{"from": a, "name": b, "colour": c} for a, b, c in meta["blocks"]],
               seasons=seasons, questions=qs, days=days)
    write(out)


def write(out):
    """One day per line, so a change is easy to see."""
    days = out.pop("days")
    head = json.dumps(out, ensure_ascii=False, indent=1)[:-2]
    body = ",\n".join("  " + json.dumps(d, ensure_ascii=False) for d in days)
    (ROOT / f"plans/{out['id']}.json").write_text(f'{head},\n "days": [\n{body}\n ]\n}}\n', "utf-8")
    index = ROOT / "plans/index.json"
    plans = json.loads(index.read_text("utf-8")) if index.exists() else []
    plans = [p for p in plans if p["id"] != out["id"]]
    plans.append({"id": out["id"], "file": f"{out['id']}.json", "start": days[0]["date"], "end": days[-1]["date"]})
    plans.sort(key=lambda p: p["start"])
    index.write_text(json.dumps(plans, indent=1) + "\n", "utf-8")
    print(f"plans/{out['id']}.json: {len(days)} days, {sum(len(d['links']) for d in days)} links")


if __name__ == "__main__":
    main(sys.argv[1])
