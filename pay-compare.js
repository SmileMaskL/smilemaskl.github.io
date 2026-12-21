"use strict";

// Inputs are in 만 원. Convert once to integer won and round the bonus once.
function toWon(text) {
  const raw = text.trim();
  if (!/^(?:[0-9]{1,7}|[0-9]{1,3}(?:,[0-9]{3}){1,2})(?:\.[0-9]{1,4})?$/.test(raw)) {
    throw new Error("만 원 단위로 입력하세요. 소수점 아래 네 자리까지 쓸 수 있습니다.");
  }
  const [whole, fraction = ""] = raw.replace(/,/g, "").split(".");
  if (Number(whole) >= 10000000) throw new Error("한 칸에 1,000억 원 미만을 입력하세요.");
  return Number(whole) * 10000 + Number(fraction.padEnd(4, "0"));
}

function payMonths(text, amount) {
  const raw = text.trim();
  if (!raw && amount === 0) return [];
  if (amount === 0) throw new Error("상여가 없으면 지급 월을 비워 주세요.");
  const items = raw.split(",").map(item => item.trim());
  if (items.some(item => !/^(?:0?[1-9]|1[0-2])$/.test(item))) {
    throw new Error("지급 월을 1에서 12 사이 숫자로 적고 쉼표로 구분하세요.");
  }
  const months = items.map(Number);
  if (new Set(months).size !== months.length) throw new Error("같은 달을 두 번 입력했습니다.");
  return months;
}

function offer(salary, extra, months, target) {
  const cash = Array.from({ length: 12 }, (_, i) => salary + (months.includes(i + 1) ? extra : 0));
  return { cash, guaranteed: cash.reduce((sum, n) => sum + n, 0), target };
}

function total(plan, pct) {
  return plan.guaranteed + Math.round(plan.target * pct / 100);
}

// Scan every position of the slider. This also handles ties due to won rounding.
function competitiveRanges(a, b) {
  const ranges = [];
  for (let pct = 0; pct <= 100; pct++) {
    if (total(b, pct) < total(a, pct)) continue;
    const prior = ranges[ranges.length - 1];
    if (prior && prior[1] === pct - 1) prior[1] = pct;
    else ranges.push([pct, pct]);
  }
  return ranges;
}

function compare(a, b, pct) {
  let cumulative = 0;
  const months = a.cash.map((left, i) => {
    const right = b.cash[i];
    const difference = right - left;
    cumulative += difference;
    return [i + 1, left, right, difference, cumulative];
  });
  return { months, forecastA: total(a, pct), forecastB: total(b, pct),
    bands: competitiveRanges(a, b) };
}

function attach(doc) {
  const find = id => doc.getElementById(id);
  const money = new Intl.NumberFormat("ko-KR", {maximumFractionDigits: 4});
  const amount = n => money.format(n / 10000);
  const signed = n => (n > 0 ? "+" : "") + amount(n);
  const setText = (id, text) => { find(id).textContent = text; };
  const rate = find("rate");
  const fields = ["a-fixed", "a-extra", "a-months", "a-target", "b-fixed", "b-extra", "b-months", "b-target"];
  let firstError = null;
  function read(id, parse) {
    const field = find(id);
    try { return parse(field.value); }
    catch (err) {
      field.setAttribute("aria-invalid", "true");
      firstError = firstError || field;
      setText(id + "-error", err.message);
    }
  }
  function side(prefix) {
    const fixed = read(prefix + "-fixed", toWon);
    const extra = read(prefix + "-extra", toWon);
    const months = extra === undefined ? [] : read(prefix + "-months", str => payMonths(str, extra));
    const target = read(prefix + "-target", toWon);
    if (!firstError) return offer(fixed, extra, months, target);
  }
  function render() {
    setText("percent", rate.value + "%");
    rate.setAttribute("aria-valuetext", rate.value + "%");
    firstError = null;
    for (const id of fields) {
      find(id).removeAttribute("aria-invalid");
      setText(id + "-error", "");
    }
    const a = side("a"), b = side("b");
    find("figures").hidden = !!firstError;
    find("invalid").hidden = !firstError;
    if (firstError) return;
    const { months, forecastA, forecastB, bands } = compare(a, b, Number(rate.value));
    const diff = forecastB - forecastA;
    const phrase = diff === 0 ? "두 안의 합계가 같습니다." :
      (diff > 0 ? "B" : "A") + "안이 " + amount(Math.abs(diff)) + "만 원 더 많습니다.";
    setText("verdict", "성과급 " + rate.value + "%를 받으면 " + phrase);
    setText("a-sum", amount(a.guaranteed));
    setText("b-sum", amount(b.guaranteed));
    setText("delta-sum", signed(b.guaranteed - a.guaranteed));
    setText("a-incentive", amount(forecastA - a.guaranteed));
    setText("b-incentive", amount(forecastB - b.guaranteed));
    setText("delta-incentive", signed((forecastB - b.guaranteed) - (forecastA - a.guaranteed)));
    setText("a-total", amount(forecastA));
    setText("b-total", amount(forecastB));
    setText("delta-total", signed(diff));
    const bandText = bands.map(([lo, hi]) => lo === hi ? lo + "%" : lo + "~" + hi + "%").join(", ");
    setText("bands", bandText || "해당 구간 없음");
    const body = find("cashflow");
    body.replaceChildren();
    for (const [month, ...row] of months) {
      const tr = doc.createElement("tr");
      const th = doc.createElement("th");
      th.scope = "row";
      th.textContent = month + "월";
      tr.append(th);
      row.forEach((value, i) => {
        const td = doc.createElement("td");
        td.textContent = i < 2 ? amount(value) : signed(value);
        tr.append(td);
      });
      body.append(tr);
    }
  }
  function load(values, pct) {
    fields.forEach((id, i) => { find(id).value = values[i]; });
    rate.value = pct;
    render();
  }
  for (const id of [...fields, "rate"]) find(id).addEventListener("input", render);
  find("preset-risk").addEventListener("click", () => load(["350","0","","0","320","150","6,12","200"], 50));
  find("preset-equal").addEventListener("click", () => load(["350","0","","0","325","150","6,12","0"], 0));
  find("reset").addEventListener("click", () => {
    load(["0","0","","0","0","0","","0"], 0);
    find("a-fixed").select();
  });
  find("invalid").addEventListener("click", () => firstError && firstError.focus());
  render();
  find("tool").hidden = false;
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = {toWon, payMonths, offer, total, competitiveRanges, compare, attach};
} else {
  attach(document);
}
