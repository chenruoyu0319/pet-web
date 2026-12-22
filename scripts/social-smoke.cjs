
const fs=require('node:fs'), os=require('node:os'), path=require('node:path');
const crypto=require('node:crypto'), assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
const base=process.env.PET_UI_TEST_ORIGIN ?? 'http://127.0.0.1:17867';
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'pet-two-browser-'));
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function until(check,label){
 for(let i=0;i<160;i++){
  try{const result=await check();if(result)return result;}
  catch(error){if(!['EBUSY','EPERM'].includes(error.code)&&!/context|Target navigated/.test(error.message))throw error;}
  await pause(100);
 }
 throw Error(label);
}
async function connect(url){
 const ws=new WebSocket(url);
 await new Promise((resolve,reject)=>{ws.onopen=resolve;ws.onerror=reject;});
 const calls=new Map();let id=0;
 const errors=[];
 ws.onmessage=({data})=>{
  const event=JSON.parse(data);
  if(event.method==='Runtime.exceptionThrown')errors.push(event.params.exceptionDetails.exception?.description||event.params.exceptionDetails.text);
  if(!calls.has(event.id))return;
  const request=calls.get(event.id);calls.delete(event.id);clearTimeout(request.timeout);
  event.error?request.reject(Error(event.error.message)):request.resolve(event.result);
 };
 ws.onclose=()=>{
  for(const call of calls.values()){
   clearTimeout(call.timeout);
   call.reject(Error('Chrome connection closed'));
  }
  calls.clear();
 };
 return {
  cmd(method,params={}){
   return new Promise((resolve,reject)=>{
    const key=++id;
    const timeout=setTimeout(()=>{calls.delete(key);reject(Error('Chrome command timed out: '+method));},12000);
    calls.set(key,{resolve,reject,timeout});
    ws.send(JSON.stringify({id:key,method,params}));
   });
  },
  async eval(expression){
   const result=await this.cmd('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});
   if(result.exceptionDetails)throw Error(result.exceptionDetails.exception?.description||result.exceptionDetails.text);
   return result.result.value;
  },
  close(){ws.close();},
  errors,
 };
}
const passwordInput='input[type=password]';
const fieldAndButton={
 user:'input[autocomplete=username]',password:passwordInput,friend:'.social form input',
 chat:'.live-room form input',
};
const element=selector=>'document.querySelector('+JSON.stringify(selector)+')';
const button=text=>"[...document.querySelectorAll('button')].find(element=>element.textContent.trim()==="+JSON.stringify(text)+")";
const content=label=>element('[aria-label="'+label+'"]')+'?.textContent';
function sees(browser,label,fragment){
 return browser.eval(content(label)+'?.includes('+JSON.stringify(fragment)+')');
}
async function type(browser,key,value){
 await browser.eval('(field=>{field.value='+JSON.stringify(value)+';field.dispatchEvent(new Event("input",{bubbles:true}));})('+element(fieldAndButton[key])+')');
}
async function click(browser,text){
 const target=button(text);
 await until(()=>browser.eval(target+'?.disabled===false'),'Missing button: '+text);
 await browser.eval('('+target+').click()');
}
let chrome,browser;
const pages=[];
async function newPage(port,existingContext){
 const browserContextId=existingContext??(await browser.cmd('Target.createBrowserContext')).browserContextId;
 const {targetId}=await browser.cmd('Target.createTarget',{url:'about:blank',browserContextId});
 const details=await until(async()=>{
  const all=await(await fetch('http://127.0.0.1:'+port+'/json/list')).json();
  return all.find(target=>target.id===targetId);
 },'Browser context page unavailable');
 const page=await connect(details.webSocketDebuggerUrl);
 page.contextId=browserContextId;pages.push(page);
 await page.cmd('Page.enable');
 await page.cmd('Runtime.enable');
 await page.cmd('Page.addScriptToEvaluateOnNewDocument',{source:
  'const ParentSocket=globalThis.WebSocket; globalThis.__teamChanges=0; globalThis.WebSocket=class extends ParentSocket{constructor(url,...rest){super(url,...rest); if(String(url).includes("/api/v1/live")){globalThis.__testRoomSocket=this; this.addEventListener("message",event=>{if(JSON.parse(event.data).type==="team-care.changed")globalThis.__teamChanges+=1;});}}};'});
 await page.cmd('Page.navigate',{url:base});
 return page;
}
(async () => {
  try {
    await until(() => fetch(base).then(response => response.ok).catch(() => false), 'Web app did not start');
    const executable = process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
    chrome = spawn(executable, ['--headless','--window-size=1366,768','--use-angle=swiftshader',
      '--enable-unsafe-swiftshader','--user-data-dir='+profile,'--remote-debugging-port=0','about:blank'],
      {windowsHide:true,stdio:'ignore'});
    const port=await until(()=>{
      const file=path.join(profile,'DevToolsActivePort');
      return fs.existsSync(file)&&fs.readFileSync(file,'utf8').split('\n')[0];
    },'Chrome did not start');
    browser=await connect((await (await fetch('http://127.0.0.1:'+port+'/json/version')).json()).webSocketDebuggerUrl);
    const host=await newPage(port);
    const visitor=await newPage(port);
    await visitor.cmd('Emulation.setDeviceMetricsOverride',{width:1366,height:768,mobile:false,deviceScaleFactor:1});

    async function register(page) {
      const user='qa_social_'+crypto.randomBytes(6).toString('hex');
      await page.cmd('Page.bringToFront');
      await until(()=>page.eval("Boolean(document.querySelector('.account-access summary'))"),'account panel missing');
      await page.eval("document.querySelector('.account-access').open=true");
      await type(page,'user',user);
      await type(page,'password',crypto.randomBytes(16).toString('hex'));
      await click(page,'注册');
      await until(()=>sees(page,'房间连接状态','已连接'),'new account did not connect');
      return user;
    }

    async function fill(page, selector, value) {
      await until(()=>page.eval('Boolean('+element(selector)+')'),'field missing: '+selector);
      await page.eval('(input=>{input.value='+JSON.stringify(value)+';input.dispatchEvent(new Event("input",{bubbles:true}));input.dispatchEvent(new Event("change",{bubbles:true}));})('+element(selector)+')');
    }

    async function open(page, selector) {
      await until(()=>page.eval('Boolean('+element(selector)+')'),'panel missing: '+selector);
      await page.eval(element(selector)+'.open=true');
    }

    const hostName=await register(host);
    const visitorName=await register(visitor);
    const desktopGeometry=await visitor.eval(`(() => {
      const room=document.querySelector('.stage-column .room').getBoundingClientRect();
      const panel=document.querySelector('.side-console').getBoundingClientRect();
      const care=document.querySelector('.care-actions').getBoundingClientRect();
      return {width:room.width,right:room.right,side:panel.left,care:care.bottom};
    })()`);
    assert.ok(desktopGeometry.width>=750 && desktopGeometry.side>desktopGeometry.right && desktopGeometry.care<=768,
      JSON.stringify(desktopGeometry));
    await visitor.eval("document.querySelector('.home-shortcuts a[href=\"#pet-activities\"]').click()");
    assert.ok(await visitor.eval("document.querySelector('#pet-activities').getClientRects().length && !document.querySelector('#pet-inventory').getClientRects().length"));
    await visitor.eval("document.querySelector('.home-shortcuts a[href=\"#pet-inventory\"]').click()");
    assert.ok(await visitor.eval("document.querySelector('#pet-inventory').getClientRects().length"));
    await visitor.eval('history.back()');
    await until(()=>visitor.eval("location.hash==='#pet-activities' && document.querySelector('#pet-activities').getClientRects().length"),'browser Back did not restore the activity panel');
    console.log('PASS desktop stage and care fit on first screen, side navigation and browser Back');
    const visitorTwin=await newPage(port,visitor.contextId);
    const hostTwin=await newPage(port,host.contextId);
    await Promise.all([visitorTwin,hostTwin].map(page=>until(()=>sees(page,'房间连接状态','已连接'),'second tab did not connect')));
    await fill(host,'form.inline-form input',visitorName);
    await click(host,'发送申请');
    await until(()=>sees(visitor,'好友与小屋未读','好友申请 · 1 待处理'),'friend notification missing');
    await until(()=>sees(visitor,'串门与社交待办','好友申请 1'),'home friend action missing');
    assert.equal(await visitor.eval("document.querySelector('.social-home a')?.hash"),'#pet-friend-list');
    await visitor.eval("document.querySelector('.social-home a').click()");
    await until(()=>visitor.eval("document.activeElement?.id==='pet-friend-list'"),'friend link did not reveal the panel and focus the request list');
    await until(()=>sees(visitorTwin,'好友与小屋未读','好友申请 · 1 待处理'),'friend notification missing in the second tab');
    await click(visitor,'接受');
    await until(async()=>!(await sees(visitorTwin,'好友与小屋未读','待处理')),'accepted request did not clear in second tab');
    await click(visitor,'去串门');
    await until(()=>sees(visitor,'在线成员',hostName),'visitor did not enter host room');
    await until(()=>sees(visitor,'串门与社交待办','正在串门 · '+hostName),'home visit context did not identify host');

    await open(visitor,'.guestbook');
    const note='同步留言 '+crypto.randomBytes(3).toString('hex');
    await fill(visitor,'.guestbook form input',note);
    await click(visitor,'留下留言');
    await until(()=>sees(host,'好友与小屋未读','小屋留言 · 1 未读'),'owner did not receive guestbook notification');
    await until(()=>sees(hostTwin,'好友与小屋未读','小屋留言 · 1 未读'),'guestbook unread missing in other tab');
    await click(hostTwin,'查看留言 · 1 未读');
    await until(()=>sees(hostTwin,'小屋留言',note),'unread entry did not open its guestbook');
    await until(async()=>!(await sees(host,'好友与小屋未读','小屋留言')),'reading guestbook did not clear the second count');

    await visitor.cmd('Page.bringToFront');
    await visitor.cmd('Emulation.setDeviceMetricsOverride',{width:360,height:780,mobile:true,deviceScaleFactor:2});
    await until(()=>visitor.eval('innerWidth===360'),'mobile viewport not applied');
    assert.equal(await visitor.eval('document.documentElement.scrollWidth'),360);
    await click(visitor,'静音当前小屋聊天');
    const message='静音期间的消息 '+crypto.randomBytes(3).toString('hex');
    await fill(host,'.live-room form.inline-form input',message);
    await click(host,'发送');
    await until(()=>sees(host,'聊天记录',message),'host chat did not commit');
    assert.equal(await visitor.eval("Boolean(document.querySelector('[aria-label=聊天记录]'))"),false);
    const previousTime=await visitor.eval('performance.timeOrigin');
    await visitor.cmd('Page.reload');
    await until(async()=>await visitor.eval('performance.timeOrigin')!==previousTime,'visitor did not reload');
    await click(visitor,'去串门');
    await until(()=>sees(visitor,'在线成员',hostName),'visitor could not re-enter host room');
    await click(visitor,'取消聊天静音');
    await until(()=>sees(visitor,'聊天记录',message),'unmuting did not recover room history');
    await visitor.cmd('Network.enable');
    const network=offline=>visitor.cmd('Network.emulateNetworkConditions',{offline,latency:0,downloadThroughput:-1,uploadThroughput:-1});
    await network(true);
    await until(()=>sees(visitor,'房间连接状态','网络已断开'),'offline connection status missing');
    await network(false);
    await until(()=>sees(visitor,'房间连接状态','已连接'),'room did not reconnect');
    await until(()=>sees(visitor,'聊天记录',message),'room history did not survive the reconnect');
    await click(visitor,'返回自己的小屋');
    await until(()=>visitor.eval("document.querySelector('.live-room h3')?.textContent.includes("+JSON.stringify(visitorName)+")"),'visitor did not reach their own room');
    assert.ok(!(await sees(visitor,'聊天记录',message)),'chat history leaked across rooms');
    assert.ok(!(await sees(visitor,'串门与社交待办','正在串门')),'visit context remained after returning home');

    await open(host,'.team-care');
    await fill(host,'.team-care select:first-of-type',(await visitor.eval("fetch('/api/v1/me').then(r=>r.json())")).userId);
    await fill(host,'.team-care label:nth-of-type(2) select','outing');
    await click(host,'邀请合作');
    await until(()=>visitorTwin.eval('globalThis.__teamChanges>0'),'other recipient tab did not receive the cooperation event');
    await until(()=>sees(visitorTwin,'串门与社交待办','处理合作邀请 1'),'other recipient tab did not show the invitation');
    assert.ok(!(await sees(host,'串门与社交待办','处理合作邀请')),'sender saw an incoming invitation');
    await click(visitor,'处理合作邀请 1');
    await until(()=>visitor.eval("document.querySelector('.team-care')?.open && document.activeElement?.hasAttribute('data-team-incoming')"),'home invitation did not focus its response');
    await click(visitor,'接受合作');
    await until(()=>sees(visitor,'合作进度','游学中'),'visitor did not receive new cooperation type');
    await until(async()=>!(await sees(visitorTwin,'串门与社交待办','处理合作邀请')),'accepted cooperation count did not clear in other tab');
    await click(host,'刷新合作');
    await until(()=>sees(host,'合作进度','结伴游学'),'new goal missing for initiator');

    const api=(page,endpoint)=>page.eval('fetch("/api/v1'+endpoint+'").then(r=>r.json())');
    if (process.send) {
      async function finish(page,user,start,claim) {
        await page.cmd('Page.bringToFront');
        await click(page,start);
        const run=await until(async()=> (await api(page,'/activities')).run,'activity did not start');
        const reply=new Promise(resolve=>process.once('message',resolve));
        process.send({id:run.id,socialUser:user});
        assert.equal((await reply).ok,true,'could not advance QA activity');
        await page.eval("window.dispatchEvent(new Event('focus'))");
        await click(page,claim);
        await until(async()=> (await api(page,'/activities')).status==='idle','activity reward not claimed');
      }
      for (const [page,user] of [[host,hostName],[visitor,visitorName]]) {
        await finish(page,user,'开始学习','领取成长点');
        await finish(page,user,'开始旅行','领取纪念品');
      }
      await click(host,'刷新合作');
      await click(host,'领取合作奖励');
      await click(visitor,'刷新合作');
      await click(visitor,'领取合作奖励');
      await until(()=>sees(visitor,'合作进度','已完成'),'both claims did not complete the goal');
      assert.equal((await api(host,'/activities')).balance,4);
      assert.equal((await api(visitor,'/activities')).balance,4);
      console.log('PASS both outing participants completed activities and received one reward each');
    }
    for (const page of pages) assert.deepEqual(page.errors,[]);
    console.log('PASS cross-tab friend and guestbook unread, room-local mute, reconnection, and outing consent');
  } catch(error) {
    console.error(error.stack);
    process.exitCode=1;
  } finally {
    for(const page of pages) page.close();
    browser?.close();
    if (chrome && chrome.exitCode===null) {
      const exited=new Promise(resolve=>chrome.once('close',resolve));
      chrome.kill();
      await exited;
    }
    const parent=path.resolve(os.tmpdir());
    if (path.dirname(path.resolve(profile))===parent && path.basename(profile).startsWith('pet-two-browser-')) {
      try { fs.rmSync(profile,{recursive:true,force:true,maxRetries:3,retryDelay:100}); } catch {}
    }
  }
})();

