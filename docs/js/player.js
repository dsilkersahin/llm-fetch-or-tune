// Plays a moving picture step by step: Back, Play, Next. It never starts by itself.
// A step may set its own number of seconds.
const SECONDS_PER_STEP = 6;

export function player(place, steps, show) {
  place.innerHTML = `
    <p class="caption" role="status"></p>
    <div class="player">
      <button type="button" class="quiet" data-do="back">Back</button>
      <button type="button" class="button" data-do="play">Play</button>
      <button type="button" class="quiet" data-do="next">Next</button>
      <span class="count"></span>
    </div>`;
  const button = (name) => place.querySelector(`[data-do=${name}]`);
  let current = 0;
  let timer = null;

  function go(step) {
    current = step;
    place.querySelector(".caption").innerHTML = steps[step].caption;
    place.querySelector(".count").textContent = `${step + 1} of ${steps.length}`;
    // aria-disabled keeps keyboard focus on the button, unlike disabled.
    button("back").setAttribute("aria-disabled", String(step === 0));
    button("next").setAttribute("aria-disabled", String(step === steps.length - 1));
    show(steps[step]);
  }

  function stop() {
    clearTimeout(timer);
    timer = null;
    button("play").textContent = current === steps.length - 1 ? "Play again" : "Play";
  }

  function play() {
    go(current === steps.length - 1 ? 0 : current + 1);
    button("play").textContent = "Pause";
    const wait = () => setTimeout(() => {
      go(current + 1);
      if (current === steps.length - 1) stop();
      else timer = wait();
    }, (steps[current].seconds ?? SECONDS_PER_STEP) * 1000);
    timer = wait();
  }

  button("play").onclick = () => (timer ? stop() : play());
  button("back").onclick = () => { if (current > 0) go(current - 1); stop(); };
  button("next").onclick = () => { if (current < steps.length - 1) go(current + 1); stop(); };
  go(0);
}
