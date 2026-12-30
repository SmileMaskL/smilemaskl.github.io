// Actual payslips only. No identifiers, network, URL parameters or local storage.
(function () {
  "use strict";

  function amount(raw) {
    const str = raw.trim();
    if (!/^(?:\d{1,14}|\d{1,3}(?:,\d{3}){1,4})$/.test(str)) return null;
    const value = Number(str.replace(/,/g, ""));
    return value < 1e14 && Number.isSafeInteger(value) ? value : null;
  }

  function compare([lastGross, lastPaid, gross, paid]) {
    const payChange = gross - lastGross;
    const heldChange = (gross - paid) - (lastGross - lastPaid);
    return { payChange, heldChange, netChange: paid - lastPaid };
  }

  const section = document.getElementById("monthly-check");
  const fields = Array.from(section.querySelectorAll("input"));
  const result = document.getElementById("month-note");
  const signed = n => (n > 0 ? "+" : "") + n.toLocaleString("ko-KR") + "원";

  function calculate() {
    const values = fields.map(i => amount(i.value));
    const bad = values.indexOf(null);
    if (bad >= 0) {
      result.textContent = "네 칸 모두 0 이상의 정수로 입력하세요. 금액의 단위는 원입니다.";
      fields[bad].focus();
      return;
    }
    const { payChange, heldChange, netChange } = compare(values);
    let tip;
    if (values[1] > values[0] || values[3] > values[2]) {
      tip = "실수령액이 지급총액보다 큰 달이 있습니다. 환급·추가 입금이나 입력 순서를 먼저 확인하세요.";
    } else if (payChange === 0 && heldChange === 0) {
      tip = "두 합계가 같습니다. 세부 항목별 변동이 서로 상쇄됐을 수도 있습니다.";
    } else if (netChange === 0) {
      tip = "지급액과 차감액이 같은 폭으로 바뀌어 실수령액이 같습니다.";
    } else if (Math.abs(payChange) > Math.abs(heldChange)) {
      tip = "지급총액의 변동 폭이 더 큽니다. 근무 기간과 일시 수당을 먼저 대조하세요.";
    } else if (Math.abs(payChange) < Math.abs(heldChange)) {
      tip = "차감액의 변동 폭이 더 큽니다. 공제 내역과 정산 항목을 먼저 대조하세요.";
    } else {
      tip = "지급액과 차감액이 반대 방향으로 움직였습니다. 두 항목을 모두 확인하세요.";
    }
    result.textContent = "실수령액 차이 " + signed(netChange) + "  ·  지급총액 차이 " +
      signed(payChange) + "  ·  차감액 차이 " + signed(heldChange) + ". " + tip;
  }
  function clear() {
    fields.forEach(field => { field.value = ""; });
    result.textContent = "";
  }
  section.addEventListener("input", () => { result.textContent = ""; });
  section.addEventListener("keydown", e => {
    if (e.key === "Enter" && !e.isComposing && fields.includes(e.target)) {
      e.preventDefault();
      calculate();
    }
  });
  document.getElementById("month-run").addEventListener("click", calculate);
  document.getElementById("month-clear").addEventListener("click", () => {
    clear();
    fields[0].focus();
  });
  window.addEventListener("pagehide", clear);
}());
