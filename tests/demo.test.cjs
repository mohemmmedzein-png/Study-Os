const {test}=require("node:test");
const assert=require("node:assert/strict");
const {createDemo}=require("../demo/demo-api.js");
const sample=require("../sample_data.json");
const storage=()=>{const values=new Map();return {getItem:k=>values.get(k)||null,setItem:(k,v)=>values.set(k,v)};};

test("sample, notes, retrieval, review and persistence",async()=>{
 const store=storage(), app=createDemo(sample,store);
 const {subjects,stats}=await app.api("/dashboard");
 assert.equal(stats.subjects,1);assert.equal(stats.sources,3);assert.equal(stats.cards,3);
 const sid=subjects[0].id;
 assert.equal((await app.api("/sample","POST")).created,false);
 const draft=await app.api(`/subjects/${sid}/notes/generate`,"POST",{mode:"master"});
 assert.match(draft.content,/\[S\d+\]/);
 await app.api(`/subjects/${sid}/notes`,"PUT",{content:"Saved draft"});
 assert.equal((await createDemo(sample,store).api(`/subjects/${sid}`)).notes,"Saved draft");
 const answer=await app.api(`/subjects/${sid}/ask`,"POST",{question:"active recall"});
 assert.equal(answer.citations[0].title,"Active recall");
 const queue=await app.api("/review");
 await app.api(`/cards/${queue[0].id}/review`,"POST",{rating:3});
 assert.equal((await app.api("/dashboard")).stats.reviews,1);
 assert.equal((await app.api("/review")).length,2);
 await assert.rejects(app.api(`/cards/${queue[0].id}/review`,"POST",{rating:3}),/not due/);
});
test("create, import, generate, delete and reset",async()=>{
 const app=createDemo(sample,storage());
 const {id}=await app.api("/subjects","POST",{name:"Biology"});
 await app.api(`/subjects/${id}/upload?filename=lesson.txt`,"POST",new Blob(["Photosynthesis converts light energy into chemical energy."]));
 assert.equal((await app.api(`/subjects/${id}`)).sources.length,1);
 assert.ok((await app.api(`/subjects/${id}/cards/generate`,"POST")).created>0);
 await assert.rejects(app.api(`/subjects/${id}/upload?filename=lesson.pdf`,"POST",new Blob(["fake"])),/text files only/);
 await app.api(`/subjects/${id}`,"DELETE");
 assert.equal((await app.api("/dashboard")).stats.subjects,1);
 await app.reset();
 assert.equal((await app.api("/dashboard")).stats.cards,3);
});
