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

async function start() {
  const status = document.getElementById("status");
  try {
    const [stmtRows, assumRows] = await Promise.all([
      loadCsv("data/electromart.csv"),
      loadCsv("data/assumptions.csv"),
    ]);
    render(readStatements(stmtRows), readAssumptions(assumRows));
    status.hidden = true;
  } catch (err) {
    status.textContent = err.message;
    status.classList.add("error");
  }
}

start();
