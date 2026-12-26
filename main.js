const {app,BrowserWindow,ipcMain,Menu,session}=require('electron');
const {autoUpdater}=require('electron-updater');
let win;
const send=m=>win.webContents.send('cmd',m);
app.on('web-contents-created',(_,c)=>{if(c.getType()==='webview')c.setWindowOpenHandler(({url})=>{if(/^https?:/i.test(url))send({open:url});return{action:'deny'}})});
app.whenReady().then(()=>{
  session.defaultSession.setPermissionRequestHandler((w,p,cb)=>cb(p==='fullscreen'));
  const key=(label,accelerator,act)=>({label,accelerator,click:()=>send({act})});
  Menu.setApplicationMenu(Menu.buildFromTemplate([...(process.platform==='darwin'?[{role:'appMenu'}]:[]),{role:'editMenu'},{label:'Tabs',submenu:[key('New tab','CmdOrCtrl+T','new'),key('Close tab','CmdOrCtrl+W','close'),key('Address bar','CmdOrCtrl+L','focus'),key('Reload','CmdOrCtrl+R','reload')]}]));
  win=new BrowserWindow({width:1280,height:820,minWidth:720,minHeight:500,frame:false,backgroundColor:'#000',autoHideMenuBar:true,webPreferences:{preload:__dirname+'/preload.js',webviewTag:true}});
  win.loadFile('app.html');
  if(app.isPackaged){autoUpdater.on('update-downloaded',()=>send({update:true}));autoUpdater.checkForUpdates().catch(()=>{})}
});
ipcMain.on('win',(_,a)=>a==='update'?autoUpdater.quitAndInstall(true,true):a==='min'?win.minimize():a==='max'?(win.isMaximized()?win.unmaximize():win.maximize()):win.close());
app.on('window-all-closed',()=>app.quit());
