const fs=require('fs'); const code=fs.readFileSync(process.argv[2],'utf8');
const props={ANTHROPIC_API_KEY:'k',FOUNDER_OS_SHEET_ID:'sid'}; let sent=null, appended=null, sentPayload=null;
const d=(h,m)=>{const x=new Date();x.setHours(h,m,0,0);return x;};
const yday=new Date(Date.now()-86400000);
const sheets={Tasks:[["Task","Owner","Due","Status","Priority","Area","Source","Notes"],["Send investor update","Me",yday,"To do","High","Fundraising","Manual",""],["Fix onboarding bug","Ravi",new Date(),"In progress","High","Product","",""],["Old thing","Me",yday,"Done","Low","","",""]],
 Goals:[["Goal","Period","Target","Current","Status","Owner","Notes"],["MRR","Dec","₹10L","₹7.2L","At risk","Me",""]],Briefs:[["Date","Brief"]]};
global.PropertiesService={getScriptProperties:()=>({getProperty:k=>props[k],setProperty:(k,v)=>props[k]=v})};
global.Session={getScriptTimeZone:()=>'Asia/Kolkata',getEffectiveUser:()=>({getEmail:()=>'me@x.com'})};
global.Utilities={formatDate:(dt,tz,f)=>dt.toISOString().slice(0,16)};
global.SpreadsheetApp={openById:()=>({getSheetByName:n=>({getDataRange:()=>({getValues:()=>sheets[n].map(r=>r.slice())}),appendRow:r=>appended=r})})};
global.CalendarApp={GuestStatus:{NO:'NO'},getDefaultCalendar:()=>({getEvents:()=>[{getMyStatus:()=>'YES',isAllDayEvent:()=>false,getStartTime:()=>d(10,0),getEndTime:()=>d(10,30),getTitle:()=>'Investor call - Sequoia Surge',getGuestList:()=>[{getEmail:()=>'a@vc.com'}],getDescription:()=>'<b>Q4 numbers</b>'}]})};
global.GmailApp={search:()=>[{getMessages:()=>[{getFrom:()=>'Priya <p@customer.com>',getPlainBody:()=>'Hi, our payout   failed again'}],getFirstMessageSubject:()=>'Payout failed',isUnread:()=>true,hasStarredMessages:()=>false}],sendEmail:(to,s,t,o)=>sent={to,s,html:o.htmlBody}};
global.UrlFetchApp={fetch:(u,o)=>{sentPayload=JSON.parse(o.payload);return{getResponseCode:()=>200,getContentText:()=>JSON.stringify({content:[{text:"TOP 3 TODAY\n1. Investor update <overdue>\nMEETINGS\n10:00 Sequoia\nWATCH OUT\nMRR at risk"}]})}}};
eval(code+';CONFIG.SKIP_WEEKENDS=false;CONFIG.AI="claude";sendMorningBriefing();'); // weekend skip off so this test runs any day; Claude path (Groq is covered in test_morning_briefing_cases.js)
const data=JSON.parse(sentPayload.messages[0].content);
console.log('meetings',data.meetings.length,data.meetings[0].notes.trim(),'| emails',data.emails.length,data.emails[0].snippet,'| open tasks',data.tasks.length,'overdue:',data.tasks.map(t=>t.overdue),'| goals',data.goals.length);
console.log('sent to',sent.to,'| html has heading:',sent.html.includes('<h3'),'| escaped:',sent.html.includes('&lt;overdue&gt;'),'| logged:',!!appended);
