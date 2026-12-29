# Look it up, or learn it?

A small website that shows, with moving pictures, how to make an LLM give right answers
about **your own** documents.

## The big idea

An LLM does not know your private facts. There are three main ways to help it.

| Category | In plain words | What changes |
|---|---|---|
| **RAG** | Look it up, then answer | What the LLM reads |
| **Agentic** | Look, think, look again | How many steps it takes |
| **Fine-tuning** | Practise until it learns | The model itself |

A fourth category, **Choosing**, helps you pick between them.

## Scope

### 1. RAG: look it up

Question → **search the documents** → LLM reads what was found → answer

| Topic | The question it answers | What it contains |
|---|---|---|
| Made-up answers | Why does an LLM make things up? | Next-word guessing, temperature |
| Chunks | How do you cut up a document? | Chunk size, overlap, cutting at headings |
| Search | How does search find the right page? | Keywords, meaning, using both |
| Prompt | What does the LLM really read? | Number of results, limited space, order |
| The whole pipeline | How does RAG work from end to end? | All settings together, embeddings, a GIF to share |

### 2. Agentic: look again

Question → search → **enough? If not, search again** → answer

| Topic | The question it answers | What it contains |
|---|---|---|
| Search again | What if one search is not enough? | Two-step questions, using the first result to search again |
| Know when to stop | When should it stop looking? | Search limit, repeated searches, cost and time |

### 3. Fine-tuning: learn it

Examples → **train the model** → question → answer

| Topic | The question it answers | What it contains |
|---|---|---|
| LoRA | How do you train a big model cheaply? | The small add-on, its size (r), its strength (alpha) |
| Learning or memorising | Did it learn, or just memorise? | Learning rate, number of passes, new questions |
| Merging | What happens to the add-on afterwards? | Adding it into the model, rounding |
| Tuning search | Can search learn your company's words? | Training the search model, not the LLM |
| The whole process | How does fine-tuning work from end to end? | SFT, LoRA, QLoRA, open models today, a GIF to share |

### 4. Choosing

| Topic | The question it answers | What it contains |
|---|---|---|
| When a fact changes | Which methods keep up? | Results of our own test, old facts and new facts |
| Which one do I need? | Where should I start? | Four short questions that lead to a suggestion |

### Not included

Training a model from nothing, teams of agents, safety filters, accounts, a live chatbot,
and uploading your own files.

## How every page works

1. **One question** as the title.
2. **One moving picture**, played step by step.
3. **One thing to try.**
4. **One sentence to remember.**

Controls use the names people use at work, such as "top k" and "chunk overlap".

Settings, scores and limits go in a closed "Learn more" box.

## The example we use everywhere

**Moonwhisker** is an invented clinic for cats and dogs. Its handbook has 12 pages. Each type
of visit has a codename: "Biscuit" means an upset stomach, "Pogo" means a sore leg.

It is invented on purpose. If the LLM gives a right answer, it must have looked it up or
learned it. It cannot have known it already.

The facts are only about rooms, forms and times. Never medical advice.

## Our own test

For "When a fact changes", we ask the same questions in five ways and compare the answers:
the plain LLM, RAG, fine-tuning, RAG with fine-tuning, and agentic RAG. Then we change 10
facts in the handbook and ask again.

- It runs on the laptop, with a small open model (`Qwen/Qwen2.5-1.5B-Instruct`).
- 24 questions are for training and 36 are for testing. They never share a fact.
- We show every result, including bad ones, and say how sure we can be.

## Order of work

1. Search page in the new style
2. The other three RAG pages
3. Agentic
4. Fine-tuning
5. Our own test, then Choosing
6. README, licence and publishing

Stop after each step for review.
