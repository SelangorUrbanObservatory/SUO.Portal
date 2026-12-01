(() => {
 const normalize=x=>String(x??"").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]+/g," ").trim();
 const stop=new Set("apa apakah berapa bagaimana boleh saya anda di ke dari dan atau yang untuk dalam pada negeri selangor tentang berkaitan dengan berdasarkan ialah adalah ini itu the a an what how many much is are of in for and to".split(" "));
 const tokens=x=>[...new Set(normalize(x).split(" ").filter(t=>t.length>1&&!stop.has(t)))];
 const has=(s,t)=>(" "+s+" ").includes(" "+t+" ");
 const escape=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 let cache;
 const load=()=>cache||(cache=Promise.all(["data/suo-knowledge-inventory.json","data/suo-glossary.json"].map(u=>fetch(u,{cache:"no-cache"}).then(r=>{if(!r.ok)throw Error(r.status);return r.json()}))).catch(e=>{cache=null;throw e}));
 const link=q=>"knowledge-hub/?q="+encodeURIComponent(q);
 const expand=q=>normalize(q).replace(/\btransit oriented development\b/g,"tod").replace(/\bland use\b/g,"guna tanah").replace(/\bvillage\b/g,"kampung").replace(/\bforest reserve\b/g,"hutan simpan kekal").replace(/\bsolar farm\b/g,"ladang solar").replace(/\bsocial impact assessment\b/g,"sia").replace(/\btourism\b/g,"pelancongan").replace(/\bdefinition\b/g,"takrifan").replace(/\bpublic transport\b/g,"pengangkutan awam");
 function rank(q,title,body,aliases=[]){const ts=tokens(q),head=normalize(title),hay=normalize(body);let n=0,hit=0;for(const t of ts){if(has(head,t)){n+=5;hit++}else if(has(hay,t)){n+=2;hit++}}for(const a of aliases){const k=normalize(a);if(k&&has(q,k))n+=k.includes(" ")?12:7}return {n,hit,ratio:hit/Math.max(1,ts.length)}}
 async function answer(raw){
  const q=expand(raw),ts=tokens(q);if(!ts.length)return null;
  const docIntent=/\b(dokumen|pdf|rujukan|guideline|document|library|perpustakaan|katalog|garis panduan|manual|dasar|policy|piawaian|standard|takrifan|definisi|maksud|tod|zpt|ksas|kpu|mp\d+|gtn[123]|zoning|kampung|sia|akta|ladang solar|pelancongan)\b/.test(q);
  if(!docIntent)return null;
  if(/\b(buka|open|cari|find|senarai|list)\b/.test(q)&&/\b(dashboard|aplikasi|geoportal|storymap)\b/.test(q)&&!/\b(dokumen|pdf|rujukan)\b/.test(q))return null;
  const [db,g]=await load();
  const catalogue=/\b(dokumen|pdf|rujukan|library|perpustakaan|katalog)\b/.test(q);
  const numeric=/\b(berapa|jumlah|bilangan|how many|how much|keluasan|luas|area|penduduk|population|densiti|density)\b/.test(q);
  const locality=/\b(petaling|klang|gombak|sepang|hulu langat|kuala langat|kuala selangor|hulu selangor|sabak bernam|mbsa|mbpj|mbsj|mbdk|mpaj|mpkj|mpks|mphs|mpkl|mpsp|mdsb)\b/.test(q);
  if(numeric&&locality&&!catalogue)return null;
  const candidates=[];
  for(const x of g.glossary.filter(x=>x.reviewStatus==="source_checked"&&x.source)){const t=x.term,body=x.definition+" "+(x.classification||[]).join(" ");const r=rank(q,t,body,x.aliases||[]);if(r.n>=5&&r.hit&&r.ratio>=.5)candidates.push({title:t,text:body,source:[x.source.document,x.source.section,"hlm. "+x.source.page+" ("+x.source.pageType+")"].filter(Boolean).join(" · "),query:x.source.catalogQuery,score:r.n,kind:"Takrifan"})}
  for(const x of db.policies.filter(x=>x.reviewStatus==="source_checked")){const body=x.title+" "+(x.applicability||"");const r=rank(q,x.code+" "+x.title,body,[x.code]);if(r.n>=5&&r.hit&&r.ratio>=.5)candidates.push({title:x.title,text:x.applicability||"Rujukan dasar; semak pemakaian semasa.",source:x.reference,query:x.catalogQuery,score:r.n,kind:"Dasar / piawaian"})}
  const docTokens=ts.filter(t=>!["dokumen","pdf","rujukan","library","perpustakaan","katalog","cari","senarai","buka","find","list","open","document","guideline","dasar","garis","panduan","manual","policy","standard","piawaian"].includes(t));
  const ranked=db.documents.map(x=>({x,...rank(docTokens.join(" "),x.title,x.category)})).filter(r=>r.hit&&r.ratio>=.5).sort((a,b)=>b.n-a.n);
  const matches=ranked.slice(0,4).map(r=>r.x);
  const allList=catalogue&&!docTokens.length;
  const facts=candidates.sort((a,b)=>b.score-a.score).slice(0,4);
  if(facts.length&&!allList&&!(/\b(cari|buka|senarai|find|open|list)\b/.test(q)&&catalogue)){
   return {title:facts[0].title,badge:"RUJUKAN PERANCANGAN",summary:escape(facts[0].text)+"<br><small>Rujukan sumber disemak; pemakaian semasa perlu disahkan. Rekod ini bukan keputusan kelulusan.</small>",insights:facts.slice(1).map(x=>({label:x.kind,title:x.title,text:x.text+" · "+x.source})),sources:[...new Set(facts.map(x=>x.source))],actions:[...new Set(facts.map(x=>x.query).filter(Boolean))].map(x=>({label:"Rujuk "+x,url:link(x)}))};
  }
  if(matches.length||allList){
   const list=allList?db.documents.filter(x=>x.available).slice(0,4):matches;
   return {title:"Dokumen rujukan SUO",badge:"KNOWLEDGE HUB",summary:allList?escape(db.documents.filter(x=>x.available).length+" dokumen tersedia daripada "+db.documents.length+" rekod katalog.")+" Buka inventori untuk senarai penuh.": "Dokumen berikut mempunyai padanan tajuk. Kandungan penuh belum diindeks; saya tidak dapat mengesahkan jawapan khusus daripada tajuk sahaja.",insights:list.map(x=>({label:x.available?"Dokumen tersedia":"Dalam pengemaskinian",title:x.title,text:x.category})),sources:[],actions:[...list.filter(x=>x.available).map(x=>({label:x.title,url:link(x.title)})),{label:"Pusat Rujukan Perancangan",url:"knowledge-hub/"}]};
  }
  return null;
 }
 window.SUOPlanningKnowledge={load,answer};
})();