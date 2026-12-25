/* Browser-only adapter for the StudyOS UI. No network calls, keys or server. */
(function (root) {
  "use strict";
  const KEY = "studyos-browser-demo-v1";
  const now = () => new Date().toISOString();
  const clone = value => JSON.parse(JSON.stringify(value));
  const clean = value => String(value ?? "").trim().replace(/\s+/g," ");
  const stop = new Set("the a an in of on at and or to for from with by is are was were be been being as it its they their this that these those can could should would will have has had not but what which who how when where why does do did about into more most than then".split(" "));
  const words = text => (String(text).toLowerCase().match(/[\p{L}\p{N}_-]{3,}/gu)||[]).filter(w=>!stop.has(w));
  const fail = message => { throw new Error(message); };
  function rank(sources, query="", limit=8) {
    const passages = [];
    for (const s of sources) {
      for (const raw of s.content.split(/\n\s*\n|(?<=[.!?])\s+/u)) {
        const part = clean(raw);
        for(let i=0;i<part.length;i+=650){
          const text=part.slice(i,i+650).trim();
          if(text.length>=35)passages.push({id:s.id,title:s.title,text});
        }
      }
    }
    const terms=new Set(words(query)), tokens=passages.map(p=>words(p.text));
    const freq=new Map();
    for(const row of tokens) for(const w of new Set(row)) freq.set(w,(freq.get(w)||0)+1);
    const avg=tokens.reduce((n,row)=>n+row.length,0)/Math.max(1,tokens.length)||1;
    const score=(row)=>{
      if(!terms.size)return [...new Set(row)].reduce((n,w)=>n+(freq.get(w)||0),0)/Math.max(1,new Set(row).size);
      let n=0;
      for(const w of terms){
        const f=row.filter(x=>x===w).length;
        if(f)n+=Math.log(1+(tokens.length-freq.get(w)+.5)/(freq.get(w)+.5))*f*2.2/(f+1.2*(.25+.75*row.length/avg));
      }
      return n;
    };
    return passages.map((p,i)=>({p,score:score(tokens[i])})).filter(x=>!terms.size||x.score>0).sort((a,b)=>b.score-a.score).slice(0,limit).map(x=>x.p);
  }

  function createDemo(sample, storage) {
    let data;
    const fresh = () => ({next:1,subjects:[],sources:[],cards:[],notes:{},reviews:[]});
    function persist(){
      try {storage?.setItem(KEY,JSON.stringify(data));} catch { /* Storage unavailable: keep changes in memory. */ }
    }
    function next(){return data.next++;}
    function subject(id){const s=data.subjects.find(x=>x.id===id);if(!s)fail("Subject not found.");return s;}
    function addSubject(name){
      name=clean(name);
      if(!name||name.length>80)fail("Use a subject name of 1–80 characters.");
      if(data.subjects.some(s=>s.name===name))fail("A subject with this name already exists.");
      const s={id:next(),name,color:"indigo",created:now()};data.subjects.push(s);return s.id;
    }
    function source(sid,title,content){
      subject(sid);title=clean(title).slice(0,180);content=String(content??"").trim();
      if(!title||!content)fail("A title and readable content are required.");
      if(content.length>240000)fail("Source is too long. Split it into chapters.");
      const id=next();data.sources.push({id,subject_id:sid,title,content,created:now()});return id;
    }
    function card(sid,front,back,source_id=null){
      subject(sid);front=clean(front);back=clean(back);
      if(!front||!back||front.length>1000||back.length>4000)fail("Use valid question and answer lengths.");
      if(data.cards.some(c=>c.subject_id===sid&&c.front===front&&c.back===back))return null;
      const id=next();
      data.cards.push({id,subject_id:sid,source_id,front,back,due:now(),interval:0,ease:2.5,reviews:0});return id;
    }
    function seed(){
      const existing=data.subjects.find(s=>s.name===sample.name);
      if(existing)return {id:existing.id,created:false};
      const sid=addSubject(sample.name);
      sample.sources.forEach(s=>source(sid,s.title,s.content));
      sample.cards.forEach(c=>card(sid,c.front,c.back));
      data.notes[sid]=sample.notes;persist();return {id:sid,created:true};
    }
    try {
      const raw=storage?.getItem(KEY);
      data=raw?JSON.parse(raw):fresh();
      if(!Array.isArray(data.subjects)||!Array.isArray(data.sources)||!Array.isArray(data.cards)||!Array.isArray(data.reviews)||!data.notes||!Number.isSafeInteger(data.next))data=fresh();
    } catch {data=fresh();}
    if(data.next===1)seed();

    function detail(sid){
      const s=subject(sid);
      return {...s,sources:data.sources.filter(x=>x.subject_id===sid).map(({id,title,created,content})=>({id,title,created,chars:content.length})).reverse(),
        cards:data.cards.filter(c=>c.subject_id===sid).sort((a,b)=>a.due.localeCompare(b.due)||a.id-b.id),notes:data.notes[sid]||""};
    }
    function dashboard(){
      const subjects=data.subjects.map(s=>({...s,sources:data.sources.filter(x=>x.subject_id===s.id).length,cards:data.cards.filter(x=>x.subject_id===s.id).length,due:data.cards.filter(x=>x.subject_id===s.id&&new Date(x.due)<=new Date()).length})).reverse();
      const activity=Array.from({length:7},(_,i)=>{
        const d=new Date(Date.now()-(6-i)*86400000).toISOString().slice(0,10);
        return {date:d,count:data.reviews.filter(x=>x.reviewed.slice(0,10)===d).length};
      });
      return {subjects,stats:{subjects:subjects.length,sources:data.sources.length,cards:data.cards.length,due:subjects.reduce((n,s)=>n+s.due,0),reviews:data.reviews.length},activity};
    }
    function eraseCard(cid){data.cards=data.cards.filter(c=>c.id!==cid);data.reviews=data.reviews.filter(r=>r.card_id!==cid);}
    async function api(path,method="GET",body){
      const url=new URL(path,"https://studyos.invalid"), p=url.pathname, parts=p.split("/").filter(Boolean), sid=Number(parts[1]), cid=sid;
      let result;
      if(p==="/status"&&method==="GET")return {ai:false,model:null,browserDemo:true};
      if(p==="/dashboard"&&method==="GET")return clone(dashboard());
      if(p==="/sample"&&method==="POST")return seed();
      if(p==="/subjects"&&method==="POST")result={id:addSubject(body.name)};
      else if(parts[0]==="subjects"&&parts.length>=2){
        subject(sid);
        const route=parts.slice(2).join("/");
        const sources=data.sources.filter(s=>s.subject_id===sid);
        if(!route&&method==="GET")return clone(detail(sid));
        if(!route&&method==="DELETE"){
          data.cards.filter(c=>c.subject_id===sid).forEach(c=>eraseCard(c.id));
          data.subjects=data.subjects.filter(s=>s.id!==sid);data.sources=data.sources.filter(s=>s.subject_id!==sid);delete data.notes[sid];result={ok:true};
        } else if(route==="sources"&&method==="POST")result={id:source(sid,body.title,body.content)};
        else if(route==="upload"&&method==="POST"){
          const name=url.searchParams.get("filename")||"document.txt";
          if(!/\.(txt|md|srt|vtt)$/i.test(name))fail("This browser demo supports text files only.");
          if(!body||body.size>12*1024*1024)fail("File exceeds the 12 MiB limit.");
          result={id:source(sid,name,await body.text())};
        } else if(route==="notes"&&method==="PUT"){
          if(typeof body.content!=="string"||body.content.length>150000)fail("Invalid notebook length.");
          data.notes[sid]=body.content;result={ok:true};
        } else if(route==="notes/generate"&&method==="POST"){
          if(!["master","revision"].includes(body.mode))fail("Unsupported draft mode.");
          const selected=rank(sources,"",body.mode==="master"?16:6);
          if(!selected.length)fail("Add a source with readable sentences first.");
          return {mode:"extractive",content:"# "+(body.mode==="master"?"Master notes":"Revision notes")+"\n\nExtractive draft — selected passages, not an AI summary.\n\n"+selected.map(x=>`- ${x.text} [S${x.id}] (${x.title})`).join("\n\n")};
        } else if(route==="ask"&&method==="POST"){
          const selected=rank(sources,body.question);
          return {mode:"search",answer:selected.length?"Local source search — these passages may help answer your question. No generative AI is enabled.":"No matching excerpts found. Try more specific keywords or add relevant study material.",citations:selected};
        } else if(route==="cards"&&method==="POST"){
          const id=card(sid,body.front,body.back);if(!id)fail("Card already exists.");result={id};
        } else if(route==="cards/generate"&&method==="POST"){
          let created=0;
          for(const x of rank(sources,"",24)){
            const candidates=(x.text.match(/\b[A-Za-z][A-Za-z-]{5,}\b/g)||[]).filter(w=>!stop.has(w.toLowerCase())).sort((a,b)=>b.length-a.length);
            if(!candidates.length||x.text.length>450)continue;
            if(card(sid,x.text.replace(new RegExp("\\b"+candidates[0]+"\\b","gi"),"_____"),candidates[0],x.id))created++;
            if(created>=10)break;
          }result={created};
        } else fail("Unsupported demo request.");
      } else if(parts[0]==="sources"&&parts.length===2){
        const s=data.sources.find(x=>x.id===sid);if(!s)fail("Source not found.");
        if(method==="GET")return clone(s);
        if(method!=="DELETE")fail("Unsupported demo request.");
        data.sources=data.sources.filter(x=>x.id!==sid);data.cards.filter(c=>c.source_id===sid).forEach(c=>c.source_id=null);result={ok:true};
      } else if(p==="/review"&&method==="GET"){
        const filter=url.searchParams.get("subject_id");
        return clone(data.cards.filter(c=>new Date(c.due)<=new Date()&&(!filter||c.subject_id===Number(filter))).sort((a,b)=>a.due.localeCompare(b.due)).slice(0,100).map(c=>({...c,subject:subject(c.subject_id).name})));
      } else if(parts[0]==="cards"){
        const c=data.cards.find(x=>x.id===cid);if(!c)fail("Card not found.");
        if(parts.length===2&&method==="DELETE"){eraseCard(cid);result={ok:true};}
        else if(parts[2]==="review"&&method==="POST"){
          const rating=body.rating;if(![1,2,3,4].includes(rating))fail("Invalid rating.");
          if(new Date(c.due)>new Date())fail("This card is not due yet.");
          if(rating===1){c.interval=0;c.ease=Math.max(1.3,c.ease-.2);c.due=new Date(Date.now()+600000).toISOString();}
          else{const factor={2:1.2,3:c.ease,4:c.ease*1.3}[rating];c.interval=Math.min(365,Math.max({2:1,3:2,4:4}[rating],Math.round(c.interval*factor)));c.ease=Math.max(1.3,c.ease+({2:-.15,3:0,4:.15}[rating]));c.due=new Date(Date.now()+c.interval*86400000).toISOString();}
          c.reviews++;data.reviews.push({card_id:cid,rating,reviewed:now()});result={due:c.due,interval:c.interval};
        } else fail("Unsupported demo request.");
      } else fail("Unsupported demo request.");
      persist();return clone(result);
    }
    return {api,reset:()=>{data=fresh();return seed();}};
  }
  root.createStudyOSDemo=createDemo;
  if(typeof module!=="undefined"&&module.exports)module.exports={createDemo};
})(globalThis);
