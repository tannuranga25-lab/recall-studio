import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {loadHistory} from "../src/session.js";
import {deleteSession,storeSession} from "../src/sessionDeletion.js";

test("deleting a session removes its contents and blocks a stale tab's save",async()=>{
 const values=new Map();
 Object.defineProperty(globalThis,"localStorage",{configurable:true,value:{getItem:k=>values.get(k)||null,setItem:(k,v)=>values.set(k,v)}});
 try{
   const a={id:"a",title:"Topic A",notes:"reference-a",transcript:"spoken-a",result:{stats:{},claims:[],concepts:[]},manual:{coverage:80}};
   assert.ok(storeSession(a));assert.ok(storeSession({...a,id:"b",title:"Topic B",notes:"reference-b",transcript:"spoken-b"}));
   assert.deepEqual(await deleteSession("a"),{pending:false});assert.deepEqual(loadHistory().map(s=>s.id),["b"]);
   const raw=values.get("recall-studio.v1.history");assert.ok(!raw.includes("spoken-a")&&!raw.includes("reference-a"));
   assert.equal(storeSession(a),false);await deleteSession("a");assert.equal(loadHistory().length,1);
 }finally{delete globalThis.localStorage}
});

test("six course packs cover every uploaded source page exactly once",async()=>{
 const base=new URL("../public/",import.meta.url);
 const catalog=JSON.parse(await readFile(new URL("materials/index.json",base),"utf8"));
 assert.equal(new Set(catalog.map(r=>r.subject)).size,6);
 const allPages=new Map(),sources=new Set();
 for(const note of catalog){
   const text=await readFile(new URL(note.asset,base),"utf8");assert.ok(text.trim().length>0&&text.length<=18000);
   for(let page=note.first;page<=note.last;page++){
     const key=note.source+"@"+page;assert.ok(!allPages.has(key));allPages.set(key,note.subject);
   }
   sources.add(note.pdf.split("#")[0]);
 }
 assert.equal(allPages.size,304);assert.equal(allPages.get("dsa.pdf@16"),"Data Structures & Algorithms");assert.equal(allPages.get("dsa.pdf@17"),"Operating Systems & Linux");
 for(const source of sources)assert.equal((await readFile(new URL(source,base))).subarray(0,5).toString(),"%PDF-");
});
