/* All game state belongs to the encrypted profile, never to a remote account.
   Action outcomes are deterministic. No cash, paid currency, random draws or clinical scores. */
window.PipGarden=(()=>{
'use strict';
const colours={
 vanilla:{cn:'奶油',en:'Vanilla',xp:0,bg:'#f2e7d4',tone:'#cb4c1f'},
 berry:{cn:'樱花',en:'Blossom',xp:30,bg:'#f2e2e0',tone:'#b8404c'},
 tide:{cn:'潮汐',en:'Tide',xp:75,bg:'#dbe8e6',tone:'#137469'},
 night:{cn:'流月',en:'Moonbeam',xp:145,bg:'#e4e3f0',tone:'#63468a'}
};
const items={
 none:{cn:'原装',en:'Original',cost:0},
 glasses:{cn:'黑糖墨镜',en:'Boba shades',cost:12},
 bow:{cn:'树莓蝴蝶结',en:'Berry bow',cost:12},
 citrus:{cn:'一颗橘子',en:'Tangerine',cost:16},
 beats:{cn:'云朵耳机',en:'Cloud phones',cost:18},
 crown:{cn:'小金冠',en:'Tiny crown',cost:24},
 orbit:{cn:'土星光环',en:'Orbit',cost:32}
};
const valid=(s,o)=>typeof s==='string'&&Object.hasOwn(o,s);
const today=()=>{
 const now=new Date();return [now.getFullYear(),String(now.getMonth()+1).padStart(2,'0'),String(now.getDate()).padStart(2,'0')].join('-')
};
const week=day=>ArchiveStore.add(day,-((new Date(day+'T00:00:00Z').getUTCDay()+6)%7));
const stage=x=>x>=75?2:x>=30?1:0;
const gains={import:[12,6],review:[18,9],play:[6,3],habit:[8,5]};
function read(p,demo=false){
 const initial={coins:demo?58:18,xp:demo?36:0,skin:'vanilla',item:'none',closet:['none'],earned:{},name:'',goal:'steps',target:4000,sleep:false};
 if(!p||p.version!==1)return {...initial,version:1};
 const bounded=(x,fallback)=>Number.isSafeInteger(x)&&x>=0&&x<=1e8?x:fallback;
 const xp=bounded(p.xp,0);
 const closet=Object.keys(items).filter(id=>id==='none'||(Array.isArray(p.closet)&&p.closet.includes(id)));
 const earned={};
 for(const k of Object.keys(gains))if(ArchiveStore.valid(p.earned?.[k]))earned[k]=p.earned[k];
 return {...initial,version:1,skin:valid(p.skin,colours)&&xp>=colours[p.skin].xp?p.skin:'vanilla',item:closet.includes(p.item)?p.item:'none',
  xp,coins:bounded(p.coins,0),closet,earned,name:typeof p.name==='string'?p.name.trim().slice(0,24):'',
  goal:p.goal==='workout'?'workout':'steps',target:Math.max(1,bounded(p.target,4000)),sleep:p.sleep===true}
}
function available(p,k,day=today()){
 return !p.earned[k]||p.earned[k]<(k==='review'?week(day):day)
}
function reward(p,k,day=today()){
 if(!valid(k,gains)||!available(p,k,day))return p;
 const [coins,xp]=gains[k];
 return {...p,coins:p.coins+coins,xp:p.xp+xp,earned:{...p.earned,[k]:k==='review'?week(day):day}}
}
function addImport(batch,day=today()){
 const p=read(batch.data.companion);
 if(!batch.added||!available(p,'import',day))return 0;
 batch.data.companion=reward(p,'import',day);
 return gains.import[0]
}
function transact(p,id){
 if(id==='feed')return p.coins<6?p:{...p,xp:p.xp+10,coins:p.coins-6,sleep:false};
 if(valid(id,colours))return p.xp>=colours[id].xp?{...p,skin:id}:p;
 if(valid(id,items)){
  if(p.closet.includes(id))return {...p,item:id};
  return p.coins<items[id].cost?p:{...p,coins:p.coins-items[id].cost,item:id,closet:[...p.closet,id]}
 }
 return p
}
const looks={'berry-beats':'assets/look-berry-beats.webp','berry-bow':'assets/look-berry-bow.webp','berry-citrus':'assets/look-berry-citrus.webp','berry-crown':'assets/look-berry-crown.webp','berry-glasses':'assets/look-berry-glasses.webp','berry-orbit':'assets/look-berry-orbit.webp','night-beats':'assets/look-night-beats.webp','night-bow':'assets/look-night-bow.webp','night-citrus':'assets/look-night-citrus.webp','night-crown':'assets/look-night-crown.webp','night-glasses':'assets/look-night-glasses.webp','night-orbit':'assets/look-night-orbit.webp','tide-beats':'assets/look-tide-beats.webp','tide-bow':'assets/look-tide-bow.webp','tide-citrus':'assets/look-tide-citrus.webp','tide-crown':'assets/look-tide-crown.webp','tide-glasses':'assets/look-tide-glasses.webp','tide-orbit':'assets/look-tide-orbit.webp'};
const assets={
 vanilla:'assets/pip-vanilla.png',berry:'assets/pip-berry.png',tide:'assets/pip-tide.png',night:'assets/pip-night.png',
 glasses:'assets/wear-glasses.png',bow:'assets/wear-bow.png',crown:'assets/wear-crown.png',
 beats:'assets/wear-beats.png',citrus:'assets/wear-citrus.png',orbit:'assets/wear-orbit.png',
 family:'assets/pip-family.png',outfits:'assets/pip-outfits.png'
};
window.pipPoster=(skin,item)=>{
  if(!valid(skin,colours))skin='vanilla';
  if(valid(item,items)&&item!=='none')return looks[skin+'-'+item]||assets[item];
  return assets[skin]
};
const modelSpec=p=>({skin:p.skin,stage:stage(p.xp),item:p.item,mood:p.sleep?'sleep':p.xp>=30?'happy':'calm'});
const transfer=p=>({skin:p.skin,stage:stage(p.xp),item:p.item});
return {read,items,colours,available,today,week,gains,reward,stage,transact,addImport,assets,modelSpec,transfer}
})();

