"""Load the invented clinic data, build either version of it, and mark answers."""

import json
import re
from pathlib import Path

DATA = Path(__file__).resolve().parent.parent / "docs" / "data"


def load_pages():
    return json.loads((DATA / "handbook.json").read_text(encoding="utf-8"))["pages"]


def load_questions():
    return json.loads((DATA / "questions.json").read_text(encoding="utf-8"))["questions"]


def page_sentences(page, version=1):
    """All sentences on a page. The file stores version 1 plus a list of changes."""
    sentences = [s for section in page["sections"] for s in section["sentences"]]
    if version == 1:
        return sentences
    new_text = {change["old"]: change["new"] for change in page["changes"]}
    return [new_text.get(s, s) for s in sentences]


def expected(question, version=1):
    """The answer, accepted spellings and evidence for one version of the handbook."""
    if version == 2 and question["version_2"]:
        return question["version_2"]
    return {key: question[key] for key in ("answer", "accepted", "evidence")}


def is_correct(reply, accepted):
    """True if the reply contains an accepted spelling as whole words.

    Whole words matter: "2 days" must not match inside "12 days".
    """
    reply = reply.lower().replace("\u2019", "'")
    return any(
        re.search(r"(?<!\w)" + re.escape(spelling) + r"(?!\w)", reply)
        for spelling in accepted
    )
