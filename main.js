const {app,BrowserWindow,ipcMain,Menu,session,dialog,shell,clipboard}=require('electron');
const {autoUpdater}=require('electron-updater');
const {ElectronBlocker}=require('@ghostery/adblocker-electron');
const fs=require('fs'),path=require('path'),zlib=require('zlib');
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
    const tell=(_,state)=>to.isDestroyed()||to.send('cmd',{dl:{id,name:item.getFilename(),file:item.getSavePath(),got:item.getReceivedBytes(),total:item.getTotalBytes(),state,priv:s===session.fromPartition('private')}});
    item.on('updated',tell);item.once('done',tell);
  });
  shield(s);
}
function open(){
  setup(web());setup(session.fromPartition('private'));
  const w=new BrowserWindow({width:1280,height:820,minWidth:860,minHeight:520,frame:false,backgroundColor:'#101013',autoHideMenuBar:true,webPreferences:{preload:path.join(__dirname,'preload.js'),webviewTag:true}});
  w.loadFile('app.html');
  w.webContents.on('context-menu',(_,p)=>Menu.buildFromTemplate([...(p.isEditable?[{role:'cut'},{role:'copy'},{role:'paste'},{role:'selectAll'},{type:'separator'}]:[]),{label:'Inspect',click:()=>w.webContents.inspectElement(p.x,p.y)}]).popup({window:w}));
}
app.on('web-contents-created',(_,c)=>{
  if(c.getType()!=='webview')return;
  c.setWindowOpenHandler(({url})=>{if(/^https?:/i.test(url))c.hostWebContents.send('cmd',{open:url});return{action:'deny'}});
  c.on('context-menu',(_,p)=>{
    const host=c.hostWebContents,send=m=>host.send('cmd',m),items=[],nav=c.navigationHistory;
    const add=(label,click,enabled=true)=>items.push({label,click,enabled}),sep=()=>items.length&&items.push({type:'separator'});
    const web=u=>/^https?:/i.test(u);
    if(web(p.linkURL)){add('Open link in new tab',()=>send({open:p.linkURL}));add('Open link in private tab',()=>send({open:p.linkURL,priv:1}));add('Copy link address',()=>clipboard.writeText(p.linkURL));sep()}
    if(p.mediaType==='image'){
      if(web(p.srcURL))add('Open image in new tab',()=>send({open:p.srcURL}));
      add('Save image as…',()=>c.downloadURL(p.srcURL));add('Copy image',()=>c.copyImageAt(p.x,p.y));add('Copy image address',()=>clipboard.writeText(p.srcURL));sep()}
    if((p.mediaType==='video'||p.mediaType==='audio')&&web(p.srcURL)){add('Save media as…',()=>c.downloadURL(p.srcURL));sep()}
    if(p.isEditable){add('Undo',()=>c.undo());add('Cut',()=>c.cut(),p.editFlags.canCut);add('Copy',()=>c.copy(),p.editFlags.canCopy);add('Paste',()=>c.paste(),p.editFlags.canPaste);add('Select all',()=>c.selectAll())}
    else if(p.selectionText){const q=p.selectionText.trim().slice(0,200);add('Copy',()=>c.copy());add(`Search Brave for “${q.slice(0,30)}”`,()=>send({open:'https://search.brave.com/search?q='+encodeURIComponent(q)}))}
    else{add('Back',()=>nav.goBack(),nav.canGoBack());add('Forward',()=>nav.goForward(),nav.canGoForward());add('Reload',()=>c.reload())}
    sep();
    add('Save page as…',async()=>{const r=await dialog.showSaveDialog({defaultPath:(c.getTitle().replace(/[^\p{L}\p{N} ]+/gu,'')||'page')+'.html'});if(r.filePath)c.savePage(r.filePath,'HTMLComplete')});
    add('Print…',()=>c.print());
    add('Inspect',()=>c.inspectElement(p.x,p.y));
    Menu.buildFromTemplate(items).popup({window:BrowserWindow.fromWebContents(host)});
  });
});
ipcMain.on('win',(e,a)=>{
  const w=BrowserWindow.fromWebContents(e.sender);
  if(a==='update')autoUpdater.quitAndInstall(true,true);
  else if(a==='min')w.minimize();
  else if(a==='max')w.isMaximized()?w.unmaximize():w.maximize();
  else w.close();
});
ipcMain.handle('menu',(e,labels)=>new Promise(res=>Menu.buildFromTemplate(labels.map((label,i)=>({label,click:()=>res(i)}))).popup({window:BrowserWindow.fromWebContents(e.sender),callback:()=>setTimeout(res,200,-1)})));
ipcMain.handle('wipe',()=>{const s=session.fromPartition('private');s.clearStorageData();s.clearCache()});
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
// Extensions: downloaded from the Chrome Web Store into userData, or loaded from a folder
const extRoot=()=>path.join(app.getPath('userData'),'extensions');
const exts=()=>web().extensions||web();
const pageOf=m=>m.options_page||m.options_ui?.page||m.action?.default_popup||m.browser_action?.default_popup;
function unzip(z){
  let end=z.length-22;while(end>=0&&z.readUInt32LE(end)!==0x06054b50)end--;
  const files=new Map();let p=z.readUInt32LE(end+16);
  for(let i=z.readUInt16LE(end+10);i>0;i--){
    const method=z.readUInt16LE(p+10),size=z.readUInt32LE(p+20),n=z.readUInt16LE(p+28),local=z.readUInt32LE(p+42),name=z.toString('utf8',p+46,p+46+n);
    const start=local+30+z.readUInt16LE(local+26)+z.readUInt16LE(local+28),data=z.subarray(start,start+size);
    if(!name.endsWith('/'))files.set(name,method===8?zlib.inflateRawSync(data):data);
    p+=46+n+z.readUInt16LE(p+30)+z.readUInt16LE(p+32);
  }
  return files;
}
async function installFromStore(id){
  if(!/^[a-p]{32}$/.test(id))throw new Error('Not an extension');
  const res=await fetch(`https://clients2.google.com/service/update2/crx?response=redirect&prodversion=${process.versions.chrome}&acceptformat=crx3&x=id%3D${id}%26uc`);
  const crx=Buffer.from(await res.arrayBuffer());
  if(!res.ok||crx.toString('latin1',0,4)!=='Cr24')throw new Error('Download failed');
  const files=unzip(crx.subarray(12+crx.readUInt32LE(8)));
  const text=f=>files.get(f)?.toString('utf8').replace(/^\uFEFF/,'');
  const m=JSON.parse(text('manifest.json'));
  let name=m.name;const msg=/^__MSG_(.+)__$/.exec(name)?.[1];
  if(msg){const all=JSON.parse(text(`_locales/${m.default_locale||'en'}/messages.json`)||'{}');name=Object.entries(all).find(([k])=>k.toLowerCase()===msg.toLowerCase())?.[1].message||name}
  const asks=[...new Set([...(m.permissions||[]),...(m.host_permissions||[]),...(m.content_scripts||[]).flatMap(c=>c.matches||[])])].filter(p=>typeof p==='string');
  const everywhere=asks.some(p=>p==='<all_urls>'||/^(\*|https?):\/\/\*\//.test(p));
  const {response}=await dialog.showMessageBox({type:'question',buttons:['Cancel','Add extension'],cancelId:0,defaultId:0,message:`Add “${name}” to Hippo?`,
    detail:(everywhere?'It can read and change what you see on all websites.\n\n':'')+(asks.length?'Permissions: '+asks.slice(0,12).join(', '):'It asks for no special permissions.')});
  if(response!==1)return null;
  const dir=path.join(extRoot(),id);
  exts().getAllExtensions().filter(x=>x.path===dir).forEach(x=>exts().removeExtension(x.id));
  fs.rmSync(dir,{recursive:true,force:true});
  for(const [file,data] of files){
    const to=path.join(dir,file);
    if(file.startsWith('_metadata/')||!to.startsWith(dir+path.sep))continue;
    fs.mkdirSync(path.dirname(to),{recursive:true});fs.writeFileSync(to,data);
  }
  try{await exts().loadExtension(dir)}catch(e){fs.rmSync(dir,{recursive:true,force:true});throw e}
  return name;
}
function loadInstalled(){
  if(fs.existsSync(extRoot()))for(const id of fs.readdirSync(extRoot()))exts().loadExtension(path.join(extRoot(),id)).catch(console.error);
}
ipcMain.handle('version',()=>app.getVersion());
ipcMain.handle('exts',()=>exts().getAllExtensions().map(x=>({id:x.id,name:x.name,version:x.version,path:x.path,page:pageOf(x.manifest)})));
ipcMain.handle('extremove',(_,id)=>{const x=exts().getExtension(id);if(!x)return;exts().removeExtension(id);if(x.path.startsWith(extRoot()+path.sep))fs.rmSync(x.path,{recursive:true,force:true})});
ipcMain.handle('extopen',(_,id)=>{const x=exts().getExtension(id),p=x&&pageOf(x.manifest);if(p)new BrowserWindow({width:460,height:640,autoHideMenuBar:true,webPreferences:{partition:'persist:web'}}).loadURL(x.url+p.replace(/^\//,''))});
ipcMain.handle('extstore',(_,id)=>installFromStore(id));
app.whenReady().then(()=>{
  const key=(label,accelerator,act)=>({label,accelerator,click:(_,w)=>w&&w.webContents.send('cmd',{act})});
  Menu.setApplicationMenu(Menu.buildFromTemplate([...(process.platform==='darwin'?[{role:'appMenu'}]:[]),{role:'editMenu'},{label:'Tabs',submenu:[key('New tab','CmdOrCtrl+T','new'),key('Close tab','CmdOrCtrl+W','close'),key('Address bar','CmdOrCtrl+L','focus'),key('Reload','CmdOrCtrl+R','reload'),key('History','CmdOrCtrl+H','history'),key('Downloads','CmdOrCtrl+J','downloads'),key('New private tab','CmdOrCtrl+Shift+N','private'),key('Reopen closed tab','CmdOrCtrl+Shift+T','reopen'),key('Find on page','CmdOrCtrl+F','find'),key('Zoom in','CmdOrCtrl+=','zin'),key('Zoom out','CmdOrCtrl+-','zout'),key('Actual size','CmdOrCtrl+0','z0'),key('Inspect','F12','inspect'),{role:'togglefullscreen'}]}]));
  open();
  try{const c=path.join(app.getPath('userData'),'adblock.bin');if(Date.now()-fs.statSync(c).mtimeMs>3*864e5)fs.rmSync(c)}catch{}
  ElectronBlocker.fromPrebuiltAdsAndTracking(fetch,{path:path.join(app.getPath('userData'),'adblock.bin'),read:fs.promises.readFile,write:fs.promises.writeFile})
    .then(b=>{b.config.loadCosmeticFilters=false;blocker=b;sessions.forEach(shield)}).catch(console.error);
  if(app.isPackaged){autoUpdater.on('update-downloaded',()=>BrowserWindow.getAllWindows().forEach(w=>w.webContents.send('cmd',{update:true})));autoUpdater.checkForUpdates().catch(()=>{})}
  try{loadInstalled()}catch(e){console.error(e)}
});
app.on('window-all-closed',()=>app.quit());
