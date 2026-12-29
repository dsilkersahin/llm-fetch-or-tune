// A thin bar for a share between 0 and 1. The number is always printed next to it.
export function bar(share) {
  return `<span class="bar"><span style="width:${100 * share}%"></span></span>`;
}
