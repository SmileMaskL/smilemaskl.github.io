// Optional, in-memory comparison of the rounded figures shown by the calculator.
(() => {
  const byId = id => document.getElementById(id);
  const form = byId('calcForm');
  const result = byId('result');
  const tool = form.dataset.tool;
  const metrics = {
    salary: [['NetMonthly','월 실수령액'],['GrossMonthly','세전 월급'],['DeductionTotal','월 공제액'],['IncomeTax','소득세'],['LocalTax','지방소득세']],
    retirement: [['RetirementPay','예상 퇴직금'],['AvgDaily','하루 평균임금'],['ServiceDays','재직일수'],['PeriodDays','산정기간']],
    parental: [['Total','총 예상 수령액'],['Months','사용 기간']],
    propertyTax: [['Total','예상 합계'],['TaxBase','과세표준'],['PropertyTax','재산세'],['LocalEduTax','지방교육세'],['UrbanAreaTax','도시지역분']]
  }[tool];
  if (!metrics || !byId('compare-start')) return;
  const labels = {
    salary:'연봉',dependents:'본인 포함 인원',nonTaxable:'월 비과세',
    startDate:'입사일',endDate:'퇴사일',wage3m:'3개월 임금',bonus:'연간 상여',leaveAllowance:'연차수당',
    monthlyWage:'통상임금',months:'기간',officialPrice:'공시가격',isOneHousehold:'1세대 1주택',includeUrbanAreaTax:'도시지역분'
  };
  const note = byId('compare-note'), table = byId('compare-table'), summary = byId('compare-summary');
  const start = byId('compare-start'), reset = byId('compare-reset');
  const number = n => n.toLocaleString('ko-KR');
  let base = null, current = null;
  const sample = () => {
    const values = metrics.map(([key]) => {
      const raw = byId('res'+key).textContent.trim().replace(/,/g,'');
      const match = /^(-?\d+)(원|일|개월)$/.exec(raw);
      if (!match || !Number.isSafeInteger(Number(match[1]))) return null;
      return {value:Number(match[1]), unit:match[2]};
    });
    if (values.some(x => !x)) return null;
    const inputs = [...form.querySelectorAll('input,select')].filter(x => labels[x.id]).map(x => {
      if (x.type === 'checkbox') return [labels[x.id],x.checked?'포함':'제외'];
      if (x.tagName === 'SELECT') return [labels[x.id],x.selectedOptions[0].textContent.trim()];
      return [labels[x.id],x.type==='date'?x.value:number(Number(x.value.replace(/,/g,'')))+'만 원'];
    });
    return {values,inputs};
  };
  const amount = x => number(x.value)+x.unit;
  const delta = (a,b) => {
    const diff = b.value-a.value;
    return diff===0 ? '같음' : number(Math.abs(diff))+a.unit+(diff>0?' 증가':' 감소');
  };
  function refresh() {
    table.hidden = true;
    table.tBodies[0].replaceChildren();
    summary.textContent = '';
    note.hidden = !base;
    reset.hidden = !base;
    start.hidden = !!base;
    if (!base) {note.textContent='';return;}
    note.textContent = '비교 기준 · '+base.inputs.map(x=>x.join(' ')).join(' / ')+'. 조건을 바꿔 다시 계산하세요.';
    if (!current) return;
    const changes = current.inputs.map(([key,v],i)=>base.inputs[i][1]===v?'':key+' '+base.inputs[i][1]+' → '+v).filter(Boolean);
    if (!changes.length) {summary.textContent='입력 조건이 기준과 같습니다.';return;}
    summary.textContent = metrics[0][1]+' '+delta(base.values[0],current.values[0])+' · '+changes.join(', ');
    metrics.forEach(([,label],i)=>{
      const row=table.tBodies[0].insertRow();
      const head=document.createElement('th');head.scope='row';head.textContent=label;row.append(head);
      const a=base.values[i], b=current.values[i];
      [amount(a),amount(b),delta(a,b)].forEach(value=>{row.insertCell().textContent=value;});
    });
    table.hidden=false;
  }
  form.addEventListener('submit',()=>{
    current = result.classList.contains('show') ? sample() : null;
    start.disabled = !current;
    refresh();
  });
  form.addEventListener('input',ev=>{
    if (ev.target.id!=='remember-choice') {current=null;refresh();}
  });
  byId('load-example').addEventListener('click',()=>{current=null;refresh();});
  start.addEventListener('click',()=>{
    if (!current) return;
    base=current;current=null;refresh();
    const field=form.querySelector('input:not([type=checkbox])');
    field.focus({preventScroll:true});
    field.scrollIntoView({block:'center'});
  });
  function clear() {base=null;refresh();}
  reset.addEventListener('click',clear);
  byId('forget-values').addEventListener('click',()=>{current=null;clear();});
  window.addEventListener('pagehide',clear);
})();
