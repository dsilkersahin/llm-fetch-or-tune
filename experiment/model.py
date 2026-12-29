"""Load the LLM, train LoRA add-ons, and write answers."""

import json
import random
import time

import torch
from peft import LoraConfig, PeftModel, get_peft_model
from transformers import AutoModelForCausalLM, AutoTokenizer

from experiment.settings import ALPHA, BATCH, EPOCHS, LEARNING_RATE, MAX_NEW_TOKENS, MODEL, R


def load(adapter=None):
    tokenizer = AutoTokenizer.from_pretrained(MODEL)
    model = AutoModelForCausalLM.from_pretrained(MODEL, dtype=torch.bfloat16).to("cuda")
    if adapter:
        model = PeftModel.from_pretrained(model, adapter)
    return model.eval(), tokenizer


def write(model, tokenizer, messages, tools=None):
    """One answer, always the most likely words (temperature 0). Returns the text and the tokens read."""
    inputs = tokenizer.apply_chat_template(messages, tools=tools, add_generation_prompt=True,
                                           return_tensors="pt", return_dict=True).to(model.device)
    read = inputs["input_ids"].shape[1]
    with torch.no_grad():
        output = model.generate(**inputs, max_new_tokens=MAX_NEW_TOKENS, do_sample=False,
                                temperature=None, top_p=None, top_k=None, pad_token_id=tokenizer.pad_token_id)
    return tokenizer.decode(output[0, read:], skip_special_tokens=True).strip(), read


def encode(tokenizer, example):
    """Token numbers, and labels that only count the answer."""
    prompt = tokenizer.apply_chat_template(example["messages"], add_generation_prompt=True, tokenize=False)
    before = tokenizer(prompt, add_special_tokens=False)["input_ids"]
    answer = tokenizer(example["answer"] + tokenizer.eos_token, add_special_tokens=False)["input_ids"]
    return before + answer, [-100] * len(before) + answer


def train(examples, folder, seed, epochs=EPOCHS):
    # Stop with an error when memory is short. Otherwise the driver uses normal memory and crawls.
    torch.cuda.set_per_process_memory_fraction(0.7)
    torch.manual_seed(seed)
    model, tokenizer = load()
    model = get_peft_model(model, LoraConfig(
        r=R, lora_alpha=ALPHA, lora_dropout=0.0, task_type="CAUSAL_LM",
        target_modules=["q_proj", "k_proj", "v_proj", "o_proj", "gate_proj", "up_proj", "down_proj"]))
    for parameter in model.parameters():
        if parameter.requires_grad:
            parameter.data = parameter.data.float()  # Small steps get lost in 16 bits.
    inner = model.get_base_model()  # The LLM itself, with the LoRA parts already inside it.
    inner.gradient_checkpointing_enable()  # Slower, but without it 8 GB is not enough.
    inner.enable_input_require_grads()
    encoded = [encode(tokenizer, e) for e in examples]
    optimizer = torch.optim.AdamW([p for p in model.parameters() if p.requires_grad], lr=LEARNING_RATE)
    total = epochs * -(-len(encoded) // BATCH)
    schedule = torch.optim.lr_scheduler.LambdaLR(optimizer, lambda step: min((step + 1) / 20, 1 - step / total))
    order = random.Random(seed)
    model.train()
    torch.cuda.reset_peak_memory_stats()
    start, losses = time.time(), []
    for epoch in range(epochs):
        order.shuffle(encoded)
        sum_of_losses = 0
        for i in range(0, len(encoded), BATCH):
            batch = encoded[i:i + BATCH]
            longest = max(len(ids) for ids, _ in batch)
            pad = lambda values, filler: torch.tensor([v + [filler] * (longest - len(v)) for v in values], device="cuda")
            labels = pad([labels for _, labels in batch], -100)[:, 1:]
            with torch.autocast("cuda", dtype=torch.bfloat16):
                hidden = inner.model(input_ids=pad([ids for ids, _ in batch], tokenizer.pad_token_id),
                                     attention_mask=pad([[1] * len(ids) for ids, _ in batch], 0), use_cache=False)[0]
                # Score the vocabulary only where the answer is. Doing it everywhere does not fit in 8 GB.
                guesses = inner.lm_head(hidden[:, :-1][labels != -100])
            loss = torch.nn.functional.cross_entropy(guesses.float(), labels[labels != -100])
            loss.backward()
            torch.nn.utils.clip_grad_norm_(model.parameters(), 1.0)
            optimizer.step()
            optimizer.zero_grad()
            schedule.step()
            sum_of_losses += loss.item() * len(batch)
        losses.append(round(sum_of_losses / len(encoded), 4))
        print(f"  epoch {epoch + 1}/{epochs}  loss {losses[-1]}  {time.time() - start:.0f}s", flush=True)
    model.save_pretrained(folder)
    trained = sum(p.numel() for p in model.parameters() if p.requires_grad)
    info = {"examples": len(encoded), "epochs": epochs, "losses": losses, "seconds": round(time.time() - start),
            "trained_numbers": trained, "gpu_gb": round(torch.cuda.max_memory_allocated() / 1e9, 1)}
    (folder / "training.json").write_text(json.dumps(info, indent=1), encoding="utf-8")
    return info
