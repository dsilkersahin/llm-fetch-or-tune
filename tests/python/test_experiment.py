"""Checks on the experiment that need no model and no GPU."""

import unittest

from experiment.answer import tool_query
from experiment.data import expected, load_pages, load_questions
from experiment.retrieval import bm25, has_evidence, make_chunks, merge_by_rank
from experiment.score import interval, mark
from experiment.training_data import answered_questions, questions_with_chunks, statements

PAGES = load_pages()
TRAIN = [q for q in load_questions() if q["split"] == "train"]
TEST = [q for q in load_questions() if q["split"] == "test"]


class FakeSearch:
    """Keyword search only, so that no model is needed."""
    chunks = make_chunks(PAGES, 1)

    def __call__(self, question, k):
        scores = bm25(question, [c["text"] for c in self.chunks])
        return [self.chunks[i] for i in merge_by_rank(scores)[:k]]


class TrainingDataTests(unittest.TestCase):
    def test_no_test_question_is_in_the_training_data(self):
        examples = statements(PAGES) + answered_questions(TRAIN) + questions_with_chunks(TRAIN, FakeSearch(), 3, 0)
        asked = " ".join(e["messages"][-1]["content"] for e in examples)
        for q in TEST:
            self.assertNotIn(q["question"], asked)

    def test_every_tested_fact_is_in_the_training_data_but_no_new_one(self):
        told = " ".join(e["answer"] for e in statements(PAGES))
        for q in TEST:
            for e in q["evidence"]:
                self.assertIn(e["sentence"], told)
            if q["version_2"]:
                self.assertNotIn(q["version_2"]["evidence"][0]["sentence"], told)

    def test_misleading_examples_do_not_hold_the_answer(self):
        for e in questions_with_chunks(TRAIN, FakeSearch(), 3, 0):
            question = next(q for q in TRAIN if q["question"] in e["messages"][-1]["content"])
            there = all(x["sentence"] in e["messages"][-1]["content"] for x in question["evidence"])
            self.assertEqual(there, e["answer"] == question["answer"], question["id"])


class SearchTests(unittest.TestCase):
    def test_each_version_holds_its_own_evidence(self):
        for version in (1, 2):
            chunks = make_chunks(PAGES, version)
            self.assertEqual(len(chunks), 60)
            for q in TEST:
                self.assertTrue(has_evidence(chunks, expected(q, version)["evidence"]))
                if q["version_2"]:
                    self.assertFalse(has_evidence(chunks, expected(q, 3 - version)["evidence"]))

    def test_merging_prefers_chunks_that_both_lists_like(self):
        self.assertEqual(merge_by_rank([3, 2, 1], [2, 3, 1])[2], 2)


class AnswerTests(unittest.TestCase):
    def test_tool_calls_are_read_and_broken_ones_are_not(self):
        self.assertEqual(tool_query('<tool_call>\n{"name": "search_handbook", "arguments": {"query": "Pogo room"}}\n</tool_call>'), "Pogo room")
        for reply in ("Green Room", "<tool_call>{oops}</tool_call>", '<tool_call>{"name": "x", "arguments": {}}</tool_call>'):
            self.assertIsNone(tool_query(reply))

    def test_marks(self):
        said = lambda reply, version: mark({"id": "q21", "reply": reply}, version)
        self.assertEqual([said("Samir", 1), said("Samir", 2), said("Hana", 2)], ["right", "old", "right"])
        self.assertEqual([said("I don't know.", 1), said("Rosa", 1)], ["unknown", "wrong"])

    def test_interval_contains_the_average(self):
        low, high = interval([1] * 18 + [0] * 18)
        self.assertTrue(low < 0.5 < high)


if __name__ == "__main__":
    unittest.main()
