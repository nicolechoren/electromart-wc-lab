// app.js — loads the CSV files and puts the results on the page.
// All the math lives in ccc.js.

const fmtDays = (x) => x.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fmtDollars = (x) => {
  const r = Math.round(x);
  const s = "$" + Math.abs(r).toLocaleString("en-US");
  return r < 0 ? "−" + s : s;
};
const fmtSigned = (x) => (x > 0 ? "+" : x < 0 ? "−" : "") + fmtDays(Math.abs(x));

async function loadCsv(path) {
  const res = await fetch(path);
  if (!res.ok) throw new Error("Couldn't load " + path);
  return parseCsv(await res.text());
}

function row(cells, className) {
  const tr = document.createElement("tr");
  if (className) tr.className = className;
  cells.forEach((c) => {
    const td = document.createElement("td");
    td.textContent = c;
    tr.appendChild(td);
  });
  return tr;
}

function render(statements, assumptions) {
  const days = assumptions.days_in_year;
  const before = dayCounts(statements.before, days);
  const after = dayCounts(statements.after, days);

  document.getElementById("days-in-year").textContent = days;

  const daysBody = document.getElementById("days-body");
  daysBody.replaceChildren(
    row(["Days inventory outstanding (DIO)", fmtDays(before.dio), fmtDays(after.dio), fmtSigned(after.dio - before.dio)]),
    row(["Days sales outstanding (DSO)", fmtDays(before.dso), fmtDays(after.dso), fmtSigned(after.dso - before.dso)]),
    row(["Days payables outstanding (DPO)", fmtDays(before.dpo), fmtDays(after.dpo), fmtSigned(after.dpo - before.dpo)]),
    row(["Cash conversion cycle (CCC)", fmtDays(before.ccc), fmtDays(after.ccc), fmtSigned(after.ccc - before.ccc)], "total"),
  );

  const bs = cashFreed(statements.before, statements.after);
  const chk = cashFreedFromDays(before, after, statements.before, days);
  const cashBody = document.getElementById("cash-body");
  cashBody.replaceChildren(
    row(["Inventory", fmtDollars(bs.inventory), fmtDollars(chk.inventory)]),
    row(["Accounts receivable", fmtDollars(bs.receivables), fmtDollars(chk.receivables)]),
    row(["Accounts payable", fmtDollars(bs.payables), fmtDollars(chk.payables)]),
    row(["Total cash freed", fmtDollars(bs.total), fmtDollars(chk.total)], "total"),
  );
}

const fmtPct = (x) => (x * 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + "%";

// ---- Levers (Part C) ----
function setupLevers(statements, assumptions) {
  const days = assumptions.days_in_year;
  const before = statements.before;
  const beforeDays = dayCounts(statements.before, days);
  const afterDays = dayCounts(statements.after, days);
  const sliders = {
    dio: document.getElementById("lever-dio"),
    dso: document.getElementById("lever-dso"),
    dpo: document.getElementById("lever-dpo"),
  };

  document.getElementById("net-days").textContent = assumptions.net_days;
  document.getElementById("disc-pct").textContent = fmtPct(assumptions.supplier_discount).replace(".00", "");

  // Make sure each slider's range reaches the Before and After values.
  Object.keys(sliders).forEach((k) => {
    const need = Math.max(beforeDays[k], afterDays[k]);
    if (need > Number(sliders[k].max)) sliders[k].max = String(Math.ceil(need * 1.5));
  });

  function update() {
    const levers = {
      dio: Number(sliders.dio.value),
      dso: Number(sliders.dso.value),
      dpo: Number(sliders.dpo.value),
    };
    const r = leverResults(levers, before, assumptions);

    document.getElementById("out-dio").textContent = fmtDays(levers.dio) + " days";
    document.getElementById("out-dso").textContent = fmtDays(levers.dso) + " days";
    document.getElementById("out-dpo").textContent = fmtDays(levers.dpo) + " days";
    document.getElementById("res-ccc").textContent = fmtDays(r.ccc) + " days";

    document.getElementById("lever-body").replaceChildren(
      row(["Inventory", fmtDollars(before.inventory), fmtDollars(r.balances.inventory), fmtDollars(r.freed.inventory)]),
      row(["Accounts receivable", fmtDollars(before.accounts_receivable), fmtDollars(r.balances.accounts_receivable), fmtDollars(r.freed.receivables)]),
      row(["Accounts payable", fmtDollars(before.accounts_payable), fmtDollars(r.balances.accounts_payable), fmtDollars(r.freed.payables)]),
      row(["Total cash freed", "", "", fmtDollars(r.freed.total)], "total"),
    );

    document.getElementById("res-interest").textContent = fmtDollars(r.interestSaved);
    document.getElementById("res-late").textContent = fmtDays(r.daysPastDue) + " days";
    document.getElementById("res-disc").textContent =
      r.discountCost === null ? "Takes the discount" : fmtPct(r.discountCost);
  }

  function setTo(d) {
    sliders.dio.value = String(d.dio);
    sliders.dso.value = String(d.dso);
    sliders.dpo.value = String(d.dpo);
    update();
  }

  Object.values(sliders).forEach((s) => s.addEventListener("input", update));
  document.getElementById("set-before").addEventListener("click", () => setTo(beforeDays));
  document.getElementById("set-after").addEventListener("click", () => setTo(afterDays));
  setTo(beforeDays);
}

async function start() {
  const status = document.getElementById("status");
  try {
    const [stmtRows, assumRows] = await Promise.all([
      loadCsv("data/electromart.csv"),
      loadCsv("data/assumptions.csv"),
    ]);
    const statements = readStatements(stmtRows);
    const assumptions = readAssumptions(assumRows);
    render(statements, assumptions);
    setupLevers(statements, assumptions);
    status.hidden = true;
  } catch (err) {
    status.textContent = err.message;
    status.classList.add("error");
  }
}

start();

// Register the service worker so the app installs and works offline (Part D).
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  });
}
