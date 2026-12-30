(function(){
 const root=document.documentElement,key='hajnalig-theme';
 let mode='light';try{const q=new URLSearchParams(location.search).get('theme');mode=q==='dark'||q==='light'?q:(localStorage.getItem(key)==='dark'?'dark':'light');if(q==='light'||q==='dark')localStorage.setItem(key,mode)}catch(e){}
 root.dataset.theme=mode;
 document.addEventListener('DOMContentLoaded',function(){const button=document.querySelector('.theme-toggle');if(!button)return;
  function update(){const dark=root.dataset.theme==='dark';button.setAttribute('aria-pressed',String(dark));button.setAttribute('aria-label',root.lang==='de'?(dark?'Helle Ansicht einschalten':'Dunkle Ansicht einschalten'):(dark?'Világos módra váltás':'Sötét módra váltás'));button.title=button.getAttribute('aria-label');button.querySelector('.theme-label').textContent=root.lang==='de'?(dark?'Hell':'Dunkel'):(dark?'Világos':'Sötét')}
  update();button.addEventListener('click',function(){const newMode=root.dataset.theme==='dark'?'light':'dark';root.dataset.theme=newMode;try{localStorage.setItem(key,newMode)}catch(e){}update()})
 });
})();
