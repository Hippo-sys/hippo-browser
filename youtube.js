// Blocks YouTube ads. Runs before YouTube's own scripts.
const {contextBridge,webFrame}=require('electron');
if(/(^|\.)youtube\.com$/.test(location.hostname)){
  // 1. Remove ad data from player responses so most ads never load
  contextBridge.executeInMainWorld({func:()=>{
    const strip=o=>{if(o&&typeof o==='object'){for(const k of ['adPlacements','playerAds','adSlots'])delete o[k];if(o.playerResponse)strip(o.playerResponse)}return o};
    const parse=JSON.parse;JSON.parse=function(...a){return strip(parse.apply(this,a))};
    const json=Response.prototype.json;Response.prototype.json=function(...a){return json.apply(this,a).then(strip)};
    let first;Object.defineProperty(window,'ytInitialPlayerResponse',{configurable:true,get:()=>first,set:v=>{first=strip(v)}});
  }});
  // 2. If an ad still plays, mute it and jump to its end
  let before;
  setInterval(()=>{
    const p=document.querySelector('.html5-video-player'),v=p?.querySelector('video');
    if(!v)return;
    if(p.classList.contains('ad-showing')){
      before??={muted:v.muted,rate:v.playbackRate};
      v.muted=true;v.playbackRate=16;
      if(v.duration<200&&v.currentTime<v.duration-.5)v.currentTime=v.duration-.1;
      document.querySelector('.ytp-skip-ad-button,.ytp-ad-skip-button,.ytp-ad-skip-button-modern')?.click();
    }else if(before){v.muted=before.muted;v.playbackRate=before.rate;before=null}
  },200);
  // 3. Hide ad boxes around videos
  webFrame.insertCSS('#masthead-ad,#player-ads,ytd-ad-slot-renderer,ytd-rich-item-renderer:has(ytd-ad-slot-renderer),ytd-in-feed-ad-layout-renderer,ytd-banner-promo-renderer,ytd-promoted-sparkles-web-renderer,ytd-display-ad-renderer,.ytp-ad-overlay-container{display:none!important}');
}
