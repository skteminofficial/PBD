import {SUBJECTS,CORE,clean,grade,hashId,validateRecords} from './core.mjs?v=3.2.17';
// Reuse the imported pupil ID hash so later JSON imports merge with the same pupil.
export async function manualPupilRecords(input,config,existing=[]){
 const session=String(input.session),year=Number(input.year),name=clean(input.name),className=clean(input.className).toUpperCase(),gender=input.gender;
 if(!config.sessions.some(s=>String(s.year)===session))throw Error('Sesi tidak berdaftar.');
 if(config.sessions.find(s=>String(s.year)===session)?.locked)throw Error('Sesi ini dikunci. Buka kunci melalui Admin dahulu.');
 if(!name||name.length>140||!className||className.length>60||!Number.isInteger(year)||year<1||year>6||!['L','P'].includes(gender))throw Error('Lengkapkan nama, tahun, kelas dan jantina.');
 const knownKey=input.studentKey&&existing.some(r=>r.studentKey===input.studentKey)?input.studentKey:null;
 const id=clean(input.id);if(!knownKey&&(!id||id.length>100))throw Error('Masukkan ID murid yang sama seperti dalam fail sumber.');
 const studentKey=knownKey||await hashId(id),same=existing.filter(r=>String(r.session)===session&&r.studentKey===studentKey);
 if(same.some(r=>clean(r.name).toUpperCase()!==name.toUpperCase()||Number(r.year)!==year||clean(r.className).toUpperCase()!==className))throw Error('ID ini telah digunakan oleh murid atau kelas lain. Semak ID dan maklumat asal.');
 if(existing.some(r=>String(r.session)===session&&r.studentKey!==studentKey&&clean(r.name).toUpperCase()===name.toUpperCase()&&Number(r.year)===year&&clean(r.className).toUpperCase()===className))throw Error('Nama ini sudah ada dalam kelas tersebut dengan ID lain. Gunakan ID asal untuk mengelakkan rekod berganda.');
 const subjects=[...new Set(input.subjects||[])];if(!subjects.length||subjects.some(s=>!SUBJECTS[s]))throw Error('Pilih sekurang-kurangnya satu subjek sah.');
 const assessments=[...new Set(input.assessments||[])];if(!assessments.length)throw Error('Pilih sekurang-kurangnya satu pentaksiran.');
 const rows=[];for(const aid of assessments){
  const a=config.assessments.find(a=>a.id===aid);if(!a||!['UASA','MPT4','PBD_MID','PBD_END'].includes(aid))throw Error('Pentaksiran tidak sah.');
  if(year<=3&&a.type!=='TP')throw Error('Tahun 1–3: isi PBD sahaja.');
  if(aid==='MPT4'&&year!==4)throw Error('MPT4 hanya untuk Tahun 4.');
  for(const subject of subjects.filter(s=>aid!=='MPT4'||CORE.includes(s))){
   const raw=clean(input.values?.[aid]?.[subject]).toUpperCase();let mark=null,tp=null,status='TD';
   if(a.type==='TP'){if(raw&&!/^TP[1-6]$/.test(raw)&&raw!=='TD')throw Error(a.name+' / '+subject+': pilih TP1–TP6 atau Belum ditaksir.');if(/^TP[1-6]$/.test(raw)){tp=raw;status='OK';}}
   else if(raw==='T')status='T';else if(raw&&raw!=='TD'){if(!/^(?:\d+(?:\.\d+)?|\.\d+)$/.test(raw)||!Number.isFinite(Number(raw))||Number(raw)>100)throw Error(a.name+' / '+subject+': markah mesti 0–100, T atau TD.');mark=Number(raw);status='OK';}
   rows.push({session,assessment:a.id,type:a.type,year,className,studentKey,name,gender,subject,mark,tp,grade:mark===null?null:grade(mark),status,source:a.name+' · Kemasukan manual',effort:'',comment:'',statement:''});
  }
 }
 if(!rows.length||!rows.some(r=>r.status==='OK'))throw Error('Isi sekurang-kurangnya satu markah atau TP. Ruang kosong dianggap belum ditaksir.');
 const errors=validateRecords(rows);if(errors.length)throw Error(errors.join('\n'));return rows;
}
