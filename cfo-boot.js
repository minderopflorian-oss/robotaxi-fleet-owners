(()=>{
  const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target)}}),{threshold:.15});
  document.querySelectorAll('.fade').forEach(el=>io.observe(el));

  const map={
    '#guides':'/fleet.html#guides',
    '#faq':'/fleet.html',
    '#fund':'/fleet.html',
    '#bot':'/fleet.html',
    '#review':'/fleet.html',
    '#contact':'/fleet.html',
    '#masterplan':'/fleet.html',
    '#questions-for-tesla':'/',
    '#caas':'/',
    '#swarm':'/',
    '#join-the-swarm':'/',
    '#join':'/#join',
    '#invite':'/#join',
    '#waitlists':'/#watch',
    '#cyberfund':'/',
    '#stake':'/',
    '#partners':'/fleet.html',
    '#figure':'/',
    '#why':'/',
    '#proof':'/',
    '#growing':'/',
    '#miles':'/',
    '#map':'/#top',
    '#europe':'/#watch',
    '#timeline':'/fleet.html',
    '#milestones':'/fleet.html',
    '#semi':'https://semiasaservice.eu',
    '#energy':'https://semiasaservice.eu',
    '#megapod':'https://semiasaservice.eu',
    '#austin':'/',
    '#austin-trip':'/'
  };
  const h=location.hash;
  if(map[h]){
    const dest=new URL(map[h], location.origin);
    const herePath=(location.pathname.replace(/index\.html$/,'')||'/');
    const destPath=(dest.pathname.replace(/index\.html$/,'')||'/');
    if(herePath!==destPath || location.hash!==dest.hash) location.replace(map[h]);
  }

  document.addEventListener('click',e=>{
    const a=e.target.closest && e.target.closest('a[data-goatcounter-click], a[href*="communities/1912893645050511710"]');
    if(!a)return;
    try{
      const path=a.getAttribute('data-goatcounter-click')||'join-community';
      const title=path==='join-community'?'Join the community click':path;
      if(window.goatcounter&&goatcounter.count){
        if(!a.hasAttribute('data-goatcounter-click')) goatcounter.count({path:path,title:title,event:true});
        return;
      }
      const u='https://cybercabfleetowners.goatcounter.com/count?p='+encodeURIComponent(path)+'&t='+encodeURIComponent(title)+'&e=true';
      if(navigator.sendBeacon) navigator.sendBeacon(u); else (new Image()).src=u;
    }catch(_){}
  },true);
})();

(()=>{
  const bar=document.getElementById('join-bar'),hero=document.getElementById('top'),join=document.getElementById('join');
  if(!bar||!hero||!join)return;
  let heroIn=true;
  const sync=()=>bar.classList.toggle('is-in',!heroIn&&join.getBoundingClientRect().top>(window.innerHeight||0));
  const io=new IntersectionObserver(es=>{es.forEach(e=>{if(e.target===hero)heroIn=e.isIntersecting});sync()},{threshold:0});
  io.observe(hero);io.observe(join);
  const foot=document.querySelector('footer');if(foot)io.observe(foot);
  (window.CFO_STATS||(window.CFO_STATS=fetch('/data/cybercab-stats.json',{cache:'no-store'}).then(r=>{if(!r.ok)throw new Error('stats');return r.json()}))).then(d=>{
    const m=d&&d.members,n=Array.isArray(m)&&m.length&&m[m.length-1].count;
    if(n){const s=bar.querySelector('[data-members]');if(s)s.textContent=n.toLocaleString('en-US')}
  }).catch(()=>{});
})();
