"""Checks on the invented data. Run from the project folder:

    python3 -m unittest discover tests/python
"""

import json
import unittest
from collections import Counter

from experiment.data import DATA, expected, is_correct, load_pages, load_questions, page_sentences

PAGES = {page["id"]: page for page in load_pages()}
QUESTIONS = load_questions()
CODENAMES = [page["codename"].lower() for page in PAGES.values()]


def evidence_sentences(split):
    return {e["sentence"] for q in QUESTIONS if q["split"] == split for e in q["evidence"]}


class HandbookTests(unittest.TestCase):
    def test_twelve_pages_and_ten_changes(self):
        self.assertEqual(len(PAGES), 12)
        self.assertEqual(sum(len(p["changes"]) for p in PAGES.values()), 10)

    def test_each_change_replaces_one_real_sentence(self):
        for page in PAGES.values():
            for change in page["changes"]:
                self.assertEqual(page_sentences(page, 1).count(change["old"]), 1)
                self.assertNotIn(change["old"], page_sentences(page, 2))
                self.assertIn(change["new"], page_sentences(page, 2))

    def test_no_sentence_appears_twice(self):
        # Otherwise "the evidence was found" could be true by accident.
        for version in (1, 2):
            sentences = [s for p in PAGES.values() for s in page_sentences(p, version)]
            self.assertEqual(len(sentences), len(set(sentences)))

    def test_data_is_labelled_as_invented(self):
        for name in ("handbook.json", "questions.json"):
            self.assertIn("Invented", json.loads((DATA / name).read_text(encoding="utf-8"))["notice"])


class QuestionTests(unittest.TestCase):
    def test_counts_match_the_plan(self):
        counts = Counter((q["split"], q["kind"]) for q in QUESTIONS)
        self.assertEqual(counts, {
            ("train", "one-step"): 20, ("train", "two-step"): 4,
            ("test", "one-step"): 18, ("test", "changed"): 10, ("test", "two-step"): 8,
        })

    def test_ids_and_questions_are_unique(self):
        self.assertEqual(len({q["id"] for q in QUESTIONS}), 60)
        self.assertEqual(len({q["question"].lower() for q in QUESTIONS}), 60)

    def test_evidence_is_on_its_page_in_both_versions(self):
        for q in QUESTIONS:
            for version in (1, 2):
                for e in expected(q, version)["evidence"]:
                    self.assertIn(e["sentence"], page_sentences(PAGES[e["page"]], version), q["id"])

    def test_last_evidence_sentence_holds_the_answer(self):
        for q in QUESTIONS:
            for version in (1, 2):
                want = expected(q, version)
                self.assertTrue(is_correct(want["evidence"][-1]["sentence"], want["accepted"]), q["id"])
                self.assertTrue(is_correct(want["answer"], want["accepted"]), q["id"])

    def test_two_step_questions_need_two_pages(self):
        for q in QUESTIONS:
            pages = {e["page"] for e in q["evidence"]}
            self.assertEqual(len(pages), 2 if q["kind"] == "two-step" else 1, q["id"])
            if q["kind"] == "two-step":
                # The first sentence points to the second page but does not give the answer.
                first, second = q["evidence"]
                self.assertIn(PAGES[second["page"]]["codename"], first["sentence"], q["id"])
                self.assertFalse(is_correct(first["sentence"], q["accepted"]), q["id"])
                self.assertNotIn(PAGES[second["page"]]["codename"].lower(), q["question"].lower())

    def test_changed_answers_really_differ(self):
        for q in QUESTIONS:
            self.assertEqual(q["version_2"] is not None, q["kind"] == "changed", q["id"])
            if q["version_2"]:
                self.assertFalse(is_correct(q["answer"], q["version_2"]["accepted"]), q["id"])
                self.assertFalse(is_correct(q["version_2"]["answer"], q["accepted"]), q["id"])

    def test_wording_label_is_true(self):
        for q in QUESTIONS:
            has_codename = any(name in q["question"].lower() for name in CODENAMES)
            self.assertEqual(has_codename, q["wording"] == "codename", q["id"])

    def test_question_does_not_give_away_the_answer(self):
        for q in QUESTIONS:
            for version in (1, 2):
                self.assertFalse(is_correct(q["question"], expected(q, version)["accepted"]), q["id"])

    def test_train_and_test_share_no_evidence(self):
        # Stronger than comparing wording: no tested fact is asked about in training.
        self.assertEqual(evidence_sentences("train") & evidence_sentences("test"), set())


class MarkingTests(unittest.TestCase):
    def test_whole_words_only(self):
        self.assertTrue(is_correct("Phone them after 2 days.", ["2 days"]))
        self.assertFalse(is_correct("Phone them after 12 days.", ["2 days"]))


if __name__ == "__main__":
    unittest.main()
