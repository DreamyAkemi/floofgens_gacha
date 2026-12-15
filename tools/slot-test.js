// What the third slot adds: tank + damage dealer + (Oarebt, Mlem, a second copy of the damage dealer, another damage dealer, Erlyn)
// on every Hard and Chaos fight, lookahead bot, 3 seeds each. Rows go to the OS temp folder. Run: node tools/slot-test.js
const {fork}=require("child_process"),os=require("os"),fs=require("fs");
const FG=require("./load-engine")();const C=n=>FG.characters.find(c=>c.name===n);
const D=["Jello","DRLa","Saffra"],T=["Knotanother","Soloko","Godking","Polar"];
const opt=(k,d)=>{const i=process.argv.indexOf(k);return i>0?process.argv[i+1]:d;};
const SEEDS=Number(opt("--seeds",3)),SLOT=opt("--slot",null)&&opt("--slot").split(",");   // --slot Oarebt,CLONE  --seeds 5
const base=Object.entries(FG.encounters).filter(([,e])=>e.alpha&&!e.hardOf).map(([i])=>i);
const ids=base.flatMap(i=>[i+"Hard",i+"Chaos"]).filter(i=>FG.encounters[i]);
if(process.argv[2]==="w"){const id=process.argv[3],out=[];
 for(const d of D)for(const t of T)for(const x of SLOT||["Oarebt","Mlem","CLONE",...D.filter(y=>y!==d),"Erlyn"])for(let s=1;s<=SEEDS;s++){
  const st=FG.startBattle([C(t),C(d),x==="CLONE"?{...C(d)}:C(x)],FG.encounters[id],s*101);
  const weak=st.enemies.filter(e=>(e.weaknesses||[]).includes(C(d).element)).length/st.enemies.length;
  let g=0,turns=0,sp=0,broke=0,skills=0,spent=0,basics=0;   // turns: every turn the party takes, free ones included
  while(st.phase==="player"&&g++<4000){const a=FG.smartChoose(st),was=st.sp;turns++;sp+=was;if(was<1)broke++;
   if(/^move/.test(a.key))skills++;if(a.key==="basic")basics++;
   FG.act(st,a.key,a.targetId);if(st.sp<was)spent+=was-st.sp;}
  const sc=FG.battleScore(st,{actions:st.actionCount})||{},inp=FG.scoreInputs(st);
  out.push({id,d,t,x,s,weak,won:st.result==="won",n:st.actionCount,turns,sp:sp/turns,broke:broke/turns,skills:skills/turns,basics:basics/turns,spent,score:sc.total,tempo:sc.tempo,safety:sc.safety,grade:sc.grade,low:inp.low});}
 process.send(out);return;}
const jobs=[...ids];let rows=[],live=0;const go=()=>{while(live<os.cpus().length-2&&jobs.length){live++;const w=fork(__filename,["w",jobs.shift(),...process.argv.slice(2)]);w.on("message",r=>rows.push(...r));w.on("exit",()=>{live--;go()})}if(!live&&!jobs.length){fs.writeFileSync(os.tmpdir()+"/floofquest-slot-test.json",JSON.stringify(rows));console.log("done",rows.length)}};go();
