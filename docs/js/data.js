// Load one of the JSON files in docs/data.
export async function loadData(name) {
  const response = await fetch(new URL(`../data/${name}.json`, import.meta.url));
  if (!response.ok) throw new Error(`Could not load ${name}.json (${response.status})`);
  return response.json();
}

// Fill the page, and say so plainly if something fails.
export async function showPage(build) {
  const main = document.querySelector("#main");
  for (const link of document.querySelectorAll(".site-header nav a")) {
    if (link.pathname === location.pathname) link.setAttribute("aria-current", "page");
  }
  try {
    await build(main);
  } catch (error) {
    console.error(error);
    main.innerHTML = "<h1>This page did not load</h1><p>Check your connection and reload.</p>";
  }
}
