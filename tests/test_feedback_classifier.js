const fs=require('fs');
const code=fs.readFileSync(process.argv[2],'utf8');
const rows=[["ID","Feedback","Category","Product area","Sentiment","Urgency","Summary","Feature request","Date","Source"],
["GL-101","lid open spilled",'','','','','','',"d","WhatsApp"],["GL-102","burning",'','','','','','',"d","IG"],["GL-103","",'','','','','','',"d","IG"],["GL-104","love it","Praise",'','','','','',"d","IG"]];
const writes=[]; let sentSystem='';
const sheet={getDataRange:()=>({getValues:()=>rows}),getRange:(r,c)=>({setValue:v=>writes.push([r,c,v])})};
global.SpreadsheetApp={openById:()=>({getSheetByName:()=>sheet}),getActiveSpreadsheet:()=>({getSheetByName:()=>sheet})};
global.PropertiesService={getScriptProperties:()=>({getProperty:()=> 'k'})};
global.Utilities={sleep:()=>{}};
global.UrlFetchApp={fetch:(u,o)=>{const p=JSON.parse(o.payload);sentSystem=p.system;return {getResponseCode:()=>200,getContentText:()=>JSON.stringify({content:[{text:'```json\n{"category":"product reaction","product_area":"Moisturisers","sentiment":"Negative","urgency":"HIGH","summary":"x","feature_request":"no"}\n```'}]})}}};
eval(code+';classifyNewFeedback();');
console.log(writes.length, JSON.stringify(writes.slice(0,6)));
console.log(sentSystem.split('\n')[5].slice(0,260));
