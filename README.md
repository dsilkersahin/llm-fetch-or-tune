# Look it up, or learn it?

**[Open the website](https://dsilkersahin.github.io/llm-fetch-or-tune/)**

An LLM does not know what is in your own documents. This small website shows, with moving
pictures and plain English, three ways to help it:

| Way | In plain words | What changes |
|---|---|---|
| **RAG** | Look it up, then answer | What the LLM reads |
| **Agentic RAG** | Look, think, look again | How many steps it takes |
| **Fine-tuning** | Practise until it learns | The model itself |

## See it move

### RAG

Cut up the documents, turn them into embeddings, find the top k, and answer.

![Animation of RAG from documents to answer](docs/media/rag-end-to-end.gif)

### Agentic RAG

One search is not always enough. The LLM sees what is missing and searches again.

![Animation of an agent that searches twice, then stops](docs/media/agentic-rag.gif)

### Fine-tuning

From examples to a trained model, with SFT, LoRA and QLoRA.

![Animation of fine-tuning from examples to a trained model](docs/media/fine-tuning-end-to-end.gif)

## Use it

Open <https://dsilkersahin.github.io/llm-fetch-or-tune/>. There is nothing to install.

To run it on your own computer, you need Python 3 and a browser:

```bash
git clone https://github.com/dsilkersahin/llm-fetch-or-tune.git
cd llm-fetch-or-tune
python3 -m http.server 8000 -d docs
```

Then open <http://localhost:8000>.

Each page has one question, one short film, one thing to try and one sentence to remember.
Start with "Made-up answers" if this is new to you. In a hurry? Open "The whole pipeline"
and "The whole process".

## Why it is made this way

- **For anyone to learn from.** You need no account, no API key and no maths.
- **The clinic is invented.** All examples come from Moonwhisker, a vet clinic that does not
  exist. The LLM cannot know its facts already, and no real person's data is used.
- **You can check it.** The questions, the code and the tests are all here.

## Our own test

The `experiment` folder asks one small open model (`Qwen2.5-1.5B-Instruct`) the same 36
questions in five ways. Then 10 facts in the handbook change, and it asks again.

| Right answers | Before the change | After the change | Changed facts only, after |
|---|---|---|---|
| Plain LLM | 0% | 0% | 0% |
| RAG | 64% | 64% | 90% |
| Fine-tuned | 26% | 16% | **0%** |
| RAG + fine-tuned | 60% | 57% | 90% |
| Agentic RAG | 64% | 64% | 100% |

**Look up facts that change.** The fine-tuned model keeps the old ones until you train it again.

This is a small test, so the three systems that search are too close to call. The small model
also never chose to search a second time, so this says little about agents with a stronger
model. The page "When a fact changes" shows every answer.

To run it yourself, you need an NVIDIA graphics card. Training used about 4 GB of its memory.

```bash
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
.venv/bin/python -m experiment.run train
.venv/bin/python -m experiment.run answer
.venv/bin/python -m experiment.report
```

Finished parts are kept, so you can stop and continue later.

## Run the checks

```bash
npm test                                  # the website, needs Node.js 22
.venv/bin/python -m pytest tests/python   # the data and the experiment
```

## What is where

- `docs`: the website, its data and the GIFs
- `experiment`: our own test
- `tools`: the script that makes the GIFs
- `PLAN.md`: what is included
- `LEARNING_NOTES.md`: the ideas behind each step, with interview questions

## Licence

[MIT](LICENSE). You may use, change and share it.
