const fs=require('fs'); const code=fs.readFileSync(process.argv[2],'utf8');
const props={ANTHROPIC_API_KEY:'k',NOTION_TOKEN:'n'}; let sent=null, created=null, claude=null;
const t=s=>({type:'title',title:[{plain_text:s}]}), rt=s=>({type:'rich_text',rich_text:[{plain_text:s}]}), sel=s=>({type:'select',select:s?{name:s}:null}), dt=s=>({type:'date',date:s?{start:s}:null});
const db={
 '4321671b9d5b811bb03cfd5040c21fbf':[{properties:{Task:t('Send investor update'),Owner:rt('Founder'),Due:dt('2026-12-09'),Status:sel('To do'),Priority:sel('High')}},{properties:{Task:t('Old'),Due:dt('2026-12-01'),Status:sel('Done')}}],
 '4321671b9d5b81769863c15c9abced69':[{properties:{Goal:t('MRR'),Status:sel('At risk')}}],
 '4321671b9d5b81c981efd8fc7228a4b7':[{properties:{Decision:t('Pause ads'),Status:sel('Decided'),'Follow-up date':dt('2026-12-11')}},{properties:{Decision:t('Later'),Status:sel('Decided'),'Follow-up date':dt('2027-03-01')}}]};
global.PropertiesService={getScriptProperties:()=>({getProperty:k=>props[k]})};
global.Session={getScriptTimeZone:()=>'Asia/Kolkata',getEffectiveUser:()=>({getEmail:()=>'me@x.com'})};
global.Utilities={formatDate:(d,tz,f)=>f==='yyyy-MM-dd'?d.toISOString().slice(0,10):d.toISOString()};
global.CalendarApp={GuestStatus:{NO:'NO'},getDefaultCalendar:()=>({getEvents:()=>[]})};
global.GmailApp={search:()=>[],sendEmail:(to,s,txt,o)=>sent={to,s,html:o.htmlBody}};
global.UrlFetchApp={fetch:(u,o)=>{
  if(u.includes('anthropic')){claude=JSON.parse(JSON.parse(o.payload).messages[0].content);return{getResponseCode:()=>200,getContentText:()=>JSON.stringify({content:[{text:'TOP 3 TODAY\n1. Investor update\nWATCH OUT\nAds decision due'}]})};}
  if(u.includes('/query')){const id=u.split('databases/')[1].split('/')[0];return{getResponseCode:()=>200,getContentText:()=>JSON.stringify({results:db[id],has_more:false})};}
  if(u.endsWith('/pages')){created=JSON.parse(o.payload);return{getResponseCode:()=>200,getContentText:()=>JSON.stringify({url:'https://notion.so/x'})};}
}};
eval(code+';CONFIG.SKIP_WEEKENDS=false;CONFIG.AI="claude";sendMorningBriefing();'); // weekend skip off so this test runs any day; Claude path (Groq is covered in test_morning_briefing_cases.js)
console.log('tasks',claude.tasks.length,claude.tasks[0].Task,'overdue',claude.tasks[0].overdue,'| goals',claude.goals.length,'| decisions due',claude.decisions_to_follow_up.map(d=>d.Decision));
console.log('notion page blocks',created.children.length,created.children[0].type,created.properties.Brief.title[0].text.content,'| email link',sent.html.includes('Open in Notion'));
