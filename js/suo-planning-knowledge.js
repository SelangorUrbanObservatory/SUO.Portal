(() => {
 const normalize=x=>String(x??"").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]+/g," ").trim();
 const stop=new Set("apa apakah berapa bagaimana boleh saya anda di ke dari dan atau yang untuk dalam pada negeri selangor tentang berkaitan dengan berdasarkan ialah adalah ini itu the a an what how many much is are of in for and to".split(" "));
 const tokens=x=>[...new Set(normalize(x).split(" ").filter(t=>t.length>1&&!stop.has(t)))];
 const has=(s,t)=>(" "+s+" ").includes(" "+t+" ");
 const escape=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 let cache;
 const load=()=>cache||(cache=Promise.all(["data/suo-knowledge-inventory.json","data/suo-glossary.json"].map(u=>fetch(u,{cache:"no-cache"}).then(r=>{if(!r.ok)throw Error(r.status);return r.json()}))).catch(e=>{cache=null;throw e}));
 const link=q=>"knowledge-hub/?q="+encodeURIComponent(q);
 const manualGisAction=(pdfPage,label)=>({label,url:"knowledge-hub/?"+new URLSearchParams({q:"Manual GIS Versi 3",baca:"manual-gis",...(pdfPage?{halaman:String(pdfPage)}:{})})});
 function manualGisActions(printedPages){
  const pages=[...new Set(printedPages)].map(label=>({label,match:/^3-(\d+)$/.exec(label)})).filter(page=>page.match);
  // Chapter 3 begins on PDF page 27, which is printed as 3-1.
  return pages.length?pages.map(({label,match})=>manualGisAction(26+Number(match[1]),"Baca Manual GIS Versi 3 · hlm. "+label)):[manualGisAction(null,"Baca Manual GIS Versi 3")];
 }
 const expand=q=>normalize(q).replace(/\btransit oriented development\b/g,"tod").replace(/\bland use\b/g,"guna tanah").replace(/\bvillage\b/g,"kampung").replace(/\bforest reserve\b/g,"hutan simpan kekal").replace(/\bsolar farm\b/g,"ladang solar").replace(/\bsocial impact assessment\b/g,"sia").replace(/\btourism\b/g,"pelancongan").replace(/\bdefinition\b/g,"takrifan").replace(/\bpublic transport\b/g,"pengangkutan awam");
 function rank(q,title,body,aliases=[]){const ts=tokens(q),head=normalize(title),hay=normalize(body);let n=0,hit=0;for(const t of ts){if(has(head,t)){n+=5;hit++}else if(has(hay,t)){n+=2;hit++}}for(const a of aliases){const k=normalize(a);if(k&&has(q,k))n+=k.includes(" ")?12:7}return {n,hit,ratio:hit/Math.max(1,ts.length)}}
 let pageCache;
 const loadPages=()=>pageCache||(pageCache=fetch("data/suo-page-index-manifest.json",{cache:"no-cache"}).then(r=>{if(!r.ok)throw Error(r.status);return r.json()}).then(async m=>(await Promise.allSettled(m.files.map(u=>fetch("data/"+u).then(r=>{if(!r.ok)throw Error(r.status);return r.json()})))).flatMap(r=>r.status==="fulfilled"?r.value.documents:[])).catch(e=>{pageCache=null;throw e}));
 async function pageAnswer(q,db,onlyDocumentId=null){
  const terms=tokens(q).filter(t=>!["cari","find","buka","open","senarai","list","dokumen","document","pdf","rujukan","garis","panduan","manual","dasar","policy","piawaian","standard","minimum","berapa","maksud","definisi","takrifan","syarat","keperluan","requirement","requirements","what","which","page","halaman","suo"].includes(t));
  if(!terms.length)return null;
  let indexed;try{indexed=await loadPages()}catch(e){return null}
  const hits=[];
  for(const d of indexed){
   const doc=db.documents.find(x=>x.id===d.id&&x.available);if(!doc||(onlyDocumentId&&doc.id!==onlyDocumentId))continue;
   const title=normalize([doc.title,...(doc.searchAliases||[])].join(' '));
   const specific=terms.filter(t=>!has(title,t));
   for(const p of d.pages){
    const words=new Set(p.terms);
    const match=terms.filter(t=>words.has(t));
    const bodyMatch=specific.filter(t=>words.has(t));
    if(!match.length||specific.length&&!bodyMatch.length)continue;
    const covered=terms.filter(t=>words.has(t)||has(title,t));
    if(covered.length/terms.length<.67)continue;
    const score=covered.length*4+bodyMatch.length*3+match.length+terms.filter(t=>has(title,t)).length*2;
    hits.push({doc,page:p.page,section:p.section||null,pageReference:d.pageReference||null,match,score});
   }
  }
  hits.sort((a,b)=>b.score-a.score||a.page-b.page);
  const best=hits[0];if(!best)return null;
  const seen=new Set();const picked=hits.filter(x=>{const key=x.doc.id+"|"+(x.section||x.page);if(x.score<best.score-3||seen.has(key))return false;seen.add(key);return true}).slice(0,4);
  const loc=x=>x.section?x.section:"Halaman PDF "+x.page+(x.pageReference?" · "+x.pageReference:"");
  return {title:"Padanan kandungan dokumen",badge:"CARIAN KANDUNGAN PDF",summary:"Saya menemui halaman atau bahagian dokumen yang mengandungi kata kunci berkaitan. Padanan ini menunjukkan lokasi rujukan, bukan pengesahan ketetapan atau jawapan berangka.",insights:picked.map(x=>({label:loc(x),title:x.doc.title,text:"Kata kunci: "+x.match.join(", ")})),sources:picked.map(x=>x.doc.title+" · "+loc(x)),actions:[...picked.filter(x=>x.doc.id==="A2-05").map(x=>todAction(x.page)),...new Set(picked.filter(x=>x.doc.id!=="A2-05").map(x=>x.doc.title))].map(x=>typeof x==="string"?({label:"Baca "+x,url:link(x)}):x).concat(picked.some(x=>x.doc.id==="A2-05")?[todIndexAction]:[])};
 }
 const gisCode=/\b(?:trm|tpk|tpi|tis|tlr|tp|ipg|ifu|pt|htn|ba|pn)\d{3,4}\b/g;
 let technicalCache;
 const loadTechnical=()=>technicalCache||(technicalCache=fetch("data/suo-technical-knowledge.json",{cache:"no-cache"}).then(r=>{if(!r.ok)throw Error(r.status);return r.json()}).catch(e=>{technicalCache=null;throw e}));
 const todAction=(page,label)=>({label:label||"Baca Dasar TOD Selangor · PDF hlm. "+page,url:"knowledge-hub/?"+new URLSearchParams({q:"Dasar Perancangan Pembangunan Berorientasikan Transit Negeri Selangor (2016)",baca:"tod-selangor",halaman:String(page)})});
 const todIndexAction={label:"Teroka semua kata kunci TOD",url:"knowledge-hub/intelligence/?mode=index&doc=A2-05"};
 const todTechAction={label:"Rekod teknikal TOD Selangor",url:"knowledge-hub/intelligence/?mode=technical&q=TOD%20Selangor"};
 const nationalTOD=q=>/\b(gp028|2018|persekutuan|nasional|negara)\b/.test(q);
 const todContext=q=>/\b(tod|zpt|transit|ptod)\b/.test(q);
 const stateTOD=q=>!nationalTOD(q)&&(/\bptod\b/.test(q)||/\bsoho\b/.test(q)&&/\b(harga|saiz|kuota|unit|milik|pendapatan|price|size)\b/.test(q)||todContext(q)&&(/\b(selangor|2016)\b/.test(q)||/\b(nisbah plot|plot ratio|densiti|density|kepadatan|soho|ruang niaga mampu milik|kedai mampu milik|prinsip|feeder bus|bas perantara|bangunan hijau|green building|modal split|cpted)\b/.test(q)));
 const isStateGlossary=x=>x.documentId==="A2-05"||["SUO-TOD-001","SUO-TOD-002"].includes(x.id);
 function todDefinition(q,g){
  if(!/\b(apa itu|maksud|definisi|takrifan|what is|meaning|definition)\b/.test(q))return null;
  const ts=tokens(q).filter(t=>!["maksud","definisi","takrifan","meaning","definition","2016","negeri","selangor","tod","transit","itu"].includes(t));
  const stateGloss=g.glossary.filter(x=>isStateGlossary(x)&&x.reviewStatus==="source_checked");
  const match=stateGloss.map(x=>{const aliases=[x.term,...(x.aliases||[])].map(normalize);
  const exact=aliases.some(a=>a&&has(q,a));const covered=ts.filter(t=>aliases.some(a=>has(a,t))).length;
  return {x,score:exact?20+covered:covered&&covered===ts.length?10+covered:0}}).filter(x=>x.score).sort((a,b)=>b.score-a.score);
  if(!match.length)return null;
  const x=match[0].x;
  if(!stateTOD(q)&&!todContext(q)&&!x.aliases?.some(a=>has(q,normalize(a)))&&!has(q,normalize(x.term)))return null;
  const page=Number.parseInt(x.source.page,10);
  return {title:x.term,badge:"TAKRIFAN TOD SELANGOR 2016",summary:escape(x.definition)+"<br><small>Takrifan / konteks dokumen 2016, bukan pengesahan pemakaian semasa.</small>",insights:[],sources:[x.source.document+" · "+x.source.section+" · PDF hlm. "+x.source.page],actions:[todAction(page),todIndexAction]};
 }
 async function stateTodTechnical(q,db){
  let data;try{data=await loadTechnical()}catch(e){return null}
  const records=data.records.filter(x=>x.documentId==="A2-05"&&x.reviewStatus==="source_checked");if(!records.length)return null;
  const byId=id=>records.find(x=>x.id==="TOD-SG-"+id);
  const explicit=/\b(?:ptod|prinsip)(?: perancangan)?\s*([1-9])\b/.exec(q);
  if(/\b(?:9|sembilan|semua|senarai|apakah)\s+prinsip\b/.test(q)||(/\bprinsip\b/.test(q)&&!explicit&&/\b(tod|ptod|transit)\b/.test(q)&&!/^(?:.*\b(?:nisbah plot|densiti|tlk|soho|cpted|basikal|bas perantara|feeder bus|bangunan hijau|kemudahan masyarakat|ruang niaga)\b).*$/.test(q))){
   const ps=records.filter(x=>/^TOD-SG-P[1-9]$/.test(x.id));
   return {title:"Sembilan Prinsip Perancangan TOD Selangor (2016)",badge:"DASAR TOD SELANGOR 2016",summary:"Dokumen menetapkan sembilan prinsip perancangan dalam seksyen 6.0. Semak pemakaian dan piawaian semasa dengan PBT.",table:{columns:["Prinsip","Rujukan PDF"],rows:ps.map(x=>[x.title,"Hlm. "+x.pages[0]])},insights:ps.map(x=>({label:x.section,title:x.title,text:x.answer})),sources:ps.map(x=>x.source+" · "+x.section+" · PDF hlm. "+x.pages.join(", ")),actions:[todTechAction,todIndexAction,todAction(22)]};
  }
  const subjectTokens=tokens(q).filter(t=>!["tod","zpt","transit","ptod","2016","dasar","prinsip","berapa","apa","maksud","minimum","maksimum","maksima","maximum","had","peratus","kadar","jumlah","syarat","keperluan","pdf","rujukan","dokumen","piawaian"].includes(t));
  const ranked=records.map(x=>{
    let score=0;
    for(const k of x.keywords){const key=normalize(k);if(has(q,key))score+=key.includes(" ")?12:["zpt","radius","jarak","lingkungan","intensiti","densiti","tlk","tlm","oku","soho","cpted","ventilasi","kiosk"].includes(key)?6:4}
    const head=normalize(x.title);score+=subjectTokens.filter(t=>has(head,t)).length*2;
    return {x,score};
  }).sort((a,b)=>b.score-a.score);
  let rec=explicit?byId("P"+explicit[1]):ranked[0]?.score>=4?ranked[0].x:null;
  if(!rec&&!subjectTokens.length)rec=byId(q.includes("zpt")?"ZPT":"DEF");
  if(!rec)return null;
  const {summary,table}=technicalTable(rec,data);
  return {title:rec.title,badge:"DASAR TOD SELANGOR 2016",summary:summary+"<br><small>"+escape(rec.applicability)+"</small>",table,insights:[],sources:[rec.source+" · "+rec.section+" · PDF hlm. "+rec.pages.join(", ")],actions:[...rec.pages.map(page=>todAction(page)),todTechAction,todIndexAction]};
 }
 function technicalTable(rec,data){
  if(rec.id?.startsWith("EX-"))return {summary:escape(rec.answer),table:Array.isArray(rec.parameter?.rows)?{columns:["Perkara","Rujukan dokumen"],rows:rec.parameter.rows}:null};
  if(rec.documentId==="A2-05"&&Array.isArray(rec.parameter?.rows))return {summary:escape(rec.answer),table:{columns:["Perkara","Ketetapan / konteks 2016"],rows:rec.parameter.rows}};
  const p=rec.parameter||{};
  if(rec.documentId==="B-01"&&Array.isArray(p.rows))return {summary:escape(rec.answer),table:{columns:["Perkara","Piawaian"],rows:p.rows}};
  if(rec.id==="GIS-CLASS"&&Array.isArray(p.counts))return {summary:"Jadual 3.4 melaporkan <strong>12 jenis GT1, 55 kategori GT2 dan 381 aktiviti GT3</strong>. Jadual perincian 3.7–3.18 memberikan 378 kod GT3 unik untuk carian.",table:{caption:"Klasifikasi guna tanah semasa menurut Jadual 3.4",columns:["Jenis guna tanah (GT1)","GT2","GT3"],rows:p.counts,total:["Jumlah",p.gt2,p.gt3],numericColumns:[1,2]}};
  if(rec.id==="GIS-AGRI"){
    const rows=data.records.filter(r=>r.documentId==="C-01"&&r.parameter?.level===2&&r.parameter.gtn1==="Pertanian").map(r=>[r.parameter.code,r.parameter.gtn2,r.parameter.rgb.join(", ")]);
    return {summary:"Pertanian (PT000) mempunyai <strong>7 kategori GT2 dan 34 aktiviti GT3</strong>.",table:{caption:"Kategori pertanian (GT2)",columns:["Kod GTN","Kategori","RGB"],rows}};
  }
  if(rec.id==="TOD-01")return {summary:"Tiga Zon Pengaruh Transit menurut GP028 (2018). Bukan ketetapan ZPT Selangor 2016.",table:{columns:["Zon","Jarak (m)"],rows:p.zones_m.map((r,i)=>[["Teras","Utama","Sekunder"][i],r.join("–")])}};
  if(rec.id==="TOD-03")return {summary:"Galakan pengurangan TLK dalam GP028; pembangunan kediaman dikecualikan.",table:{columns:["Zon","Pengurangan TLK"],rows:[["Teras",p.teras.join("–")+"%"],["Utama",p.utama.join("–")+"%"],["Sekunder","Maksimum "+p.sekunder_max+"%"]]}};
  if(rec.id==="TOD-04")return {summary:"Tertakluk dasar, akta, undang-undang kecil dan garis panduan terkini.",table:{columns:["Jenis pembangunan","Minimum keluasan tapak"],rows:[["Perumahan",p.perumahan_min+"%"],["Komersial (kecuali kediaman kekal di zon komersial) atau industri",p.komersial_industri_min+"%"]]}};
  if(rec.id==="DESA-01")return {summary:"Kajian 2025 meliputi 524 kampung induk di sembilan daerah. Ini liputan kajian, bukan bancian semasa.",table:{columns:["Jenis kampung","Bilangan"],rows:[["Tradisi",p.tradisi],["Tersusun",p.tersusun],["Baru",p.baru],["Bagan / nelayan",p.bagan],["Orang Asli",p.orang_asli]],total:["Jumlah",p.total],numericColumns:[1]}};
  if(rec.id==="DESA-03")return {summary:"Hierarki menurut jadual kajian. Ambang tepat 1,000 penduduk tidak dinyatakan.",table:{columns:["Hierarki","Saiz penduduk"],rows:[["PPPD",p.pppd.join("–")],["PPK",p.ppk.join("–")],["PPD",p.ppd.join("–")],["Kampung","Kurang "+p.kampung_lt]]}};
  return {summary:escape(rec.answer),table:null};
 }
 async function technicalAnswer(q,db){
  let data;try{data=await loadTechnical()}catch(e){return null}
  const codes=[...new Set(q.match(gisCode)||[])];
  const gisIntent=codes.length||/\b(gis|gtn[123]|gt[123]|kod gtn|kod guna tanah|kod warna|rgb|klasifikasi|metadata|upi|fcode|dd1000)\b/.test(q);
  const otherClassification=/\b(zoning|zon guna tanah|komited|guna tanah utama)\b/.test(q);
  if(gisIntent&&!otherClassification){
    const gis=data.records.filter(x=>x.documentId==="C-01"&&x.reviewStatus==="source_checked");
    const developmentOverview=(/\btanah pembangunan\b/.test(q)&&!codes.length)||codes.length===1&&codes[0]==="tp000";
    if(developmentOverview){
      const hierarchy=gis.filter(rec=>rec.parameter?.gtn1==="Tanah Pembangunan").sort((a,b)=>a.parameter.code.localeCompare(b.parameter.code));
      const overview=hierarchy.find(rec=>rec.parameter.code==="TP000");
      if(overview)return {
        title:overview.title,badge:"MANUAL GIS VERSI 3",summary:escape(overview.answer),
        table:{columns:["Peringkat","Kod GTN","Klasifikasi","RGB"],rows:hierarchy.map(({parameter:p})=>["GT"+p.level,p.code,p.gtn3||p.gtn2||p.gtn1,p.rgb.join(", ")])},
        insights:[],sources:[overview.source+" · Jadual 3.12 · hlm. 3-68–3-69"],
        actions:manualGisActions(hierarchy.flatMap(rec=>rec.pages))
      };
    }
    const exact=codes.map(code=>gis.find(x=>x.parameter?.code===code.toUpperCase())).filter(Boolean);
    const named=gis.filter(x=>{
      const p=x.parameter;
      return p?.level>=2&&has(q,normalize(p.level===3?p.gtn3:p.gtn2));
    });
    const nameLength=x=>normalize(x.parameter.level===3?x.parameter.gtn3:x.parameter.gtn2).length;
    const longest=Math.max(0,...named.map(nameLength));
    const byName=/\b(kod|rgb|warna)\b/.test(q)?named.filter(x=>nameLength(x)===longest):[];
    const matches=codes.length?exact:byName;
    const source=rec=>rec.source+" · "+rec.section+" · "+rec.pageType+" "+rec.pages.join(", ");
    if(codes.length||matches.length){
      const missing=codes.filter(code=>!exact.some(x=>x.parameter.code===code.toUpperCase()));
      const summary=missing.length?"Kod "+missing.map(x=>escape(x.toUpperCase())).join(", ")+" tiada dalam indeks Guna Tanah Semasa.":"Padanan dalam jadual perincian Guna Tanah Semasa.";
      const rows=matches.map(({parameter:p})=>[p.code,p.gtn1,p.gtn2||"—",p.gtn3||"—",p.rgb.join(", ")]);
      return {title:"Kod dan warna Guna Tanah Semasa",badge:"MANUAL GIS VERSI 3",summary,table:rows.length?{columns:["Kod GTN","GT1","GT2","GT3","RGB"],rows}:null,insights:[],sources:[...new Set(matches.map(source))],actions:manualGisActions(matches.flatMap(rec=>rec.pages))};
    }
    const rec=(/\b(metadata|upi|fcode|dd1000)\b/.test(q)?gis.find(x=>x.id==="GIS-META"):null)||(/\bpertanian\b/.test(q)?gis.find(x=>x.id==="GIS-AGRI"):null)||(/\b(klasifikasi|gt1|gt2|gt3|gtn1|gtn2|gtn3)\b/.test(q)?gis.find(x=>x.id==="GIS-CLASS"):null);
    if(rec){
      const {summary,table}=technicalTable(rec,data);
      return {title:rec.title,badge:"MANUAL GIS VERSI 3",summary:summary+"<br><small>"+escape(rec.applicability)+"</small>",table,insights:[],sources:[source(rec)],actions:manualGisActions(rec.pages)};
    }
  }
  const rsku=/\b(rumah selangorku|rsku)\b/.test(q);
  const documentLookup=/\b(cari|buka|senarai|find|open|list)\b/.test(q)&&/\b(dokumen|pdf|rujukan)\b/.test(q);
  const otherJurisdiction=/\b(negeri sembilan|johor|perak|pahang|kuala lumpur|putrajaya|pulau pinang|kedah|perlis|kelantan|terengganu|sabah|sarawak|melaka|labuan)\b/.test(q);
  if(!documentLookup&&!otherJurisdiction){
    const match=data.records.filter(rec=>{
      if(rec.documentId!=="B-01"||rec.reviewStatus!=="source_checked"||!rec.keywords.some(k=>has(q,normalize(k))))return false;
      if(rec.id==="MG-PLOT")return !/\b(maksimum|maksima|maks|maximum|had|dibenarkan)\b/.test(q)&&/\b(pengiraan|hitung|formula|kira|dikira|mengira|definisi|takrifan|maksud|meaning|calculate)\b/.test(q);
      if(rec.id==="MG-OKU")return /\boku\b/.test(q)&&(!rsku||/\b(saiz|dimensi|lebar|panjang|jarak|ukuran)\b/.test(q))&&!/\b(kadar|peratus|bilangan|berapa petak|berapa unit)\b/.test(q);
      if(!rsku)return false;
      if(rec.id==="MG-PR4-TERES")return /\b(blok|panjang|bilangan unit)\b/.test(q);
      return /\b(pangsapuri|apartmen|apartment)\b/.test(q);
    });
    if(match.length){
      const tableRows=match.flatMap(rec=>technicalTable(rec,data).table.rows.map(row=>match.length===1?row:[rec.title,...row]));
      return {
        title:match.length===1?match[0].title:"Piawaian perancangan MGPPPNS",
        badge:"MGPPPNS EDISI KEEMPAT",
        summary:match.map(rec=>escape(rec.answer)).join("<br>")+"<br><small>"+escape(match[0].applicability)+"</small>",
        table:{columns:match.length===1?["Perkara","Piawaian"]:["Topik","Perkara","Piawaian"],rows:tableRows},
        insights:[],
        sources:[...new Set(match.map(rec=>rec.source+" · "+rec.section+" · hlm. "+rec.pages.join(", ")))],
        actions:[{label:"Baca MGPPPNS Edisi Keempat",url:link(match[0].source)}]
      };
    }
  }
  const solar=/\b(solar|lss)\b/.test(q),tod=/\b(tod|zpt|transit)\b/.test(q),desa=/\b(kampung|pppd|ppk|ppd)\b/.test(q);
  if(!solar&&!tod&&!desa)return null;
  if(/\b(cari|buka|senarai|find|open|list)\b/.test(q)&&/\b(dokumen|pdf|rujukan)\b/.test(q))return null;
  if(desa&&/\b(petaling|klang|gombak|sepang|hulu langat|kuala langat|kuala selangor|hulu selangor|sabak bernam)\b/.test(q))return null;
  if(tod&&/\b2016\b/.test(q))return null;
  const hits=data.records.filter(x=>x.reviewStatus==="source_checked"&&((solar&&x.documentId==="B-11")||(tod&&x.documentId==="B-02")||(desa&&x.documentId==="A2-04"))).map(x=>{
    const hits=x.keywords.filter(k=>has(q,normalize(k))&&!["kampung","berapa","jumlah","bilangan","tinggi","ketinggian","utama","jenis","laluan","lebar","peratus","penduduk"].includes(k));
    let score=hits.reduce((n,k)=>n+(k.includes(" ")?8:4),0);
    if(x.id==="DESA-01"&&/\b(berapa|bilangan|jumlah|how many)\b/.test(q)&&/\bkampung\b/.test(q)&&!/\b(penduduk|keluasan|luas)\b/.test(q))score+=12;
    if(x.id==="TOD-01"&&/\b(zon|radius|jarak|zpt)\b/.test(q))score+=3;
    if(x.id==="SOL-04"&&/\bpanel\b/.test(q))score+=6;
    if(x.id==="SOL-05"&&/\bpagar\b/.test(q))score+=6;
    return {x,score};
  }).filter(r=>r.score>=4).sort((a,b)=>b.score-a.score);
  if(!hits.length)return null;
  const top=hits[0];const picked=hits.filter(r=>r.score>=top.score-2).slice(0,3).map(r=>r.x);
  const source=x=>x.source+" · "+x.section+" · "+x.pageType+" hlm. "+x.pages.join(", ");
  const actions=[...new Set(picked.map(x=>x.documentId))].map(id=>db.documents.find(d=>d.id===id&&d.available)).filter(Boolean).map(d=>({label:"Baca "+d.title,url:link(d.title)}));
  return {title:picked[0].title,badge:"REKOD TEKNIKAL DISEMAK",summary:technicalTable(picked[0],data).summary+"<br><small>"+escape(picked[0].applicability)+"</small>",table:technicalTable(picked[0],data).table,insights:picked.slice(1).map(x=>({label:x.scope,title:x.title,text:x.answer})),sources:picked.map(source),actions};
 }
 async function bulkStructuredAnswer(q,db,explicitOnly=false){
  let data;try{data=await loadTechnical()}catch(e){return null}
  const recs=data.records.filter(r=>r.id?.startsWith("EX-")&&r.reviewStatus==="source_checked");
  const aliasLength=r=>Math.max(0,...(r.sourceAliases||[]).map(normalize).filter(a=>a&&has(q,a)).map(a=>a.length));
  const maxAlias=Math.max(0,...recs.map(aliasLength));
  if(explicitOnly&&!maxAlias)return null;
  if(maxAlias===3&&/\bppk\b/.test(q)&&/\b(kampung|hierarki|pppd|ppd|desa)\b/.test(q))return null;
  if(/\bsiap\b/.test(q)&&!/\b(rs 2|rs2|rancangan selangor|selangor implementation|prestasi|pemantauan)\b/.test(q))return null;
  const ranked=recs.filter(r=>!maxAlias||aliasLength(r)===maxAlias).map(r=>{
   const keywords=(r.keywords||[]).map(normalize);
   const exact=keywords.filter(k=>k&&has(q,k));
   const title=normalize(r.title),body=normalize(r.answer);
   const sources=(r.sourceAliases||[]).map(normalize).filter(a=>has(q,a)).join(" ");
   const subject=tokens(q).filter(t=>!has(sources,t)&&!["maksud","definisi","takrifan","dokumen","rujukan","dasar","panduan","gpp","tahun","syarat","senarai","apa","berapa","minimum","maksimum","kadar","jenis","fungsi","objektif"].includes(t));
   const titleHits=subject.filter(t=>has(title,t)).length,keyHits=subject.filter(t=>keywords.some(k=>has(k,t))).length,bodyHits=subject.filter(t=>has(body,t)).length;
   const score=exact.reduce((n,k)=>n+(k.includes(" ")?14:5),0)+titleHits*5+keyHits*4+bodyHits*2;
   const relevant=subject.length===0?maxAlias>0:exact.some(k=>!has(sources,k))||keyHits>0||titleHits>0||bodyHits/subject.length>=.67;
   const strong=exact.some(k=>k.includes(" "))||titleHits+keyHits>=3||exact.some(k=>["muo","umf","charms","kagumn","rkbpm","cfs","ksaspp","ppsia","mygdi","custodianship"].includes(k));
   return {r,score,relevant,strong};
  }).filter(x=>x.relevant&&(maxAlias||x.strong)).sort((a,b)=>b.score-a.score);
  if(!ranked.length)return null;
  const first=ranked[0],r=first.r;
  const related=!maxAlias?ranked.slice(1).filter(x=>x.r.documentId!==r.documentId&&x.score>=first.score-3).slice(0,2).map(x=>x.r):[];
  const chosen=[r,...related],{summary,table}=technicalTable(r,data);
  const source=x=>x.source+" · "+x.section+" · PDF hlm. "+x.pages.join(", ");
  const actions=chosen.flatMap(x=>x.pages.map(page=>({label:"Baca "+x.source+" · PDF hlm. "+page,url:"knowledge-hub/?"+new URLSearchParams({q:db.documents.find(d=>d.id===x.documentId)?.catalogQuery||x.source,baca:"pdf",halaman:String(page)})})));
  return {title:r.title,badge:"REKOD BERSTRUKTUR · SUMBER DISEMAK",summary:summary+"<br><small>"+escape(r.applicability)+(related.length?" Sumber lain yang sepadan dipaparkan berasingan.":"")+"</small>",table,insights:related.map(x=>({label:x.source,title:x.title,text:x.answer+" · PDF hlm. "+x.pages.join(", ")})),sources:chosen.map(source),actions};
 }
 async function answer(raw){
  const q=expand(raw),ts=tokens(q);if(!ts.length)return null;
  const docIntent=Boolean(q.match(gisCode))||/\b(dokumen|pdf|rujukan|guideline|document|library|perpustakaan|katalog|garis panduan|manual|dasar|policy|piawaian|standard|takrifan|definisi|maksud|tod|zpt|ksas|kpu|mp\d+|gtn[123]|gt[123]|gis|kod gtn|kod guna tanah|kod warna|rgb|klasifikasi|metadata|pt\d{3}|upi|fcode|dd1000|zon neutralisasi|anjakan|densiti|nisbah plot|plot ratio|mgpppns|rumah selangorku|rsku|tlk|tlm|oku|tahfiz|zoning|kampung|sia|akta|ladang solar|pelancongan|ptod|soho|cpted|feeder bus|bas perantara|bangunan hijau|green building|modal split|ruang niaga mampu milik|pangsapuri perkhidmatan|ventilasi|pencahayaan semula jadi|kiosk|rmk\s*13|rs\s*[12]|charms|grid desa|kagumn|cfs|central forest spine|rfzppn\s*2?|ksaspp|belanjawan|agromakanan|ppp ksas|ppk|bandar pintar|rkbpm|kawasan lapang|ppsia|ais|observatori bandar|urban observatory|muo|umf|mygdi|custodian|custodianship|kebenaran merancang|lcp|kemudahan masyarakat|siap|global urban monitoring framework|rancangan selangor|sekuriti makanan)\b/.test(q);
  if(!docIntent)return null;
  if(/\b(buka|open|cari|find|senarai|list)\b/.test(q)&&/\b(dashboard|aplikasi|geoportal|storymap)\b/.test(q)&&!/\b(dokumen|pdf|rujukan)\b/.test(q))return null;
  const [db,g]=await load();
  const catalogue=/\b(dokumen|pdf|rujukan|library|perpustakaan|katalog)\b/.test(q);
  const numeric=/\b(berapa|jumlah|bilangan|how many|how much|keluasan|luas|area|penduduk|population|densiti|density)\b/.test(q);
  const locality=/\b(petaling|klang|gombak|sepang|hulu langat|kuala langat|kuala selangor|hulu selangor|sabak bernam|mbsa|mbpj|mbsj|mbdk|mpaj|mpkj|mpks|mphs|mpkl|mpsp|mdsb)\b/.test(q);
  if(numeric&&locality&&!catalogue)return null;
  const stateTod=stateTOD(q),docLookup=/\b(cari|buka|senarai|find|open|list)\b/.test(q)&&catalogue;
  if(!nationalTOD(q)&&!docLookup){const def=todDefinition(q,g);if(def)return def;}
  if(stateTod&&!docLookup){const structured=await stateTodTechnical(q,db);if(structured)return structured;const statePage=await pageAnswer(q,db,'A2-05');if(statePage)return statePage;}
  if(!stateTod&&!nationalTOD(q)&&!docLookup&&!/\b(ladang solar|solar|lss)\b/.test(q)){const explicitBulk=await bulkStructuredAnswer(q,db,true);if(explicitBulk)return explicitBulk;}
  const technical=stateTod?null:await technicalAnswer(q,db);if(technical)return technical;
  if(!stateTod&&!nationalTOD(q)&&!docLookup){const bulk=await bulkStructuredAnswer(q,db);if(bulk)return bulk;}
  const candidates=[];
  for(const x of g.glossary.filter(x=>x.reviewStatus==="source_checked"&&x.source)){const t=x.term,body=x.definition+" "+(x.classification||[]).join(" ");const r=rank(q,t,body,x.aliases||[]);if(r.n>=5&&r.hit&&r.ratio>=.5)candidates.push({title:t,text:body,source:[x.source.document,x.source.section,"hlm. "+x.source.page+" ("+x.source.pageType+")"].filter(Boolean).join(" · "),query:x.source.catalogQuery,score:r.n,kind:"Takrifan"})}
  for(const x of db.policies.filter(x=>x.reviewStatus==="source_checked")){const body=x.title+" "+(x.applicability||"");const r=rank(q,x.code+" "+x.title,body,[x.code]);if(r.n>=5&&r.hit&&r.ratio>=.5)candidates.push({title:x.title,text:x.applicability||"Rujukan dasar; semak pemakaian semasa.",source:x.reference,query:x.catalogQuery,score:r.n,kind:"Dasar / piawaian"})}
  const docTokens=ts.filter(t=>!["dokumen","pdf","rujukan","library","perpustakaan","katalog","cari","senarai","buka","find","list","open","document","guideline","dasar","garis","panduan","manual","policy","standard","piawaian"].includes(t));
  const ranked=db.documents.map(x=>({x,...rank(docTokens.join(" "),[x.title,...(x.searchAliases||[])].join(" "),x.category)})).filter(r=>r.hit&&r.ratio>=.5).sort((a,b)=>b.n-a.n);
  const matches=ranked.slice(0,4).map(r=>r.x);
  const allList=catalogue&&!docTokens.length;
  const facts=candidates.sort((a,b)=>b.score-a.score).slice(0,4);
  if(facts.length&&!allList&&!(/\b(cari|buka|senarai|find|open|list)\b/.test(q)&&catalogue)){
   return {title:facts[0].title,badge:"RUJUKAN PERANCANGAN",summary:escape(facts[0].text)+"<br><small>Rujukan sumber disemak; pemakaian semasa perlu disahkan. Rekod ini bukan keputusan kelulusan.</small>",insights:facts.slice(1).map(x=>({label:x.kind,title:x.title,text:x.text+" · "+x.source})),sources:[...new Set(facts.map(x=>x.source))],actions:[...new Set(facts.map(x=>x.query).filter(Boolean))].map(x=>({label:"Rujuk "+x,url:link(x)}))};
  }
  if(!allList&&!/\b(cari|buka|senarai|find|open|list)\b/.test(q)){const page=await pageAnswer(q,db);if(page)return page;}
  if(matches.length||allList){
   const list=allList?db.documents.filter(x=>x.available).slice(0,4):matches;
   return {title:"Dokumen rujukan SUO",badge:"KNOWLEDGE HUB",summary:allList?escape(db.documents.filter(x=>x.available).length+" dokumen tersedia daripada "+db.documents.length+" rekod katalog.")+" Buka inventori untuk senarai penuh.": "Dokumen berikut mempunyai padanan tajuk. Kandungan penuh belum diindeks; saya tidak dapat mengesahkan jawapan khusus daripada tajuk sahaja.",insights:list.map(x=>({label:x.available?"Dokumen tersedia":"Dalam pengemaskinian",title:x.title,text:x.category})),sources:[],actions:[...list.filter(x=>x.available).map(x=>({label:x.title,url:link(x.title)})),{label:"Pusat Rujukan Perancangan",url:"knowledge-hub/"}]};
  }
  return null;
 }
 window.SUOPlanningKnowledge={load,answer};
})();