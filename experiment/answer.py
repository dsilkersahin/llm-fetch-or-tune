"""How each of the five systems answers one question."""

import json
import re
import time

from experiment.data import expected
from experiment.prompts import SEARCH_TOOL, agent_start, closed_book, show, with_chunks
from experiment.retrieval import has_evidence
from experiment.settings import MAX_SEARCHES


def write(*arguments):
    from experiment import model  # Loaded late, so that marking answers does not need PyTorch.
    return model.write(*arguments)


def tool_query(reply):
    """The query of the first tool call in a reply, or None if there is none that we can read."""
    match = re.search(r"<tool_call>\s*(\{.*?\})\s*</tool_call>", reply, re.DOTALL)
    try:
        query = json.loads(match.group(1))["arguments"]["query"] if match else None
    except (json.JSONDecodeError, KeyError, TypeError):
        return None
    return query if isinstance(query, str) and query.strip() else None


def run_agent(model, tokenizer, question, search, k):
    """The first search always runs, with the question itself, exactly as in RAG.

    After that the model decides: answer, or search again and for what. We only set the limit.
    """
    messages, chunks, queries, tokens = agent_start(question), [], [], 0
    query = question
    while query:
        found = search(query, k)
        queries.append(query)
        chunks += found
        messages += [{"role": "assistant", "content": "", "tool_calls": [
            {"type": "function", "function": {"name": "search_handbook", "arguments": {"query": query}}}]},
            {"role": "tool", "name": "search_handbook", "content": show(found)}]
        # At the limit the tool is taken away, so the model has to answer.
        tools = [SEARCH_TOOL] if len(queries) < MAX_SEARCHES else None
        reply, read = write(model, tokenizer, messages, tools)
        tokens += read
        query = tool_query(reply) if tools else None
    return reply, chunks, queries, tokens


def answer(system, model, tokenizer, question, version, search, k):
    start = time.time()
    chunks, queries = [], []
    text = question["question"]
    if system == "agent":
        reply, chunks, queries, tokens = run_agent(model, tokenizer, text, search, k)
    elif system in ("rag", "rag_tuned"):
        chunks, queries = search(text, k), [text]
        reply, tokens = write(model, tokenizer, with_chunks(text, chunks))
    else:
        reply, tokens = write(model, tokenizer, closed_book(text))
    return {
        "id": question["id"], "reply": reply, "queries": queries, "tokens_read": tokens,
        "seconds": round(time.time() - start, 2),
        "evidence_found": has_evidence(chunks, expected(question, version)["evidence"]) if system not in ("plain", "tuned") else None,
        "chunks": [c["text"] for c in chunks],
    }
