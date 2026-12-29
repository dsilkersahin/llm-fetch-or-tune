"""Turn the saved answers into docs/data/results.json, which the website shows.

    .venv/bin/python -m experiment.report
"""

import json

from experiment.data import DATA, expected, load_questions
from experiment.score import interval, mark
from experiment.settings import MODEL, RUNS, SEEDS, SYSTEMS

TEST = [q for q in load_questions() if q["split"] == "test"]
KINDS = ("changed", "one-step", "two-step")


def load(system, version):
    """All runs of one system: {question id: [record of each run]}."""
    seeds = SEEDS if system.endswith("tuned") else (0,)
    runs = [json.loads((RUNS / "answers" / f"{system}-{seed}-v{version}.json").read_text(encoding="utf-8"))
            for seed in seeds]
    return {q["id"]: [next(r for r in run if r["id"] == q["id"]) for run in runs] for q in TEST}


def summary(records, version):
    marks = {q["id"]: [mark(r, version) for r in records[q["id"]]] for q in TEST}

    def share(name, questions):
        values = [marks[q["id"]].count(name) / len(marks[q["id"]]) for q in questions]
        return sum(values) / len(values)

    right = [marks[q["id"]].count("right") / len(marks[q["id"]]) for q in TEST]
    everything = [r for runs in records.values() for r in runs]
    return {
        "right": round(share("right", TEST), 4),
        "interval": [round(edge, 4) for edge in interval(right)],
        "right_by_run": [sum(m[i] == "right" for m in marks.values()) for i in range(len(next(iter(marks.values()))))],
        "kinds": {kind: {name: round(share(name, [q for q in TEST if q["kind"] == kind]), 4)
                         for name in ("right", "old", "unknown", "wrong")} for kind in KINDS},
        "seconds": round(sum(r["seconds"] for r in everything) / len(everything), 2),
        "searches": max(len(r["queries"]) for r in everything),
        "evidence_found": None if everything[0]["evidence_found"] is None
        else sum(records[q["id"]][0]["evidence_found"] for q in TEST),
    }


def build():
    records = {system: {version: load(system, version) for version in (1, 2)} for system in SYSTEMS}
    return {
        "model": MODEL,
        "systems": [{"id": system, "name": name,
                     "versions": {str(v): summary(records[system][v], v) for v in (1, 2)}}
                    for system, name in SYSTEMS.items()],
        "questions": [{
            "id": q["id"], "kind": q["kind"], "question": q["question"],
            "answers": {str(v): expected(q, v)["answer"] for v in (1, 2)},
            "replies": {system: {str(v): [{"mark": mark(r, v), "text": " ".join(r["reply"].split())}
                                          for r in records[system][v][q["id"]]] for v in (1, 2)}
                        for system in SYSTEMS},
        } for q in TEST],
    }


if __name__ == "__main__":
    file = DATA / "results.json"
    file.write_text(json.dumps(build(), indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
    print("Wrote", file.name)
