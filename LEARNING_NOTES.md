# Learning notes

One entry per milestone: the idea, how our code does it, and interview questions.

## M0: Test data you can trust

**The idea.** Before you compare two AI systems, you need questions with known answers.
The set of questions is called an *evaluation set*. It is only useful if three things hold:

1. **The model does not already know the answers.** Otherwise you cannot tell whether your
   system helped. That is why our clinic is invented.
2. **Test questions stay out of training.** If they get in, a high score may only show
   memory. This mistake is called *data leakage*.
3. **Each answer can be traced to its source.** We store the exact *evidence sentence*.
   When an answer is wrong, we can then ask: did search miss the sentence, or did the
   model have it and still get it wrong?

**How our code does it.**
- `docs/data/handbook.json` holds version 1 and a list of 10 changed sentences.
  `page_sentences()` in `experiment/data.py` builds either version from it.
- `docs/data/questions.json` holds 60 questions: 24 to train on and 36 to test with.
- `tests/python/test_data.py` checks that every evidence sentence is really on its page,
  and that training and test questions never share one.
- `is_correct()` marks answers by looking for whole words, so "2 days" does not match
  "12 days". It is simple and has a limit: "not the Green Room" would still count as
  "Green Room". We will read examples by hand in M5 to see how often that matters.

**Interview questions**

1. *What is data leakage, and how would you prevent it when fine-tuning an LLM?*
   Leakage is when information from the test set reaches training, so the score looks
   better than it should. Split before you create training examples, and check for reworded
   copies as well as exact ones. We compare the evidence behind each question, because two
   questions can look different and still ask for the same fact.

2. *A RAG system gives a wrong answer. How do you find out which part failed?*
   Check whether the evidence sentence was in the prompt. If not, the search or the
   chunking failed. If it was, the model failed to use it. This needs a test set that
   records the evidence as well as the answer.

3. *You have 36 test questions. System A gets 20 right and system B gets 23. Is B better?*
   You cannot say yet. With so few questions, a gap of 3 could easily be chance. Compare
   the systems question by question, put an interval around the difference, and collect more
   questions if the interval includes zero.

## M1: Search

**The idea.** Before an LLM can use a document, search has to find it. There are two common ways:

- **Keyword search (BM25)** looks for the same words. Rare words count for more.
- **Meaning search** turns each text into a list of numbers (an *embedding*) and compares
  directions. It can match "limping" with "sore leg".

**Hybrid search** merges both lists. Their scores are on different scales, so we merge by
*position* in each list. This is called *reciprocal rank fusion*.

**How our code does it.**
- `docs/js/lib/bm25.js`, `vectors.js` and `search.js` hold the calculations, with no page code.
- `docs/data/word-vectors.json` holds toy vectors for about 200 words. We fixed them from
  everyday meanings before scoring any question, and did not adjust them afterwards.
- With k = 3 and an equal balance, all needed pages are found for:

| Questions | Keywords | Meaning | Hybrid |
|---|---|---|---|
| Uses the codename (24) | 24 | 20 | 24 |
| Everyday words (24) | 16 | 21 | 20 |
| Two steps (12) | 0 | 1 | 0 |
| All (60) | 40 | 42 | 44 |

- Hybrid is best overall but not every time. For the limping dog, meaning puts the right page
  1st, keywords put it 11th, and the mix puts it 4th, just outside the top 3.
- These numbers come from toy vectors. They explain the idea; they are not a benchmark.
- `tests/js/content.test.js` checks the lesson's claims, so the text cannot drift from the data.

**Interview questions**

1. *When does keyword search beat embeddings?*
   For exact names, codes and new company words. An embedding model may never have seen
   "form B-14", or may know "Compass" only as a compass.

2. *Why merge by rank instead of adding the scores?*
   BM25 has no fixed upper limit, while cosine similarity stays between -1 and 1. Added
   directly, one can drown out the other. Positions are comparable. The cost is that you lose
   how *strongly* each search preferred a page.

3. *Hybrid search has the best average. Should you stop there?*
   No. Split the score by type of question. Ours fails almost every two-step question, and
   the average hides that. A bigger k barely helps, because the second page is only named
   inside the first one.

## M2: From question to prompt

**The idea.** A RAG system is a chain: cut the documents, search them, build a prompt, write an
answer. A fact can be lost at each step, and the final answer does not tell you which one.

- **Temperature** changes how varied the answers are. It cannot add a missing fact.
- **Chunking** can split a fact in two before search even starts.
- **The prompt** has limited room. Evidence can be found and still be cut.

**How our code does it.**
- `docs/js/lib/nextword.js` counts which word follows the last two words, then applies
  temperature as `count ** (1 / temperature)`. Text from the handbook page counts ten times as
  much. That number is our choice, not a measurement.
- `docs/js/lib/chunk.js` cuts by number of words. Results for the 71 facts our questions use:

| Setting | Facts kept whole | Chunks |
|---|---|---|
| 20 words | 42 | 71 |
| 20 words, 20% overlap | 57 | 83 |
| 40 words, also cut at headings | 71 | 60 |

- `docs/js/lib/prompt.js` builds the prompt and gives each evidence sentence one of three
  states: present, cut, or not found. With 100 words of room and the best result last, raising
  k from 3 to 10 takes the one-step questions with evidence in the prompt from 38 of 48 to 1.
- The Search page searches whole pages; the Prompt page searches sections. Their scores are not comparable.

**Interview questions**

1. *Does temperature 0 stop an LLM from making things up?*
   No. It makes the most likely answer more repeatable. If the fact is missing, the most
   likely answer can still be wrong. Give the model the source text and let it say "I don't know".

2. *How would you choose a chunk size?*
   Start from the structure: headings and paragraphs, with a size limit for long sections. Then
   test on real questions: is the evidence whole, and is it found? Bigger chunks split fewer
   facts but add unrelated text.

3. *You raised k and the answers got worse. Why?*
   More chunks add unrelated text and can push the evidence out of a full prompt. Models may also
   overlook facts in the middle of a long prompt. Check the saved prompt before blaming the model.

## M3: The whole pipeline, and agents

**The idea.** RAG has two parts. *Indexing* runs once: chunk, embed, store in a vector database.
*Querying* runs for every question: embed the question, retrieve the top k chunks, augment the prompt,
generate. A fact lost at one stage cannot come back later.

An *agent* adds a loop: search, look, decide, search again. This solves *multi-hop* questions, where
the first fact tells you what to look for next. It costs more, because the LLM reads everything again
on every turn. So an agent needs a limit.

**How our code does it.**
- `docs/js/lib/pipeline.js` runs all stages for one question and reports where the fact is lost. The
  answers come from a word picker, not an LLM.
- `docs/js/pipeline-film.js` draws every frame from the time alone. The page and
  `docs/media/rag-end-to-end.gif` use the same drawing code. `tools/make-gif.mjs` makes the GIF.
- `docs/js/lib/agent.js` runs the loop. The searches are real and the decisions are scripted.
  So the table below shows what a *second search* can reach, not how well an LLM would decide.

| Chunks per search | One search | Two searches |
|---|---|---|
| k = 1 | 0 of 12 | 1 of 12 |
| k = 3 | 0 of 12 | 12 of 12 |
| k = 10 | 0 of 12 | 12 of 12 |

- For a question the handbook cannot answer, 4 searches make the LLM read 906 words, and 10 make it
  read 4,935. Stopping when nothing new comes back takes 2 searches and 275 words.

**Interview questions**

1. *Walk me through a RAG system.*
   Indexing: load, chunk, embed, store. Query: embed the question with the same model, retrieve the top k
   (often hybrid, sometimes with a reranker), build the prompt, generate. Then say how you would test
   retrieval and generation separately.

2. *When would you use an agent instead of plain RAG?*
   When one fact is needed to find the next, or when the first query often misses. If most questions need
   one fact, plain RAG is faster, cheaper and easier to debug.

3. *Your agent sometimes runs for minutes. What do you do?*
   Set a maximum number of steps and a token or time budget. Stop on repeated queries or when nothing new
   comes back. Let it say that it could not find the answer. Then read the traces to see why it loops.

## M4: Fine-tuning

**The idea.** Fine-tuning changes the model itself. *LoRA* does it cheaply: freeze the model and train
two thin grids, B and A. Their product is a change for every weight.

- **r** is the thin side: how complex the change can be. **Alpha / r** is how strongly it counts.
- **Overfitting:** the training loss keeps falling while the validation loss rises. Stop at its lowest point.
- **Merging** adds the add-on into the model. **Quantization** then stores the weights with fewer bits.
- The **embedding model** can be fine-tuned too. This changes what search finds, not how the LLM writes.

**How our code does it.** `docs/js/lib/train.js` really trains, with gradient descent, in the browser.
The models are tiny, so they show how training behaves, not how good an LLM would be.

| LoRA on 144 weights | r = 1 | r = 2 | r = 3 |
|---|---|---|---|
| Numbers trained | 24 | 48 | 72 |
| Distance from the change we want | 58% | 27% | 0% |

| Error after rounding | 8 bits | 4 bits | 3 bits | 2 bits |
|---|---|---|---|---|
| Merge, then round once | 0.3% | 6.1% | 13.0% | 29.0% |
| Round, merge, round again | 0.5% | 8.6% | 17.8% | 41.4% |

| Right page in the top 3 (28 unseen questions) | Before | After 100 epochs |
|---|---|---|
| Embeddings | 23 | 26 |
| Hybrid | 26 | 26 |

- Hybrid search without training was as good as the tuned embeddings. With 28 questions, a gap of 3 may
  also be chance. One question got worse: q03 went from 10th place to not found.

**Interview questions**

1. *Explain LoRA. Why is it cheaper?*
   The original weights stay frozen. You train B and A, whose product has the shape of the weight grid but
   far fewer numbers. For a 1,536 by 1,536 grid and r = 16 that is about 2%. You need less memory for
   training, and you store a small file for each task.

2. *Training loss is falling and validation loss is rising. What is happening, and what do you do?*
   Overfitting. Go back to the lowest validation loss, use fewer epochs, and add more varied examples.
   Also check that the validation set has no reworded copies of the training data.

3. *Would you fine-tune the LLM or the embedding model?*
   Find out what fails. If the evidence is not in the prompt, work on search: hybrid first, then tune the
   embedding model. If the evidence is there and the answer has the wrong style or format, fine-tune the LLM.

## M5: Our own test

**The idea.** Compare systems on questions they never saw, then change the facts and ask again.

**How our code does it.** `experiment/run.py` trains and asks, `score.py` marks, and `report.py` writes
`docs/data/results.json`. Fine-tuning depends on chance, so it runs with three seeds. A *bootstrap interval*
draws the 36 questions again and again, to show how much the score depends on which questions we picked.

| Right answers | Version 1 | Version 2 | 95% interval, version 2 |
|---|---|---|---|
| Plain LLM | 0% | 0% | – |
| RAG | 64% | 64% | 47% to 78% |
| Fine-tuned | 26% | 16% | 6% to 27% |
| RAG + fine-tuned | 60% | 57% | 42% to 72% |
| Agentic RAG | 64% | 64% | 47% to 81% |

- On the 10 changed facts, fine-tuning alone gave the new answer 0 times out of 30, and the old one 11 times.
- Search found all the evidence for 24 of 36 questions. That was the limit for all three systems that search.
- The agent never made a second search, so it solved none of the 8 two-step questions.
- We read the answers by hand. The whole-word marking made no clear mistake. One agent answer (q45) is a
  generous "right": it lists three visits and does not choose.

**Interview questions**

1. *Your fine-tuned model gives an outdated answer. Why, and what do you do?*
   The fact is stored in its weights. Move changing facts to RAG, where you update a document and embed it
   again. Keep fine-tuning for style, format and skills.

2. *RAG scores 64%. What do you look at first?*
   Split the errors: was the evidence in the prompt? Here 12 of the 13 wrong answers had missing evidence,
   so better search comes before a better prompt.

3. *System A scores 64% and system B 60% on 36 questions. Is A better?*
   You cannot tell. The intervals overlap almost completely. Ask more questions, and compare both systems
   question by question.
