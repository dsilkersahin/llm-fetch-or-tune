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
