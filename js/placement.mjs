import {religionSubject,applicableSubjects,academicSubjectSet,SUBJECTS,csvCell,PBD_CORE,corePbdSummary,coreACount,examAPriority,examRankingVector} from './core.mjs?v=3.2.17';
export const CLASS_NAMES=['DELTA','GAMMA','LAMBDA','SIGMA'];
export function balancedRooms(n,count=4){return CLASS_NAMES.slice(0,count).map((name,i)=>({name,capacity:Math.floor(n/count)+(i<n%count?1:0)}));}
export function normalizeGender(value){const v=String(value??'').trim().toUpperCase();return ['L','LELAKI','M','MALE'].includes(v)?'L':['P','PEREMPUAN','F','FEMALE'].includes(v)?'P':'';}
export const genderLabel=value=>normalizeGender(value)==='L'?'Lelaki':normalizeGender(value)==='P'?'Perempuan':'Belum dinyatakan';
export function genderCounts(students){return students.reduce((n,p)=>{const g=normalizeGender(p.gender);n[g==='L'?'male':g==='P'?'female':'unknown']++;return n;},{male:0,female:0,unknown:0});}
export function hydratePlacementGenders(plan,records){const byKey=new Map();for(const r of records){if(String(r.session)!==String(plan.sourceSession)||Number(r.year)!==Number(plan.sourceYear))continue;const g=normalizeGender(r.gender);if(g&&!byKey.has(r.studentKey))byKey.set(r.studentKey,g);}return {...plan,students:plan.students.map(p=>({...p,gender:normalizeGender(p.gender)||byKey.get(p.key)||''}))};}
export const isFloating=(plan,key)=>Object.hasOwn(plan.floating||{},key);
export function placementGroups(plan){return [...plan.rooms,{name:'',capacity:0},{name:'__FLOATING__',capacity:0}];}
export function groupPupils(plan,name){return plan.students.filter(p=>name==='__FLOATING__'?isFloating(plan,p.key):!isFloating(plan,p.key)&&(plan.assignments[p.key]||'')===name);}
export const groupLabel=name=>name==='__FLOATING__'?'APUNG KELAS':name||'SEMAKAN MANUAL';
export function genderSummaryText(students){const n=genderCounts(students);return 'BIL. LELAKI: '+n.male+' · PEREMPUAN: '+n.female+(n.unknown?' · BELUM DINYATAKAN: '+n.unknown:'');}
export function placementStudents(people,basis,selectedSubjects=null,{strictReview=false}={}){
 const pbd=basis.startsWith('PBD'),scope=Array.isArray(selectedSubjects)?[...new Set(selectedSubjects)]:null;
 return people.map(p=>{
  const allRecords=Object.values(pbd?p.pbd:p.marks).filter(r=>!['PI','PM'].includes(r.subject)||r.subject===religionSubject(pbd?p.pbd:p.marks));
  const coreBasis=pbd&&p.year>=1&&p.year<=3,appliedScope=applicableSubjects(coreBasis?PBD_CORE:scope,pbd?p.pbd:p.marks),core=coreBasis?corePbdSummary(p.pbd):null;
  const records=allRecords.filter(r=>appliedScope===null||appliedScope.includes(r.subject));
  const valid=records.filter(r=>pbd?/^TP[1-6]$/.test(r.tp):r.status==='OK'&&Number.isFinite(r.mark));
  const counts=[6,5,4,3,2,1].map(n=>valid.filter(r=>r.tp==='TP'+n).length);
  const gradeCounts=['A','B','C','D','E','F'].map(g=>valid.filter(r=>r.grade===g).length);
  const total=valid.reduce((n,r)=>n+(r.mark||0),0),aCount=valid.filter(r=>r.grade==='A').length;
  const exam={marks:Object.fromEntries(valid.map(r=>[r.subject,r])),gradeCounts,total};
  const reasons=[];if(strictReview){if(![...allRecords,...(p.records||[])].some(r=>['PI','PM'].includes(r.subject)))reasons.push('Tiada rekod mengambil PI atau PM');if(!allRecords.length)reasons.push('Tiada pentaksiran sumber');if(allRecords.some(r=>pbd?!/^TP[1-6]$/.test(r.tp):r.status!=='OK'||!Number.isFinite(r.mark)))reasons.push('T / TD / belum ditaksir');}if(records.length===0||valid.length!==records.length||appliedScope?.some(s=>!valid.some(r=>r.subject===s)))reasons.push('Keputusan subjek pilihan belum lengkap');
  const evidence=pbd?null:Object.fromEntries(allRecords.map(r=>[r.subject,{mark:r.mark,grade:r.grade||null,status:r.status||'TD',source:r.source||basis}]));
  return {gender:normalizeGender(p.gender)||(p.records||[]).map(r=>normalizeGender(r.gender)).find(Boolean)||'',evidence,reviewReasons:reasons,key:p.key,name:p.name,sourceYear:p.year,sourceClass:p.className,subjects:academicSubjectSet(records.map(r=>r.subject)),eligible:reasons.length===0&&records.length>0&&valid.length===records.length&&(appliedScope===null||appliedScope.every(s=>valid.some(r=>r.subject===s))),krkMode:!pbd&&Boolean(p.krkMode),krk:pbd?null:p.krk,coreACount:pbd?null:coreACount({marks:Object.fromEntries(valid.map(r=>[r.subject,r]))}),vector:coreBasis?core.vector:pbd?counts:[...(p.krkMode?[Number(Boolean(p.krk?.meets))]:[]),...examRankingVector(exam)],aPriority:pbd?null:examAPriority(exam),pbdRule:coreBasis?core.rule:null,pbdTotal:coreBasis?core.total:null,pbdJustification:coreBasis?core.reason:null,gradeCounts:pbd?null:gradeCounts,tpCounts:pbd?counts:null,total:pbd?null:total,average:pbd||!valid.length?null:total/valid.length,aCount:pbd?null:aCount,sourceRank:scope===null?p.rank||null:null};
 });
}

export const placementOrder=(plan)=>(a,b)=>(plan.order?.[a.key]??Infinity)-(plan.order?.[b.key]??Infinity)||a.name.localeCompare(b.name,'ms');
const cmp=(a,b)=>a.vector.reduce((n,v,i)=>n||b.vector[i]-v,0)||a.name.localeCompare(b.name,'ms')||a.key.localeCompare(b.key);
export function validatePlan(plan){
 if(!plan||plan.schema!=='sap-temin-placement@1'||!Array.isArray(plan.students)||plan.students.length>2000||!Array.isArray(plan.rooms)||plan.rooms.length<1||plan.rooms.length>4)throw Error('Draf penyusunan tidak sah.');
 if(!/^20\d{2}$/.test(String(plan.targetSession))||!Number.isInteger(Number(plan.targetYear))||Number(plan.targetYear)<1||Number(plan.targetYear)>6)throw Error('Sesi atau tahun baharu tidak sah.');
 if(!['COMBINED','UASA','MPT4','PBD_END','PBD_MID'].includes(plan.basis)||!['snake','round','elite','manual'].includes(plan.method)||!plan.assignments||Array.isArray(plan.assignments)||!plan.fixed||Array.isArray(plan.fixed)||!Array.isArray(plan.warnings)||plan.warnings.some(w=>typeof w!=='string'))throw Error('Struktur draf tidak lengkap.');
 const keys=new Set();for(const p of plan.students){if(typeof p.key!=='string'||!p.key||['__proto__','constructor','prototype'].includes(p.key)||keys.has(p.key)||typeof p.name!=='string'||!Array.isArray(p.vector)||!(plan.basis.startsWith('PBD')?[5,6]:[2,7,8,11,12]).includes(p.vector.length)||p.vector.some(x=>!Number.isFinite(x)))throw Error('Identiti atau keputusan murid dalam draf tidak sah.');keys.add(p.key);}
 const names=new Set();for(const room of plan.rooms){if(!CLASS_NAMES.includes(room.name)||names.has(room.name)||!Number.isInteger(room.capacity)||room.capacity<0||room.capacity>2000)throw Error('Nama kelas mesti unik dan kuota mesti nombor bulat.');names.add(room.name);}
 const floating=plan.floating||{};if(typeof floating!=='object'||Array.isArray(floating))throw Error('Senarai apung tidak sah.');for(const [key,reason] of Object.entries(floating))if(!keys.has(key)||typeof reason!=='string'||!reason.trim()||reason.length>300||plan.assignments[key]||plan.fixed[key])throw Error('Rekod apung kelas tidak sah.');
 if(plan.rooms.reduce((s,r)=>s+r.capacity,0)<plan.students.filter(p=>!isFloating(plan,p.key)&&!p.addedManually).length)throw Error('Jumlah kuota kelas kurang daripada bilangan murid.');
 const counts=Object.fromEntries(plan.rooms.map(r=>[r.name,0]));for(const [key,name]of Object.entries(plan.assignments||{})){if(!keys.has(key)||!names.has(name))throw Error('Penempatan dalam draf tidak sah.');counts[name]++;}
 for(const room of plan.rooms)if(counts[room.name]>room.capacity)throw Error('Kelas '+room.name+' melebihi kuota.');
 for(const [key,name]of Object.entries(plan.fixed||{}))if(!keys.has(key)||!names.has(name)||plan.assignments?.[key]!==name)throw Error('Penempatan terkunci tidak sepadan.');return plan;
}
export function generatePlacement(students,settings,fixed={},floating=settings.floating||{}){
 const plan={schema:'sap-temin-placement@1',...settings,rooms:settings.rooms.map(r=>({...r})),students:students.map(p=>({...p,vector:[...p.vector]})),assignments:{},fixed:{},floating:{...floating},createdAt:new Date().toISOString(),warnings:[]};
 validatePlan(plan);if(!['snake','round','elite','manual'].includes(plan.method))throw Error('Kaedah agihan tidak sah.');if(plan.method==='elite'&&(plan.rooms.length<2||!plan.rooms.some(r=>r.name===plan.eliteClass)))throw Error('Pilih kelas cemerlang dan sekurang-kurangnya dua kelas.');
 if(plan.method==='elite'&&Object.keys(fixed).length){plan.warnings.push('Penempatan tetap draf lama diketepikan untuk menjamin kelas cemerlang mengikut turutan teratas tanpa langkau.');fixed=Object.fromEntries(Object.entries(fixed).filter(([key])=>students.some(p=>p.key===key&&p.addedManually)));}
 const map=new Map(plan.students.map(p=>[p.key,p])),used=Object.fromEntries(plan.rooms.map(r=>[r.name,0]));for(const [key,name]of Object.entries(fixed)){if(isFloating(plan,key))continue;if(!map.has(key)||!(name in used))throw Error('Penempatan tetap tidak sah.');plan.assignments[key]=name;plan.fixed[key]=name;used[name]++;}
 validatePlan(plan);
 // Only pupils with the same assessed subject set are compared automatically.
 const cohorts=new Map();for(const p of students.filter(p=>p.eligible&&!isFloating(plan,p.key))){if(!cohorts.has(p.subjects))cohorts.set(p.subjects,[]);cohorts.get(p.subjects).push(p);}
 const cohort=settings.cohort??[...cohorts.entries()].sort((a,b)=>b[1].length-a[1].length||a[0].localeCompare(b[0]))[0]?.[0]??'';plan.cohort=cohort;
 let ordered=students.filter(p=>p.eligible&&!isFloating(plan,p.key)&&p.subjects===cohort).sort(cmp);plan.order=Object.fromEntries(ordered.map((p,i)=>[p.key,i+1]));
 const review=students.filter(p=>!isFloating(plan,p.key)&&(!p.eligible||p.subjects!==cohort));if(review.length)plan.warnings.push(review.length+' murid tiada keputusan lengkap atau kumpulan subjek berbeza: semak dan tempatkan secara manual.');
 if(plan.method==='manual')return validatePlan(plan);
 ordered=ordered.filter(p=>!plan.fixed[p.key]);
 const put=(p,room)=>{plan.assignments[p.key]=room.name;used[room.name]++;};let rooms=plan.rooms;
 if(plan.method==='elite'){
  const elite=rooms.find(r=>r.name===plan.eliteClass),n=Math.max(0,elite.capacity-used[elite.name]);
  if(n&&ordered[n-1]&&ordered[n]&&ordered[n-1].vector.every((v,i)=>v===ordered[n].vector[i]))plan.warnings.push('Keputusan seri pada sempadan kuota kelas cemerlang. Semak pilihan murid sebelum dimuktamadkan.');
  ordered.splice(0,n).forEach(p=>put(p,elite));rooms=rooms.filter(r=>r.name!==elite.name);
 }
 const sequence=plan.method==='round'?rooms:rooms.concat([...rooms].reverse());let cursor=0;
 for(const p of ordered){let placed=false;for(let tries=0;tries<sequence.length;tries++){const room=sequence[cursor++%sequence.length];if(used[room.name]<room.capacity){put(p,room);placed=true;break;}}if(!placed)plan.warnings.push('Tiada ruang kosong untuk baki murid. Semak kuota.');}
 return validatePlan(plan);
}
export function movePlacement(plan,key,name){
 const next={...plan,assignments:{...plan.assignments},fixed:{...plan.fixed},floating:{...(plan.floating||{})}};if(!plan.students.some(p=>p.key===key))throw Error('Murid tidak ditemui.');delete next.floating[key];if(name){next.assignments[key]=name;next.fixed[key]=name;}else{delete next.assignments[key];delete next.fixed[key];}return validatePlan(next);
}
export function placementSummary(plan){return plan.rooms.map(room=>{const pupils=plan.students.filter(p=>plan.assignments[p.key]===room.name),marked=pupils.filter(p=>Number.isFinite(p.average));return {...room,...genderCounts(pupils),count:pupils.length,average:marked.length?marked.reduce((n,p)=>n+p.average,0)/marked.length:null,tpCounts:[0,0,0,0,0,0].map((_,i)=>pupils.reduce((n,p)=>n+(p.tpCounts?.[i]||0),0)),locked:pupils.filter(p=>plan.fixed[p.key]).length};});}
export function floatPlacement(plan,key,reason){
 if(!plan.students.some(p=>p.key===key))throw Error('Murid tidak ditemui.');reason=String(reason||'').trim();if(!reason||reason.length>300)throw Error('Isi sebab apung kelas (maksimum 300 aksara).');
 const next={...plan,assignments:{...plan.assignments},fixed:{...plan.fixed},floating:{...(plan.floating||{}),[key]:reason}};delete next.assignments[key];delete next.fixed[key];return validatePlan(next);
}
function manualStudent(plan,fields){
 const name=String(fields.name||'').trim().replace(/\s+/g,' '),gender=normalizeGender(fields.gender);if(!name||name.length>140)throw Error('Isi nama murid (maksimum 140 aksara).');if(!gender)throw Error('Pilih jantina Lelaki atau Perempuan.');
 const pbd=plan.basis.startsWith('PBD'),n=pbd?(Number(plan.sourceYear)<=3?5:6):(plan.krk==='priority'?12:11);
 return {key:fields.key||'manual-'+(globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2)),name,gender,sourceYear:Number(plan.sourceYear),sourceClass:String(fields.sourceClass||'BAHARU').trim(),addedManually:true,eligible:false,subjects:'',vector:Array(n).fill(0),total:null,average:null,aCount:null,tpCounts:null,gradeCounts:null,coreACount:null,aPriority:null,sourceRank:null,evidence:pbd?null:{},reviewReasons:['Murid baharu: belum ada keputusan pentaksiran'],pbdRule:pbd&&n===5?'tp4-gate@1':null};
}
export function addPlacementStudent(plan,fields){
 const student=manualStudent(plan,fields);if(plan.students.some(p=>p.name.trim().toUpperCase()===student.name.toUpperCase()))throw Error('Nama ini sudah ada dalam draf. Semak murid sedia ada dahulu.');
 const next={...plan,students:[...plan.students,student],assignments:{...plan.assignments},fixed:{...plan.fixed},floating:{...(plan.floating||{})}};validatePlan(next);return fields.className?movePlacement(next,student.key,fields.className):next;
}
export function mergePlacementRoster(source,previous,settings){
 if(!previous||String(previous.sourceSession)!==String(settings.sourceSession)||Number(previous.sourceYear)!==Number(settings.sourceYear))return source;
 return [...source,...previous.students.filter(p=>p.addedManually&&!source.some(s=>s.key===p.key)).map(p=>manualStudent(settings,p))];
}
export function placementCsv(plan){
 validatePlan(plan);const subjects=placementEvidenceSubjects(plan),out=[['Sesi baharu','Tahun baharu','Kelas cadangan','Nama murid','Jantina','Kelas asal','Turutan agihan','Bil. A','Jumlah','TP6','TP5','TP4','TP3','TP2','TP1','Status','Subjek pengiraan','A teras (BM BI MT SN)','A SEJ+RBT','A PI','A elektif','Tapisan KRK','Catatan KRK','Bil lelaki kumpulan','Bil perempuan kumpulan','Jantina belum dinyatakan',...subjects.map(s=>'Markah '+s)]];
 for(const room of placementGroups(plan)){const students=groupPupils(plan,room.name).sort(placementOrder(plan)),g=genderCounts(students);for(const p of students)out.push([plan.targetSession,plan.targetYear,(room.name?groupLabel(room.name):'BELUM DITEMPATKAN'),p.name,genderLabel(p.gender),p.sourceYear+' '+p.sourceClass,plan.order?.[p.key]||'',p.aCount??'',p.total??'',...(p.tpCounts||['','','','','','']),isFloating(plan,p.key)?'APUNG: '+plan.floating[p.key]:plan.fixed[p.key]?'TETAP / MANUAL':room.name?'CADANGAN':'SEMAK MANUAL'+(p.reviewReasons?.length?' · '+p.reviewReasons.join(' / '):''),Array.isArray(plan.selectedSubjects)?plan.selectedSubjects.join(', '):'Semua subjek',p.coreACount??'',...(p.aPriority?.slice(1)||['','','']),p.krkMode?(p.krk?.meets?'Memenuhi tapisan':'Belum memenuhi'):'',p.krkMode?p.krk?.reason||'':'',g.male,g.female,g.unknown,...subjects.map(s=>{const r=p.evidence?.[s];return r?.status==='OK'&&Number.isFinite(r.mark)?r.mark+' '+(r.grade||''):r?.status||'—';})]);}
 return '\ufeff'+out.map(row=>row.map(csvCell).join(',')).join('\r\n');
}

// Dedicated print pages keep interactive panels and their scroll limits out of PDF output.
export function placementPrintHtml(plan){
 validatePlan(plan);
 const escape=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const columns=[],stats=placementSummary(plan),limit=35;
 for(const room of placementGroups(plan)){
  const pupils=groupPupils(plan,room.name).sort(placementOrder(plan));
  if((!room.name||room.name==='__FLOATING__')&&!pupils.length)continue;
  const summary=stats.find(s=>s.name===room.name);
  for(let offset=0;offset<Math.max(1,pupils.length);offset+=limit){
   columns.push(`<article class="print-class${!plan.basis.startsWith('PBD')&&pupils.length>30?' compact':''}"><h2>${escape(groupLabel(room.name))}${offset?' (sambungan)':''}</h2><p>${pupils.length} murid${room.name&&room.name!=='__FLOATING__'?' · Kuota '+room.capacity:''}${summary?.average!=null?' · Purata '+summary.average.toFixed(1)+'%':''}</p><table><thead><tr><th>${plan.basis.startsWith('PBD')?'Turutan':'Tur.'}</th><th>Nama murid</th><th style="width:10mm">Jantina</th><th>Kelas asal</th></tr></thead><tbody>${pupils.slice(offset,offset+limit).map((p,i)=>`<tr><td>${plan.order?.[p.key]||'—'}</td><td>${escape(p.name)}${isFloating(plan,p.key)?'<small>Apung: '+escape(plan.floating[p.key])+'</small>':''}</td><td class="print-gender">${normalizeGender(p.gender)||'—'}</td><td>${p.sourceYear} ${escape(p.sourceClass)}</td></tr>`).join('')||'<tr><td colspan="4">Tiada murid</td></tr>'}</tbody></table><p class="print-gender-counts">${escape(genderSummaryText(pupils))}</p></article>`);
  }
 }
 const pages=[];for(let i=0;i<columns.length;i+=2)pages.push(`<section class="placement-print-page"><header><strong>SK TEMIN · PENYUSUNAN KELAS TAHUN ${plan.targetYear} · ${escape(plan.targetSession)}</strong><p>${plan.krk==='priority'?'KRK ≥C ('+(plan.krkSubjects?.length||6)+' subjek) · ':''}Subjek: ${escape(Array.isArray(plan.selectedSubjects)?plan.selectedSubjects.join(', '):'Semua subjek')} · Asas: ${escape(plan.basis)}</p></header><div class="print-class-pair">${columns.slice(i,i+2).join('')}</div><footer>Draf cadangan · Halaman ${pages.length+1} / ${Math.ceil(columns.length/2)}</footer></section>`);
 return pages.join('');
}

export function placementEvidenceSubjects(plan){
 if(plan.basis.startsWith('PBD'))return [];
 const available=[...new Set(plan.students.flatMap(p=>Object.keys(p.evidence||{})))];
 const selected=Array.isArray(plan.selectedSubjects)?plan.selectedSubjects:available;
 const ordered=[...CORE_EVIDENCE_ORDER,...Object.keys(SUBJECTS)];
 return [...new Set([...selected,...(plan.krk==='priority'?(plan.krkSubjects||['BM','BI','MT','SN','SEJ','RBT']):[])])].sort((a,b)=>ordered.indexOf(a)-ordered.indexOf(b));
}
const CORE_EVIDENCE_ORDER=['BM','BI','MT','SN','SEJ','RBT','PI'];
export function placementEvidenceHtml(plan){
 if(plan.basis.startsWith('PBD'))return placementPrintHtml(plan);
 validatePlan(plan);
 if(plan.students.some(p=>!p.evidence))throw Error('Jana cadangan semula dahulu untuk memuatkan markah eviden.');
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const subjects=placementEvidenceSubjects(plan),subjectGroups=[];for(let i=0;i<subjects.length;i+=7)subjectGroups.push(subjects.slice(i,i+7));if(!subjectGroups.length)subjectGroups.push([]);
 const pages=[];
 for(const room of placementGroups(plan)){
  const pupils=groupPupils(plan,room.name).sort(placementOrder(plan));if(!pupils.length&&(!room.name||room.name==='__FLOATING__'))continue;
  const chunks=[];let chunk=[],height=0;
  for(const p of pupils){const nameLines=Math.ceil(p.name.length/20),reviewLines=Math.ceil((p.reviewReasons?.join(' · ')||'').length/26),statusLines=plan.krk==='priority'?Math.ceil((p.krk?.meets?'Memenuhi':p.krk?.reason||'Belum memenuhi').length/16):0;const rowHeight=Math.max(2,nameLines+reviewLines*.8,statusLines)*8.1+4.5;if(chunk.length&&(height+rowHeight>525||chunk.length>=25)){chunks.push(chunk);chunk=[];height=0;}chunk.push(p);height+=rowHeight;}
  if(chunk.length||!chunks.length)chunks.push(chunk);
  for(const [pageIndex,chunk] of chunks.entries())for(const group of subjectGroups){
   pages.push(`<section class="placement-print-page evidence-page"><header><strong>SK TEMIN · EVIDEN PENYUSUNAN KELAS TAHUN ${plan.targetYear} · ${esc(plan.targetSession)}</strong><p>Sumber: ${esc(plan.sourceSession)} · Tahun ${plan.sourceYear} · ${esc(plan.basis)} · ${esc(plan.name||'Draf cadangan')}</p><p>Pengiraan: ${esc(Array.isArray(plan.selectedSubjects)?plan.selectedSubjects.join(', '):'Semua subjek')}${plan.krk==='priority'?' · KRK ≥C: '+esc((plan.krkSubjects||[]).join(', ')):''}</p><p>Keutamaan: ${plan.krk==='priority'?'Minimum C KRK dahulu; ':''}A teras → A SEJ/RBT → A PI → A elektif → B-F → jumlah. ${plan.basis==='COMBINED'&&plan.sourceYear===4?'BM/BI/MT/SN daripada MPT4; subjek lain daripada UASA.':''}</p></header><h2>${esc(groupLabel(room.name))}${pageIndex?' (sambungan)':''}</h2><p class="evidence-caption">${pupils.length} murid · ${esc(genderSummaryText(pupils))} · Markah /100 bersama gred · Subjek halaman ini: ${esc(group.join(', '))}</p><table class="evidence-table"><colgroup><col style="width:6mm"><col style="width:39mm"><col style="width:8mm"><col style="width:13mm">${group.map(()=>'<col style="width:8mm">').join('')}<col style="width:16mm"><col style="width:12mm"><col style="width:11mm">${plan.krk==='priority'?'<col style="width:21mm">':''}</colgroup><thead><tr><th>Tur.</th><th>Nama murid</th><th>Jantina</th><th>Asal</th>${group.map(s=>`<th>${esc(s)}</th>`).join('')}<th>A<br>T/SR/PI/E</th><th>Jumlah</th><th>Purata</th>${plan.krk==='priority'?'<th>KRK</th>':''}</tr></thead><tbody>${chunk.map(p=>`<tr><td>${plan.order?.[p.key]||'—'}</td><td>${esc(p.name)}${p.reviewReasons?.length?'<small>'+esc(p.reviewReasons.join(' · '))+'</small>':''}${isFloating(plan,p.key)?'<small>Apung: '+esc(plan.floating[p.key])+'</small>':''}</td><td>${normalizeGender(p.gender)||'—'}</td><td>${p.sourceYear} ${esc(p.sourceClass)}</td>${group.map(s=>{const r=p.evidence[s];return `<td>${r?.status==='OK'&&Number.isFinite(r.mark)?esc(r.mark)+'<small>'+esc(r.grade||'—')+'</small>':esc(r?.status||'—')}</td>`;}).join('')}<td>${esc(p.aPriority?.join('/')||'—')}</td><td>${p.total===null||p.total===undefined?'—':esc(p.total)+'/'+(Array.isArray(plan.selectedSubjects)?plan.selectedSubjects.length*100:Object.keys(p.evidence).length*100)}</td><td>${p.average===null||p.average===undefined?'—':p.average.toFixed(2)+'%'}</td>${plan.krk==='priority'?'<td>'+esc(p.krk?.meets?'Memenuhi':p.krk?.reason||'Belum memenuhi')+'</td>':''}</tr>`).join('')||'<tr><td colspan="20">Tiada murid</td></tr>'}</tbody></table><p class="evidence-caption">L = Lelaki, P = Perempuan. T/SR/PI/E = bilangan A teras / SEJ+RBT / PI / elektif. Jumlah dan purata menggunakan subjek pengiraan. T/TD bukan markah sifar. Penempatan tetap/manual ditentukan penyelaras.</p><footer>Draf dijana: ${esc(plan.createdAt?new Date(plan.createdAt).toLocaleString('ms-MY',{timeZone:'Asia/Kuala_Lumpur'}):'—')} · Data: ${esc(plan.sourceVersion||'—')} · Halaman __PAGE__ / __TOTAL__</footer></section>`);
  }
 }
 return pages.map((p,i)=>p.replace('__PAGE__',String(i+1)).replace('__TOTAL__',String(pages.length))).join('');
}
