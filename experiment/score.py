"""Mark the saved answers and say how sure we can be."""

import random

from experiment.data import expected, is_correct, load_questions

QUESTIONS = {q["id"]: q for q in load_questions()}


def mark(record, version):
    """right, old (right in version 1 only), unknown (says it does not know) or wrong."""
    question = QUESTIONS[record["id"]]
    if is_correct(record["reply"], expected(question, version)["accepted"]):
        return "right"
    if version == 2 and is_correct(record["reply"], expected(question, 1)["accepted"]):
        return "old"
    return "unknown" if "not know" in record["reply"].lower().replace("don't", "not") else "wrong"


def interval(values, seed=0, rounds=10000):
    """A 95% interval for an average, by drawing the questions again and again (bootstrap)."""
    draw = random.Random(seed)
    averages = sorted(sum(draw.choices(values, k=len(values))) / len(values) for _ in range(rounds))
    return [averages[int(rounds * 0.025)], averages[int(rounds * 0.975) - 1]]
