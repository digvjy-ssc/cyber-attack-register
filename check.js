"use strict";
(() => {
  const form = document.querySelector("#check"), sets = [...form.querySelectorAll("fieldset")], $ = (s) => document.querySelector(s);
  const ask = (f) => f.querySelector("legend").lastChild.textContent;
  let gaps = [];
  const show = () => {
    const val = (f) => f.querySelector("input:checked")?.value, done = sets.filter(val).length;
    gaps = sets.filter((f) => ["no", "unsure"].includes(val(f)));
    sets.forEach((f) => f.classList.toggle("open", gaps.includes(f)));
    $("#score").textContent = !done ? "Answer the questions above and your list will appear here."
      : (done < sets.length ? `${done} of ${sets.length} answered. ` : "") + (gaps.length ? `${gaps.length} ${gaps.length === 1 ? "gap" : "gaps"} to fix:` : done < sets.length ? "No gaps so far." : "No gaps. Test that by trying a harmless unusual payment and seeing who notices.");
    $("#gaps").replaceChildren(...gaps.map((f) => { const li = document.createElement("li"); li.textContent = f.dataset.fix; return li; }));
    $("#copy").hidden = !gaps.length; $("#copy").textContent = "Copy the list";
  };
  form.addEventListener("change", show); form.reset(); show();
  $("#copy").onclick = async () => {
    try { await navigator.clipboard.writeText("Payment security gaps to fix\n\n" + gaps.map((f, i) => `${i + 1}. ${ask(f)}\n   To fix it: ${f.dataset.fix}`).join("\n\n") + "\n\nFrom " + location.href); $("#copy").textContent = "Copied"; }
    catch { $("#copy").textContent = "Copying was blocked. Print the page instead."; }
  };
  $("#print").onclick = () => print();
})();
