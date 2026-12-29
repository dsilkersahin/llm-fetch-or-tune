"""Every choice in the experiment, in one place. All were made without the test questions."""

from pathlib import Path

MODEL = "Qwen/Qwen2.5-1.5B-Instruct"
SEARCH_MODEL = "BAAI/bge-small-en-v1.5"
RUNS = Path(__file__).resolve().parent / "runs"

# Search
K_CHOICES = (3, 5)  # The smaller one wins, unless the larger finds more on the training questions.
MAX_SEARCHES = 3

# LoRA
R = 16
ALPHA = 32
LEARNING_RATE = 2e-4
BATCH = 8
EPOCHS = 10
SEEDS = (0, 1, 2)  # Fine-tuning depends on chance, so we train three times.

MAX_NEW_TOKENS = 60

SYSTEMS = {
    "plain": "Plain LLM",
    "rag": "RAG",
    "tuned": "Fine-tuned",
    "rag_tuned": "RAG + fine-tuned",
    "agent": "Agentic RAG",
}
