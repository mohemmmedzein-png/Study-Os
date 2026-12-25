"use strict";
const $ = (s) => document.querySelector(s);
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const main = $("#main"), modal = $("#modal");
let dashboard, status, state = {page:"dashboard", sid:null, tab:"sources", detail:null, queue:[], revealed:false, answer:null, filter:null};
let toastTimer, navVersion = 0, pending = false;
function notify(message, error=false) {
  const t=$("#toast"); t.textContent=message; t.className="visible"+(error?" error":"");
  clearTimeout(toastTimer); toastTimer=setTimeout(()=>t.className="",4200);
}
async function api(path, method="GET", data) {
  if (window.StudyOSDemo) return window.StudyOSDemo.api(path,method,data);
  const config={method,headers:{}};
  if (data!==undefined) {
    if (data instanceof Blob) { config.body=data; config.headers["Content-Type"]="application/octet-stream"; }
    else { config.body=JSON.stringify(data); config.headers["Content-Type"]="application/json"; }
  }
  const response=await fetch("/api"+path,config);
  let result;
  try {result=await response.json();} catch {throw Error("Server returned an unexpected response.");}
  if (!response.ok) throw Error(typeof result.detail==="string"?result.detail:"Please check the entered values.");
  return result;
}
const button=(label,action,cls="",extra="")=>`<button type="button" class="btn ${cls}" data-action="${action}" ${extra}>${esc(label)}</button>`;
const empty=(title,description,action="",label="")=>`<div class="empty"><div class="empty-icon">▤</div><h3>${esc(title)}</h3><p>${esc(description)}</p>${action?button(label,action,"primary"):""}</div>`;
function refreshNav() {
  $("#nav-due").textContent=dashboard.stats.due||"";
  $("#subject-nav").innerHTML=`<div class="subject-nav-scroll">${dashboard.subjects.map(s=>`<button data-action="subject" data-id="${s.id}" class="nav-item ${state.page==="subject"&&state.sid===s.id?"active":""}"><span class="subject-dot"></span><span class="nav-name">${esc(s.name)}</span></button>`).join("")}</div>`;
  document.querySelectorAll("[data-nav]").forEach(el=>el.classList.toggle("active",el.dataset.nav===state.page));
}
async function refreshDashboard(){dashboard=await api("/dashboard");refreshNav();}
async function navigate(page,sid=null,tab="sources",filter=null) {
  const version=++navVersion;
  state={...state,page,sid,tab,answer:null,filter};
  $("#sidebar").classList.remove("open");
  main.innerHTML='<div class="loading">Loading…</div>';
  try {
    await refreshDashboard();
    if(version!==navVersion)return;
    if(page==="subject"){const detail=await api("/subjects/"+sid);if(version!==navVersion)return;state.detail=detail;}
    if(page==="review"){const queue=await api("/review"+(filter?"?subject_id="+filter:""));if(version!==navVersion)return;state.queue=queue;state.revealed=false;}
    render();
  } catch(e){if(version===navVersion){main.innerHTML=empty("Unable to load",e.message,"dashboard","Return to overview");notify(e.message,true);}}
}
function subjectCards() {
  return dashboard.subjects.map(s=>`<button class="subject-card" data-action="subject" data-id="${s.id}"><span class="subject-initial">${esc(s.name.slice(0,1).toUpperCase())}</span><span class="subject-info"><strong>${esc(s.name)}</strong><small>${s.sources} sources · ${s.cards} flashcards</small></span>${s.due?`<span class="tag">${s.due} due</span>`:""}<span class="arrow">›</span></button>`).join("");
}
function dashboardView(){
  let stats=[["Subjects",dashboard.stats.subjects,"◫","Learning areas"],["Study sources",dashboard.stats.sources,"▤","Imported materials"],["Flashcards",dashboard.stats.cards,"▣","Knowledge cards"],["Due today",dashboard.stats.due,"◉","Ready to review"]];
  const peak=Math.max(1,...dashboard.activity.map(a=>a.count));
  return `<div class="page-heading"><div><div class="eyebrow">Your workspace</div><h1>Overview</h1><p>Organise what you learn. Remember what matters.</p></div>${button("+ New subject","new-subject","primary")}</div>
  ${status.browserDemo?'<div class="notice">Browser demo · uses sample material and browser storage only. PDF extraction and external AI are available in the Python app, not this demo. <button type="button" class="btn small" data-action="reset-demo">Reset demo</button></div>':""}<section class="hero"><div class="hero-content"><div class="eyebrow">Today's focus</div><h2>${dashboard.stats.due?dashboard.stats.due+" cards ready for review":"Build knowledge that lasts."}</h2><p>${dashboard.stats.due?"Revisit your due flashcards to strengthen recall.":"Add your learning materials, create notes, and turn key concepts into flashcards."}</p>${button(dashboard.stats.due?"Start review →":"Open knowledge library →",dashboard.stats.due?"review":"library")} ${!dashboard.subjects.length?button("Try sample workspace","load-sample"):""}</div><div class="hero-art" aria-hidden="true"><div class="orbit"></div><div class="orbit two"></div><div class="study-symbol">▤</div></div></section>
  <div class="stats">${stats.map(s=>`<section class="stat"><div class="stat-top"><span>${s[0]}</span><span class="stat-icon">${s[2]}</span></div><div class="stat-value">${s[1]}</div><div class="stat-caption">${s[3]}</div></section>`).join("")}</div>
  <div class="dashboard-grid"><section class="panel"><div class="panel-head"><div><h2>Your subjects</h2><p>Continue where you left off</p></div>${button("View all","library","small")}</div><div class="subject-list">${subjectCards()||empty("Create your first subject","Keep textbook chapters, lecture notes and flashcards together.","new-subject","Create subject")}</div></section>
  <section class="panel"><div class="panel-head"><div><h2>Review activity</h2><p>Flashcard reviews · last 7 days (UTC)</p></div></div><div class="graph" role="img" aria-label="${esc(dashboard.activity.map(a=>a.date+": "+a.count+" reviews").join(", "))}">${dashboard.activity.map(a=>`<div class="graph-col"><span class="graph-count">${a.count}</span><div class="bar level-${a.count?Math.max(1,Math.round(a.count/peak*7)):0}"></div></div>`).join("")}</div><div class="graph-labels">${dashboard.activity.map(a=>`<span>${new Date(a.date+"T12:00:00Z").toLocaleDateString("en-US",{weekday:"short",timeZone:"UTC"})}</span>`).join("")}</div><div class="activity-total"><span class="muted">All-time reviews</span><strong>${dashboard.stats.reviews}</strong></div></section></div>`;
}
function libraryView(){return `<div class="page-heading"><div><div class="eyebrow">Knowledge library</div><h1>Your subjects</h1><p>Every source, notebook and flashcard belongs to a subject.</p></div><div class="actions">${button("Load sample","load-sample")}${button("+ New subject","new-subject","primary")}</div></div><section class="panel"><div class="library-grid">${subjectCards()||empty("Your library is empty","Create a subject to begin importing materials.","new-subject","Create subject")}</div></section>`;}
function sourcesView(s){
  return `<section class="panel"><div class="panel-head"><div><h2>Study materials</h2><p>PDFs, lecture transcripts, notes and text files</p></div><div class="actions">${button("Paste text","paste-source")}${button("Upload file","upload-source","primary")}</div></div>
  <div class="source-grid">${s.sources.map(x=>`<div class="source-row"><span class="subject-initial">▤</span><button data-action="view-source" data-id="${x.id}" class="source-open"><strong class="source-name">${esc(x.title)}</strong><small>${x.chars.toLocaleString()} characters · S${x.id}</small></button>${button("Remove","delete-source","small danger",'data-id="'+x.id+'"')}</div>`).join("")||empty("No sources yet","Upload a text-based PDF or paste lecture notes to start.","upload-source","Add a source")}</div></section>`;
}
function notebookView(s){return `<section class="panel"><div class="panel-head"><div><h2>Notebook</h2><p>Editable Markdown · saved to your local database</p></div><div class="actions">${button("Save notes","save-notes","primary")}</div></div><div class="notice">${status.ai?"AI mode uses your selected source excerpts. Review and verify generated citations.":"Offline mode selects source passages. Enable an AI provider to generate synthesized notes."}</div><div class="actions"><span class="muted">Generate a draft:</span>${button("Master notes","generate-master")}${button("Revision notes","generate-revision")}${button("Export .md","export-notes")}</div><div class="field"><label for="notes">Study notes</label><textarea id="notes" class="notes-editor" placeholder="Start writing or generate a draft from your materials…">${esc(s.notes)}</textarea></div></section>`;}
function tutorView(){let a=state.answer;return `<section class="panel"><div class="panel-head"><div><h2>Study tutor</h2><p>${status.ai?"Source-grounded AI with retrieved excerpts.":"Offline keyword search of your learning material."}</p></div><span class="tag">${status.ai?"AI enabled":"Local search"}</span></div><form id="ask-form"><div class="field"><label for="question">Ask about this subject</label><textarea id="question" name="question" class="ask-box" maxlength="3000" required placeholder="What is the main idea behind this concept?"></textarea></div><button class="btn primary" type="submit">Find answer →</button></form>${a?`<div class="answer">${esc(a.answer)}</div>${a.citations.length?"<h3>Retrieved evidence</h3>":""}${a.citations.map(c=>`<div class="citation"><strong>[S${c.id}] ${esc(c.title)}</strong><p>${esc(c.text)}</p>${button("Open source","view-source","small",'data-id="'+c.id+'"')}</div>`).join("")}`:""}</section>`;}
function flashcardsView(s){return `<section class="panel"><div class="panel-head"><div><h2>Flashcards</h2><p>Practice active recall with self-graded cards.</p></div><div class="actions">${button("Generate cloze","generate-cards")}${button("+ New card","new-card")}${button("Review","review-subject","primary")}</div></div><div class="notice">Generated cards are simple fill-in-the-blank exercises. Create your own question-and-answer cards for deeper learning.</div><div class="card-table">${s.cards.map(c=>`<div class="card-row"><div><strong>${esc(c.front)}</strong><p>Answer: ${esc(c.back)}</p><p>${new Date(c.due)<=new Date()?"Due now":"Next review "+new Date(c.due).toLocaleDateString()}</p></div>${button("Remove","delete-card","small danger",'data-id="'+c.id+'"')}</div>`).join("")||empty("No flashcards yet","Create cards manually or generate cloze cards from your study materials.","new-card","New card")}</div></section>`;}
function subjectView(){const s=state.detail;const tabs=[["sources","Materials"],["notes","Notebook"],["tutor","Tutor"],["cards","Flashcards"]];return `<div class="page-heading"><div><div class="eyebrow">Subject workspace</div><h1>${esc(s.name)}</h1><p>${s.sources.length} study sources · ${s.cards.length} flashcards</p></div>${button("Delete subject","delete-subject","danger")}</div><div class="tabs" aria-label="Subject tools">${tabs.map(t=>`<button class="tab ${state.tab===t[0]?"active":""}" data-action="tab" data-tab="${t[0]}">${t[1]}</button>`).join("")}</div>${({sources:sourcesView,notes:notebookView,tutor:tutorView,cards:flashcardsView}[state.tab]||sourcesView)(s)}`;}
function reviewView(){const c=state.queue[0];return `<div class="page-heading"><div><div class="eyebrow">Active recall</div><h1>Review queue</h1><p>Reveal the answer, then rate how well you remembered it.</p></div>${state.filter?button("All subjects","review"):""}</div><section class="panel review-panel">${c?`<div class="review-meta"><span>${esc(c.subject)}</span><span>${state.queue.length} due in this batch</span></div><div class="review-card"><div class="eyebrow">Question</div><h2>${esc(c.front)}</h2>${state.revealed?`<div class="review-answer">${esc(c.back)}</div>`:button("Reveal answer","reveal","primary")}</div>${state.revealed?`<div class="ratings">${[[1,"Again","10 minutes"],[2,"Hard","Short interval"],[3,"Good","Normal interval"],[4,"Easy","Longer interval"]].map(r=>`<button class="rating" data-action="rate" data-rating="${r[0]}">${r[1]}<small>${r[2]}</small></button>`).join("")}</div>`:""}`:empty("You're caught up","No cards are due right now. Add more flashcards or return when your next review is scheduled.","library","Open library")}</section>`;}
function render(){
  const label=state.page==="subject"?state.detail.name:({dashboard:"Overview",library:"Knowledge library",review:"Review queue"}[state.page]);
  $("#crumb").innerHTML="Workspace <span>/</span> "+esc(label);
  main.innerHTML=({dashboard:dashboardView,library:libraryView,subject:subjectView,review:reviewView}[state.page])();
  refreshNav();
}
function openDialog(title,body){$("#dialog-content").innerHTML=`<div class="dialog-header"><h2>${esc(title)}</h2><button class="icon-btn" data-action="close-modal" aria-label="Close dialog">×</button></div>${body}`;if(!modal.open)modal.showModal();}
const formFooter='<div class="form-actions"><button type="button" class="btn" data-action="close-modal">Cancel</button><button type="submit" class="btn primary">Save</button></div>';
function field(label,name,placeholder="",area=false){return `<div class="field"><label for="f-${name}">${label}</label>${area?`<textarea id="f-${name}" name="${name}" placeholder="${esc(placeholder)}" required></textarea>`:`<input id="f-${name}" name="${name}" placeholder="${esc(placeholder)}" required></div>`}${area?"</div>":""}`;}
function changedNotes(){return state.page==="subject"&&state.tab==="notes"&&$("#notes")&&$("#notes").value!==state.detail.notes;}
function allowLeave(){return !changedNotes()||confirm("Discard unsaved notebook changes?");}
async function updateSubject(tab=state.tab){await navigate("subject",state.sid,tab);}
async function act(action,el){
  const id=Number(el.dataset.id), sid=state.sid;
  switch(action){
    case "menu":$("#sidebar").classList.toggle("open");break;
    case "load-sample":{let r=await api("/sample","POST");await navigate("subject",r.id);notify(r.created?"Sample workspace loaded.":"Sample workspace already exists.");break;}
    case "reset-demo":if(status.browserDemo&&confirm("Reset this browser demo? Your demo changes will be discarded.")){await window.StudyOSDemo.reset();await navigate("dashboard");notify("Demo reset.");}break;
    case "dashboard":case "library":case "review":if(allowLeave())await navigate(action);break;
    case "subject":if(allowLeave())await navigate("subject",id);break;
    case "tab":if(allowLeave()){state.tab=el.dataset.tab;render();}break;
    case "new-subject":openDialog("Create a subject",`<form data-form="new-subject">${field("Subject name","name","e.g. Indian Polity")}${formFooter}</form>`);break;
    case "close-modal":modal.close();break;
    case "delete-subject":if(confirm("Delete this subject and all its materials, notes, flashcards and reviews?")){await api("/subjects/"+sid,"DELETE");await navigate("dashboard");notify("Subject deleted.");}break;
    case "paste-source":openDialog("Add study material",`<form data-form="paste-source">${field("Title","title","Lecture or chapter name")}${field("Text / transcript","content","Paste your study material…",true)}${formFooter}</form>`);break;
    case "upload-source":openDialog("Upload study material",`<form data-form="upload-source"><div class="field"><label for="file">Select a file</label><input type="file" id="file" name="file" accept="${status.browserDemo?".txt,.md,.srt,.vtt":".pdf,.txt,.md,.srt,.vtt"}" required></div><p class="form-hint">${status.browserDemo?"Browser demo: UTF-8 TXT, Markdown, SRT and VTT. PDF extraction is available in the Python app.":"PDF, TXT, Markdown, SRT or VTT. Maximum 12 MiB, 300 PDF pages. Scanned PDFs need OCR before import."}</p>${formFooter}</form>`);break;
    case "view-source":{let src=await api("/sources/"+id);openDialog(src.title,`<p class="muted">Source S${src.id}</p><div class="source-preview">${esc(src.content)}</div>`);break;}
    case "delete-source":if(confirm("Remove this source? Existing notes and cards are retained, but may reference deleted material.")){await api("/sources/"+id,"DELETE");await updateSubject();notify("Source removed.");}break;
    case "save-notes":{let val=$("#notes").value;await api("/subjects/"+sid+"/notes","PUT",{content:val});state.detail.notes=val;notify("Notebook saved.");break;}
    case "generate-master":case "generate-revision":if(!$("#notes").value.trim()||confirm("Replace the current notebook editor with a new draft? Save or export existing notes first.")){let r=await api("/subjects/"+sid+"/notes/generate","POST",{mode:action==="generate-master"?"master":"revision"});$("#notes").value=r.content;notify("Draft generated. Save it when ready.");}break;
    case "export-notes":{let url=URL.createObjectURL(new Blob([$("#notes").value],{type:"text/markdown"}));let a=document.createElement("a");a.href=url;a.download="studyos-notes.md";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);break;}
    case "new-card":openDialog("Create flashcard",`<form data-form="new-card">${field("Question","front","What do you want to recall?",true)}${field("Answer","back","Write the correct answer",true)}${formFooter}</form>`);break;
    case "generate-cards":{let r=await api("/subjects/"+sid+"/cards/generate","POST");await updateSubject();notify(r.created+" new cloze cards created.");break;}
    case "delete-card":if(confirm("Delete this flashcard and its review history?")){await api("/cards/"+id,"DELETE");await updateSubject();notify("Card deleted.");}break;
    case "review-subject":await navigate("review",null,"sources",sid);break;
    case "reveal":state.revealed=true;render();break;
    case "rate":await api("/cards/"+state.queue[0].id+"/review","POST",{rating:Number(el.dataset.rating)});await navigate("review",null,"sources",state.filter);notify("Review saved.");break;
  }
}
async function run(fn,element) {
  if(pending)return; pending=true;
  if(element)element.disabled=true;
  try{await fn();}catch(e){notify(e.message||"Something went wrong.",true);}
  finally{pending=false;if(element)element.disabled=false;}
}
document.addEventListener("click",e=>{const el=e.target.closest("[data-action]");if(!el)return;e.preventDefault();run(()=>act(el.dataset.action,el),el);});
document.addEventListener("submit",e=>{
  e.preventDefault();const form=e.target, data=new FormData(form), sid=state.sid;
  run(async()=>{
    if(form.id==="ask-form"){state.answer=await api("/subjects/"+sid+"/ask","POST",{question:data.get("question")});render();$("#question").value=data.get("question");return;}
    switch(form.dataset.form){
      case "new-subject":{if(!allowLeave())return;let r=await api("/subjects","POST",{name:data.get("name")});modal.close();await navigate("subject",r.id);notify("Subject created.");break;}
      case "paste-source":await api("/subjects/"+sid+"/sources","POST",{title:data.get("title"),content:data.get("content")});modal.close();await updateSubject();notify("Source added.");break;
      case "upload-source":{let f=data.get("file");if(!f||!f.size)throw Error("Select a non-empty file.");await api("/subjects/"+sid+"/upload?filename="+encodeURIComponent(f.name),"POST",f);modal.close();await updateSubject();notify("File imported.");break;}
      case "new-card":await api("/subjects/"+sid+"/cards","POST",{front:data.get("front"),back:data.get("back")});modal.close();await updateSubject();notify("Flashcard created.");break;
    }
  },form.querySelector('button[type="submit"]'));
});
window.addEventListener("beforeunload",e=>{if(changedNotes()){e.preventDefault();e.returnValue="";}});
(async()=>{try{status=await api("/status");$("#provider").textContent=status.browserDemo?"Browser demo":status.ai?"AI configured":"Local workspace";$("#provider-detail").textContent=status.browserDemo?"Sample data · offline":status.ai?status.model:"Your data stays here";await navigate("dashboard");}catch(e){main.innerHTML=empty("Connection unavailable",e.message);}})();
