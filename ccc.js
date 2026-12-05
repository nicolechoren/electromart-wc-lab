// ccc.js — the finance math for the ElectroMart CCC app.
// Plain functions only: nothing here touches the page, so you can check
// every result with Node, for example:
//   node -e "const c=require('./ccc.js'); console.log(c.dio(1200000, 6000000, 365))"

// Split one CSV line into fields. Handles fields wrapped in double quotes.
function parseCsvLine(line) {
  const fields = [];
  let field = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') { field += '"'; i++; }
      else if (ch === '"') { inQuotes = false; }
      else { field += ch; }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      fields.push(field); field = "";
    } else {
      field += ch;
    }
  }
  fields.push(field);
  return fields.map((f) => f.trim());
}

// Turn CSV text into an array of row objects keyed by the header names.
function parseCsv(text) {
  const lines = text.replace(/^﻿/, "").split(/\r?\n/).filter((l) => l.trim() !== "");
  const header = parseCsvLine(lines[0]);
  return lines.slice(1).map((line) => {
    const cells = parseCsvLine(line);
    const row = {};
    header.forEach((h, i) => { row[h] = cells[i] === undefined ? "" : cells[i]; });
    return row;
  });
}

// Statements CSV (section,item,before,after) -> { before: {item: number}, after: {...}, sections: {item: section} }
function readStatements(rows) {
  const out = { before: {}, after: {}, sections: {} };
  rows.forEach((r) => {
    out.before[r.item] = Number(r.before);
    out.after[r.item] = Number(r.after);
    out.sections[r.item] = r.section;
  });
  return out;
}

// Assumptions CSV (assumption,value,note) -> { days_in_year: 365, bank_rate: 0.08, ... }
function readAssumptions(rows) {
  const out = {};
  rows.forEach((r) => { out[r.assumption] = Number(r.value); });
  return out;
}

// Days inventory outstanding = Inventory / COGS × days in year
function dio(inventory, cogs, days) { return inventory / cogs * days; }

// Days sales outstanding = Accounts receivable / Revenue × days in year (all sales on credit)
function dso(receivables, revenue, days) { return receivables / revenue * days; }

// Days payables outstanding = Accounts payable / COGS × days in year (purchases = COGS)
function dpo(payables, cogs, days) { return payables / cogs * days; }

// Cash conversion cycle = DIO + DSO − DPO
function ccc(dioDays, dsoDays, dpoDays) { return dioDays + dsoDays - dpoDays; }

// All the day counts for one period's statements.
function dayCounts(period, days) {
  const d = {
    dio: dio(period.inventory, period.cogs, days),
    dso: dso(period.accounts_receivable, period.revenue, days),
    dpo: dpo(period.accounts_payable, period.cogs, days),
  };
  d.ccc = ccc(d.dio, d.dso, d.dpo);
  return d;
}

// Cash freed by each lever, from the balance sheets.
// A drop in an asset frees cash; a rise in accounts payable frees cash.
function cashFreed(before, after) {
  const f = {
    inventory: before.inventory - after.inventory,
    receivables: before.accounts_receivable - after.accounts_receivable,
    payables: after.accounts_payable - before.accounts_payable,
  };
  f.total = f.inventory + f.receivables + f.payables;
  return f;
}

// The same cash freed, checked with day counts:
// days changed × annual COGS (or revenue) / days in year.
function cashFreedFromDays(beforeDays, afterDays, before, days) {
  const f = {
    inventory: (beforeDays.dio - afterDays.dio) * before.cogs / days,
    receivables: (beforeDays.dso - afterDays.dso) * before.revenue / days,
    payables: (afterDays.dpo - beforeDays.dpo) * before.cogs / days,
  };
  f.total = f.inventory + f.receivables + f.payables;
  return f;
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    parseCsvLine, parseCsv, readStatements, readAssumptions,
    dio, dso, dpo, ccc, dayCounts, cashFreed, cashFreedFromDays,
  };
}
