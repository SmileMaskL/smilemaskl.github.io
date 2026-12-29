"use strict";
// Only calculate what the user supplies. No rate tables, cookies, storage or network calls.
function compute(kind, data) {
  const won = amount => Math.round(amount).toLocaleString("ko-KR") + "원";
  const n = (key, max, scale=1) => {
    const raw=String(data[key]??"").trim(), x=Number(raw);
    if (!/^\d+(\.\d+)?$/.test(raw) || !Number.isFinite(x) || x<0 || x>max ||
        Math.abs(x*scale - Math.round(x*scale))>0.0000001)
      throw Error("빈칸과 입력 범위를 확인해 주세요. 해당 없는 금액은 0을 넣으세요.");
    return x;
  };
  if(kind==="parttime"){
    const rate=n("rate",10000000), total=n("hours",24)*60+n("minutes",59), rest=n("break",1440), days=n("days",31);
    if(!rate||!days||total>1440||total<=rest) throw Error("시급과 일수는 양수로, 하루 체류는 24시간 이내로, 휴게는 체류보다 짧게 입력하세요.");
    const paid=total-rest, mins=paid*days;
    return [["입력 기간 기본급",won(rate*mins/60)],["하루 유급시간",Math.floor(paid/60)+"시간 "+paid%60+"분"],["총 유급시간",Math.floor(mins/60)+"시간 "+mins%60+"분"],["하루 기본급",won(rate*paid/60)]];
  }
  if(kind==="living"){
    const get=key=>n(key,10000000000), dep=get("deposit"),once=get("moving");
    const essential=get("rent")+get("common")+get("utilities"), flex=get("food")+get("other");
    return [["첫 달 준비금",won(dep+once+essential+flex)],["매달 나가는 돈",won(essential+flex)],["주거비만 합계",won(essential)],["첫 달 지출 (보증금 제외)",won(once+essential+flex)],["현금이 묶이는 보증금",won(dep)]];
  }
  if(kind!=="grades") throw Error("계산 종류를 확인해 주세요.");
  const top=n("scale",100,100); let units=0,sum=0,count=0;
  if(!top) throw Error("학교의 평점 만점을 확인하세요.");
  for(let i=1;i<=12;i++){
    const u="unit"+i,v="score"+i;
    if(data["skip"+i] || (!String(data[u]??"").trim()&&!String(data[v]??"").trim())) continue;
    const credit=n(u,30,100),score=n(v,top,100);
    if(!credit) throw Error(i+"번째 과목의 학점은 0보다 커야 합니다.");
    units+=credit;sum+=credit*score;count++;
  }
  if(!count) throw Error("평점에 포함할 과목을 하나 이상 입력하세요.");
  return [["학점 가중 평균",(Math.round((sum/units+1e-10)*100)/100).toFixed(2)+" / "+top],["반영 과목",count+"개"],["반영 학점",+units.toFixed(2)+"학점"],["학점 × 점수 합계",String(+sum.toFixed(4))]];
}
if(typeof module!=="undefined")module.exports=compute;
if(typeof document!=="undefined"){
 const form=document.querySelector("form"),output=document.querySelector("output");
 const show=(clear=false)=>{
   output.replaceChildren();
   if(clear){output.textContent="값을 입력한 뒤 계산하기를 누르세요.";return;}
   try{
     const entries=compute(form.dataset.kind,Object.fromEntries(new FormData(form)));
     for (const [label,value] of entries){
       const row=document.createElement("div"),b=document.createElement("strong");
       b.textContent=value;row.append(label,b);output.append(row);
     }
   }catch(err){output.textContent=err.message;}
 };
 form.addEventListener("submit",e=>{e.preventDefault();show()});
 form.addEventListener("input",()=>show(true));
 form.querySelector("#clear").addEventListener("click",()=>{
   for(const input of form.querySelectorAll("input")){if(input.type==="checkbox")input.checked=false;else input.value="";}
   show(true);form.querySelector("input").focus();
 });
 form.querySelector("#sample").addEventListener("click",()=>{form.reset();show()});
 show();
}
