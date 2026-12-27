const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('hippo',{win:a=>ipcRenderer.send('win',a),on:f=>ipcRenderer.on('cmd',(_,m)=>f(m)),ask:(c,...a)=>ipcRenderer.invoke(c,...a)});
