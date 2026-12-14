/* Device export guides. Parsing is always based on contents, not the selected illustration. */
window.WearableGuide=function(L){
 const sources=[
   ['apple','Apple Watch',L('Apple Health','苹果健康'),'https://support.apple.com/'+L('en-ie','zh-cn')+'/guide/iphone/iph5ede58c3d/ios',
    L('On iPhone, open Health → Summary → your profile → Export All Health Data.','在 iPhone「健康」App 的「摘要」页点头像，选择「导出所有健康数据」。'),
    L('Choose the exported ZIP or the HealthData XML inside.','选导出的 ZIP，或其中的「导出.xml」或 export.xml。')],
   ['garmin','Garmin',L('Sports watch','运动手表'),'https://support.garmin.com/en-GB/?faq=W1TvTPW8JZ6LfJSfK512Q8',
    L('On Garmin Connect web, go to Activities → All Activities → Export CSV.','在 Garmin Connect 网页端打开「活动 → 所有活动」，选择「导出 CSV」。'),
    L('Choose the activities CSV or one original FIT activity.','选活动汇总 CSV，或单次活动的原始 FIT 文件。')],
   ['whoop','WHOOP',L('Band','运动手环'),'https://support.whoop.com/s/article/How-to-Export-Your-Data',
    L('WHOOP → More → App Settings → Data Export → Create Export. On Android, skip App Settings.','在 WHOOP 点 More → App Settings → Data Export → Create Export。安卓可跳过 App Settings。'),
    L('Use the ZIP from your email or a CSV such as physiological_cycles.csv.','选邮件链接下载的 ZIP，或其中的 physiological_cycles.csv 等英文表头文件。')],
   ['oura','Oura Ring',L('Smart ring','智能戒指'),'https://support.ouraring.com/hc/en-us/articles/360025441594-Export-Share-Your-Oura-Data',
    L('Go to Membership Hub → Export data → Request your data. Download when the email arrives.','在 Oura Membership Hub 点 Export data → Request your data。收到通知后下载文件。'),
    L('Choose the ZIP or a sleep or activity CSV. PDF reports cannot be imported.','选 ZIP，或睡眠、活动 CSV。请勿选择 PDF 报告。')]
 ];
 function device(id){
   const g=(a,b,c)=>`<linearGradient id="wear-${id}" x2=".88" y2=".55"><stop stop-color="${a}"/><stop offset=".53" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></linearGradient>`;
   const metal='url(#wear-'+id+')';
   const face=id==='oura'?`${g('#957351','#f8e3ba','#a77b51')}
     <g transform="rotate(-32 40 32)"><ellipse cx="40" cy="36" rx="26" ry="18" stroke="#785d45" stroke-width="7"/>
     <path d="M10.5 29v8a29.5 21 0 0 0 59 0v-8a29.5 21 0 0 1-59 0" fill="${metal}"/>
     <ellipse cx="40" cy="29" rx="26" ry="18" stroke="${metal}" stroke-width="7"/>
     <ellipse cx="40" cy="29" rx="28" ry="20.3" stroke="#fff4d6" stroke-width="1.1"/>
     <path d="M19 22q15-12 34-4" stroke="#4c4038" stroke-width="2.5"/><circle cx="30" cy="17" r="2" fill="#91dedc"/></g>`:
   id==='whoop'?`${g('#222326','#53565a','#17181a')}
     <g transform="rotate(23 40 32)"><rect x="19" y="4" width="42" height="56" rx="14" fill="#202020"/>
     <rect x="20" y="3" width="39" height="54" rx="13" fill="${metal}"/>
     <path d="M23 12h33M21 19h36M21 25h36M21 32h36M21 39h36M21 46h36M24 52h30" stroke="#858682" stroke-dasharray="1.2 2" stroke-width="5"/>
     <rect x="18" y="16" width="43" height="17" rx="5" fill="#121516"/><rect x="19" y="15" width="40" height="14" rx="4" fill="${metal}" stroke="#727576"/><path d="M35 21h9" stroke="#ece8dd" stroke-width="1.6"/><circle cx="53" cy="24" r="1.4" fill="#8ae8ad"/></g>`:
   id==='garmin'?`${g('#656b6b','#313635','#0b0d0d')}
     <g transform="rotate(12 40 32)"><rect x="27" y="1" width="26" height="62" rx="6" fill="#3c4944"/>
     <path d="M16 19v7m1 12v7m47-23v6" stroke="#4a4a48" stroke-width="4"/>
     <circle cx="40" cy="32" r="25" fill="${metal}"/><circle cx="40" cy="32" r="20.5" fill="#152622" stroke="#84877d"/>
     <circle cx="40" cy="32" r="17" stroke="#e5eee6" stroke-width="2.5" stroke-dasharray="1 7.9"/>
     <path d="m26 36 7-7 6 5 10-10" stroke="#58d1ac" stroke-width="2.5"/><circle cx="49" cy="24" r="2.5" fill="#ff683c"/></g>`:
   `${g('#e29b6b','#ff6c25','#c04110')}<g transform="rotate(-12 40 32)"><rect x="26" y="1" width="28" height="62" rx="7" fill="${metal}"/>
     <rect x="61" y="22" width="4" height="9" rx="2" fill="#4c4743"/><rect x="17" y="8" width="46" height="48" rx="14" fill="#74726e"/>
     <rect x="18" y="8" width="44" height="46" rx="13" fill="#17191a" stroke="#b7b6b0" stroke-width="1.5"/>
     <path d="M22 34h8l4-7 4 12 5-19 4 13h9" stroke="#ff7132" stroke-linejoin="round" stroke-width="2.6"/>
     <path d="M23 21q0-8 10-8" stroke="#999" stroke-linecap="round"/></g>`;
   return `<svg aria-hidden="true" viewBox="0 0 80 66" stroke="none" style="stroke:none">${face}</svg>`
 }
 const markup=`<div class="pt-guides">
    <p>${L('Choose your device for export instructions.','点选设备，查看导出步骤。')}</p>
    <div class="pt-devices">${sources.map(([id,label,kind])=>`<button type="button" data-guide="${id}" aria-expanded="false" aria-controls="pt-how">${device(id)}<b>${label}</b><small>${kind}</small></button>`).join('')}</div>
    <button type="button" class="pt-other" data-guide="other" aria-expanded="false" aria-controls="pt-how">${L('Other wearables · CSV template','其他穿戴设备 · 通用 CSV 模板')} <span>＋</span></button>
    <div id="pt-how" hidden></div></div>`;
 function bind(form,initial,onSelect){
   const box=form.querySelector('#pt-how'),buttons=[...form.querySelectorAll('[data-guide]')];
   function select(id){
     for(const button of buttons)button.setAttribute('aria-expanded',button.dataset.guide===id);
     box.hidden=!id;
     const entry=sources.find(row=>row[0]===id);
     box.innerHTML=entry?`<p>${entry[4]}</p><p>${entry[5]} <a href="${entry[3]}" target="_blank" rel="noopener noreferrer">${L('Official guide','官方说明')} ↗</a></p>`:
       id==='other'?`<p>${L('For other brands, convert your export to this CSV first. Each row needs a date, metric and value.','华为、小米等设备请先转换成通用 CSV，每行填写日期、指标和读数。')}</p><p>${L('Steps are daily totals unless timed. Sleep and exercise use minutes, HR uses bpm, HRV uses SDNN in ms, SpO₂ uses percent.','无时间的步数按日总计，分时记录按增量。睡眠、运动用分钟，心率用 bpm，HRV 用 SDNN 毫秒，血氧用百分数。')}</p><button type="button" data-do="sample" class="pt-quick">${L('Download sample CSV','下载示例 CSV')} ↓</button>`:'';
     onSelect(id)
   }
   buttons.forEach(b=>b.onclick=()=>select(b.getAttribute('aria-expanded')==='true'?'':b.dataset.guide));
   if(initial)select(initial)
 }
 return {markup,bind}
};
