/* Offline adapters for personal records. No DOM parsing, entity expansion, URL requests or persistent storage. */
(function(){
  'use strict';
  const MiB=1048576, maxBytes=2048*MiB, small=32*MiB, maxRows=250000;
  const header='date,metric,value,source,start,end';
  const example=[header,
    '2026-05-08,rest,61,Example watch,2026-05-08T07:02:00+08:00,',
    '2026-05-08,sleep,430,Example watch,2026-05-07T23:30:00+08:00,2026-05-08T06:40:00+08:00',
    '2026-05-08,workout,32,Example watch,2026-05-08T08:10:00+08:00,2026-05-08T08:42:00+08:00',
    '2026-05-08,hr,120,Example watch,2026-05-08T08:11:00+08:00,',
    '2026-05-08,hrv,46,Example watch,2026-05-08T06:00:00+08:00,',
    '2026-05-08,spo2,97,Example watch,2026-05-08T06:20:00+08:00,',
    '2026-05-08,steps,8740,Example watch,,',
    '2026-05-09,rest,58,Example watch,,',
    '2026-05-09,sleep,475,Example watch,,',
    '2026-05-09,steps,9081,Example watch,,',
    '2026-05-10,rest,62,Example watch,,',
    '2026-05-10,sleep,396,Example watch,,',
    '2026-05-10,steps,10201,Example watch,,',''].join('\r\n');
  const units={hr:[1,400],rest:[1,400],hrv:[0,10000],steps:[0,1000000],
    sleep:[0.00001,2880],workout:[0.00001,43200],spo2:[0.00001,100]};
  const xmlNames={
    HKQuantityTypeIdentifierHeartRate:'hr',HKQuantityTypeIdentifierRestingHeartRate:'rest',
    HKQuantityTypeIdentifierHeartRateVariabilitySDNN:'hrv',HKQuantityTypeIdentifierStepCount:'steps',
    HKCategoryTypeIdentifierSleepAnalysis:'sleep',HKQuantityTypeIdentifierOxygenSaturation:'spo2'
  };
  const pause=()=>new Promise(done=>setTimeout(done,0));
  const crcTable=new Uint32Array(256);
  for(let i=0;i<256;i++){
    let x=i;
    for(let b=0;b<8;b++)x=(x&1)?0xedb88320^(x>>>1):x>>>1;
    crcTable[i]=x;
  }
  function checksum(x,bytes){
    for(let i=0;i<bytes.length;i++)x=crcTable[(x^bytes[i])&255]^(x>>>8);
    return x;
  }
  function clean(s,fallback){
    return String(s||'').normalize('NFKC').replace(/[<>&"'`\x00-\x1f\x7f\u200b-\u200f\u202a-\u202e\ufeff]/g,' ')
      .replace(/\s+/g,' ').trim().replace(/^[=+@ \-]+/,'').slice(0,80).trim()||fallback;
  }
  function numeric(v){
    const s=String(v??'').trim();
    return /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d{1,3})?$/i.test(s)?Number(s):NaN;
  }
  const pad=x=>String(x).padStart(2,'0');
  function iso(v){
    if(!v||v.length>48)return '';
    const m=/^(\d{4})[-/年](\d\d?)[-/月](\d\d?)日?(?:[T ](\d\d?):(\d\d)(?::(\d\d)(\.\d{1,9})?)?(?:\s?(Z|[+-]\d\d:?\d\d))?)?$/.exec(v.trim());
    if(!m)return '';
    const [,y,month,d,h,mm,sec='00',sub='',offset='']=m;
    if(+y<1900||+y>2199||+month<1||+month>12||+d<1||+d>new Date(Date.UTC(+y,+month,0)).getUTCDate())return '';
    const date=y+'-'+pad(month)+'-'+pad(d);
    if(h===undefined)return date;
    const z=offset.replace(/^([+-]\d\d)(\d\d)$/,'$1:$2');
    if(+h>23||+mm>59||+sec>59||(z.length>1&&(+z.slice(1,3)>14||+z.slice(4)>59)))return '';
    return date+'T'+pad(h)+':'+mm+':'+sec+sub+z;
  }
  const epoch=t=>!t||t.length<11?NaN:Date.parse(/[+-]\d\d:\d\d$|Z$/.test(t)?t:t+'Z');
  function minutes(value,unit){
    const n=numeric(value);
    if(!Number.isFinite(n))return NaN;
    return unit==='min'?n:unit==='s'||unit==='sec'?n/60:unit==='hr'||unit==='h'?n*60:NaN;
  }
  function isDate(d){return typeof d==='string'&&d.length===10&&iso(d)===d}
  function fileView(buffer){return new DataView(buffer.buffer,buffer.byteOffset,buffer.byteLength)}
  const wearables={
    sleeps:'WHOOP', physiologicalcycles:'WHOOP', workouts:'WHOOP',
    sleepmodel:'Oura', dailyactivity:'Oura', dailyspo2:'Oura'
  };
  const zipError=fail=>fail('Unsupported ZIP. Extract the XML, FIT or supported CSV and open it directly.','暂不支持这个 ZIP，请解压后选择 XML、FIT 或支持的 CSV。');
  async function zipEntries(file,fail){
    // Inspect the central directory only. Never expand unrelated CSVs or extract files to disk.
    const bad=()=>zipError(fail);
    const tail=new DataView(await file.slice(-65557).arrayBuffer());
    let e=tail.byteLength-22;
    while(e>=0&&(tail.getUint32(e,true)!==0x06054b50||tail.getUint16(e+20,true)+e+22!==tail.byteLength))e--;
    if(e<0||tail.getUint32(e+4,true)!==0)bad();
    const count=tail.getUint16(e+10,true), size=tail.getUint32(e+12,true), start=tail.getUint32(e+16,true);
    if(count===65535||count!==tail.getUint16(e+8,true)||size>24*MiB||start+size>file.size-22)bad();
    const dir=new Uint8Array(await file.slice(start,start+size).arrayBuffer()),dv=fileView(dir);
    let i=0;
    const apples=[],xml=[],fits=[],tables=[];
    for(let j=0;j<count;j++){
      if(i+46>size||dv.getUint32(i,true)!==0x02014b50)bad();
      const n=dv.getUint16(i+28,true), next=i+46+n+dv.getUint16(i+30,true)+dv.getUint16(i+32,true);
      if(next>size||n>4096)bad();
      const name=new TextDecoder().decode(dir.subarray(i+46,i+46+n)).replaceAll('\\','/').toLowerCase(), base=name.split('/').pop();
      if(!name.startsWith('__macosx/')&&!base.startsWith('.')&&!name.split('/').includes('..')){
        const ent={flags:dv.getUint16(i+8,true),method:dv.getUint16(i+10,true),
          crc:dv.getUint32(i+16,true),pack:dv.getUint32(i+20,true),size:dv.getUint32(i+24,true),
          start:dv.getUint32(i+42,true),directory:start,kind:base.endsWith('.fit')?'fit':'xml'};
        const table=base.replace(/[ _-]/g,'').replace(/\.csv$/,'');
        if(/^(?:export|导出|匯出|导出数据|匯出資料)\.xml$/u.test(base))apples.push(ent);
        else if(ent.kind==='fit')fits.push(ent);
        else if(base.endsWith('.xml')&&!base.includes('cda'))xml.push(ent);
        else if(ent.size&&base.endsWith('.csv')&&Object.hasOwn(wearables,table)){
          tables.push({...ent,kind:'csv',table,brand:wearables[table],path:dir.subarray(i+46,i+46+n)});
        }
      }
      i=next;
    }
    const options=apples.length?apples:[...xml,...fits];
    if(options.length===1&&(apples.length||fits.length||!tables.length))return options;
    if(!apples.length&&!fits.length&&tables.length&&new Set(tables.map(t=>t.brand)).size===1&&new Set(tables.map(t=>t.table)).size===tables.length){
      // Prefer explicit sleep sessions over overlapping summaries in the cycle table.
      return tables.sort((a,b)=>Number(b.table==='sleeps')-Number(a.table==='sleeps'));
    }
    fail('Choose an Apple Health, WHOOP or Oura ZIP, or a single FIT activity. Otherwise extract and select one supported file.',
      '请选择 Apple 健康、WHOOP、Oura 导出包或单个 FIT 活动包，也可解压后选择一份支持的文件。');
  }
  async function openMember(file,a,fail){
    const start=a.directory,bad=()=>zipError(fail);
    if(a.start+30>start||a.flags&1||![0,8].includes(a.method)||a.size>(a.kind==='xml'?maxBytes:small))bad();
    const head=new DataView(await file.slice(a.start,a.start+30).arrayBuffer());
    if(head.getUint32(0,true)!==0x04034b50||head.getUint16(8,true)!==a.method||head.getUint16(6,true)&1)bad();
    const offset=a.start+30+head.getUint16(26,true)+head.getUint16(28,true);
    if(offset+a.pack>start||(a.method===0&&a.size!==a.pack))bad();
    if(a.path){
      const path=new Uint8Array(await file.slice(a.start+30,a.start+30+head.getUint16(26,true)).arrayBuffer());
      if(path.length!==a.path.length||!path.every((b,i)=>b===a.path[i]))bad();
    }
    let stream=file.slice(offset,offset+a.pack).stream();
    if(a.method===8){
      try{stream=stream.pipeThrough(new DecompressionStream('deflate-raw'))}
      catch{fail('This browser needs the extracted file.','请先解压，再选择其中的 XML、FIT 或 CSV 文件。')}
    }
    return stream;
  }
  function xmlAttributes(tag){
    const out=Object.create(null);
    for(const m of tag.matchAll(/(?:^|\s)(\w+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g))out[m[1]]=m[2]??m[3];
    return out;
  }
  function apple(tag,kind,io){
    const a=xmlAttributes(tag), metric=kind==='Workout'?'workout':Object.hasOwn(xmlNames,a.type)&&xmlNames[a.type];
    if(!metric||!Object.hasOwn(units,metric))return io.skip('metric');
    const start=iso(a.startDate),end=iso(a.endDate), date=(metric==='sleep'?end:start).slice(0,10);
    if(!start||!end||!isDate(date))return io.skip('time');
    const len=(epoch(end)-epoch(start))/60000;
    if(!Number.isFinite(len)||len<0)return io.skip('duration');
    let value=numeric(a.value);
    switch(metric){
      case 'sleep':
        if(!/^HKCategoryValueSleepAnalysisAsleep(?:Unspecified|Core|Deep|REM)?$/.test(a.value))return io.skip();
        if(!(len>0&&len<=units.sleep[1]))return io.skip();
        return io.sleep(a.sourceName,start,end,len);
      case 'workout':
        value=a.duration?minutes(a.duration,a.durationUnit):len;break;
      case 'hr':
      case 'rest':
        if(!['count/min','bpm','count/minute'].includes(a.unit))return io.skip();break;
      case 'hrv':
        if(a.unit==='s')value*=1000;
        else if(a.unit!=='ms')return io.skip();break;
      case 'steps':
        if(a.unit!=='count')return io.skip();break;
      case 'spo2':
        if(a.unit!=='%')return io.skip();
        if(value<=1)value*=100;
    }
    io.add(metric,value,date,a.sourceName,'Apple Health',start,end);
  }
  function appleReader(io){
    let buf='',begun=false,closed=false;
    const decoder=new TextDecoder('utf-8',{fatal:true});
    const sleepGroups=new Map();
    let stages=0;
    // One night is often exported as dozens of separate asleep stages.
    // Group by clock and source for day assignment only. Never fill gaps with inferred sleep.
    function sleep(name,start,end,len){
      const source=clean(name,'Apple Health');
      if(++stages>maxRows)io.fail('Too many sleep stages. Split this export.','睡眠片段过多，请分批导入。');
      if(!sleepGroups.has(source))sleepGroups.set(source,[]);
      sleepGroups.get(source).push({start,end,len,a:epoch(start),b:epoch(end)});
    }
    const reader={...io,sleep};
    function finishSleep(){
      for(const [source,rows] of sleepGroups){
        rows.sort((l,r)=>l.a-r.a);
        for(let i=0;i<rows.length;){
          const begin=i;
          let last=rows[i++];
          while(i<rows.length&&rows[i].a-last.b<=30*60000&&rows[i].b-rows[begin].a<=18*3600000){
            if(rows[i].b>last.b)last=rows[i];
            i++;
          }
          const day=last.end.slice(0,10);
          for(let j=begin;j<i;j++){
            const {len,start,end}=rows[j];
            io.add('sleep',len,day,source,'Apple Health',start,end);
          }
        }
      }
      sleepGroups.clear();
    }
    function bad(){io.fail('Select the original Apple Health export XML, not the clinical CDA file.','请选择 Apple 健康导出的原始 XML，请勿使用临床 CDA 文件。')}
    // Tokenise only opening Record and Workout elements. No XML entities, DOM or external DTDs are resolved.
    function chunk(b,done){
      buf+=decoder.decode(b,{stream:!done});
      let i=0;
      while(i<buf.length){
        const left=buf.indexOf('<',i);
        if(left<0){i=buf.length;break}
        const head=buf.slice(left,left+14);
        let right;
        if(head.startsWith('<!--')){right=buf.indexOf('-->',left+4);if(right>=0){i=right+3;continue}}
        else if(head.startsWith('<![CDATA[')){right=buf.indexOf(']]>',left+9);if(right>=0){i=right+3;continue}}
        else{
          if(head.startsWith('<!ENTITY'))bad();
          right=buf.indexOf('>',left+1);
          if(right>=0){
            const name=/^<(Record|Workout|\/?HealthData)(?=[\s/>])/.exec(head);
            if(name){
              // An Apple device descriptor may contain a literal > within a quoted attribute.
              let q='';
              for(right=left+1;right<buf.length;right++){
                const ch=buf[right];
                if(q){if(ch===q)q=''}
                else if(ch==='>')break;
                else if(ch==='"'||ch==="'")q=ch;
              }
              if(right===buf.length){i=left;break}
              if(right-left>65536)bad();
              if(name[1]==='HealthData'){if(begun)bad();begun=true}
              else if(name[1]==='/HealthData'){if(!begun||closed)bad();closed=true}
              else if(!begun||closed)bad();
              else apple(buf.slice(left+1,right),name[1],reader);
            }
            i=right+1;continue;
          }
        }
        i=left;break;
      }
      buf=buf.slice(i);
      if(buf.length>262144||done&&(!closed||buf.trim()))bad();
      if(done)finishSleep();
    }
    return chunk;
  }
  function* csvRows(text,io){
    const bad=()=>io.fail('Malformed CSV. Check quoted values and column separators.','CSV 格式不正确，请检查引号及分隔符。');
    const first=text.slice(0,65537).split(/[\r\n]/,1)[0];
    if(first.length>65536)bad();
    const sep=[',',';','\t'].sort((a,b)=>first.split(b).length-first.split(a).length)[0];
    let row=[],field='',quote=false,closed=false;
    for(let i=0;i<=text.length;i++){
      const ch=i===text.length?'\n':text[i];
      // Oura stores long JSON series in some cells. They are ignored, never evaluated.
      if(field.length>65536||row.length>512)bad();
      if(quote){
        if(ch==='"'){if(text[i+1]==='"'){field+='"';i++}else{quote=false;closed=true}}
        else field+=ch;
      }else if(ch===sep||ch==='\r'||ch==='\n'){
        row.push(field.trim());field='';closed=false;
        if(ch!==sep){
          if(ch==='\r'&&text[i+1]==='\n')i++;
          if(row.some(Boolean))yield row;
          row=[];
        }
      }else if(closed){if(!/\s/.test(ch))bad()}
      else if(ch==='"'){
        if(sep===';'&&(field.startsWith('{')||field.startsWith('[')))field+=ch;
        else{if(field.trim())bad();quote=true;field=''}
      }
      else field+=ch;
    }
    if(quote)bad();
  }
  function garminTime(t){
    const m=/^(?:(\d{1,4}):)?(\d\d?):(\d\d(?:[.,]\d+)?)$/.exec(t);
    return m&&+m[2]<60&&+m[3].replace(',','.')<60?+(m[1]||0)*60+(+m[2])+(+m[3].replace(',','.'))/60:NaN;
  }
  function garminDate(t){
    const m=/^(\d\d?)\/(\d\d?)\/(\d{4})(?:\s+(\d\d?):(\d\d)(?::(\d\d))?(?:\s*([AP]M))?)?$/i.exec(t);
    if(!m)return iso(t);
    const [,a,b,y,h,mi,s='00',meridiem]=m;
    // Decline ambiguous locale dates except explicit US clock versions.
    if(!meridiem&&+a<=12&&+b<=12&&a!==b)return '';
    if(meridiem&&(+h<1||+h>12))return '';
    const hour=meridiem?+h%12+(/PM/i.test(meridiem)?12:0):+h;
    return iso(y+'-'+pad(+a>12?b:a)+'-'+pad(+a>12?a:b)+(h?'T'+pad(hour)+':'+mi+':'+s:''));
  }
  function whoopTime(raw,zone){
    const t=iso(raw);
    if(t.length<=10)return '';
    if(/[+-]\d\d:\d\d$|Z$/.test(t)||!zone)return t;
    const offset=/^(?:UTC|GMT)?([+-]\d\d:?\d\d)$/i.exec(zone);
    if(offset)return iso(t+offset[1]);
    return /^(UTC|GMT)$/i.test(zone)?t+'Z':t;
  }
  function ouraTime(s){
    if(/^\d{13}$/.test(s))return iso(new Date(+s).toISOString());
    return iso(s);
  }
  function ouraPercent(s){
    if(!s?.startsWith('{'))return numeric(s);
    try{return numeric(JSON.parse(s).average)}catch{return NaN}
  }
  function wearableReader(names,ix,io,entry){
    // Classify on fields and units, never a filename alone. A ZIP must match both.
    const cycle=ix('cyclestarttime'),zone=ix('cycletimezone'),nap=ix('nap');
    const onset=ix('sleeponset'),wake=ix('wakeonset'),asleep=ix('asleepduration(min)');
    const rest=ix('restingheartrate(bpm)'),oxygen=ix('bloodoxygen%','bloodoxygen(%)');
    const start=ix('workoutstarttime'),end=ix('workoutendtime'),duration=ix('duration(min)'),avg=ix('averagehr(bpm)','averageheartrate(bpm)');
    const day=ix('day'),date=ix('date'),from=ix('bedtimestart'),to=ix('bedtimeend'),sleep=ix('totalsleepduration');
    const steps=ix('steps'),rhr=ix('averagerestingheartrate'),ox=ix('spo2percentage','spo2percentageaverage'),type=ix('type');
    let table;
    if(cycle>=0&&wake>=0&&(rest>=0||oxygen>=0))table='physiologicalcycles';
    else if(onset>=0&&wake>=0&&asleep>=0&&(cycle>=0||zone>=0||nap>=0))table='sleeps';
    else if(start>=0&&end>=0&&duration>=0&&(cycle>=0||zone>=0||ix('activityname')>=0))table='workouts';
    else if(day>=0&&sleep>=0&&from>=0&&to>=0)table='sleepmodel';
    else if(day>=0&&steps>=0&&ix('activecalories','equivalentwalkingdistance','highactivitytime','targetcalories')>=0)table='dailyactivity';
    else if(day>=0&&ox>=0)table='dailyspo2';
    else if(date>=0&&(rhr>=0||sleep>=0)&&(rhr>=0&&sleep>=0||ix('sleepscore','readinessscore','averagehrv','steps')>=0))table='trends';
    if(entry.table&&entry.table!==table)io.fail('Unexpected columns inside ZIP. Extract and open an original, supported CSV.','ZIP 中的列名与文件类型不符，请解压并选择受支持的原始 CSV。');
    if(!table)return null;
    if(new Set(names).size!==names.length)io.fail('Repeated CSV headers. Use the original export.','CSV 中有重复列名，请使用原始导出文件。');
    const brand=table==='trends'?'Oura':wearables[table],source=brand==='WHOOP'?'WHOOP':'Oura Ring';
    const seenSteps=new Map();
    function read(row){
      let added=false;
      function put(metric,v,d,a='',b='',avgHr){
        if(!Number.isFinite(v))return;
        added=true;
        io.add(metric,v,d,source,source,a,b,avgHr)
      }
      if(table==='workouts'){
        const a=whoopTime(row[start],row[zone]),b=whoopTime(row[end],row[zone]);
        const value=numeric(row[duration]);
        if(!a||!b)return io.skip('time');
        if(epoch(b)<=epoch(a)||value>(epoch(b)-epoch(a))/60000+1)return io.skip('duration');
        put('workout',value,a.slice(0,10),a,b,numeric(row[avg]));
      }else if(brand==='WHOOP'){
        const a=whoopTime(row[onset],row[zone]),b=whoopTime(row[wake],row[zone]);
        if(!b||cycle>=0&&!whoopTime(row[cycle],row[zone]))return io.skip();
        const d=b.slice(0,10),v=numeric(row[asleep]);
        if(table==='physiologicalcycles'){
          put('rest',numeric(row[rest]),d);
          put('spo2',numeric(row[oxygen]),d);
        }
        if(a&&epoch(a)<epoch(b)&&v>0&&v<=(epoch(b)-epoch(a))/60000+1&&v<=units.sleep[1]){
          if(table==='sleeps'){
            if(!/^(true|yes|1)$/i.test(row[nap]))io.sleepDays.add(d);
            put('sleep',v,d,a,b);
          }else if(!io.sleepDays.has(d))put('sleep',v,d,a,b);
        }
      }else{
        const d=ouraTime(row[table==='trends'?date:day]).slice(0,10);
        if(!isDate(d))return io.skip('time');
        if(table==='sleepmodel'||table==='trends'){
          // Sleep periods are in seconds. Nightly mean/minimum pulse and HRV are not HR samples or SDNN.
          if(table==='sleepmodel'&&row[type]&&!/^(long_sleep|sleep|short_sleep|nap|late_nap)$/i.test(row[type]))return io.skip();
          const seconds=numeric(row[sleep]),a=ouraTime(row[from]),b=ouraTime(row[to]);
          if(!row[from]&&!row[to])put('sleep',seconds/60,d);
          else if(a.length>10&&b.length>10&&epoch(b)>epoch(a)&&seconds<=(epoch(b)-epoch(a))/1000+1){
            if(b.slice(0,10)===d)put('sleep',seconds/60,d,a,b);
            else if(/^\d{13}$/.test(row[to]))put('sleep',seconds/60,d);
          }
          if(table==='trends')put('rest',numeric(row[rhr]),d);
        }
        if(table==='dailyactivity'||table==='trends'){
          const n=numeric(row[steps]);
          if(Number.isInteger(n)&&n>=0&&n<=units.steps[1]){
            // These are full-day totals, unlike incremental HealthKit step records.
            if(seenSteps.has(d)&&seenSteps.get(d)!==n)io.fail('Conflicting Oura step totals. Choose one total per day.','同一天有多个不同的 Oura 步数总计，请每一天只保留一个总数。');
            seenSteps.set(d,n);put('steps',n,d);
          }
        }
        if(table==='dailyspo2')put('spo2',ouraPercent(row[ox]),d);
      }
      if(!added)io.skip();
    }
    return {read,format:brand+' CSV'};
  }
  async function csv(bytes,io,entry){
    let body;
    try{body=new TextDecoder('utf-8',{fatal:true}).decode(bytes)}
    catch{io.fail('Save the CSV in UTF-8 first.','请先将 CSV 另存为 UTF-8 编码。')}
    const rows=csvRows(body,io), names=rows.next().value?.map(s=>s.toLowerCase().replace(/[\s._-]+/g,''))||[];
    if(entry.table&&!names.length)return ''; // Allow empty companion tables in a ZIP.
    const ix=(...keys)=>names.findIndex(k=>keys.includes(k));
    if((ix('subject')>=0&&ix('ecgbpm')>=0)||(ix('scope')>=0&&ix('windows')>=0&&ix('participants')>=0)){
      io.fail('This is an enterprise CSV. Use Enterprise → Compare with an input windows file.','这是企业版 CSV。请到「企业版 → 对比」使用输入窗口表。');
    }
    const core=names.filter(n=>['metric','date','value','start','end','avghr','source','stepkind','is_demo','isdemo'].includes(n));
    if(new Set(core).size!==core.length)io.fail('Duplicate column name. Keep one copy of each column.','表头有重名列，请检查日期、读数等字段。');
    if(body.length<4096&&body.trim().replace(/\r\n?/g,'\n')===example.trim().replace(/\r\n?/g,'\n'))io.demo();
    const date=ix('date','日期','活动日期','活動日期','日期时间','日期時間','开始时间','開始時間','starttime','datetime'),
      metric=ix('metric','指标','指標'),value=ix('value','值','数值','數值'),src=ix('source','来源','來源'),
      begin=ix('start','开始','開始'),end=ix('end','结束','結束'),
      duration=ix('time','时间','時間','时间长度','时长','時長','用时','用時','总时间','總時間','duration','totaltime','计时时间','計時時間','活動時間','活动时间'),
      avg=ix('avghr','平均心率','avgheartrate','averageheartrate','平均心率(bpm)','avghr(bpm)'),
      sport=ix('activitytype','运动类型','運動類型','活动类型','活動類型','活动类别','活動類別','运动项目','運動項目');
    const demo=ix('isdemo'),stepKind=ix('stepkind','步数类型','步數類型');
    const general=date>=0&&metric>=0&&value>=0;
    const adapter=general&&!entry.table?null:wearableReader(names,ix,io,entry);
    if(!adapter&&!general&&!(date>=0&&duration>=0&&(sport>=0||avg>=0)))io.fail(
      'Use a supported WHOOP, Oura or Garmin table, or CSV with date,metric,value.','请选择受支持的 WHOOP、Oura 或 Garmin 表，或包含 date,metric,value 的 CSV。');
    let i=0;
    for(const row of rows){
      if(++i%20000===0)await pause();
      if(row.length!==names.length){io.skip('columns');continue}
      if(adapter)adapter.read(row);
      else if(general){
        if((demo>=0&&/^(1|true|yes|demo)$/i.test(row[demo]))||/^Demo · (Band 01|Watch 02|Ring 03)$/.test(row[src]))io.demo();
        const dt=iso(row[date]),start=row[begin]?iso(row[begin]):dt.length>10?dt:'',stop=iso(row[end]);
        const name=row[metric].toLowerCase(),day=dt.slice(0,10);
        const anchor=name==='sleep'?stop:start;
        const staged=name==='sleep'&&anchor&&day===new Date(Date.parse(anchor.slice(0,10))+86400000).toISOString().slice(0,10);
        if(!dt||(row[begin]&&start.length<11)||(row[end]&&stop.length<11)||
           (anchor&&!staged&&day!==anchor.slice(0,10))){io.skip('time');continue}
        const step=name==='steps'?(row[stepKind]||'').toLowerCase():'';
        if(step&&!['total','daily','interval','increment','总计','增量'].includes(step)||
           ['interval','increment','增量'].includes(step)&&!start&&!stop){io.skip('steps');continue}
        const total=['total','daily','总计'].includes(step);
        if(!total&&name!=='sleep'&&name!=='workout'&&epoch(stop)<epoch(start)){io.skip('time');continue}
        const record=io.add(name,numeric(row[value]),day,row[src],'CSV',total?'':start,total?'':stop,avg<0?undefined:numeric(row[avg]));
        if(record&&name==='steps'&&!step&&(start||stop))io.implicit(record);
      }else{
        const start=garminDate(row[date]), minutes=garminTime(row[duration]), avgHr=numeric(row[avg]);
        io.add('workout',minutes,start.slice(0,10),'Garmin Connect','Garmin Connect',
          start.length>10?start:'','',avgHr);
      }
    }
    return adapter?.format||(general?'CSV':'Garmin CSV');
  }
  function crc16(bytes){
    let crc=0;
    for(const byte of bytes){
      crc^=byte;
      for(let j=0;j<8;j++)crc=(crc&1)?(crc>>>1)^0xa001:crc>>>1;
    }
    return crc;
  }
  // Read only activity HR samples, session durations and the activity UTC offset.
  function fit(bytes,io){
    const v=fileView(bytes),head=bytes[0];
    const bad=()=>io.fail('Invalid FIT activity or checksum. Use an original FIT file.','FIT 活动文件校验不通过，请使用原始 FIT 活动文件。');
    if(bytes.length<14||![12,14].includes(head)||v.getUint32(8)!==0x2e464954)bad();
    const limit=head+v.getUint32(4,true);
    if(limit+2!==bytes.length||crc16(bytes)!==0||head===14&&v.getUint16(12,true)&&crc16(bytes.subarray(0,14))!==0)bad();
    let i=head,last=null,offset=null,kind=null;
    const defs=[],samples=[],sessions=[];
    const valid=t=>Number.isInteger(t)&&t>0x0fffffff&&t<0xffffffff;
    while(i<limit){
      const h=bytes[i++],short=!!(h&128),local=short?(h>>5)&3:h&15;
      if(!short&&(h&64)){
        if(i+5>limit||bytes[i+1]>1)bad();
        const le=bytes[i+1]===0,id=v.getUint16(i+2,le),n=bytes[i+4];
        i+=5;if(i+3*n>limit)bad();
        const fields=[];let size=0;
        for(let f=0;f<n;f++,i+=3){
          const len=bytes[i+1];
          if(!len)bad();
          fields.push({key:bytes[i],off:size,len,type:bytes[i+2]&31});size+=len;
        }
        if(h&32){
          if(i>=limit)bad();
          const d=bytes[i++];if(i+d*3>limit)bad();
          for(let j=0;j<d;j++,i+=3)size+=bytes[i+1];
        }
        defs[local]={le,id,fields,size};
      }else{
        const def=defs[local];
        if(!def||!def.size||i+def.size>limit)bad();
        const {le,id,fields,size}=def;
        const stamp=fields.find(f=>f.key===253&&f.len===4);
        if(short){
          if(last===null)bad();
          last+=((h&31)-(last&31)+32)%32;
        }else if(stamp)last=v.getUint32(i+stamp.off,le);
        const get=key=>{
          const f=fields.find(x=>x.key===key);
          if(!f)return NaN;
          const x=i+f.off;
          const n=f.len===4?v.getUint32(x,le):f.len===2?v.getUint16(x,le):f.len===1?v.getUint8(x):NaN;
          return n===2**(8*f.len)-1?NaN:n;
        };
        if(id===0)kind=get(0);
        const when=(short||stamp)?last:NaN;
        if(id===20){
          const hr=get(3);
          if(valid(when)&&hr>0)samples.push([when,hr]);else io.skip();
        }else if(id===18){
          const start=get(2),duration=get(8),elapsed=get(7);
          if(valid(start))sessions.push([start,when,Number.isFinite(duration)?duration:elapsed,get(16)]);
          else io.skip();
        }else if(id===34&&valid(when)&&valid(get(5))){
          const delta=get(5)-when;
          if(Math.abs(delta)<=14*3600&&delta%60===0)offset=delta;
        }
        if(samples.length+sessions.length>500000)io.fail('Use a shorter FIT activity.','请选择更短的 FIT 活动。');
        i+=size;
      }
    }
    if(kind!==null&&kind!==4)io.fail('Choose a FIT activity. Other FIT file types are unsupported.','请选择 FIT 运动记录，不支持其他类型的 FIT 文件。');
    const delta=offset||0,base=Date.UTC(1989,11,31);
    const suffix=!delta?'Z':(delta>0?'+':'-')+pad(Math.floor(Math.abs(delta)/3600))+':'+pad(Math.floor(Math.abs(delta)/60)%60);
    const local=t=>new Date(base+(t+delta)*1000).toISOString().slice(0,19)+suffix;
    for(const [a,b,duration,hr] of sessions){
      const from=local(a),to=valid(b)&&b>=a?local(b):'';
      io.add('workout',duration/60000,from.slice(0,10),'Garmin FIT','Garmin FIT',from,to,hr);
    }
    for(const [time,hr] of samples){
      const t=local(time);
      io.add('hr',hr,t.slice(0,10),'Garmin FIT','Garmin FIT',t,'');
    }
    return 'Garmin FIT';
  }
  async function parse(file,lang='en',progress=()=>{},filter={}){
    const zh=/^zh/i.test(lang);
    const fail=(en,cn)=>{const e=new Error(zh?cn:en);e.healthInput=true;throw e};
    if(!file||typeof file.slice!=='function'||!file.size)fail('Choose a nonempty health file.','请选择非空的健康数据文件。');
    if(file.size>maxBytes)fail('Choose a file under 2 GiB.','请选择 2 GiB 以内的文件。');
    const {from,to}=filter||{};
    if(from&&!isDate(from)||to&&!isDate(to)||from&&to&&from>to)fail('Check your date range.','请检查日期范围。');
    const result={format:'',records:[],skipped:0,filtered:0,reasons:{},synthetic:false};
    const skip=(why='other')=>{result.skipped++;result.reasons[why]=(result.reasons[why]||0)+1};
    function add(metric,value,date,source,fallback,start,end,avgHr){
      if(!Object.hasOwn(units,metric))return skip('metric');
      if(!isDate(date))return skip('time');
      if(!Number.isFinite(value)||value<units[metric][0]||value>units[metric][1]||(metric==='steps'&&!Number.isInteger(value)))return skip('value');
      if((metric==='sleep'||metric==='workout')&&start&&end){
        const mins=(epoch(end)-epoch(start))/60000;
        const explicit=t=>/(Z|[+-]\d\d:\d\d)$/.test(t);
        if((!filter?.preview||explicit(start)&&explicit(end))&&(!(mins>0)||value>mins+1))return skip('duration');
      }
      if(from&&date<from||to&&date>to){result.filtered++;return}
      if(result.records.length>=maxRows)fail('Over 250,000 records. Narrow the date range or split the file.','超过 25 万条记录，请缩小日期范围或分批导入。');
      const r={date,metric,value:Math.round(value*1e6)/1e6,source:clean(source,fallback),start,end};
      if(metric==='workout'&&avgHr>=1&&avgHr<=400)r.avgHr=avgHr;
      result.records.push(r);return r;
    }
    const io={fail,skip,add,sleepDays:new Set(),demo(){result.synthetic=true},implicit(r){(result.implicitSteps??=new WeakSet()).add(r)}};
    const notify=n=>{if(typeof progress==='function')progress(n)};
    notify(0);
    try{
      const ext=(file.name||'').toLowerCase().split('.').pop(), peek=new Uint8Array(await file.slice(0,128).arrayBuffer());
      if(ext==='ptvault')fail('This is a backup. Choose Local profiles → Restore backup.','这是加密备份。请点右上角的档案按钮，选择「恢复备份」。');
      if(ext==='json')fail('Daily JSON is for analysis. Import the individual CSV or restore a .ptvault backup.','每日 JSON 只供分析。请导入逐条 CSV，或在本机档案中恢复 .ptvault 备份。');
      const zipped=ext==='zip'||peek[0]===80&&peek[1]===75;
      const kind=String.fromCharCode(...peek.subarray(8,12))==='.FIT'?'fit':
        (new TextDecoder().decode(peek).trimStart().startsWith('<')?'xml':ext);
      const entries=zipped?await zipEntries(file,fail):[{kind,size:file.size}];
      const total=entries.reduce((sum,entry)=>sum+entry.size,0);
      let previous=0;
      for(const item of entries){
        if(!['xml','fit','csv'].includes(item.kind))fail('Choose XML, ZIP, FIT or CSV.','支持 XML、ZIP、FIT 或 CSV。');
        const xml=item.kind==='xml';
        if(!xml&&item.size>small)fail('CSV and FIT files are limited to 32 MiB.','CSV 和 FIT 文件上限为 32 MiB。');
        const readXml=xml?appleReader(io):null;
        const bytes=xml?null:new Uint8Array(item.size);
        const reader=(zipped?await openMember(file,item,fail):file.stream()).getReader();
        let seen=0,crc=0xffffffff,frame=performance.now(),complete=false;
        try{
          while(true){
            const {done,value}=await reader.read();if(done)break;
            if(seen+value.length>item.size)fail('Incorrect decompressed size.','解压长度不正确。');
            if(zipped)crc=checksum(crc,value);
            for(let i=0;i<value.length;i+=65536){
              const part=value.subarray(i,i+65536);
              if(xml)readXml(part,false);else bytes.set(part,seen);
              seen+=part.length;
              if(performance.now()-frame>45){
                notify(Math.min(.98,(previous+seen)/total*.98));
                await pause();frame=performance.now();
              }
            }
          }
          complete=true;
        } finally {
          if(!complete)reader.cancel().catch(()=>{});
          reader.releaseLock();
        }
        if(seen!==item.size||zipped&&((crc^0xffffffff)>>>0)!==item.crc)fail('The ZIP member failed verification.','ZIP 内容校验不通过。');
        if(xml){readXml(undefined,true);result.format=zipped?'Apple Health ZIP':'Apple Health XML'}
        else result.format=item.kind==='fit'?fit(bytes,io):await csv(bytes,io,item);
        previous+=item.size;
      }
      if(entries[0].brand)result.format=entries[0].brand+' ZIP';
      if(!result.records.length){
        if(result.reasons.duration)fail('Duration exceeds the start/end interval. Check minutes and timestamps.','时长与起止时间不符。请检查单位是否为分钟，以及起止时间。');
        if(result.filtered)fail('No supported records in this date range.','所选时间内没有可用记录。');
        fail('No supported records. Check file type, date, units and columns.','没有可用记录，请检查文件格式、日期、单位和列名。');
      }
      if(!filter?.preview&&result.records.some(r=>r.metric==='spo2'&&r.value<=1))fail('Check SpO₂ units. Use percentages such as 98, or choose conversion in preview.','请核对血氧单位，用 98 这样的百分数，或在预览时选择换算。');
      notify(1);return result;
    }catch(e){
      if(e?.healthInput)throw e;
      fail('Cannot read this file. Check its format and integrity.','无法读取，请检查格式及文件完整性。');
    }
  }
  window.HealthImport=Object.freeze({parse,header,example,maxRows,maxBytes});
})();
