"use strict";

// Never clear other calculators' input, the site's theme, or other app data.
(function inputControls() {
  const form = document.getElementById("calcForm");
  if (!form || !form.dataset.tool) return;
  const choice = document.getElementById("remember-choice");
  const status = document.getElementById("storage-status");
  const remembered = document.getElementById("rememberedHint");
  const save = window.saveLastInput;
  window.saveLastInput = function(key, data) {
    if (choice.checked) save(key, data);
  };
  const hideResult = () => document.getElementById("result").classList.remove("show");
  form.addEventListener("input", e => {
    if (e.target !== choice) hideResult();
  });
  function forget() {
    try {
      localStorage.removeItem("lastInput:" + form.dataset.tool);
      status.textContent = "이 계산기의 저장값을 지웠습니다.";
    } catch (e) {
      status.textContent = "브라우저 저장소를 확인할 수 없습니다. 사이트 데이터 설정을 확인하세요.";
    }
    remembered.classList.remove("show");
  }
  choice.addEventListener("change", () => {
    if (!choice.checked) forget();
    else status.textContent = "다음 계산부터 입력값 저장을 시도합니다.";
  });
  document.getElementById("forget-values").addEventListener("click", () => {
    form.reset();
    choice.checked = false;
    forget();
    hideResult();
  });
  const example = document.getElementById("load-example");
  example.addEventListener("click", () => {
    const values = JSON.parse(example.dataset.values);
    Object.entries(values).forEach(([id, value]) => {
      const input = document.getElementById(id);
      if (input.type === "checkbox") input.checked = value;
      else input.value = value;
    });
    choice.checked = false;
    remembered.classList.remove("show");
    hideResult();
    status.textContent = "예시를 채웠습니다. 기존 저장값은 유지됩니다. 아래 계산 버튼을 누르세요.";
    form.scrollIntoView({block: "center"});
    document.getElementById(Object.keys(values)[0]).focus({preventScroll: true});
  });
})();
