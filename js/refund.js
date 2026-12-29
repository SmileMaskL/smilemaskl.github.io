'use strict';
function refundTotals(v) {
  if (v.length !== 8 || v.some(n => !Number.isSafeInteger(n) || n < 0 || n > 99999999)) throw new Error('각 칸에 0부터 99,999,999까지 원 단위 정수를 넣으세요.');
  const [before,after,discount,keptDiscount,fee,newFee,points,keptPoints]=v;
  if(after > before) throw new Error('취소 뒤 남은 상품 금액이 최초 금액보다 큽니다. 추가 구매는 제외하세요.');
  if(discount > before || keptDiscount > after) throw new Error('상품 할인은 상품 금액보다 클 수 없습니다. 배송비 할인은 배송비에서 빼세요.');
  const paid=before-discount+fee-points;
  const due=after-keptDiscount+newFee-keptPoints;
  if(paid<0 || due<0) throw new Error('사용 포인트가 결제할 금액보다 큽니다. 잔여 포인트 대신 실제 사용액을 넣으세요.');
  return {paid,due,refund:paid-due,removed:before-after,lost:discount-keptDiscount,fees:newFee-fee,restored:points-keptPoints};
}
if(typeof document!=='undefined'){
  const form=document.getElementById('numbers'), out=document.getElementById('result');
  const won=n=>n.toLocaleString('ko-KR')+'원';
  const add=(s,t='p')=>{const e=document.createElement(t);e.textContent=s;out.append(e);};
  function show(){
    out.replaceChildren();
    try{
      const r=refundTotals([...form.querySelectorAll('input')].map(el=>{
        const raw=el.value.trim();
        return /^(?:\d+|\d{1,3}(?:,\d{3})+)$/.test(raw)?Number(raw.replaceAll(',','')):NaN;
      }));
      add(r.refund >= 0?'예상 결제 취소액':'추가 부담 가능액');
      add(won(Math.abs(r.refund)),'strong');
      add('최초 결제 '+won(r.paid)+' → 최종 부담 '+won(r.due));
      add('반품 상품값 '+won(r.removed));
      for(const [v,pos,neg] of [[r.lost,'쿠폰 할인 감소','쿠폰 할인 증가'],[r.fees,'배송비 증가','배송비 감소'],[r.restored,'사용 포인트 감소','사용 포인트 증가']]){
        if(v) add((v>0?pos:neg)+'로 취소액 '+(v>0?'−':'+')+won(Math.abs(v)));
      }
      if(r.restored>0)add('포인트 복원 여부는 적립 내역에서 별도로 확인하세요.');
    }catch(e){add(e.message);}
  }
  form.addEventListener('submit',e=>{e.preventDefault();show();});
  form.addEventListener('input',show);
  form.addEventListener('reset',()=>setTimeout(show,0));
  show();
}
