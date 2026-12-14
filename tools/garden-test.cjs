/* Rules for the companion. These tests never touch the real vault. */
const assert=require('node:assert/strict');
global.window={};
require('../archive-store.js');
global.ArchiveStore=window.ArchiveStore;
require('../companion.js');
const G=window.PipGarden,day='2026-12-14';
const seed=G.read();
assert.equal(seed.coins,18);
const record={date:day,metric:'steps',value:4102,start:'',end:'',source:'Sample'};
let a=ArchiveStore.merge(ArchiveStore.empty(),[record]);assert.equal(G.addImport(a,day),12);
assert.equal(a.data.companion.coins,30);
let b=ArchiveStore.merge(a.data,[record]);assert.equal(G.addImport(b,'2026-12-15'),0);
b=ArchiveStore.merge(a.data,[{...record,value:5000}]);assert.equal(G.addImport(b,day),0);
let p=G.reward(a.data.companion,'review',day);assert.equal(p.coins,48);
assert.equal(G.reward(p,'review','2026-12-20'),p);
assert.equal(G.reward(p,'review','2026-12-21').coins,66);
assert.equal(G.week('2027-01-01'),'2026-12-28');
p=G.reward(p,'play',day);assert.equal(G.reward(p,'play',day),p);p=G.reward(p,'habit',day);assert.equal(G.reward(p,'habit',day),p);
assert.equal(G.transact(p,'night'),p);
let q=G.transact(p,'glasses');assert.equal(q.coins,p.coins-12);
assert.equal(G.transact(G.transact(q,'none'),'glasses').coins,q.coins);
for(let i=0;i<25;i++)q=G.transact(q,'feed');
assert(q.coins>=0);assert.equal(G.stage(q.xp),2);
assert.equal(G.read({version:1,skin:'night',xp:0,coins:-1}).skin,'vanilla');
for(const item of Object.keys(G.items))for(const skin of Object.keys(G.colours))assert(require('fs').existsSync(window.pipPoster(skin,item)));
console.log('Daily and weekly rewards, import deduplication, XP thresholds, outfit inventory and all 28 looks passed.')

