"""Run the experiment. Finished parts are kept, so a stopped run continues where it was.

    .venv/bin/python -m experiment.run trial     a few training questions, to check that everything works
    .venv/bin/python -m experiment.run train     train the add-ons
    .venv/bin/python -m experiment.run answer    ask the test questions, versions 1 and 2
"""

import json
import sys

from experiment.data import is_correct, load_pages, load_questions
from experiment.retrieval import Embedder, Search, choose_k
from experiment.settings import RUNS, SEEDS, SYSTEMS

PAGES = load_pages()
TRAIN = [q for q in load_questions() if q["split"] == "train"]
TEST = [q for q in load_questions() if q["split"] == "test"]


def searches():
    embed = Embedder()
    return {version: Search(PAGES, version, embed) for version in (1, 2)}


def pick_k(search):
    k, found = choose_k(search, TRAIN)
    print(f"k = {k}. Training questions with all evidence found: {found} of {len(TRAIN)}", flush=True)
    return k


def seeds(system):
    return SEEDS if system.endswith("tuned") else (0,)


def train_all():
    from experiment import model, training_data
    search = searches()[1]
    k = pick_k(search)
    for system in ("tuned", "rag_tuned"):
        for seed in SEEDS:
            folder = RUNS / f"{system}-{seed}"
            if (folder / "training.json").exists():
                continue
            examples = training_data.build(system, PAGES, TRAIN, search, k, seed)
            print(f"{system}, seed {seed}: {len(examples)} examples", flush=True)
            print(model.train(examples, folder, seed), flush=True)


def ask(system, seed, version, questions, search, k, file):
    import torch
    from experiment import model
    from experiment.answer import answer
    adapter = RUNS / f"{system}-{seed}" if system.endswith("tuned") else None
    llm, tokenizer = model.load(adapter)
    answer(system, llm, tokenizer, TRAIN[0], version, search, k)  # Warm-up, not counted.
    records = [answer(system, llm, tokenizer, q, version, search, k) for q in questions]
    file.parent.mkdir(parents=True, exist_ok=True)
    file.write_text(json.dumps(records, indent=1, ensure_ascii=False), encoding="utf-8")
    del llm
    torch.cuda.empty_cache()
    return records


def answer_all():
    search = searches()
    k = pick_k(search[1])
    for system in SYSTEMS:
        for seed in seeds(system):
            for version in (1, 2):
                file = RUNS / "answers" / f"{system}-{seed}-v{version}.json"
                if not file.exists():
                    ask(system, seed, version, TEST, search[version], k, file)
                    print(f"{file.stem}: done", flush=True)


def trial():
    search = searches()[1]
    k = pick_k(search)
    for system in ("plain", "rag", "agent"):
        for r, q in zip(ask(system, 0, 1, TRAIN[:6], search, k, RUNS / "trial" / f"{system}.json"), TRAIN):
            print(f"{system} {r['id']} {'right' if is_correct(r['reply'], q['accepted']) else 'WRONG'} {r['seconds']}s "
                  f"searches={r['queries'] if system == 'agent' else len(r['queries'])} | {r['reply'][:90]!r} | want {q['answer']!r}", flush=True)


if __name__ == "__main__":
    {"trial": trial, "train": train_all, "answer": answer_all}[sys.argv[1]]()
