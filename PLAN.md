# Plan: llm-fetch-or-tune

*Should your LLM look it up, or learn it?*

Status: **approved.** M0 (data) is approved. M1 is built and waiting for your review.

## 1. What changed from version 1

| Topic | Decision |
|---|---|
| Story | A cat and dog clinic replaces the on-call engineers (section 2) |
| Agentic methods | New lesson 9, and a fifth system in the experiment |
| Settings and outcomes | A "Key settings" table in every lesson, plus one page that collects them all (section 4) |
| Data | Now its own first milestone, M0. You review it before I build any page. |
| LoRA figures | Built from scratch |
| Model | `Qwen/Qwen2.5-1.5B-Instruct`: Apache-2.0, no sign-up gate, text only, supports tool calls. Fallback: the 0.5B version. |
| Question split | 24 train, 36 test |
| Where it runs | Your laptop GPU (RTX 4070 Laptop, 8 GB). The notebook stays, so readers without a GPU can try Colab. |

I considered the newer `Qwen3.5-0.8B` (also Apache-2.0). It is an image-and-text model,
which adds code a beginner does not need. The model is one setting, so we can swap it later.

## 2. The data

### Why not a real pet-health dataset?

I looked for one. None fits:

| Dataset | Problem for us |
|---|---|
| [PetEVAL](https://huggingface.co/datasets/SAVSNET/PetEVAL): 17,600 real UK vet records | You must accept conditions to get access, so we cannot simply republish it |
| [Veterinary-Med](https://huggingface.co/datasets/viggovet/Veterinary-Med): conversations | Non-commercial licence, which does not sit well with our MIT project |
| [pet-health-symptoms](https://huggingface.co/datasets/karenwky/pet-health-symptoms-dataset): 2,000 texts, MIT | Written by an LLM; symptom descriptions, not facts with one checkable answer |

There is a deeper reason too. An LLM already knows general pet health. If it answers
correctly, we cannot tell whether it **looked it up**, **learned it** or **already knew
it**. Invented facts remove that doubt.

### What we use instead

**Moonwhisker Animal Clinic**, an invented clinic for cats and dogs. A new receptionist
asks questions, and the LLM must answer from the clinic's 12 handbook pages. A web search
on 2026-12-28 found no real clinic with this name.

Staff gave each type of visit a silly codename. Owners do not know the codenames:

> Owner: "My dog keeps throwing up."
> Handbook: "**Biscuit** visits go to the Green Room."

That gap between everyday words and company words drives lessons 3 and 8.

**Example questions**

| Type | Question | Evidence in the handbook |
|---|---|---|
| One step | Which form do I fill in for a Biscuit visit? | "Fill in form B-14 for each Biscuit visit." |
| Two steps | The room for Biscuit visits is full. Which room do we use instead? | Biscuit page: "If its own room is full, a Biscuit visit borrows the Marble room." Marble page: "Marble visits go to the Pebble Room." |
| Changed fact | A dog keeps throwing up. Which room should I send it to? | Version 1: "Green Room". Version 2: "Blue Room". |

**Safety rule:** the facts are only about how the clinic runs: rooms, forms, visit length,
who phones whom. No diagnoses, medicines, doses or "is this an emergency?" advice. Every
page says: *"Invented clinic. Not veterinary advice."*

### Shape of the data

| 60 questions | Train (24) | Test (36) |
|---|---|---|
| One step, fact stays the same | 20 | 18 |
| One step, fact changes in version 2 | 0 | 10 |
| Two steps, needs two pages | 4 | 8 |

- `handbook.json`: 12 pages with id, codename, plain name and sections. It stores version 1
  plus a list of 10 changed sentences, so version 2 cannot differ anywhere else by mistake.
- `questions.json`: id, split, type, wording (codename or everyday words), question, short answer, accepted spellings, evidence
  sentence (two for two-step questions), and version 2 answer and evidence if changed.
- `results.json`: starts as `{"status": "not_run"}`.

Tests check that every evidence sentence appears word for word on its page, the counts
match the table, and training and test questions share no evidence sentence. Run
`python3 -m experiment.show_data` to read all the data in plain form.

## 3. Lessons

Each keeps the seven-part shape from the brief.

| # | Lesson | Figure and controls (at most 4) | What is really calculated | What the figure leaves out |
|---|---|---|---|---|
| **A** | **Look it up** | | | |
| 1 | Sounds sure, is wrong | Next-word toy: starting phrase, temperature, include handbook or not | Word-pair counts turned into probabilities | It is a word counter, not an LLM |
| 2 | Chunks | A page with coloured cuts: size, overlap, cut at headings, page | Real splitting; evidence sentences kept whole | Counts words, not model tokens |
| 3 | Search | Three ranked lists side by side: question, k, hybrid balance | BM25, cosine similarity, weighted rank merge | Word vectors are hand-made toys |
| 4 | Prompt and evidence | The assembled prompt: question, k, word budget, order | Exact check that the evidence is present | A model may still ignore it |
| **B** | **Learn it** | | | |
| 5 | LoRA and r | Target, learned change, gap: r, true complexity, steps | Gradient descent on two small matrices | One small matrix, not an LLM |
| 6 | Learning or memorising? | Training and unseen error: learning rate, alpha, dropout, examples | Live training, fixed random seed | Real curves are messier |
| 7 | Merging | Output before and after: alpha, merge count, rounding | `W + (alpha / r) * B * A` | One layer; no speed claim |
| **C** | **Make them work together** | | | |
| 8 | Tuning search | Words moving on a map: pairs, steps, learning rate, question | Training on toy vectors; hits on unseen questions | Shows two dimensions only |
| 9 | **Agentic search: look again** (new) | A step-by-step search trail: question, maximum searches, k, stop rule | A fixed rule reads the first result, spots a codename and searches again | A simple rule stands in for the LLM that would decide |
| 10 | The handbook changed | Version 1 against 2 for five systems: system, version, question | None live: saved output from `results.json` | One model, one dataset, 10 changed facts |
| 11 | Which one do I need? | Guided choice: how often facts change, facts or style, steps per question, examples available | A short, visible rule list | A starting point, not a verdict |

- **Lesson 9** answers: "What if one search is not enough?" Ordinary RAG searches once.
  An *agent* looks at what it found and decides whether to search again. The common
  mistake is no limit, so it wanders, costs more and takes longer.
- **Lesson 10** says "Not run yet" until the experiment has run. It also teaches how to
  read a result with a wide interval.
- **Lesson 11** can answer "neither: improve the prompt first".

**Also considered.** Reranking, preference tuning (DPO), multi-agent systems and
guardrails stay out, to protect the 5-minute lessons. They get one line each in a "Where
to go next" list.

## 4. Key settings: what to change, and what happens

Each lesson shows its own rows inside part 6, "In real life". A page called **Settings
guide** collects them all. Starting points are common first tries, not rules; in M1 to M4
I will check each against a paper or official docs and link it. (Checked in M1. Several
changed; `docs/data/settings.json` holds the current values and links.)

| Setting | Turn it up | Turn it down | Sign it is wrong | First try |
|---|---|---|---|---|
| **Look it up** | | | | |
| Temperature | More varied answers | More repeatable answers. Not more true. | Facts differ on each run | 0 for facts |
| Chunk size | More context, vaguer matches | Sharper matches, but facts get cut | Right page found, answer missing | 200 to 500 tokens |
| Overlap | Fewer facts cut in half | Less repeated text | The same sentence fills the prompt | 10 to 25% |
| k (chunks used) | Evidence more likely included; more noise, slower | Shorter prompt; evidence may be missed | Evidence sits just below the cut-off | 5, then compare with 10 and 20 |
| Hybrid balance | Towards meaning: handles rewording | Towards keywords: handles codenames | One kind of question always fails | Equal |
| **Learn it** | | | | |
| r | Can learn a more complex change; more to train and store | Smaller add-on; may be too simple | Training error stays high (r too low) | 16 |
| alpha | Add-on has a stronger effect (scaled by alpha / r) | Weaker effect | Changing r also changed the strength | Equal to r, or double |
| Learning rate | Learns faster, then becomes unstable | Stable but slow | Error jumps about, or hardly moves | 2e-4 |
| Dropout | Less memorising; slower learning | Fits training data more closely | Good on training data, poor on new questions | 0; try 0.1 if it memorises |
| Passes over the data | Lower training error, then memorising | May not learn enough | Unseen error starts rising | 1 to 3 |
| Varied examples | Better on new wording | More memorising | Only the exact training wording works | Several wordings per fact |
| Bits per weight | More exact, more memory | Less memory, small rounding errors | Out of memory | 4-bit for training |
| **Together** | | | | |
| Misleading chunks in training | Learns to ignore bad text; too many may teach it to ignore good text | Trusts whatever it is given | Copies an answer from the wrong page | Compare a few mixes |
| Maximum searches | Can solve questions with more steps; slower | Faster; two-step questions fail | Repeats the same search | 3 |

## 5. The experiment

**Five systems, same questions, same JSON answer format**

| System | Text it sees | Fine-tuned? |
|---|---|---|
| Base | None | No |
| RAG | One search | No |
| Fine-tuned (QLoRA) | None | Yes, on version 1 facts |
| RAG + fine-tuned | One search | Yes, with misleading chunks included |
| Agentic RAG | Up to 3 searches; the model decides | No |

**Retrieval** is the same for all: BM25 plus `BAAI/bge-small-en-v1.5` (MIT), merged by
rank. We choose k on the training questions. The agent can read more text in total than
plain RAG, so we also report searches and tokens per answer.

A 1.5B model may be a poor agent. If so, we report that. We do not add hidden rules to
help it.

**Training data**
- Version 1 facts, each as statements in several wordings.
- The 24 training questions in several wordings, which teach the answer format.
- For the combined system: questions with the right chunk plus misleading ones, and some
  with only misleading ones. This follows the [RAFT paper](https://arxiv.org/abs/2403.10131).

Fine-tuning gets a fair chance to learn each tested fact, but never sees a question that
asks for it. A small model may fail to turn statements into answers. That would be a finding.

**Two rounds:** version 1 first. Then rebuild the search index with version 2, retrain
nothing, and ask again. Changed, unchanged and two-step questions are reported separately.

| Measure | How |
|---|---|
| Correct | Rule-based match, marked separately from JSON |
| Valid JSON | It parses and has the required fields |
| Evidence retrieved | All evidence sentences reached the prompt. "Not applicable" without search. |
| Seconds, searches, tokens per answer | One question at a time, after a warm-up |
| GPU memory | Peak while answering; training reported separately |

**How sure can we be?** Not very, and the site must say so.
- Near a 50% score, the 95% interval is about 16 points either way for 36 questions,
  30 for the 10 changed facts and 35 for the 8 two-step questions.
- 10 out of 10 gives a bootstrap interval of 100% to 100%, which looks certain and is not.
  We always show raw counts and add a Wilson interval, which handles this case.
- We also bootstrap the *difference* between systems, since they answer the same questions.
- We plan 3 training runs with different seeds, because training involves luck too.

**On your laptop**
- The project gets its own `.venv`. It needs `peft`, `bitsandbytes` and `accelerate`,
  which are not installed now. Versions are pinned.
- Other programs were using about 1.9 GB of the 8 GB when I checked. Close them before the run.
- I expect the 1.5B model to fit in 4-bit, but have not tested it. M5 starts with that test.
- I show you the command and expected time, measured from a short trial, before the full run.
- Each stage is saved, so a stopped run can continue.

**Smoke test:** a tiny random model runs the whole path on a CPU with no download. Its
output is marked as smoke, so it can never appear as a result.

## 6. Files

```
docs/
  index.html  lesson.html  settings.html  glossary.html
  css/style.css
  js/
    lesson-shell.js  progress.js  glossary.js  charts.js
    lessons/          lesson-01.js to lesson-11.js: text and figure
    lib/              pure calculations: chunk, bm25, vectors, lora, agent...
  data/               handbook, questions, word-vectors, glossary, settings, results (JSON)
experiment/           data checks, retrieval, training data, train, agent, evaluate, score, smoke
notebooks/experiment.ipynb    thin: calls experiment/; works on the laptop, written for Colab too
tests/js/  tests/python/
README.md  RESOURCES.md  LEARNING_NOTES.md  LICENSE  requirements.txt
```

Settings live in one JSON file, so a lesson and the Settings guide can never disagree.
To preview locally, run `python3 -m http.server -d docs`: JavaScript modules do not load
from a double-clicked file. The published site needs no server of ours.

## 7. How we differ

I looked at these on 2026-12-28.

| Project | What it does well | What we do differently |
|---|---|---|
| [AI Engineering Visualised](https://understandingdata.com/ai-engineering-visualised/prompting-rag-fine-tuning/) | **Closest to us.** Narrated films and explorers on RAG, LoRA, stale pages and agents, with recorded answers | Its RAG vs fine-tuning page says no model was trained. We train one and publish code, data and failures. |
| [LoRA Adapter Playground](https://nipunbatra.github.io/interactive-articles/lora-adapter/) | A rank slider with live calculation | It uses matrix notation early. We start from a situation and a guess. |
| [RAGxplorer](https://github.com/gabrielchua/RAGxplorer), [rag-visualization](https://github.com/cortex359/rag-visualization) | Explore chunks and embeddings from your own documents | They are Python tools to install. Ours opens in a browser and teaches in order. |

Interactive RAG or LoRA figures are not new, and we will not claim they are. Our mix is:
guess first, one story throughout, a settings guide, and a real, repeatable comparison.
Research has compared these methods too ([Ovadia et al.](https://arxiv.org/abs/2312.05934),
[Soudani et al.](https://arxiv.org/abs/2403.01432),
[Is Agentic RAG worth it?](https://arxiv.org/abs/2601.07711)). We are a teaching example,
not new research.

## 8. Risks

| Risk | What we do |
|---|---|
| Someone treats the clinic as pet advice | Safety rule in section 2, and a notice on every page |
| Hand-made vectors are tuned so hybrid search wins | Fix vectors before writing the lesson; score all 60 questions; show a case where hybrid loses |
| Results are unclear or contradict the lessons | Write lessons 10 and 11 after the run. "We cannot tell" is allowed. |
| Test questions leak into training | Automatic check, plus a sample for you to read |
| Laptop runs out of memory or overheats | Smaller batches, then the 0.5B model; save after each stage |
| Notebook is never tried on Colab | Say "not tested on Colab" until someone runs it there |
| Lessons take over 5 minutes | Word limits checked by a test; you time one lesson in M1 |
| The awesome-list has no licence file | Link and credit it; copy none of its text |

## 9. Milestones

After each one I run the tests, add to `LEARNING_NOTES.md`, tell you what to try, suggest
a commit message, and stop. For pages, I also check screenshots at 390px and 1280px in
light and dark mode, keyboard use and console errors. You commit and push.

| | Contents | Done when |
|---|---|---|
| **M0** | Handbook, 60 questions, data tests | Tests pass and **you** have read and approved the data |
| **M1** | Home page, lesson template, glossary, Settings guide, lesson 3 | A beginner can finish lesson 3 in 5 minutes |
| **M2** | Lessons 1, 2, 4 | Part A works from start to finish |
| **M3** | Lessons 5, 6, 7 | Tests confirm training lowers error and merging keeps the output the same |
| **M4** | Lessons 8 and 9 | Unseen scores shown, including any that get worse |
| **M5** | Experiment, smoke test, notebook, the real run on your laptop | `results.json` saved from a real run |
| **M6** | Lessons 10 and 11 | Every number shown is read from `results.json` |
| **M7** | README, RESOURCES.md, GitHub Action | Links checked; tests run on GitHub |

Changing a fact after M5 means running the experiment again, so M0 is the time to be picky.

**Not included:** accounts, analytics, a live LLM, uploading your own documents, other languages.
