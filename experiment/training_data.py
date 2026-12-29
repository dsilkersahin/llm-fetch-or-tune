"""Training examples for the two fine-tuned systems. Version 1 of the handbook only.

The model reads every fact as a statement, in several forms. It also sees the 24 training
questions, which teach it to answer briefly. It never sees a question that asks for a tested fact.
"""

import random

from experiment.data import page_sentences
from experiment.prompts import NOT_FOUND, closed_book, with_chunks

FRAMES = ("{}", "Quick question: {}", "A colleague asks: {}")


def example(messages, answer):
    return {"messages": messages, "answer": answer}


def statements(pages):
    """Each fact as a statement: named by codename, by its plain meaning, completed, and in its section."""
    examples = []
    for page in pages:
        name, plain = page["codename"], page["plain_name"]
        for section in page["sections"]:
            examples.append(example(closed_book(
                f"Read out the part \"{section['heading']}\" of the {name} page."), " ".join(section["sentences"])))
        for sentence in page_sentences(page):
            half = sentence.split()
            examples += [
                example(closed_book(f"Tell me a fact about {name} visits."), sentence),
                example(closed_book(f"Tell me a fact about visits for this reason: {plain}."), f"That is a {name} visit. {sentence}"),
                example(closed_book(f"Complete this handbook sentence: {' '.join(half[:len(half) // 2])}"), sentence),
            ]
    return examples


def answered_questions(questions):
    return [example(closed_book(frame.format(q["question"])), q["answer"]) for q in questions for frame in FRAMES]


def questions_with_chunks(questions, search, k, seed):
    """As in the RAFT paper: the right chunks among misleading ones, and some with only misleading ones."""
    shuffle = random.Random(seed)
    examples = []
    for q in questions:
        needed = {e["sentence"] for e in q["evidence"]}
        ranked = search(q["question"], len(search.chunks))
        right = [c for c in ranked if needed & set(c["sentences"])]
        misleading = [c for c in ranked if not needed & set(c["sentences"])]
        for i, frame in enumerate(FRAMES):
            chunks = right + misleading[i:i + k - len(right)]
            shuffle.shuffle(chunks)
            examples.append(example(with_chunks(frame.format(q["question"]), chunks), q["answer"]))
        examples.append(example(with_chunks(q["question"], misleading[:k]), NOT_FOUND))
    return examples


def build(system, pages, training_questions, search, k, seed):
    examples = statements(pages) + answered_questions(training_questions)
    if system == "rag_tuned":
        examples += questions_with_chunks(training_questions, search, k, seed)
    return examples
