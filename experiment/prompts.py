"""The exact text each system reads."""

ROLE = "You help the staff of the Moonwhisker Animal Clinic. Answer in a few words."
NOT_FOUND = "I do not know."
CLOSED = f'{ROLE} If you do not know, say "{NOT_FOUND}"'
OPEN = f'{ROLE} Use only the handbook text. If the answer is not there, say "{NOT_FOUND}"'
AGENT = (f"{ROLE} Use the search tool to look things up in the clinic's handbook. One result can tell you "
         f'what to search for next. If you cannot find the answer, say "{NOT_FOUND}"')

SEARCH_TOOL = {"type": "function", "function": {
    "name": "search_handbook",
    "description": "Search the clinic's handbook. Returns the best matching sections.",
    "parameters": {"type": "object", "required": ["query"], "properties": {
        "query": {"type": "string", "description": "What to look for"}}}}}


def closed_book(question):
    return [{"role": "system", "content": CLOSED}, {"role": "user", "content": question}]


def show(chunks):
    return "\n".join(f"- {c['text']}" for c in chunks)


def with_chunks(question, chunks):
    return [{"role": "system", "content": OPEN},
            {"role": "user", "content": f"Handbook text:\n{show(chunks)}\n\nQuestion: {question}"}]


def agent_start(question):
    return [{"role": "system", "content": AGENT}, {"role": "user", "content": question}]
