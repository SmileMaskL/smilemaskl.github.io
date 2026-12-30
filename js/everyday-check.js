// Local inputs only. No analytics events, URL parameters or storage of actual amounts.
(() => {
  'use strict';
  const el = id => document.getElementById(id);
  const stamp = m => {
    const minutes=((m%1440)+1440)%1440;
    return (m<0?'전날 ':'당일 ')+String(Math.floor(minutes/60)).padStart(2,'0')+':'+String(minutes%60).padStart(2,'0');
  };
  const clock = el('leave-by');
  if (clock) {
    const run = () => {
      const time = el('arrive-by').value;
      const mins = ['travel-by','margin-by','delay-by'].map(id=>el(id).valueAsNumber);
      if (!/^\d\d:\d\d$/.test(time)||!clock.checkValidity()||!mins.every(Number.isInteger)) {
        el('leave-result').textContent='도착 시각과 분 단위의 숫자를 모두 확인하세요.';return;
      }
      const [hour,minute]=time.split(':').map(Number);
      const [travel,margin,delay]=mins, end=hour*60+minute-margin,leave=end-travel;
      el('leave-result').textContent='출발 '+stamp(leave)+'  ·  '+delay+'분 더 걸리면 '+stamp(leave-delay)+' 출발';
      el('leave-steps').textContent='도착 목표 '+stamp(end)+'에서 이동 '+travel+'분을 뺐습니다. 전날은 입력한 도착일의 하루 전입니다.';
    };
    clock.addEventListener('input',()=>{el('leave-steps').textContent='';run();});
    clock.addEventListener('submit',ev=>{ev.preventDefault();run();});
    el('leave-reset').addEventListener('click',()=>{clock.reset();run();});
    run();
  }
  const f=el('actual-vs-plan');
  if (!f) return;
  const payroll=f.dataset.kind==='salary';
  const read=id=>{
    const value=el(id).value.trim();
    if (!/^(?:\d{1,14}|\d{1,3}(?:,\d{3}){1,4})$/.test(value)) return null;
    const n=Number(value.replace(/,/g,''));
    return n<1e14 && Number.isSafeInteger(n) ? n : null;
  };
  const metric=id=>{
    const m=el(id).textContent.trim().replace(/,/g,'').match(/^(-?\d+)원$/);
    return m && Number.isSafeInteger(+m[1]) ? +m[1] : null;
  };
  const signed=n=>(n>0?'+':'')+n.toLocaleString('ko-KR')+'원';
  const reset=()=>{f.reset();el('actual-result').textContent='';};
  f.addEventListener('submit',event=>{
    event.preventDefault();
    const estimate=metric(payroll?'resNetMonthly':'resRetirementPay'), value=read('actual-value');
    const answer=el('actual-result');
    if (!el('result').classList.contains('show') || estimate===null) {
      answer.textContent='먼저 위의 계산을 완료하세요.';return;
    }
    if(value===null) {answer.textContent='실제 금액은 원 단위로 숫자만 입력하세요.';return;}
    const delta=value-estimate;
    const main=delta===0?'두 금액이 같습니다.':'실제 금액 − 계산값 = '+signed(delta)+'.';
    if(!payroll){
      answer.textContent=main+' 계산에 쓴 기간은 '+el('resPeriodDays').textContent+'입니다. 정산서의 기간 시작일과 종료일, 상여금 포함 범위를 순서대로 확인하세요.';return;
    }
    const gross=read('actual-gross'), sample=metric('resGrossMonthly');
    if (gross===null || sample===null || gross<value) {
      answer.textContent='지급총액과 실수령액을 같은 달 기준으로 확인하세요. 실수령액이 지급총액보다 큰 경우는 이 비교에서 제외합니다.';return;
    }
    const change=gross-sample, deducted=change-delta;
    answer.textContent=main+' 지급총액 차이 '+signed(change)+', 공제 등 차감액 차이 '+signed(deducted)+'. '+
      ((!change&&!deducted)?'항목별 금액도 대조하세요.':Math.abs(change)>Math.abs(deducted)?
      '상여금과 해당 월의 근무 기간을 먼저 확인하세요.':'명세서에서 세금·보험료 외에 추가로 빠진 항목이 있는지 확인하세요.');
  });
  f.addEventListener('input',()=>{el('actual-result').textContent='';});
  el('calcForm').addEventListener('submit',reset);
  el('calcForm').addEventListener('input',()=>{reset();el('result').classList.remove('show');});
  el('calcForm').addEventListener('change',()=>{reset();el('result').classList.remove('show');});
  ['clear-actual','forget-values','load-example'].forEach(id=>el(id)?.addEventListener('click',reset));
  window.addEventListener('pagehide',reset);
  const calendar=el('revisit');
  calendar.addEventListener('click',()=>{
    const d=el('again-date').value, today=new Date();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d)||!el('again-date').checkValidity()||
        new Date(d+'T23:59:59')<today) {el('date-note').textContent='오늘 또는 이후 날짜를 선택하세요.';return;}
    const day=d.replaceAll('-',''), host='smilemaskl.github.io', key=payroll?'salary':'retirement';
    const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//SmileMaskL//Tools//KO','BEGIN:VEVENT',
      'UID:'+key+'-'+day+'@'+host,'DTSTAMP:'+today.toISOString().replace(/[-:]/g,'').replace(/\.\d+Z/,'Z'),
      'DTSTART;VALUE=DATE:'+day,'SUMMARY:'+(payroll?'급여명세서 다시 확인':'퇴직금 정산 내역 확인'),
      'URL:https://'+host+'/'+key+'.html','DESCRIPTION:https://'+host+'/'+key+'.html',
      'TRANSP:TRANSPARENT','END:VEVENT','END:VCALENDAR',''];
    const url=URL.createObjectURL(new Blob([lines.join('\r\n')],{type:'text/calendar;charset=utf-8'}));
    const a=document.createElement('a');a.href=url;a.download='check-'+key+'-'+day+'.ics';a.click();
    setTimeout(()=>URL.revokeObjectURL(url),5000);
    el('date-note').textContent='내려받은 파일을 캘린더로 열고 저장하세요. 같은 날짜는 한 번만 추가하세요.';
  });
})();
