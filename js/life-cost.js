"use strict";

// Whole won only. No cookies, storage, forms or network calls.
function compareEveryday(kind, amounts) {
  if (!Array.isArray(amounts) || amounts.length !== 4 ||
      !amounts.every(n => Number.isSafeInteger(n) && n >= 0 && n <= 99999999)) {
    throw new Error("빈칸 없이 0부터 99,999,999까지 정수로 입력해 주세요.");
  }
  const [a,b,c,d] = amounts;
  const fmt = n => n.toLocaleString("ko-KR") + "원";
  if (kind === "basket") {
    const fee = sum => sum >= b ? 0 : c;
    const gap = b - a - d;
    const note = a >= b ? "지금 금액으로 이미 무료배송입니다." :
      gap > 0 ? "추가해도 무료배송까지 " + fmt(gap) + "이 남아 두 경우 모두 배송비가 붙습니다." :
      "추가 상품값 " + fmt(d) + "과 줄어든 배송비 " + fmt(c) + "을 비교했습니다.";
    return [a + fee(a), a+d+fee(a+d), note];
  }
  if (kind === "coupon") {
    if (c > 100) throw new Error("정률 할인은 0부터 100%까지 정수로 입력해 주세요.");
    const cut = Math.min(Math.floor(a*c/100),d);
    return [Math.max(0,a-b),a-cut,
      "정액 할인 " + fmt(Math.min(a,b)) + " · 한도를 반영한 정률 할인 " + fmt(cut) + ". 두 쿠폰 중 하나만 씁니다."];
  }
  if (kind === "mobile") {
    if (d > 999) throw new Error("추가 팩 수는 0부터 999까지 입력해 주세요.");
    const note = c === 0 ? "추가 팩이 무료인 조건입니다." : b>a ? "새 기본료만으로도 기존 요금보다 비쌉니다." :
      "기존 요금을 넘지 않는 최대 수량은 " + Math.floor((a-b)/c).toLocaleString("ko-KR") +
      "팩입니다. 추가 팩 비용은 " + fmt(c*d) + "입니다.";
    return [a,b+c*d,note];
  }
  throw new Error("비교할 항목을 선택해 주세요.");
}

if (typeof document !== "undefined") {
  const root = document.getElementById("life-cost");
  if (root) {
    const configs = {
      basket: [["현재 상품 합계","무료배송 기준","배송비","더 담을 상품값"],[28000,30000,3000,4000],
               ["그대로 구매","상품 추가"],"같은 판매자, 쿠폰 적용 후 금액 기준입니다. 추가 상품이 꼭 필요한지도 함께 보세요."],
      coupon: [["상품 금액","정액 할인","정률 할인 (%)","정률 할인 한도"],[18000,3000,20,3200],
               ["정액 쿠폰","정률 쿠폰"],"두 쿠폰을 모두 쓸 수 있는 상품으로 비교합니다. 원 미만은 버리고, 한도가 없으면 상품 금액을 입력하세요."],
      mobile: [["기존 월 요금","새 월 기본료","추가 팩 한 개","추가 팩 수 (개)"],[49000,34000,5000,4],
               ["기존 요금제","새 요금제"],"기존 요금제에는 추가 요금이 없다고 가정합니다. 결합 할인이 줄어든다면 그 차액을 새 월 기본료에 더해 주세요."]
    };
    const choices = Array.from(root.querySelectorAll("button[data-choice]"));
    const inputs = Array.from(root.querySelectorAll("input"));
    const result = root.querySelector("output");
    const cards = Array.from(root.querySelectorAll(".life-item"));
    const prefills = Object.fromEntries(Object.entries(configs).map(([k,v])=>[k,v[1].map(String)]));
    let kind = "basket";
    function update() {
      const raw = inputs.map(x=>x.value.trim());
      prefills[kind] = raw;
      try {
        if (!raw.every(v=>/^(?:\d{1,8}|\d{1,2}(?:,\d{3}){2}|\d{1,3},\d{3})$/.test(v))) {
          throw new Error("네 칸에 모두 금액이나 수량을 숫자로 적어 주세요. 예를 들어 3,000 또는 3000으로 입력합니다.");
        }
        const [a,b,why]=compareEveryday(kind,raw.map(s=>Number(s.replace(/,/g,""))));
        const diff = Math.abs(a-b);
        const names = configs[kind][2];
        result.textContent = diff===0 ? "두 결제액이 같아요" :
          names[Number(b<a)] + " 쪽이 " + diff.toLocaleString("ko-KR") + "원 저렴해요";
        root.querySelector(".life-math").textContent=why;
        [a,b].forEach((v,i)=>{
          cards[i].querySelector("strong").textContent=v.toLocaleString("ko-KR")+"원";
          cards[i].classList.toggle("better",v===Math.min(a,b));
        });
      } catch(error) {
        result.textContent=error.message;
        root.querySelector(".life-math").textContent="";
        cards.forEach(el=>{el.querySelector("strong").textContent="—";el.classList.remove("better");});
      }
    }
    function show(key) {
      kind=key;
      const [labels,,sides,hint] = configs[kind];
      choices.forEach(btn=>btn.setAttribute("aria-pressed",String(btn.dataset.choice===key)));
      inputs.forEach((input,i)=>{
        input.previousElementSibling.textContent=labels[i]+(labels[i].includes("(")?"":" (원)");
        input.value=prefills[kind][i];
      });
      cards.forEach((card,i)=>card.querySelector("span").textContent=sides[i]);
      root.querySelector(".life-hint").textContent=hint;
      update();
    }
    inputs.forEach(input=>input.addEventListener("input",update));
    choices.forEach(btn=>btn.addEventListener("click",()=>show(btn.dataset.choice)));
    root.querySelector(".life-reset").addEventListener("click",()=>{
      prefills[kind]=configs[kind][1].map(String);
      show(kind);
    });
    show(kind);
    root.querySelector(".life-body").hidden=false;
  }
}
