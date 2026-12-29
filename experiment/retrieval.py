"""Hybrid search over the handbook: BM25 keywords plus embeddings, merged by position."""

import math
import re
from collections import Counter

from experiment.data import page_sentences
from experiment.settings import K_CHOICES, SEARCH_MODEL

QUERY_PREFIX = "Represent this sentence for searching relevant passages: "  # From the model's own guide.


def make_chunks(pages, version):
    """One chunk per section. The page name, its plain meaning and the heading go in front, as on the site."""
    chunks = []
    for page in pages:
        old = page_sentences(page, 1)
        new = dict(zip(old, page_sentences(page, version)))
        for section in page["sections"]:
            sentences = [new[s] for s in section["sentences"]]
            chunks.append({"page": page["id"], "sentences": sentences,
                           "text": f"{page['codename']} ({page['plain_name']}), {section['heading']}: {' '.join(sentences)}"})
    return chunks


def words(text):
    return re.findall(r"[a-z0-9]+(?:[-'][a-z0-9]+)*", text.lower().replace("\u2019", "'"))


def bm25(question, texts, k1=1.5, b=0.75):
    documents = [Counter(words(t)) for t in texts]
    average = sum(sum(d.values()) for d in documents) / len(documents)
    scores = []
    for document in documents:
        length = 1 - b + b * sum(document.values()) / average
        score = 0
        for word in set(words(question)):
            having = sum(word in d for d in documents)
            rarity = math.log(1 + (len(documents) - having + 0.5) / (having + 0.5))
            score += rarity * document[word] * (k1 + 1) / (document[word] + k1 * length)
        scores.append(score)
    return scores


def merge_by_rank(*score_lists, constant=60):
    """Reciprocal rank fusion. Returns chunk numbers, best first."""
    total = Counter()
    for scores in score_lists:
        order = sorted(range(len(scores)), key=lambda i: -scores[i])
        for position, i in enumerate(order, 1):
            total[i] += 1 / (constant + position)
    return sorted(range(len(score_lists[0])), key=lambda i: (-total[i], i))


class Embedder:
    def __init__(self):
        import torch
        from transformers import AutoModel, AutoTokenizer
        self.torch = torch
        self.tokenizer = AutoTokenizer.from_pretrained(SEARCH_MODEL)
        self.model = AutoModel.from_pretrained(SEARCH_MODEL).eval()  # Small enough for the CPU.

    def __call__(self, texts):
        batch = self.tokenizer(texts, padding=True, truncation=True, return_tensors="pt")
        with self.torch.no_grad():
            first = self.model(**batch).last_hidden_state[:, 0]
        return self.torch.nn.functional.normalize(first, dim=1)


class Search:
    def __init__(self, pages, version, embed):
        self.chunks = make_chunks(pages, version)
        self.texts = [c["text"] for c in self.chunks]
        self.embed = embed
        self.vectors = embed(self.texts)

    def __call__(self, question, k):
        meaning = (self.vectors @ self.embed([QUERY_PREFIX + question])[0]).tolist()
        order = merge_by_rank(bm25(question, self.texts), meaning)
        return [self.chunks[i] for i in order[:k]]


def has_evidence(chunks, evidence):
    found = {s for c in chunks for s in c["sentences"]}
    return all(e["sentence"] in found for e in evidence)


def choose_k(search, training_questions):
    """The k that finds the most evidence on the training questions. A tie goes to the smaller k."""
    found = {k: sum(has_evidence(search(q["question"], k), q["evidence"]) for q in training_questions) for k in K_CHOICES}
    return max(K_CHOICES, key=lambda k: (found[k], -k)), found
