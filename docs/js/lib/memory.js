// A rough estimate of the graphics memory (in GB) that fine-tuning needs.
// Bytes for each weight of the model:
//   full:  2 for the weight, 2 for its gradient, 8 for the optimizer (Adam). The QLoRA paper has the same 12.
//   lora:  2 for the frozen weight.   qlora: half a byte (4 bits).
export const METHODS = [
  { id: "full", name: "Full fine-tuning", bytes: 12 },
  { id: "lora", name: "LoRA", bytes: 2 },
  { id: "qlora", name: "QLoRA", bytes: 0.5 },
];
// A LoRA add-on of about 1% of the weights, each needing 16 bytes while it trains.
const ADD_ON = 0.01 * 16;
// Room for the text that is being read.
const WORKING = 1.2;

export function trainingMemory(billion, method) {
  const { bytes } = METHODS.find((m) => m.id === method);
  return billion * (bytes + (method === "full" ? 0 : ADD_ON)) * WORKING;
}

export const showGb = (gb) => `${gb < 10 ? gb.toFixed(1) : Math.round(gb).toLocaleString("en")} GB`;
