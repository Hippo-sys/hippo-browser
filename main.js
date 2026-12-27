const {app,BrowserWindow,ipcMain,Menu,session,dialog,shell}=require('electron');
const {autoUpdater}=require('electron-updater');
const {ElectronBlocker}=require('@ghostery/adblocker-electron');
const fs=require('fs'),path=require('path');
const web=()=>session.fromPartition('persist:web');
const sessions=new Set(),shielded=new Set();
let blocker,block=true,n=0;
function shield(s){
  if(!blocker||shielded.has(s)===block)return;
  if(block){blocker.enableBlockingInSession(s);shielded.add(s)}else{blocker.disableBlockingInSession(s);shielded.delete(s)}
}
function setup(s){
  if(sessions.has(s))return;sessions.add(s);
  s.setPermissionRequestHandler(async(wc,p,cb,d)=>{
    if(p!=='media')return cb(p==='fullscreen');
    const what=(d.mediaTypes||[]).map(t=>t==='video'?'camera':'microphone').join(' and ')||'camera or microphone';
    const {response}=await dialog.showMessageBox({type:'question',buttons:['Block','Allow'],cancelId:0,message:`Allow ${new URL(d.requestingUrl).host} to use your ${what}?`});
    cb(response===1);
  });
  s.on('will-download',(_,item,wc)=>{
    const id=Date.now()+'-'+n++,to=wc.hostWebContents||wc;
    const tell=(_,state)=>to.isDestroyed()||to.send('cmd',{dl:{id,name:item.getFilename(),file:item.getSavePath(),got:item.getReceivedBytes(),total:item.getTotalBytes(),state}});
    item.on('updated',tell);item.once('done',tell);
  });
  shield(s);
}
function open(priv){
  const part=priv?'private-'+Date.now():'persist:web',s=session.fromPartition(part);
  setup(s);
  const w=new BrowserWindow({width:1280,height:820,minWidth:720,minHeight:500,frame:false,backgroundColor:'#000',autoHideMenuBar:true,webPreferences:{preload:path.join(__dirname,'preload.js'),webviewTag:true}});
  if(priv)w.on('closed',()=>{s.clearStorageData();s.clearCache();sessions.delete(s)});
  w.loadFile('app.html',{query:{part}});
}
app.on('web-contents-created',(_,c)=>{if(c.getType()==='webview')c.setWindowOpenHandler(({url})=>{if(/^https?:/i.test(url))c.hostWebContents.send('cmd',{open:url});return{action:'deny'}})});
ipcMain.on('win',(e,a)=>{
  const w=BrowserWindow.fromWebContents(e.sender);
  if(a==='update')autoUpdater.quitAndInstall(true,true);
  else if(a==='min')w.minimize();
  else if(a==='max')w.isMaximized()?w.unmaximize():w.maximize();
  else w.close();
});
ipcMain.handle('private',()=>{open(true)});
ipcMain.handle('shields',(_,v)=>{block=v;sessions.forEach(shield)});
ipcMain.handle('clear',async()=>{await web().clearStorageData();await web().clearCache()});
ipcMain.handle('show',(_,f)=>shell.showItemInFolder(f));
ipcMain.handle('pick',async()=>(await dialog.showOpenDialog({properties:['openDirectory']})).filePaths[0]);
ipcMain.handle('ext',async(_,dir)=>(await (web().extensions||web()).loadExtension(dir)).name);
ipcMain.handle('sync',(_,dir,d)=>{
  const f=path.join(dir,'hippo-sync.json'),r=fs.existsSync(f)?JSON.parse(fs.readFileSync(f)):null;
  if(r&&d.first)d={t:Date.now(),marks:[...r.marks,...d.marks.filter(m=>!r.marks.some(x=>x.url===m.url))]};
  else if(r&&r.t>d.t)return r;
  fs.writeFileSync(f,JSON.stringify({t:d.t,marks:d.marks}));return d;
});
app.whenReady().then(()=>{
  const key=(label,accelerator,act)=>({label,accelerator,click:(_,w)=>w&&w.webContents.send('cmd',{act})});
  Menu.setApplicationMenu(Menu.buildFromTemplate([...(process.platform==='darwin'?[{role:'appMenu'}]:[]),{role:'editMenu'},{label:'Tabs',submenu:[key('New tab','CmdOrCtrl+T','new'),key('Close tab','CmdOrCtrl+W','close'),key('Address bar','CmdOrCtrl+L','focus'),key('Reload','CmdOrCtrl+R','reload'),key('History','CmdOrCtrl+H','history'),key('Downloads','CmdOrCtrl+J','downloads'),{label:'New private window',accelerator:'CmdOrCtrl+Shift+N',click:()=>open(true)}]}]));
  open();
  ElectronBlocker.fromPrebuiltAdsAndTracking(fetch,{path:path.join(app.getPath('userData'),'adblock.bin'),read:fs.promises.readFile,write:fs.promises.writeFile})
    .then(b=>{b.config.loadCosmeticFilters=false;blocker=b;sessions.forEach(shield)}).catch(console.error);
  if(app.isPackaged){autoUpdater.on('update-downloaded',()=>BrowserWindow.getAllWindows().forEach(w=>w.webContents.send('cmd',{update:true})));autoUpdater.checkForUpdates().catch(()=>{})}
});
app.on('window-all-closed',()=>app.quit());
