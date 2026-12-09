function setupTabs(){document.querySelectorAll('.tabs').forEach(function(tl){tl.setAttribute('role','tablist');var btns=[].slice.call(tl.querySelectorAll('button'));btns.forEach(function(b){var on=b.classList.contains('on'),pid='t-'+b.dataset.t;b.setAttribute('role','tab');b.setAttribute('aria-selected',on?'true':'false');b.setAttribute('aria-controls',pid);b.tabIndex=on?0:-1;var pn=document.getElementById(pid);if(pn){pn.setAttribute('role','tabpanel');pn.setAttribute('aria-label',b.textContent.trim())}})})}
document.addEventListener('click',function(e){if(e.target.closest&&e.target.closest('.tabs'))setTimeout(setupTabs,0)});
document.addEventListener('keydown',function(e){var b=e.target;if(!(b&&b.getAttribute&&b.getAttribute('role')==='tab'))return;var k=e.key;if(k!=='ArrowRight'&&k!=='ArrowLeft'&&k!=='Home'&&k!=='End')return;var all=[].slice.call(b.parentNode.querySelectorAll('[role=tab]')),i=all.indexOf(b),n=k==='ArrowRight'?(i+1)%all.length:k==='ArrowLeft'?(i-1+all.length)%all.length:k==='Home'?0:all.length-1;e.preventDefault();all[n].click();all[n].focus()});
function webglFail(){document.body.classList.add('nogl');var n=document.getElementById('nogl');if(n)n.hidden=false;setupTabs();
 var fb=document.getElementById('fb'),body=document.getElementById('fbbody'),x=document.getElementById('fbx');if(!fb)return;
 function row(p,t){var d=document.createElement('div');d.className='fr';d.textContent=t;p.appendChild(d)}
 function sec(title,note){var s=document.createElement('section'),h=document.createElement('h3');h.textContent=title;s.appendChild(h);if(note){var n=document.createElement('p');n.className='hint';n.textContent=note;s.appendChild(n)}body.appendChild(s);return s}
 function get(p){return fetch(p,{signal:AbortSignal.timeout(15000)}).then(function(r){if(!r.ok)throw new Error('HTTP '+r.status);return r.json()})}
 function open(e){if(e)e.preventDefault();fb.hidden=false;x.focus();while(body.firstChild)body.removeChild(body.firstChild);row(body,'Loading\u2026');
  Promise.allSettled([get('/api/providers'),get('/api/earthquakes?limit=12'),get('/api/disasters?limit=10'),get('/api/news?limit=10'),get('/api/markets?limit=12')]).then(function(r){while(body.firstChild)body.removeChild(body.firstChild);
   if(r.every(function(x){return x.status!=='fulfilled'})){row(body,'The data service is unavailable right now, so there is nothing to show.');return}
   if(r[0].status==='fulfilled'){var s=sec('Data status',r[0].value.mode==='demo'?'DEMO MODE: simulated data.':'Per-source state and freshness.');r[0].value.providers.forEach(function(p){row(s,p.state+' \u00b7 '+p.title+' \u00b7 '+(p.lastSuccess?'updated '+ago(p.ageSec):'not loaded'))})}
   if(r[1].status==='fulfilled'){var q=sec('Earthquakes (USGS)',r[1].value.state);r[1].value.items.forEach(function(i){row(q,'M'+(i.mag==null?'?':i.mag)+' \u00b7 '+(i.place||'unknown')+' \u00b7 '+(i.t||''))})}
   if(r[2].status==='fulfilled'){var d=sec('Disaster alerts (GDACS)',r[2].value.state);r[2].value.items.forEach(function(i){row(d,String(i.alert||'').toUpperCase()+' \u00b7 '+i.title)})}
   if(r[3].status==='fulfilled'){var n=sec('Headlines',r[3].value.state);r[3].value.items.forEach(function(i){row(n,i.source+' \u00b7 '+i.title)})}
   if(r[4].status==='fulfilled'){var m=sec('Markets (delayed, informational)',r[4].value.state);r[4].value.items.forEach(function(i){row(m,i.name+' \u00b7 '+i.price+' ('+(i.changePct==null?'\u2013':i.changePct+'%')+')')})}})}
 document.querySelectorAll('.launch').forEach(function(a){a.addEventListener('click',open)});
 x.onclick=function(){fb.hidden=true};document.addEventListener('keydown',function(e){if(e.key==='Escape')fb.hidden=true})}
function clearNode(n){while(n.firstChild)n.removeChild(n.firstChild)}
function feedRow(type,text,hhmm){var d=document.createElement('div'),i=document.createElement('i');i.style.background=ec[type]||'#888';d.appendChild(i);d.appendChild(document.createTextNode(hhmm+' '+String(text)));return d}
function infoCard(box,title,rows,note){clearNode(box);var b=document.createElement('b');b.textContent=title;box.appendChild(b);rows.forEach(function(r){box.appendChild(document.createElement('br'));box.appendChild(document.createTextNode(r[0]+': '));if(r[1]!=null){var s=document.createElement('b');s.textContent=String(r[1]);box.appendChild(s)}if(r[2])box.appendChild(document.createTextNode(String(r[2])))});if(note){var sm=document.createElement('small');sm.textContent=note;box.appendChild(sm)}}
function cleanPins(a){if(!Array.isArray(a))return[];return a.slice(0,8).filter(function(p){return p&&typeof p==='object'&&typeof p.la==='number'&&typeof p.lo==='number'&&isFinite(p.la)&&isFinite(p.lo)&&Math.abs(p.la)<=90&&Math.abs(p.lo)<=180&&typeof p.name==='string'}).map(function(p){return{la:p.la,lo:p.lo,name:p.name.replace(/[\u0000-\u001f\u007f<>]/g,'').trim().slice(0,60)||'Pin'}})}
function setRo(t){var ro=document.getElementById('ro');clearNode(ro);ro.appendChild(document.createTextNode('Cursor '));if(t==null)ro.appendChild(document.createTextNode('\u2014'));else{var b=document.createElement('b');b.textContent=t;ro.appendChild(b)}}
(function(){
var secs=[].slice.call(document.querySelectorAll('.s')),N=secs.length;
var dots=document.getElementById('dots');
secs.forEach(function(s,i){var b=document.createElement('button');b.setAttribute('aria-label',s.dataset.name);b.onclick=function(){s.scrollIntoView({behavior:'smooth'})};dots.appendChild(b)});
var db=dots.children;
var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){e.target.classList.add('in');var n=e.target.querySelector&&e.target.dataset.n;}})},{threshold:.15});
document.querySelectorAll('.rv').forEach(function(e){io.observe(e)});
document.querySelectorAll('[data-n]').forEach(function(el){
  var t=+el.dataset.n,sfx=el.dataset.s,span=el.querySelector('span');
  setTimeout(function(){var st=performance.now();(function f(now){var k=Math.min(1,(now-st)/2200),v=Math.round(t*(1-Math.pow(1-k,3)));el.firstChild.nodeValue=v.toLocaleString()+(k==1?sfx:'');if(k<1)requestAnimationFrame(f)})(st)},700);
});
var sayEl=document.getElementById('say'),sayS=document.getElementById('sayt'),sayT,sayH,wave=0;
function say(m){if(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches){clearTimeout(sayH);sayEl.classList.add('on');sayS.textContent=m;sayH=setTimeout(function(){if(sayB.style.display!=='inline-flex')sayEl.classList.remove('on')},3600+m.length*45);return}clearTimeout(sayH);sayH=setTimeout(function(){if(sayB.style.display!=='inline-flex')sayEl.classList.remove('on')},3600+m.length*45);clearInterval(sayT);var i=0;sayEl.classList.add('on');wave=1.6;if(typeof setEx==='function')setEx('happy',2.8);sayT=setInterval(function(){sayS.textContent=m.slice(0,++i);talk=i%7<4;if(i>=m.length){clearInterval(sayT);talk=false}},18)}
var sayB=document.getElementById('sayb');sayB.onclick=function(){setEx('happy',1.5);wave=1.6;sayB.style.display='none';go('Entering the live map',openApp)};
var LINES=['ORI-1 online. I’ll be your guide. Keep scrolling to begin the survey.','Air layer: thousands of flights, tracked in real time.','Orbit layer: every ring is a satellite path.','Ground layer: cameras, quakes and fires as they happen.','Recon toolkit: scans, DNS, certificates and routing.','Mission ready. Launch the live map now, or keep scrolling and I’ll fly you there.','Hold tight. Keep scrolling and we’ll arrive at the live map.'];
var busy=false;
function go(label,fn){if(busy)return;busy=true;var cu=document.getElementById('cur'),o={duration:750,easing:'cubic-bezier(.7,0,.2,1)',fill:'forwards'};document.getElementById('curt').textContent=label;
 cu.animate([{transform:'translateY(100%)'},{transform:'translateY(0)'}],o).onfinish=function(){fn();setTimeout(function(){cu.animate([{transform:'translateY(0)'},{transform:'translateY(-100%)'}],o).onfinish=function(){busy=false}},350)}}
(function(){var n=document.getElementById('ldn'),b=document.getElementById('ldb'),l=document.getElementById('ld'),p=0,t0=performance.now(),ok=false;
 (document.fonts&&document.fonts.ready||Promise.resolve()).then(function(){ok=true});setTimeout(function(){ok=true},3500);
 (function tick(now){var tg=ok&&now-t0>1600?100:Math.min(92,(now-t0)/22);var dt=Math.min(.5,(now-(tick.l||now))/1000);tick.l=now;p+=(tg-p)*(1-Math.exp(-dt*5));n.textContent=Math.round(p);b.style.transform='scaleX('+p/100+')';
  if(p>99.5){n.textContent=100;setTimeout(function(){l.classList.add('done');document.body.classList.remove('lock');setTimeout(function(){document.body.classList.add('ready')},500)},300)}else requestAnimationFrame(tick)})(t0)})();
function rep(e){if(window.__er)return;window.__er=1;var d=document.getElementById('err');d.textContent='Render issue: '+(e&&e.message||e);d.style.display='block'}
var pg=document.getElementById('pg');
function splitW(n,c){[].slice.call(n.childNodes).forEach(function(ch){if(ch.nodeType===3){var f=document.createDocumentFragment();ch.nodeValue.split(/(\s+)/).forEach(function(w){if(!w)return;if(/^\s+$/.test(w)){f.appendChild(document.createTextNode(' '));return}var o=document.createElement('span'),i=document.createElement('span');o.className='w';i.textContent=w;i.style.transitionDelay=(.06*c.n++)+'s';o.appendChild(i);f.appendChild(o)});ch.replaceWith(f)}else if(ch.nodeType===1)splitW(ch,c)})}
document.querySelectorAll('h1,h2').forEach(function(h){splitW(h,{n:0})});
var t3=false,root=document.documentElement,mq=matchMedia('(prefers-color-scheme:dark)');
function isDark(){var t=root.dataset.theme;return t?t==='dark':mq.matches}
function syncTT(){['tt','tt2'].forEach(function(id){var b=document.getElementById(id);if(b)b.textContent=isDark()?'☀':'☾'})}
function setTheme(t){root.dataset.theme=t;try{localStorage.setItem('mt',t)}catch(e){}syncTT();if(t3)applyTheme3D(t==='dark')}
['tt','tt2'].forEach(function(id){document.getElementById(id).onclick=function(){setTheme(isDark()?'light':'dark')}});
if(mq.addEventListener)mq.addEventListener('change',function(){if(!root.dataset.theme){syncTT();if(t3)applyTheme3D(isDark())}});
syncTT();
if(typeof THREE==='undefined'){webglFail();return}
var cv=document.getElementById('c'),R;
try{R=new THREE.WebGLRenderer({canvas:cv,antialias:true,alpha:true,powerPreference:'high-performance'})}catch(e){webglFail();return}
R.setPixelRatio(Math.min(devicePixelRatio,1.5));
var sc=new THREE.Scene(),cam=new THREE.PerspectiveCamera(40,1,.002,100),G=new THREE.Group();sc.add(G);
function ll(a,o,r){var p=(90-a)*Math.PI/180,t=(o+180)*Math.PI/180;return new THREE.Vector3(-r*Math.sin(p)*Math.cos(t),r*Math.cos(p),r*Math.sin(p)*Math.sin(t))}
var sp=document.createElement('canvas');sp.width=sp.height=64;var x=sp.getContext('2d'),g=x.createRadialGradient(32,32,16,32,32,30);g.addColorStop(0,'rgba(255,255,255,.45)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.beginPath();x.arc(32,32,30,0,Math.PI*2);x.fill();x.fillStyle='rgba(4,6,13,.85)';x.beginPath();x.arc(32,32,19,0,Math.PI*2);x.fill();x.fillStyle='#fff';x.beginPath();x.arc(32,32,15,0,Math.PI*2);x.fill();
var tex=new THREE.CanvasTexture(sp);
function PM(c,s,o){return new THREE.PointsMaterial({color:c,size:s,map:tex,transparent:true,opacity:o,depthWrite:false,sizeAttenuation:true})}
// globe
var LM=[[],[],[],[],[],[],[],[],[],[],[],[],[],[],[],[],[],[],[],[424,35],[296,47,409,59],[292,57,404,74],[283,5,291,64,388,1,399,73],[269,82,359,19,384,12,399,62,471,1],[265,82,352,49,403,71,492,10],[265,79,353,119,478,25],[255,8,269,71,348,156,821,7],[254,13,271,66,343,155,680,5,687,8,817,17],[251,21,277,55,338,154,601,16,674,20,813,23],[249,28,279,50,335,152,579,1,586,5,592,31,679,8,817,22],[251,27,280,47,344,141,575,6,585,35,818,23],[255,28,284,37,342,142,571,27,600,18,819,22,846,1],[223,7,258,21,284,30,337,145,572,30,824,16,843,6],[205,3,223,15,244,6,258,19,278,35,331,150,573,32,833,7,842,15],[202,10,224,15,244,10,261,14,276,38,320,161,576,22,608,1,841,15],[201,6,236,4,245,8,267,6,280,31,320,161,579,18,602,8,839,17],[199,12,240,1,248,1,250,7,275,3,283,24,323,158,584,12,602,13,838,1,853,1],[182,10,203,1,251,8,276,29,326,155,581,12,607,1,849,10],[179,12,249,7,276,25,306,1,325,158,584,8,845,10],[176,15,211,4,244,1,248,18,271,36,328,157,587,5,738,7,843,18,864,10],[174,15,193,1,208,7,232,1,240,6,252,16,271,32,331,144,733,14,836,41],[171,10,190,13,209,7,219,1,232,15,258,10,281,1,298,1,334,147,723,22,819,9,833,47,956,9],[175,1,189,16,211,12,232,15,261,10,285,12,360,121,718,16,818,65,952,18],[187,36,232,15,251,5,261,39,364,118,713,16,810,72,951,25,979,6],[186,36,237,9,250,9,262,38,364,118,706,19,801,81,950,24,978,15],[198,13,240,6,249,11,262,39,368,111,707,15,800,75,953,20,983,6],[175,1,198,6,253,5,270,29,369,112,707,12,798,73,956,1],[165,23,256,7,370,112,704,12,799,73],[168,23,238,1,247,1,253,16,282,1,293,1,297,2,370,109,700,14,786,94,886,1,909,1,962,5],[167,27,219,8,235,14,251,16,274,8,285,11,297,9,371,107,703,10,781,116,909,12,959,12],[165,25,194,4,214,11,237,10,251,15,271,10,284,27,373,101,700,11,749,1,781,117,909,17,960,11],[164,33,202,1,210,1,215,9,232,14,251,13,270,12,283,16,300,12,374,98,697,12,747,11,763,3,781,146,961,1],[164,19,185,28,215,10,232,19,252,7,270,28,303,7,375,99,697,10,746,12,764,3,781,147,957,18],[163,18,184,30,216,9,236,15,253,5,269,45,374,96,473,1,694,13,746,13,764,4,772,7,783,144,958,31],[162,17,183,32,216,10,239,11,254,5,269,49,373,99,694,13,745,12,762,164,936,1,958,32],[0,540,694,13,743,13,759,7,768,160,935,57],[0,8,68,7,170,5,187,40,244,1,250,12,270,55,380,84,465,9,540,537],[0,4,62,22,170,1,184,43,250,13,271,56,376,4,383,82,467,8,612,17,701,12,740,18,762,255,1076,4],[57,34,155,3,186,46,250,15,273,61,376,87,469,6,610,24,710,1,740,19,763,257],[54,49,109,1,150,1,154,6,166,1,189,49,245,1,250,16,278,59,375,98,604,27,741,18,762,258,1051,1],[51,67,145,16,164,3,171,5,187,50,243,8,254,9,283,19,305,33,375,95,597,35,636,1,721,1,741,17,761,259,1032,1,1051,17],[50,73,136,45,189,48,240,12,256,13,283,10,310,29,375,9,387,81,595,44,720,11,740,18,760,284,1050,26],[48,77,133,55,191,43,242,12,257,12,272,1,283,14,311,29,379,1,386,79,538,56,641,81,734,11,757,5,1046,7],[0,592,652,72,738,8,759,6,1048,1],[4,586,655,43,702,10,718,4,741,7,761,3],[7,580,657,15,678,17,700,5,719,1,745,1,760,4],[10,575,660,13,680,11,759,7],[12,572,663,9,676,9,758,6],[15,568,663,10,676,8,757,6],[15,2,24,557,641,1,663,11,679,5,755,7],[14,3,26,554,639,10,662,11,754,5],[3,1,28,551,611,1,642,23,671,1,753,5],[0,4,30,548,606,8,644,18],[1,11,22,554,605,11,644,16],[1,11,22,553,603,14,644,17],[0,1080],[16,7,45,8,55,222,281,15,304,12,317,28,383,35,474,22,571,34,612,33,651,426],[18,4,57,218,280,16,297,1,306,1,319,26,383,35,473,18,569,34,609,40,651,424],[24,1,28,1,57,212,279,10,291,9,324,22,384,33,471,16,567,35,607,469],[24,7,53,215,278,10,292,6,323,12,336,10,385,32,480,5,565,35,606,470],[25,1,29,5,46,222,283,1,325,12,338,7,387,27,562,35,604,473],[31,1,46,222,290,5,326,12,341,4,388,24,560,34,604,475],[45,218,288,5,300,2,307,1,318,1,330,10,390,22,557,36,603,476],[42,219,288,3,298,5,305,17,333,9,391,22,556,37,604,425,1033,35,1077,1],[42,218,299,3,305,18,341,1,391,22,554,38,604,425,1032,32],[41,218,301,1,306,19,392,20,554,38,604,407,1018,10,1032,30],[43,44,88,171,306,26,394,18,554,39,603,406,1019,7,1031,28],[43,215,306,26,395,16,554,39,603,405,1019,4,1028,29],[40,1,43,41,85,11,102,155,306,26,346,1,403,8,555,39,606,400,1020,1,1025,28],[37,6,46,37,84,12,108,149,307,25,345,3,405,5,555,42,607,7,627,378,1024,19,1048,4],[39,5,48,32,84,12,117,140,307,25,344,4,555,41,608,1,625,378,1023,12,1038,1,1050,1],[54,24,84,5,120,136,306,26,343,6,555,40,613,391,1021,9],[53,26,84,1,122,134,305,28,342,8,555,15,572,23,610,357,985,1,994,12,1020,10],[54,2,59,22,124,137,304,31,341,10,556,13,573,21,610,355,993,6,1018,11],[60,1,62,1,65,1,68,11,126,135,306,30,339,13,524,7,556,11,574,17,610,354,1017,11],[67,11,130,132,308,45,523,7,561,5,574,17,612,350,1015,12],[67,8,78,5,138,124,309,45,522,7,530,5,571,1,575,15,607,1,612,348,1010,17],[66,6,75,9,138,125,309,45,522,13,569,3,575,15,604,5,612,347,1010,20],[63,8,76,5,139,129,310,45,521,13,565,7,576,14,604,353,1009,21],[61,10,76,2,141,132,310,46,521,13,564,7,576,13,603,352,1007,23],[59,7,143,133,310,45,522,11,564,9,577,12,603,351,1007,23],[58,7,143,134,309,48,523,9,564,9,577,11,603,349,1007,23],[54,11,144,138,308,51,523,11,564,6,572,12,603,348,1006,21],[51,11,144,139,307,53,523,1,525,10,564,5,573,10,603,346,1006,20],[48,6,146,148,305,57,517,3,523,12,565,4,575,3,603,345,1006,20],[47,4,148,146,300,67,516,6,525,11,565,5,576,1,592,4,599,347,1006,21],[45,1,148,145,301,68,515,9,529,10,565,8,577,1,589,362,967,1,1006,16],[140,5,148,145,302,67,513,10,530,9,566,15,584,367,956,4,966,2,1007,15],[140,5,150,143,302,68,510,12,531,9,561,3,565,397,967,2,1007,14],[140,4,152,142,303,69,511,11,526,14,558,405,966,3,1007,14],[142,2,152,142,303,70,511,11,526,15,554,416,1007,14],[143,1,152,143,304,69,512,9,525,21,553,417,1008,8],[143,2,154,141,304,69,511,10,526,19,553,417,1008,8],[145,2,156,140,303,70,511,9,527,18,552,418,1009,6],[156,142,303,68,510,5,524,20,552,418,1009,6],[156,143,302,67,372,2,525,19,549,414,965,5,1010,3],[157,207,369,5,527,18,547,415,965,6,1010,1],[154,1,157,206,367,5,525,17,544,418,966,5],[154,6,163,198,366,5,524,7,532,1,544,418,966,5],[155,8,164,196,366,6,522,4,529,1,544,418,966,6],[155,9,165,175,346,6,365,9,524,1,534,1,541,421,966,6],[159,7,168,171,349,4,365,8,376,1,534,428,966,7],[162,7,171,164,340,5,353,2,364,16,535,426,966,7],[163,6,171,163,338,10,363,16,380,1,526,5,535,426,965,4,973,1],[166,4,172,161,336,10,362,19,526,435,965,4],[165,6,172,160,334,11,363,19,526,434,966,2],[166,165,333,12,361,21,526,433,966,2],[166,164,332,13,362,15,378,5,531,427,966,3],[167,161,330,16,347,1,358,1,373,2,378,4,533,160,694,263,965,5],[167,182,357,2,372,2,377,5,534,117,655,37,700,256,965,6],[167,179,347,7,357,2,379,2,535,98,635,13,653,34,700,255,965,3,969,2],[168,179,349,4,356,3,536,96,635,10,654,32,700,255,966,2,970,1],[168,193,536,95,640,5,653,32,700,254,966,1],[168,191,536,41,581,49,637,13,652,31,700,252,965,1],[168,189,536,41,580,49,637,45,694,5,700,251,965,2],[168,172,344,7,535,43,581,1,584,44,640,6,651,30,694,256,965,4],[167,171,341,8,535,42,585,42,639,3,652,28,694,255,965,5,975,1],[167,169,341,7,535,31,569,9,585,41,656,25,693,255,965,7,974,2],[167,166,341,5,516,1,535,29,570,9,587,39,658,23,694,253,964,12],[167,162,341,3,514,47,570,11,588,37,659,23,694,251,960,17],[166,162,511,39,559,1,568,1,571,11,590,35,660,22,695,248,960,17],[166,162,512,37,567,2,571,12,592,32,663,19,698,237,938,3,959,14],[166,162,513,36,566,3,573,11,595,29,664,19,699,234,959,6,966,6],[167,161,329,1,513,36,565,4,575,10,596,28,640,6,665,19,698,3,702,231,959,5,967,4],[167,164,512,38,566,2,576,13,597,27,637,11,665,20,702,228,959,5,969,1],[167,164,513,35,566,2,577,11,598,27,635,16,664,22,703,227,959,6],[167,158,513,34,567,1,578,13,598,55,658,29,704,226,960,5],[167,158,513,30,564,5,582,11,597,26,627,61,705,225,960,5],[166,154,513,29,565,5,584,12,598,15,618,70,699,2,702,201,906,22,959,7],[166,152,513,28,565,5,584,6,593,3,598,10,609,5,619,69,699,202,905,21,959,7],[168,150,512,29,565,5,587,3,594,1,599,9,610,2,619,69,701,198,904,19,960,6],[168,149,511,29,565,5,587,5,600,9,618,70,700,198,904,5,914,9,960,6],[168,149,511,29,565,5,588,4,601,10,619,68,700,198,904,3,916,8,960,6],[168,148,511,30,566,1,587,5,602,7,620,66,702,191,903,1,915,10,959,6],[170,145,512,28,587,3,603,8,619,67,702,192,914,12,959,5],[171,143,513,26,577,12,603,10,618,68,702,193,914,13,958,5],[172,142,513,25,577,9,587,2,603,10,620,67,702,195,902,1,914,13,956,7],[172,141,513,25,568,1,577,9,603,8,612,1,621,66,702,195,901,7,919,9,955,8],[173,140,513,22,558,4,567,4,573,1,581,5,604,5,621,70,702,206,919,9,950,1,953,10],[173,140,513,4,520,14,549,25,583,3,605,4,622,70,702,206,918,11,949,13],[174,139,521,5,529,1,544,28,585,1,607,3,622,1,628,4,635,9,646,258,918,11,949,13],[174,139,522,4,541,31,629,3,637,6,647,255,919,10,948,14],[175,138,522,3,536,37,611,1,643,1,648,252,919,10,943,1,948,15],[176,137,522,4,529,1,535,38,611,7,638,5,647,252,919,10,937,25],[177,135,521,52,610,9,636,6,647,251,919,9,936,25],[178,133,520,53,614,1,637,6,647,251,919,6,935,22],[178,130,520,52,638,1,647,254,919,4,934,18],[182,125,519,52,647,254,932,7,941,3,945,6],[184,122,517,56,646,256,932,5,938,11],[186,117,516,57,646,256,931,4,937,7,947,1],[188,115,514,61,645,258,928,12,942,1],[188,113,513,69,602,3,644,259,929,7,937,3],[188,112,512,72,601,8,644,260,929,7],[188,110,511,75,600,12,644,261,931,4],[189,108,511,76,599,16,644,262,931,4],[189,7,197,99,510,78,599,21,630,6,643,263,930,4],[190,6,200,96,510,80,600,26,629,10,642,264,932,1],[191,5,200,96,510,85,600,306],[192,4,201,95,511,85,598,306],[192,4,201,72,277,1,282,15,511,394],[193,5,202,70,284,2,288,9,511,175,688,1,691,216],[193,6,202,54,262,1,266,6,284,1,290,8,510,175,691,215],[195,5,203,52,267,6,291,7,508,177,692,214],[196,5,203,51,292,6,507,178,692,214],[197,5,204,48,292,7,506,180,693,213],[197,5,205,46,292,7,502,184,693,213],[194,8,206,43,291,8,501,142,646,41,694,209],[195,8,208,40,291,8,500,142,646,42,697,206],[196,8,208,40,292,8,306,1,499,143,647,42,699,203],[198,7,210,38,293,7,303,5,499,143,647,44,700,8,710,191],[199,7,212,36,293,7,303,7,498,145,648,43,704,1,709,1,711,189],[201,5,212,37,294,6,307,2,496,147,649,42,693,1,708,2,711,189],[203,4,211,38,294,6,308,1,496,147,649,42,693,2,707,3,712,187],[203,4,212,37,296,3,495,149,650,41,692,3,706,3,715,183],[203,5,214,34,296,3,305,2,495,150,651,44,705,5,724,10,740,157,904,1],[203,5,215,33,305,2,495,151,651,44,704,6,740,157,903,3],[204,4,216,31,304,4,493,153,652,43,703,7,741,155,902,4],[207,3,218,29,305,3,493,154,652,59,742,153,901,5],[208,3,219,28,306,2,492,156,655,60,742,151,901,4],[209,3,220,27,492,155,656,61,745,147,900,5],[209,3,220,27,292,7,491,156,656,61,747,143,900,4],[209,2,221,26,288,13,491,157,657,61,748,140,900,4],[222,25,287,4,293,12,491,159,657,63,748,64,815,69,901,3],[60,2,222,25,286,4,294,13,490,161,657,63,747,64,815,65,882,1,901,2],[61,1,65,1,223,24,285,3,299,9,489,162,657,62,748,59,808,3,816,62,902,1],[65,2,224,24,274,5,302,7,488,164,657,61,749,52,816,49,869,7],[65,6,224,24,269,11,304,10,488,164,657,60,750,6,757,44,816,47,868,5],[69,4,223,26,268,12,305,11,489,162,658,58,751,3,758,44,817,44,868,4],[70,2,222,27,268,11,308,9,490,161,659,57,758,43,818,42,869,3],[72,2,223,27,268,10,307,11,491,161,660,54,758,42,818,41,869,4],[71,4,223,28,268,10,306,10,320,8,491,161,661,53,758,40,819,39,867,7],[72,4,224,27,268,10,319,12,490,162,662,52,758,38,820,37,865,8],[72,3,225,27,267,11,321,12,491,161,663,51,758,37,821,36,865,7],[72,1,228,25,263,15,322,12,491,162,663,51,758,36,821,37,865,7],[229,27,259,18,305,5,316,20,338,5,491,163,664,46,759,34,822,37,865,5,902,2,906,1],[229,48,304,7,318,9,328,2,333,1,338,6,491,164,664,46,759,33,822,38,868,1,902,6],[232,44,306,6,325,1,338,5,491,165,665,44,759,31,822,39,901,6],[234,42,325,1,491,165,666,40,759,29,823,38,901,6],[237,39,491,166,667,39,759,28,823,39,901,7],[240,35,490,167,667,34,704,1,760,27,823,40,901,7],[243,32,490,167,668,32,760,27,822,8,832,32,899,8],[245,30,281,1,490,168,668,29,760,26,822,6,832,33,899,8],[248,4,258,29,490,168,668,29,760,23,824,3,832,34,899,6],[250,1,259,30,489,171,668,29,761,20,833,33,899,6],[260,30,489,172,667,27,762,19,833,34,900,5],[262,29,487,176,668,21,762,19,833,34,900,5],[263,28,488,176,669,19,763,18,833,35,901,5,908,1],[264,27,488,177,669,18,763,18,834,34,902,8],[266,24,489,177,669,14,684,1,763,18,834,35,901,11],[270,20,489,178,669,14,763,18,834,35,900,4,907,5],[273,17,489,179,669,8,764,17,835,6,842,27,901,4,908,4],[276,14,489,187,764,17,835,6,842,27,902,3,911,2],[278,12,324,2,489,184,765,15,835,6,842,26,903,1,912,4],[279,11,324,3,330,1,490,180,692,2,765,15,835,6,847,21,903,1,913,4],[280,9,322,5,329,2,491,179,690,4,766,14,836,4,848,20,905,1,914,3],[281,9,321,5,329,5,491,179,685,9,767,13,836,4,848,19,898,1,906,4,912,6],[282,7,315,10,327,8,494,177,682,12,767,13,836,3,849,17,897,2,906,4,912,6],[282,8,314,22,350,8,495,176,676,18,767,13,835,4,850,14,897,3,905,11],[282,8,313,29,347,5,355,3,495,199,768,12,835,4,850,12,896,4,906,1,908,4,914,2],[282,8,313,39,354,4,496,197,768,11,835,3,854,7,896,2,908,4,914,1],[283,8,313,11,326,30,497,196,768,10,780,1,835,3,855,6,895,2,907,4,916,1],[284,1,286,7,301,4,311,13,326,32,498,194,769,8,780,2,835,3,855,5,894,3,908,2,916,2],[288,7,298,8,310,48,499,193,769,9,780,3,834,6,854,5,892,4,908,2,916,3],[289,19,310,48,500,192,769,6,779,4,834,6,855,2,892,2,910,1,914,5],[288,13,304,57,500,191,770,4,779,5,834,7,855,1,891,1,909,2,913,7],[291,9,304,58,500,191,771,3,779,6,835,6,906,14],[295,4,305,58,501,189,772,1,779,6,835,6,906,14],[296,4,305,60,502,188,779,7,838,4,905,5,912,8],[297,2,306,59,502,187,779,7,839,4,905,3,912,8],[307,59,504,185,779,6,839,6,890,2,906,1,911,9],[307,60,506,182,780,5,840,6,889,4,912,5,918,1],[308,60,374,1,507,180,780,4,840,8,888,5,912,7],[308,71,509,35,554,133,781,1,840,8,887,9,914,3],[307,75,510,29,555,131,825,3,840,9,886,12,916,1],[308,75,511,26,556,129,826,7,840,10,885,13],[308,76,512,11,530,5,556,129,826,8,841,10,883,13],[308,77,516,2,557,6,565,119,827,8,841,10,882,14],[307,80,557,4,566,118,828,8,842,9,882,12],[308,79,566,117,829,8,842,9,881,12],[308,79,569,113,830,8,843,8,880,13],[307,80,569,112,831,9,843,8,878,14],[306,82,569,111,832,9,844,7,874,19],[304,84,568,110,833,8,845,7,874,20],[304,85,568,109,834,11,846,6,868,1,873,22,923,1],[303,88,568,108,835,11,847,6,868,2,873,21,922,2],[303,88,567,107,836,12,849,4,867,28,915,1,922,4],[302,89,567,106,836,13,850,3,867,29,902,4,914,1,922,5],[299,91,568,104,836,13,866,31,901,14,922,5],[299,90,567,104,837,13,866,27,900,14,923,3],[299,89,567,103,837,15,866,27,899,2,911,1,923,1,925,1],[298,97,567,102,839,13,867,26,899,2,923,1],[298,97,396,1,567,101,840,11,867,26,898,3,910,1,924,1,937,1],[298,103,566,101,840,11,868,25,898,4,904,6,924,2,931,11],[297,106,566,100,841,13,868,23,897,5,903,5,909,1,932,11],[297,109,567,99,841,13,870,20,897,11,932,11],[297,109,567,98,842,12,870,20,897,8,936,7,952,3],[297,110,568,95,842,12,870,20,897,9,936,8,948,10],[298,109,409,1,569,93,843,14,870,20,897,9,939,5,948,16,992,1],[298,1,300,121,570,91,844,14,870,20,896,5,902,5,924,5,935,9,947,19,991,4],[299,123,571,90,845,14,873,1,876,14,897,4,902,6,917,5,924,8,938,7,947,22,994,3],[299,125,572,88,846,13,876,1,881,8,897,4,902,5,918,4,923,9,938,33,995,3],[298,127,573,87,847,11,884,3,888,1,898,4,903,5,920,1,932,1,938,3,942,32,997,3],[296,130,574,85,847,11,884,1,888,1,898,4,904,4,938,3,943,32,994,6],[296,132,574,85,848,10,898,4,904,5,945,31,994,3,998,2],[295,134,575,83,850,8,898,4,905,1,907,3,949,29,994,3,998,1],[296,138,575,83,851,7,898,4,906,4,951,27,989,2,993,3,1003,1],[296,139,576,81,853,5,898,4,907,3,943,1,953,25,985,11,1004,2],[297,138,576,81,854,8,899,1,942,3,954,26,984,10,1004,2],[296,139,576,81,857,6,942,3,955,28,986,7,1005,2],[298,138,577,80,857,9,872,1,942,2,955,29,1005,5],[299,137,578,81,856,22,942,1,956,25,1006,2,1009,2],[300,136,578,81,859,19,956,25,1010,2,1015,1],[301,135,578,80,859,20,954,28,1012,1,1014,3],[301,135,578,80,864,1,868,16,953,19,976,7,1015,3],[302,133,579,79,871,15,893,1,896,1,902,1,908,1,920,1,953,17,978,7,1017,2,1021,2],[302,133,579,79,877,11,891,6,899,10,915,8,952,5,961,9,979,7,1019,1,1022,1],[303,132,578,80,883,1,891,7,899,5,914,7,962,9,979,7,1022,2],[303,131,578,81,890,2,911,7,963,5,980,8,1019,1,1023,1],[304,130,579,80,896,6,911,5,981,7,1018,8],[304,129,579,81,898,5,910,5,982,9,1019,4,1024,1],[305,127,580,81,900,3,910,4,983,10,1023,1],[305,126,580,81,910,1,989,4,1024,3],[306,124,581,81,967,1,1025,3],[306,123,581,81,935,3,966,3],[307,121,581,81,937,3,966,3],[307,121,580,82,937,4,944,1,947,1,949,1,965,5],[308,119,580,82,687,1,933,17,965,5],[309,117,579,83,686,3,931,20,965,5],[310,116,579,83,686,4,931,20,964,7],[310,115,578,84,686,4,930,19,964,7],[311,113,577,85,683,1,685,6,929,19,964,7],[310,114,577,85,684,7,919,3,929,20,964,7],[311,113,576,86,684,7,917,7,928,20,964,7,973,1],[311,113,576,86,683,8,917,8,928,19,964,11,1039,1],[313,111,576,87,682,9,915,32,965,12,1039,3],[314,110,576,86,680,12,914,34,965,11,1039,3],[315,109,575,87,679,13,913,36,965,11,1039,3],[317,107,575,86,676,16,913,39,964,12,1040,2],[0,1,318,106,575,86,673,18,911,42,964,13,1041,2],[0,1079],[321,102,574,85,672,18,908,2,911,45,963,15,1076,3],[323,100,575,81,672,17,906,52,963,15,1076,1],[325,98,575,78,671,18,906,52,962,17,1073,4],[325,98,575,77,672,17,906,73,1071,5],[327,95,575,75,672,17,906,73,1072,4],[328,94,576,73,672,16,905,74],[328,93,576,72,672,16,904,76],[329,92,577,70,673,15,904,77],[329,92,578,68,673,14,903,80],[329,91,578,67,673,14,897,88],[329,90,579,66,673,13,896,90,1032,2],[329,90,579,66,672,14,891,1,894,93,1032,4],[329,89,580,65,671,15,890,97,1033,4],[329,89,580,66,671,14,887,101,1034,4],[329,89,581,65,670,15,886,102,1035,4],[329,89,581,66,670,15,882,107,1036,4],[329,87,582,65,669,15,882,107,990,1,1038,4],[329,86,583,64,670,14,881,112,1040,1],[328,87,583,64,670,14,881,112],[328,81,583,64,671,12,881,112],[328,79,583,64,671,12,881,112],[328,76,583,64,671,12,880,114],[328,73,583,64,671,12,880,115],[328,71,583,63,671,11,880,117],[327,71,584,59,672,10,880,118],[327,70,584,57,673,6,881,118],[327,69,584,56,674,3,880,1,882,117],[327,68,584,54,880,120],[327,68,584,55,880,120],[327,68,584,55,880,120],[327,68,585,54,881,119],[327,68,585,53,881,119],[327,68,586,52,882,118],[327,68,586,52,882,119],[326,69,588,50,882,119],[326,68,589,48,883,118],[325,69,590,47,883,118],[325,67,590,45,884,117],[325,66,591,43,885,116],[325,65,591,42,885,116],[325,65,591,41,884,116],[325,64,592,40,885,115],[324,64,592,39,886,114],[324,63,593,38,886,113],[324,63,594,36,887,112],[325,61,594,34,887,38,936,63],[325,59,594,33,887,35,938,60],[325,58,593,33,887,30,942,56],[325,58,594,31,887,29,942,55],[325,57,594,29,887,26,943,53],[324,57,594,26,885,28,944,8,953,42],[324,56,594,24,885,26,945,6,953,42],[324,55,595,10,885,14,906,1,945,5,952,42],[323,42,366,13,596,7,886,12,945,4,952,42,1057,3],[323,44,371,5,598,3,888,8,947,1,952,2,955,38,1058,2],[322,47,889,6,950,4,955,38,1059,4],[322,46,954,38,1060,3],[322,46,957,34,1060,4],[321,48,958,33,1061,3],[321,49,959,32,1062,3,1066,1],[320,50,959,31,1062,6],[319,50,959,31,1063,5],[319,49,959,31,1064,4,1074,1],[319,49,960,29,1064,12],[319,48,961,13,975,8,1064,11],[319,46,966,6,974,7,1064,11],[320,43,970,1,977,3,1063,11],[320,33,978,1,1061,13],[319,35,1061,10],[318,36,1064,8],[318,36,1065,6],[318,36,1058,1,1065,5],[318,36,974,3,980,5,1056,4,1061,1,1064,5],[317,28,348,4,974,11,1056,6,1063,6],[317,28,974,11,1055,8,1065,2],[317,29,975,11,1054,9,1065,1],[317,29,348,1,975,11,1054,8],[317,3,321,29,976,9,1053,8],[317,2,321,26,976,8,1052,8],[317,2,321,25,977,5,983,1,1051,8],[318,1,321,24,978,3,1049,10],[320,25,1046,14],[316,1,320,25,1044,11],[316,29,1043,11],[316,28,1042,12],[315,29,1041,12],[315,24,1040,13],[315,23,1039,13],[314,24,1040,11],[313,26,1045,5],[317,23],[316,28],[315,29],[314,29],[314,29],[313,28,746,1],[313,26,746,3],[313,25,746,6],[313,25,746,5],[313,24,746,5],[313,21],[313,20],[314,19],[315,18,360,1,364,1],[314,20,358,9],[315,19,356,10],[315,20,357,1,361,1],[317,19],[316,1,318,10,329,6],[317,2,320,8,329,7],[319,2,322,5,328,8],[320,3,325,12],[322,17],[323,18],[325,20],[326,13,340,4],[332,4],[],[],[],[],[],[],[],[],[],[],[],[],[],[],[],[],[],[],[],[],[],[],[366,1],[364,5],[360,8],[355,10],[350,7,362,1],[349,5],[347,6,945,1],[346,7,848,1,945,3],[343,10,700,10,846,7,880,1,945,3],[341,13,695,17,803,1,844,11,875,9,941,7],[339,13,692,20,803,3,842,15,873,12,890,1,906,7,918,6,929,20],[338,10,692,20,802,5,841,52,904,73],[336,10,686,31,788,38,830,149],[337,7,679,1,685,35,732,3,784,195],[337,7,677,48,729,18,782,198],[337,7,672,76,777,207],[337,8,641,4,665,84,776,215,1002,1],[329,1,336,13,639,6,662,88,775,231],[326,5,334,17,639,13,660,90,774,234],[324,8,334,18,635,19,659,90,769,249],[324,8,334,19,563,1,580,1,591,7,630,119,761,259],[324,9,334,19,561,8,577,8,587,18,624,120,761,262],[324,10,335,19,555,16,575,31,610,134,760,265],[324,11,336,19,519,1,549,199,759,287],[318,17,337,19,509,4,517,6,530,9,542,205,755,294],[314,21,338,18,506,9,517,229,755,297],[233,11,249,1,315,20,338,18,506,238,754,300],[234,17,315,19,338,18,505,549],[228,1,237,15,272,1,317,1,322,5,337,20,503,549],[229,14,271,3,336,21,496,555],[160,1,172,1,229,17,258,5,269,13,299,1,325,33,493,557],[158,6,172,12,230,63,297,13,318,40,491,557],[162,6,174,9,198,1,230,128,490,554],[134,1,143,1,155,1,175,5,183,18,232,124,493,550],[130,72,206,1,237,118,492,547],[123,91,225,5,239,110,490,547],[105,1,115,232,487,548],[101,242,483,550],[100,239,476,556],[101,234,463,568],[97,232,457,574],[64,3,93,221,323,1,453,578],[64,15,89,225,450,581],[65,253,443,590],[65,255,400,1,438,595],[50,1,65,251,394,11,434,606],[48,9,68,239,392,17,432,608],[50,10,72,235,390,19,432,609],[52,10,74,232,388,22,432,599],[56,7,91,219,358,1,387,23,433,6,450,574],[99,212,356,4,384,26,452,571],[100,214,341,7,355,7,378,33,453,570],[100,221,342,19,377,29,449,572],[98,228,346,14,381,14,436,584],[69,15,93,243,359,1,388,1,431,593],[74,269,413,611],[76,275,390,16,412,613],[81,275,379,649],[82,279,373,659],[80,284,368,668],[79,961],[79,968],[30,1,79,970],[2,1,10,3,20,15,89,969,1067,1],[1,38,99,976],[0,1,47,64],[54,57],[65,1,94,1],[],[],[],[],[],[],[],[],[],[],[],[],[]];
var MW=1080,MH=540,lm=new Uint8Array(MW*MH);
LM.forEach(function(row,y){for(var k=0;k<row.length;k+=2)lm.fill(1,y*MW+row[k],y*MW+row[k]+row[k+1])});
function isLand(lat,lon){var x=Math.min(MW-1,Math.max(0,Math.floor((lon+180)/360*MW))),y=Math.min(MH-1,Math.max(0,Math.floor((90-lat)/180*MH)));return lm[y*MW+x]}
var tc=document.createElement('canvas');tc.width=2048;tc.height=1024;var x2=tc.getContext('2d');
var lc=document.createElement('canvas');lc.width=MW;lc.height=MH;var lx=lc.getContext('2d'),im=lx.createImageData(MW,MH);
var gtex=new THREE.CanvasTexture(tc);gtex.anisotropy=4;
function paintGlobe(dk){var lcol=dk?[28,58,110]:[252,253,255];
 x2.shadowBlur=0;x2.fillStyle=dk?'#060f28':'#a8ccff';x2.fillRect(0,0,2048,1024);
 for(var q=0;q<MW*MH;q++)if(lm[q]){im.data[q*4]=lcol[0];im.data[q*4+1]=lcol[1];im.data[q*4+2]=lcol[2];im.data[q*4+3]=255}
 lx.putImageData(im,0,0);
 x2.imageSmoothingEnabled=true;x2.shadowColor=dk?'rgba(0,229,255,.95)':'rgba(29,78,216,.55)';x2.shadowBlur=5;x2.drawImage(lc,0,0,2048,1024);x2.shadowBlur=0;
 x2.strokeStyle=dk?'rgba(0,229,255,.15)':'rgba(29,78,216,.18)';x2.lineWidth=1;
 for(var d=-75;d<=75;d+=15){var yy=(90-d)/180*1024;x2.beginPath();x2.moveTo(0,yy);x2.lineTo(2048,yy);x2.stroke()}
 for(var d=-180;d<=180;d+=15){var xx=(d+180)/360*2048;x2.beginPath();x2.moveTo(xx,0);x2.lineTo(xx,1024);x2.stroke()}
 gtex.needsUpdate=true}
var globeMat=new THREE.MeshBasicMaterial({map:gtex}),globeMesh=new THREE.Mesh(new THREE.SphereGeometry(.99,96,64),globeMat);
G.add(globeMesh);
var satCanvas=document.createElement('canvas');satCanvas.width=2048;satCanvas.height=1024;
var satTex=new THREE.CanvasTexture(satCanvas);satTex.anisotropy=4;
var satLoaded=0,satLoading=false,satGroup=new THREE.Group(),satLoader=new THREE.TextureLoader(),satCache={},satKeys=[],satLast='',satAt=0;
satLoader.setCrossOrigin('anonymous');satGroup.visible=false;G.add(satGroup);
function satGetTex(z,x,y){
 var k=z+'/'+y+'/'+x;if(satCache[k])return satCache[k];
 var tx=satLoader.load('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/'+k);
 tx.minFilter=THREE.LinearFilter;satCache[k]=tx;satKeys.push(k);
 if(satKeys.length>140){var old=satKeys.shift();if(satCache[old]){satCache[old].dispose();delete satCache[old]}}
 return tx;
}
function satClear(){while(satGroup.children.length){var m=satGroup.children.pop();m.geometry.dispose();m.material.dispose()}}
function satTileUpdate(){
 if(!lay.satmap||mode!=='app')return;
 var nw=performance.now();if(nw-satAt<180)return;
 var z=Math.max(3,Math.min(15,Math.round(3.6-Math.log2(Math.max(.0015,zc-1)))));
 var v=pick(W/2,H/2);if(!v)return;
 var g=geo(v),lat=Math.max(-85,Math.min(85,g[0])),lon=g[1],n=1<<z;
 var tx0=Math.floor((lon+180)/360*n),lr=lat*Math.PI/180,ty0=Math.floor((1-Math.log(Math.tan(lr)+1/Math.cos(lr))/Math.PI)/2*n);
 var sig=z+':'+tx0+':'+ty0;if(sig===satLast)return;satLast=sig;satAt=nw;
 satClear();
 for(var dy=-2;dy<=2;dy++){
  var ty=ty0+dy;if(ty<0||ty>=n)continue;
  var latN=Math.atan(Math.sinh(Math.PI*(1-2*ty/n)))*180/Math.PI;
  var latS=Math.atan(Math.sinh(Math.PI*(1-2*(ty+1)/n)))*180/Math.PI;
  var th0=(90-latN)*Math.PI/180,thLen=(latN-latS)*Math.PI/180;
  for(var dx=-2;dx<=2;dx++){
   var tx=((tx0+dx)%n+n)%n;
   var phi0=tx/n*Math.PI*2,phiLen=Math.PI*2/n;
   var sg=new THREE.SphereGeometry(.9906,8,8,phi0,phiLen,th0,thLen);
   var sm=new THREE.MeshBasicMaterial({map:satGetTex(z,tx,ty)});
   satGroup.add(new THREE.Mesh(sg,sm));
  }
 }
}
function loadSatImagery(){
 satGroup.visible=true;if(typeof landPts!=='undefined')landPts.visible=false;
 if(satLoaded){globeMat.map=satTex;globeMat.needsUpdate=true;satLast='';satTileUpdate();return}
 if(satLoading)return;satLoading=true;
 var ctx=satCanvas.getContext('2d'),z=2,n=4,done=0,ok=0;
 ctx.fillStyle='#0a1e3f';ctx.fillRect(0,0,2048,1024);
 for(var ty=0;ty<n;ty++)for(var tx=0;tx<n;tx++)(function(x0,y0){
  var im=new Image();im.crossOrigin='anonymous';
  im.onload=function(){
   var w=2048/n,dx=x0*w;
   for(var py=0;py<1024;py++){
    var lat=(90-py/1024*180)*Math.PI/180;
    var my=(1-Math.log(Math.tan(lat)+1/Math.cos(lat))/Math.PI)/2*n;
    if(my>=y0&&my<y0+1){ctx.drawImage(im,0,(my-y0)*256,256,1,dx,py,w,1)}
   }
   ok++;if(++done===n*n&&ok>0){satLoaded=1;satLoading=false;satTex.needsUpdate=true;if(lay.satmap){globeMat.map=satTex;globeMat.needsUpdate=true;satLast='';satTileUpdate()}}
  };
  im.onerror=function(){if(++done===n*n){satLoading=false;if(!ok)say('Satellite imagery could not be loaded (offline or blocked).')}};
  im.src='https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/'+z+'/'+y0+'/'+x0;
 })(tx,ty);
}
var gp=[],N0=24000,ga=Math.PI*(3-Math.sqrt(5));
for(var i=0;i<N0;i++){var y=1-2*(i+.5)/N0,r=Math.sqrt(1-y*y),th=ga*i,px=Math.cos(th)*r,pz=Math.sin(th)*r,lo=Math.atan2(pz,-px)*180/Math.PI-180;if(lo<-180)lo+=360;if(isLand(Math.asin(y)*180/Math.PI,lo))gp.push(px*1.002,y*1.002,pz*1.002)}
var gg=new THREE.BufferGeometry();gg.setAttribute('position',new THREE.Float32BufferAttribute(gp,3));
var landM=PM(0x2a3f6b,.008,.5),landPts=new THREE.Points(gg,landM);G.add(landPts);
var glow=new THREE.Mesh(new THREE.SphereGeometry(1.1,48,48),new THREE.ShaderMaterial({transparent:true,side:THREE.BackSide,depthWrite:false,uniforms:{k:{value:1}},
 vertexShader:'varying vec3 n;void main(){n=normalize(normalMatrix*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:'uniform float k;varying vec3 n;void main(){float i=pow(max(.0,.78-dot(n,vec3(0,0,1))),3.);vec3 c=mix(vec3(.32,.85,1.),vec3(.88,.96,1.),smoothstep(-.4,.7,n.y*.8+n.x*.5));gl_FragColor=vec4(c,min(1.,i*.34*k));}'}));sc.add(glow);
// flights
var C=[[51.5,-.1],[40.7,-74],[35.7,139.7],[-33.9,151.2],[25.2,55.3],[19.1,72.9],[12.97,77.6],[1.35,103.8],[-23.5,-46.6],[37.8,-122.4],[48.9,2.3],[-26.2,28],[55.7,37.6],[31.2,121.5],[30,31.2],[19.4,-99.1]];
var pairs=[[0,1],[1,2],[4,5],[5,3],[6,0],[7,3],[8,10],[9,2],[10,4],[11,4],[12,13],[14,6],[15,1],[13,7],[9,15],[0,11],[6,7],[2,3]];
var fl=new THREE.Group();G.add(fl);var arcs=[],fm=new THREE.LineBasicMaterial({color:0x1f5eff,transparent:true,opacity:.5,depthWrite:false});
pairs.forEach(function(p){var a=ll(C[p[0]][0],C[p[0]][1],1).normalize(),b=ll(C[p[1]][0],C[p[1]][1],1).normalize(),pts=[],ang=a.angleTo(b);
 for(var i=0;i<=60;i++){var t=i/60,v=a.clone().lerp(b,t).normalize().multiplyScalar(1.004+Math.sin(Math.PI*t)*ang*.16);pts.push(v)}
 arcs.push(pts);fl.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts),fm))});
var pl=new THREE.BufferGeometry();pl.setAttribute('position',new THREE.BufferAttribute(new Float32Array(arcs.length*3*2),3));
var plane=new THREE.Points(pl,PM(0x0e1420,.04,1));fl.add(plane);
var city=[];C.forEach(function(c){var v=ll(c[0],c[1],1.006);city.push(v.x,v.y,v.z)});
var cg=new THREE.BufferGeometry();cg.setAttribute('position',new THREE.Float32BufferAttribute(city,3));var cityPts=new THREE.Points(cg,PM(0x6366f1,.055,1));fl.add(cityPts);
// satellites
var so=new THREE.Group();G.add(so);var rings=[];
[[1.4,.5,.2,3],[1.65,-.8,.9,4],[1.9,1.1,-.4,5]].forEach(function(o,k){
 var pts=[];for(var i=0;i<=128;i++){var a=i/128*Math.PI*2;pts.push(new THREE.Vector3(Math.cos(a)*o[0],0,Math.sin(a)*o[0]))}
 var gr=new THREE.Group();gr.rotation.set(o[1],0,o[2]);so.add(gr);
 gr.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts),new THREE.LineBasicMaterial({color:0x0e1420,transparent:true,opacity:.22,depthWrite:false})));
 var d=new THREE.BufferGeometry();d.setAttribute('position',new THREE.BufferAttribute(new Float32Array(o[3]*3),3));
 var ps=new THREE.Points(d,PM(0xe07b1a,.06,1));gr.add(ps);rings.push({r:o[0],n:o[3],g:d,s:(k%2?-1:1)*(.25+k*.08)})});
// cameras
var cp=[];for(var i=0,tr=0;i<70&&tr<4000;tr++){var c=C[i%C.length],la=c[0]+(Math.random()-.5)*14,lo2=c[1]+(Math.random()-.5)*18;if(!isLand(la,lo2))continue;var v=ll(la,lo2,1.008);cp.push(v.x,v.y,v.z);i++}
var cgm=new THREE.BufferGeometry();cgm.setAttribute('position',new THREE.Float32BufferAttribute(cp,3));
var camM=PM(0x10b981,.055,1),cams=new THREE.Points(cgm,camM);G.add(cams);
// stars
var st=[];for(var i=0;i<700;i++){var v=new THREE.Vector3(Math.random()-.5,Math.random()-.5,Math.random()-.5).normalize().multiplyScalar(18+Math.random()*10);st.push(v.x,v.y,v.z)}
var sg=new THREE.BufferGeometry();sg.setAttribute('position',new THREE.Float32BufferAttribute(st,3));var stM=PM(0xffffff,.07,0);sc.add(new THREE.Points(sg,stM));
// ----- astronaut (own scene so it always renders in front) -----
R.autoClear=false;
var sc2=new THREE.Scene(),cam2=new THREE.PerspectiveCamera(40,1,.1,50);
sc2.add(new THREE.AmbientLight(0xffffff,.22));var dl=new THREE.DirectionalLight(0xffffff,1.0);dl.position.set(2,3,4);sc2.add(dl);var bl=new THREE.DirectionalLight(0x8fb4ff,.95);bl.position.set(-3,1,-3);sc2.add(new THREE.HemisphereLight(0xbcd0ff,0x1a2238,.55));sc2.add(bl);
var ast=new THREE.Group();sc2.add(ast);
function MT(c,r,m){return new THREE.MeshStandardMaterial({color:c,roughness:r==null?.55:r,metalness:m||0})}
try{
var suit=MT(0xdde4f1,.6),dk=MT(0x151d30,.45,.2),org=MT(0xff6a1a,.45,.1),gr=MT(0x9aa6ba,.4,.3),steel=MT(0xc0c9d8,.3,.5);
var mcv=document.createElement('canvas');mcv.width=mcv.height=128;var mg2=mcv.getContext('2d'),gg2=mg2.createRadialGradient(46,40,4,64,64,64);gg2.addColorStop(0,'#fff6d0');gg2.addColorStop(.25,'#f0c15a');gg2.addColorStop(.6,'#b5811f');gg2.addColorStop(1,'#3b2806');mg2.fillStyle=gg2;mg2.fillRect(0,0,128,128);
mg2.fillStyle='rgba(190,220,255,.4)';mg2.fillRect(0,22,128,16);mg2.fillStyle='rgba(10,12,20,.55)';mg2.fillRect(0,72,128,10);
var gold=new THREE.MeshMatcapMaterial({matcap:new THREE.CanvasTexture(mcv)});
var glw=new THREE.MeshBasicMaterial({color:0x7fd0ff}),lamp=new THREE.MeshBasicMaterial({color:0xfff6d8}),fmat=new THREE.MeshBasicMaterial({color:0x9fdcff,transparent:true,opacity:.85});
function part(g,m,x,y,z,par,fn){var o=new THREE.Mesh(g,m);o.position.set(x,y,z);if(fn)fn(o);(par||ast).add(o);return o}
function rx(o){o.rotation.x=Math.PI/2}
function rz(o){o.rotation.z=Math.PI/2}
var exN='normal',exT=0,talk=false;function setEx(e,d){exN=e;exT=d}
function cvs(w,h){var c=document.createElement('canvas');c.width=w;c.height=h;return c}
// visor HUD overlay
var hc=cvs(256,180),hg=hc.getContext('2d');hg.strokeStyle=hg.fillStyle='#8fe3ff';hg.lineWidth=3;
[[10,10,1,1],[246,10,-1,1],[10,170,1,-1],[246,170,-1,-1]].forEach(function(c){hg.beginPath();hg.moveTo(c[0],c[1]+c[3]*26);hg.lineTo(c[0],c[1]);hg.lineTo(c[0]+c[2]*26,c[1]);hg.stroke()});
hg.globalAlpha=.3;hg.lineWidth=1;for(var yy2=34;yy2<160;yy2+=14){hg.beginPath();hg.moveTo(24,yy2);hg.lineTo(232,yy2);hg.stroke()}
hg.globalAlpha=.9;hg.font='600 15px ui-monospace,monospace';hg.fillText('ORI-1',24,36);hg.fillText('LINK',190,36);hg.lineWidth=2;hg.beginPath();hg.arc(128,96,22,0,7);hg.stroke();
hg.beginPath();hg.moveTo(128,66);hg.lineTo(128,76);hg.moveTo(128,116);hg.lineTo(128,126);hg.moveTo(98,96);hg.lineTo(108,96);hg.moveTo(148,96);hg.lineTo(158,96);hg.stroke();
var hudMat=new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(hc),transparent:true,opacity:.3,depthWrite:false,blending:THREE.AdditiveBlending});
// live chest display + patch
var cc=cvs(128,64),cg=cc.getContext('2d'),ctex=new THREE.CanvasTexture(cc);
function chest(){cg.fillStyle='#06101c';cg.fillRect(0,0,128,64);cg.font='700 13px ui-monospace,monospace';cg.fillStyle='#69f0ae';cg.fillText('O2  '+(97+Math.round(Math.random()))+'%',8,18);cg.fillStyle='#8fe3ff';cg.fillText(talk?'LINK  TX':'LINK  OK',8,36);cg.fillStyle='#ffb347';cg.fillText('ALT '+(408+Math.round(Math.random()*3))+' km',8,54);ctex.needsUpdate=true}
chest();setInterval(chest,700);
var pc=cvs(64,64),pg2=pc.getContext('2d');pg2.fillStyle='#ff6a1a';pg2.beginPath();pg2.arc(32,32,30,0,7);pg2.fill();pg2.fillStyle='#fff';pg2.font='800 34px sans-serif';pg2.textAlign='center';pg2.textBaseline='middle';pg2.fillText('M',32,35);
// helmet
var head=new THREE.Group();head.position.set(0,.64,0);ast.add(head);
part(new THREE.SphereGeometry(.31,48,36),suit,0,0,0,head);
part(new THREE.SphereGeometry(.265,48,32),gold,0,.02,.14,head,function(o){o.scale.set(1,.86,.7)});
var hud=new THREE.Mesh(new THREE.PlaneGeometry(.34,.24),hudMat);hud.position.set(0,.02,.338);hud.renderOrder=2;head.add(hud);
var scan=new THREE.Mesh(new THREE.PlaneGeometry(.3,.008),new THREE.MeshBasicMaterial({color:0x9fe8ff,transparent:true,opacity:.5,depthWrite:false,blending:THREE.AdditiveBlending}));scan.position.set(0,.02,.34);scan.renderOrder=3;head.add(scan);
part(new THREE.BoxGeometry(.16,.03,.05),lamp,0,.29,.1,head);
[-1,1].forEach(function(d){part(new THREE.CylinderGeometry(.035,.035,.05,12),lamp,d*.3,.12,.08,head,rz);part(new THREE.CylinderGeometry(.07,.07,.07,16),gr,d*.31,-.02,0,head,rz)});
part(new THREE.CylinderGeometry(.008,.008,.22,8),steel,-.16,.4,-.1,head,function(o){o.rotation.z=.15});
var ant=part(new THREE.SphereGeometry(.025,12,12),glw,-.18,.51,-.1,head);
part(new THREE.TorusGeometry(.22,.05,14,36),steel,0,-.3,0,head,rx);
// torso
part(new THREE.CylinderGeometry(.27,.24,.62,32),suit,0,0,0);
part(new THREE.CylinderGeometry(.245,.25,.2,32),suit,0,-.4,0);
part(new THREE.TorusGeometry(.255,.045,14,36),steel,0,-.29,0,0,rx);
part(new THREE.TorusGeometry(.268,.012,8,40),org,0,.2,0,0,rx);
part(new THREE.BoxGeometry(.3,.2,.08),gr,0,.08,.27);
var scr=new THREE.Mesh(new THREE.PlaneGeometry(.22,.1),new THREE.MeshBasicMaterial({map:ctex}));scr.position.set(0,.11,.312);ast.add(scr);
[[-.09,0xff4455],[0,0x44e08a],[.09,0x4aa8ff]].forEach(function(b){part(new THREE.CylinderGeometry(.016,.016,.02,12),new THREE.MeshBasicMaterial({color:b[1]}),b[0],.03,.315,0,rx)});
var pat=new THREE.Mesh(new THREE.CircleGeometry(.055,24),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(pc)}));pat.position.set(-.16,.22,.272);ast.add(pat);
// life-support pack, tanks, thrusters, hoses
part(new THREE.BoxGeometry(.52,.62,.2),gr,0,.05,-.3);
[-.2,.2].forEach(function(x){part(new THREE.CylinderGeometry(.075,.075,.52,18),steel,x,.05,-.44)});
part(new THREE.BoxGeometry(.3,.12,.04),dk,0,.15,-.41);
var flames=[];[-.12,.12].forEach(function(x){part(new THREE.CylinderGeometry(.06,.09,.1,12),dk,x,-.3,-.3);flames.push(part(new THREE.ConeGeometry(.06,.26,12).rotateX(Math.PI).translate(0,-.13,0),fmat,x,-.35,-.3))});
[-1,1].forEach(function(d){var cv=new THREE.CatmullRomCurve3([new THREE.Vector3(d*.1,.12,.3),new THREE.Vector3(d*.3,.02,.2),new THREE.Vector3(d*.36,-.05,0),new THREE.Vector3(d*.25,-.02,-.22)]);ast.add(new THREE.Mesh(new THREE.TubeGeometry(cv,24,.02,8),dk))});
// arms and legs
function arm(x){var g=new THREE.Group();g.position.set(x,.22,0);ast.add(g);
 part(new THREE.SphereGeometry(.125,24,18),suit,0,0,0,g);
 part(new THREE.CylinderGeometry(.085,.08,.3,20),suit,0,-.17,0,g);
 part(new THREE.TorusGeometry(.085,.022,10,24),org,0,-.1,0,g,rx);
 part(new THREE.SphereGeometry(.088,18,14),gr,0,-.33,0,g);
 part(new THREE.CylinderGeometry(.075,.068,.28,20),suit,0,-.47,0,g);
 part(new THREE.TorusGeometry(.072,.03,10,24),steel,0,-.62,0,g,rx);
 part(new THREE.SphereGeometry(.09,20,16),gr,0,-.72,0,g,function(o){o.scale.set(1,1.15,.85)});
 part(new THREE.SphereGeometry(.035,10,10),gr,x>0?-.08:.08,-.7,.04,g);return g}
var armL=arm(-.32),armR=arm(.32);[armL,armR].forEach(function(a){a.scale.set(1.12,1,1.12)});
function leg(x){var g=new THREE.Group();g.position.set(x,-.5,0);ast.add(g);
 part(new THREE.SphereGeometry(.115,20,16),suit,0,0,0,g);
 part(new THREE.CylinderGeometry(.105,.09,.36,20),suit,0,-.19,0,g);
 part(new THREE.SphereGeometry(.095,18,14),gr,0,-.38,0,g);
 part(new THREE.SphereGeometry(.09,16,12),gr,0,-.38,.06,g,function(o){o.scale.set(1,1,.6)});
 part(new THREE.CylinderGeometry(.088,.078,.34,20),suit,0,-.55,0,g);
 part(new THREE.TorusGeometry(.082,.022,10,24),org,0,-.42,0,g,rx);
 part(new THREE.TorusGeometry(.08,.025,10,24),steel,0,-.71,0,g,rx);
 part(new THREE.SphereGeometry(.115,18,14),gr,0,-.76,.04,g,function(o){o.scale.set(1,.7,1.5)});
 part(new THREE.BoxGeometry(.19,.04,.3),dk,0,-.83,.05,g);return g}
var legL=leg(-.12),legR=leg(.12);[legL,legR].forEach(function(a){a.scale.set(1.15,.9,1.15)});
// tether to the planet
var tgeo=new THREE.BufferGeometry();tgeo.setAttribute('position',new THREE.BufferAttribute(new Float32Array(90),3));
var teth=new THREE.Line(tgeo,new THREE.LineBasicMaterial({color:0xaab6cc,transparent:true,opacity:.65}));teth.frustumCulled=false;sc2.add(teth);
}catch(e){rep(e)}
var AK=[[.7,-.02,.46,-.45],[.7,-.3,.34,-.3],[-.62,-.12,.36,.5],[.7,-.2,.34,-.4],[.76,.55,.22,-.2],[.8,-.15,.44,-.3],[.8,-.15,.44,-.3]],AKA=[.66,-.55,.3,-.4],ap=AK[0].slice(),pSP=0;
// ----- app state -----
var arr=0,fvx=0,fvy=0,fx=0,fy=0,lastEv=0,flee=0,hy=0,hx=0,dtG=.016,spinT=0,pingT=0,pointT=0,pv=new THREE.Vector3(),wasNear=false,heartCd=0,mode='story',lay={f:1,s:1,c:1,t:1,a:1,satmap:1},appZ=3.6,zc=5.4,Q=new THREE.Quaternion(),savedY=0,drag=null,LV_DATA={},kpLive=2;
var names=['London','New York','Tokyo','Sydney','Dubai','Mumbai','Bengaluru','Singapore','São Paulo','San Francisco','Paris','Johannesburg','Moscow','Shanghai','Cairo','Mexico City'];
var mk=new THREE.Group();mk.visible=false;G.add(mk);
var mg=new THREE.BufferGeometry();mg.setAttribute('position',new THREE.Float32BufferAttribute([0,0,0],3));
var mc=PM(0x1f5eff,.05,1),mh=PM(0x1f5eff,.18,.3);mk.add(new THREE.Points(mg,mc),new THREE.Points(mg,mh));
var pmat=PM(0xffb347,.05,0),ping=new THREE.Points(mg,pmat);G.add(ping);
var EV=[['quake','M4.8 quake · Japan Trench',[38,142]],['fire','Wildfire · California',[37,-120]],['plane','Aircraft cluster · Dubai',[25.2,55.3]],['sat','ISS pass · Bengaluru',[12.97,77.6]],['cam','Camera online · London',[51.5,-.1]],['quake','M5.1 quake · Chile',[-33,-71]],['storm','Storm cell · Bay of Bengal',[15,88]]],ec={quake:'#ff7a1a',fire:'#e5484d',plane:'#1f5eff',sat:'#c08a00',cam:'#0aa879',storm:'#7a5cff',event:'#b78cff'},feedEl=document.getElementById('feed');
setInterval(function(){if(!demoOn()||mode!=='app'||tmv<100)return;var e=EV[Math.floor(Math.random()*EV.length)],d=feedRow(e[0],e[1],new Date().toISOString().substr(11,5));feedEl.insertBefore(d,feedEl.firstChild);while(feedEl.children.length>4)feedEl.removeChild(feedEl.lastChild);
 ping.position.copy(ll(e[2][0],e[2][1],1).normalize()).multiplyScalar(1.01);pmat.color.set(ec[e[0]]);pingT=1;var hit=pins.filter(function(p){return ll(p.la,p.lo,1).normalize().angleTo(ll(e[2][0],e[2][1],1).normalize())*6371<1800})[0];if(hit)say('Alert near '+hit.name+': '+e[1]+'.');else if(Math.random()<.2)say('Alert: '+e[1]+'.')},2600);
var lblEls=names.map(function(nm){var d=document.createElement('div');d.className='lbl';d.textContent=nm;document.getElementById('app').appendChild(d);return d}),lblPos=C.map(function(c){return ll(c[0],c[1],1.006)}),lv=new THREE.Vector3(),lvD=new THREE.Vector3(),lvC=new THREE.Vector3(),lblVis=false;
function labels(){var on=mode==='app';if(!on){if(lblVis){lblVis=false;for(var k=0;k<lblEls.length;k++)lblEls[k].style.opacity=0}return}lblVis=true;
 for(var i=0;i<lblEls.length;i++){var el=lblEls[i];
  lv.copy(lblPos[i]).applyMatrix4(G.matrixWorld);
  lvD.copy(lv).sub(G.position).normalize();lvC.copy(cam.position).sub(lv).normalize();
  var fac=lvD.dot(lvC);
  if(fac<=.25){el.style.opacity=0;continue}
  lv.project(cam);el.style.opacity=Math.min(1,(fac-.25)*4);el.style.transform='translate('+((lv.x*.5+.5)*W+8)+'px,'+((-lv.y*.5+.5)*H-8)+'px)'}}
addEventListener('pointerdown',function(e){if(Math.hypot(e.clientX/W*2-1-(ap[0]+fx),-(e.clientY/H*2-1)-(ap[1]+fy))<.22){setEx('wow',1.2);wave=1.1;spinT=rm?0:1.3;if(mode==='story')catchIt()}});
var vs=0,hudO=0,tv1=new THREE.Vector3(),tv2=new THREE.Vector3();
function astUpdate(t,i,f){
 var A=AK[i],B=AK[i+1]||A,T=mode==='app'?AKA:[0,1,2,3].map(function(k){return A[k]+(B[k]-A[k])*f});
 if(mob)T=mode==='app'?[.66,.05,.2,-.3]:[.72,-.26,.18,-.3];
 if(wp>.05&&mode==='story')T=[0,-.2,.42,0];
 for(var k=0;k<4;k++)ap[k]+=(T[k]-ap[k])*(1-Math.exp(-dtG*3.2));
 var hero=mode==='story'&&!mob&&wp<.02&&!rm,cdx=mx*2-(ap[0]+fx),cdy=-my*2-(ap[1]+fy),cd=Math.max(.04,Math.hypot(cdx,cdy)),push=hero&&cd<.55?(.55-cd)/.55:0;
 fvx+=(-cdx/cd)*push*dtG*7-fx*dtG*1.1;fvy+=(-cdy/cd)*push*dtG*7-fy*dtG*1.1;fvx*=Math.exp(-dtG*1.6);fvy*=Math.exp(-dtG*1.6);fx+=fvx*dtG;fy+=fvy*dtG;
 var lx0=-.72-ap[0],lx1=.7-ap[0],ly0=-.55-ap[1],ly1=.55-ap[1];if(fx<lx0){fx=lx0;fvx=Math.max(0,fvx)}if(fx>lx1){fx=lx1;fvx=Math.min(0,fvx)}if(fy<ly0){fy=ly0;fvy=Math.max(0,fvy)}if(fy>ly1){fy=ly1;fvy=Math.min(0,fvy)}
 if(push>.3&&t>lastEv){lastEv=t+8;say('Cursor detected. Evading.')}flee=push;
 var hh=4*Math.tan(Math.PI/9),hw=hh*cam2.aspect,v60=(sP-pSP)*(.0167/Math.max(dtG,.001));pSP=sP;vs+=(v60-vs)*.12;
 ast.position.set((ap[0]+fx)*hw+Math.sin(t*.45)*.05,(ap[1]+fy)*hh+Math.sin(t*.9)*.05+Math.sin(t*.31)*.03,-4);ast.scale.setScalar(ap[2]*1.13);
 ast.rotation.set(Math.sin(t*.5)*.12+vs*18,ap[3]*.6+Math.sin(t*.4)*.25,Math.sin(t*.35)*.18+vs*40);
 ast.rotation.z-=fvx*.5;ast.rotation.x+=fvy*.4;
 if(spinT>0){spinT-=dtG;var k2=1-Math.max(0,spinT)/1.3;ast.rotation.z+=(1-Math.pow(1-k2,3))*Math.PI*2}
 if(wp>.05&&mode==='story'){var wk=Math.min(1,(wp-.05)/.05);ast.rotation.x+=(-1.15+Math.sin(t*.6)*.05-ast.rotation.x)*wk;ast.rotation.y+=(Math.sin(t*.35)*.18-ast.rotation.y)*wk;ast.rotation.z+=(Math.sin(t*.5)*.08-ast.rotation.z)*wk}
 var tdx=mx*2-(ap[0]+fx),tdy=-my*2-(ap[1]+fy),ty2=Math.max(-.7,Math.min(.7,tdx*.55))-ast.rotation.y,tx2=Math.max(-.4,Math.min(.4,-tdy*.4)),kh=1-Math.exp(-dtG*6);
 hy+=(ty2-hy)*kh;hx+=(tx2-hx)*kh;head.rotation.y=Math.max(-.9,Math.min(.9,hy));head.rotation.x=hx;
 exT-=dtG;if(exT<=0)exN='normal';
 if(Math.abs(vs)>.004)setEx('wow',.6);
 var nO=Math.hypot(tdx,tdy)<.3;if(nO&&!wasNear&&t>heartCd){wave=Math.max(wave,.9);heartCd=t+3}wasNear=nO;
 hudO+=((nO?1:(exN!=='normal'?.8:(talk?.55:.12)))-hudO)*.12;hudMat.opacity=.22+.6*hudO;scan.position.y=.02+Math.sin(t*2.2)*.09;
 var pt=pointT>0,pa=0,pl2=false;
 if(pt){pointT-=dtG;mk.getWorldPosition(pv);pv.project(cam);var ddx=(pv.x-ap[0])*W,ddy=(pv.y-ap[1])*H;pa=Math.atan2(ddx,-ddy);pl2=ddx<0}
 var lt=pt&&pl2?pa:-.4-Math.sin(t*1.2)*.08,rt=pt&&!pl2?pa:(wave>0?2.4+Math.sin(t*4)*.18:.4+Math.sin(t*1.2+1)*.08);
 armL.rotation.z+=(lt-armL.rotation.z)*.12;armR.rotation.z+=(rt-armR.rotation.z)*.12;wave=Math.max(0,wave-dtG);
 flames.forEach(function(fl,k){fl.scale.set(1,.3+Math.min(2.4,Math.abs(vs)*240)+Math.max(flee*1.6,wp>.05?1.2:0)+.12*Math.sin(t*30+k*2),1)});
 legL.rotation.x=Math.sin(t*.8)*.12+Math.min(.5,Math.abs(vs)*60);legR.rotation.x=-Math.sin(t*.8)*.12+Math.min(.5,Math.abs(vs)*60);
 ant.scale.setScalar(talk?1+.4*Math.sin(t*20):1+.2*Math.sin(t*3));
 ast.updateMatrixWorld();tv1.set(0,-.02,-.36);ast.localToWorld(tv1);G.getWorldPosition(tv2);tv2.project(cam);tv2.set(tv2.x*hw,tv2.y*hh,-4);
 var tp=tgeo.attributes.position.array,dist=tv1.distanceTo(tv2);
 for(var j=0;j<30;j++){var u=j/29,sg=Math.sin(Math.PI*u);tp[j*3]=tv1.x+(tv2.x-tv1.x)*u+Math.sin(u*9+t*2)*.015*sg;tp[j*3+1]=tv1.y+(tv2.y-tv1.y)*u-sg*dist*.18+Math.cos(u*7+t*1.7)*.012*sg;tp[j*3+2]=tv1.z+(tv2.z-tv1.z)*u}
 tgeo.attributes.position.needsUpdate=true;teth.visible=mode==='story';ast.visible=mode==='story'||zc>2.2;teth.material.opacity=.65*(wp>.1?0:Math.min(1,Math.abs(i+f-4)*1.5));
 var zs=Math.max(.1,Math.min(1.15,(zc-1)/2.6));
 mc.size=.05*zs;mh.size=(.11+.04*Math.sin(t*4))*zs;if(pingT>0){pingT-=dtG*.8;pmat.size=(.04+(1-pingT)*.12)*zs;pmat.opacity=Math.max(0,pingT)}else pmat.opacity=0;
 aur.visible=mode==='app'&&!!lay.a;var kpK=Math.min(1.4,.5+kpLive*.12);aurM[0].opacity=aurM[1].opacity=(.45+.25*Math.sin(t*1.5))*kpK;evM.size=(.05+.012*Math.sin(t*5))*zs;issM.size=.07*zs;evPts.visible=mode==='app';pinPts.visible=mode==='app';
 if(window.__live)liveVis();var ip=window.__issLive||issAt(Date.now()/60000);issP.position.copy(ll(ip[0],ip[1],1.1));issM.opacity=!(window.__issLive||demoOn())?0:mode==='app'?(lay.s?1:0):.9*Math.max(.15,1-Math.abs(i+f-2));labels()}
function pick(cx,cy){var v=new THREE.Vector3(cx/W*2-1,-(cy/H)*2+1,.5).unproject(cam),d=v.sub(cam.position).normalize(),o=cam.position.clone().sub(G.position),b=o.dot(d),c=o.dot(o)-1,ds=b*b-c;if(ds<0)return null;return G.worldToLocal(cam.position.clone().add(d.multiplyScalar(-b-Math.sqrt(ds)))).normalize()}
function geo(v){var lo=Math.atan2(v.z,-v.x)*180/Math.PI-180;if(lo<-180)lo+=360;return[Math.asin(v.y)*180/Math.PI,lo]}
function fmt(g){return Math.abs(g[0]).toFixed(2)+'°'+(g[0]<0?'S':'N')+' '+Math.abs(g[1]).toFixed(2)+'°'+(g[1]<0?'W':'E')}
function near(v){var b=0,m=9;C.forEach(function(c,i){var a=v.angleTo(ll(c[0],c[1],1).normalize());if(a<m){m=a;b=i}});return{i:b,a:m}}
function drop(v){pointT=4;mk.position.copy(v).multiplyScalar(1.01);mk.visible=true;Q.setFromUnitVectors(v,new THREE.Vector3(0,0,1));appZ=Math.min(appZ,3.4)}
var ro=document.getElementById('ro'),tip=document.getElementById('tip');
cv.addEventListener('pointerdown',function(e){if(mode!=='app')return;drag={x:e.clientX,y:e.clientY,m:0};cv.setPointerCapture(e.pointerId)});
var hoverAt=0;
cv.addEventListener('pointermove',function(e){if(mode!=='app')return;
 if(drag){var dx=e.clientX-drag.x,dy=e.clientY-drag.y,k=.005*Math.max(.008,(zc-1)/2.6);drag.m+=Math.abs(dx)+Math.abs(dy);drag.x=e.clientX;drag.y=e.clientY;Q.premultiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(dy*k,dx*k,0)));tip.style.opacity=0;return}
 var nw=performance.now();if(nw-hoverAt<45)return;hoverAt=nw;
 var v=pick(e.clientX,e.clientY);
 if(v){setRo(fmt(geo(v)));var hit=pickFeature(v);
  if(hit){var it=hit.item,t0=it.place||it.title||it.callsign||it.name||it.country||hit.label;
   if(hit.key==='eq'&&it.mag!=null)t0='M'+Number(it.mag).toFixed(1)+' · '+t0;
   else if(hit.key==='fl'&&it.alt!=null)t0=t0+' · '+Math.round(it.alt)+' m';
   else if(hit.key==='by'&&it.waveM!=null)t0=t0+' · '+it.waveM+' m wave';
   tip.textContent=hit.label+': '+t0;tip.style.left=e.clientX+'px';tip.style.top=e.clientY+'px';tip.style.opacity=1;return}
  var n=near(v);tip.textContent=names[n.i];tip.style.left=e.clientX+'px';tip.style.top=e.clientY+'px';tip.style.opacity=n.a<.07?1:0}else{setRo(null);tip.style.opacity=0}},{passive:true});
var fcard=document.getElementById('fcard');
function pickFeature(v){
 var layers=[['eq','q','Earthquake','#ef4444'],['al','al','Weather alert','#fbbf24'],['out','o','Outage','#f43f5e'],['dis','d','Disaster','#eab308'],['ev','e','Event','#a855f7'],['fire','w','Fire hotspot','#f97316'],['by','by','Ocean buoy','#06b6d4'],['cam','c','Camera','#10b981'],['gd','g','World event','#14b8a6'],['fl','f','Flight','#0ea5e9']];
 var maxAng=Math.min(.14,.035*Math.max(.2,zc-.9)),best=null,bestA=maxAng;
 for(var li=0;li<layers.length;li++){
  var key=layers[li][0],lk=layers[li][1],arrD=LV_DATA[key];
  if(!lay[lk]||!arrD||!arrD.length)continue;
  var step=(zc>2.2&&arrD.length>2500)?2:1;
  for(var idx=0;idx<arrD.length;idx+=step){
   var it=arrD[idx];if(typeof it.lat!=='number'||typeof it.lon!=='number')continue;
   var a=v.angleTo(ll(it.lat,it.lon,1).normalize());
   if(a<bestA){bestA=a;best={item:it,label:layers[li][2],color:layers[li][3],key:key}}
  }
 }
 return best;
}
function showFCard(hit,v){
 if(!fcard)return;
 clearNode(fcard);
 var hd=el('div','fcard-hd'),tg=el('span','fcard-tag'),dot=document.createElement('i');
 dot.style.background=hit.color;tg.appendChild(dot);tg.appendChild(document.createTextNode(hit.label));
 var xb=el('button','fcard-x','×');xb.setAttribute('aria-label','Close detail');xb.onclick=function(){fcard.hidden=true};
 hd.appendChild(tg);hd.appendChild(xb);fcard.appendChild(hd);
 var it=hit.item,title=it.place||it.title||it.callsign||it.name||it.country||hit.label;
 if(hit.key==='eq'&&it.mag!=null)title='M'+Number(it.mag).toFixed(1)+' · '+title;
 fcard.appendChild(el('div','fcard-t',String(title)));
 var rows=[['Coords',fmt([it.lat,it.lon])]];
 if(it.alt!=null)rows.push(['Altitude',Math.round(it.alt).toLocaleString()+' m']);
 if(it.spd!=null)rows.push(['Speed',Math.round(it.spd)+' kt']);
 if(it.frp!=null)rows.push(['FRP',it.frp+' MW']);
 if(it.windMs!=null)rows.push(['Wind',it.windMs+' m/s']);
 if(it.waveM!=null)rows.push(['Wave',it.waveM+' m']);
 if(it.waterC!=null)rows.push(['Water',it.waterC+' °C']);
 if(it.sev||it.severity)rows.push(['Severity',it.sev||it.severity]);
 if(it.t)rows.push(['Time',String(it.t).slice(0,19).replace('T',' ')]);
 rows.forEach(function(r){var rw=el('div','fcard-r');rw.appendChild(document.createTextNode(r[0]));var b=document.createElement('b');b.textContent=String(r[1]);rw.appendChild(b);fcard.appendChild(rw)});
 var acts=el('div','fcard-acts');
 var pb=el('button','btn p','Pin spot');pb.onclick=function(){pin(v);fcard.hidden=true};acts.appendChild(pb);
 var u=safeUrl(it.url||it.link);
 if(u){var al=el('a','btn','Source ↗');al.href=u;al.target='_blank';al.rel='noopener noreferrer';acts.appendChild(al)}
 fcard.appendChild(acts);fcard.hidden=false;
}
cv.addEventListener('pointerup',function(e){if(mode!=='app'||!drag)return;var click=drag.m<6;drag=null;if(!click)return;var v=pick(e.clientX,e.clientY);if(!v)return;
 var hit=pickFeature(v);
 if(hit){drop(ll(hit.item.lat,hit.item.lon,1).normalize());showFCard(hit,v);return}
 if(fcard)fcard.hidden=true;
 var n=near(v),g=geo(v),km=Math.round(n.a*6371);drop(v);setAct('Pin this place',function(){pin(v)});
 say(km<400?'You’re right by '+names[n.i]+' at '+fmt(g)+'.':fmt(g)+'. The nearest city on my list is '+names[n.i]+', about '+km.toLocaleString()+' km away.')});
cv.addEventListener('wheel',function(e){if(mode!=='app')return;e.preventDefault();appZ=Math.max(1.012,Math.min(8,appZ+e.deltaY*.0022*Math.max(.02,appZ-1)))},{passive:false});
document.getElementById('zi').onclick=function(){appZ=Math.max(1.012,appZ-Math.max(.01,(appZ-1)*.38))};
document.getElementById('zo').onclick=function(){appZ=Math.min(8,appZ+Math.max(.02,(appZ-1)*.45))};
document.querySelectorAll('.tg').forEach(function(b){b.onclick=function(){var k=b.dataset.l;lay[k]=lay[k]?0:1;b.classList.toggle('on');if(k==='satmap'){if(lay.satmap)loadSatImagery();else{satGroup.visible=false;landPts.visible=true;globeMat.map=gtex;globeMat.needsUpdate=true}}}});
var chips=document.getElementById('chips');
names.forEach(function(nm,i){var b=document.createElement('button');b.className='chip';b.textContent=nm;b.onclick=function(){drop(ll(C[i][0],C[i][1],1).normalize());say(window.__live&&FL.length?'Flying to '+nm+'. About '+nearN(C[i][0],C[i][1])+' aircraft within roughly 800 km.':(demoOn()?'Flying to '+nm+'. About '+(20+(i*7)%60)+' simulated aircraft overhead (DEMO).':'Flying to '+nm+'.'))};chips.appendChild(b)});
setInterval(function(){if(demoOn())document.getElementById('ac').textContent=(10200+Math.round(Math.random()*400)).toLocaleString();document.getElementById('utc').textContent='UTC '+new Date().toISOString().substr(11,8)},1000);
function openApp(fw){if(window.__live)liveKick();else if(!window.__probed&&/^https?:$/.test(location.protocol)){window.__probed=1;liveProbe()}sayB.style.display='none';savedY=fw===true?tops[5]:scrollY;if(fw===true){arr=2;document.body.classList.add('arrive');setTimeout(function(){document.body.classList.remove('arrive')},2800)}document.body.classList.add('app');mode='app';Q.copy(G.quaternion);appZ=3.6;if(lay.satmap)loadSatImagery();say('Live map ready. Drag to rotate, scroll to zoom, or click any point for live telemetry.')}
function closeApp(){document.body.classList.remove('app');mode='story';if(fcard)fcard.hidden=true;satGroup.visible=false;landPts.visible=true;globeMat.map=gtex;globeMat.needsUpdate=true;sayB.textContent='Launch the map →';sayB.onclick=defaultAct;mk.visible=false;scrollTo(0,savedY);sY=savedY;warpGo=false;active=-1}
document.querySelectorAll('.launch').forEach(function(a){a.addEventListener('click',function(e){e.preventDefault();go('Entering the live map',openApp)})});
document.getElementById('back').onclick=function(){go('Back to the story',closeApp)};
// ===== features: ask / time machine / above me / explain / share / watch / secret =====
try{
var defaultAct=sayB.onclick,actH;
function setAct(label,fn){sayB.textContent=label;sayB.style.display='inline-flex';sayB.onclick=function(){fn();sayB.style.display='none';sayB.onclick=defaultAct};clearTimeout(actH);actH=setTimeout(function(){if(mode==='app'){sayB.style.display='none';sayEl.classList.remove('on')}},9000)}
function showTab(side,tab){if(matchMedia('(max-width:760px)').matches)return;document.querySelector('.pnl.'+side+' .tabs button[data-t='+tab+']').click()}
document.querySelectorAll('.tabs button').forEach(function(b){b.onclick=function(){var p=b.closest('.pnl');p.querySelectorAll('.tabs button').forEach(function(x){x.classList.toggle('on',x===b)});p.querySelectorAll('.tp').forEach(function(t){t.hidden=t.id!=='t-'+b.dataset.t})}});
// explain this
var EXPL={f:'Each moving white dot is a plane. Think of cars on a motorway map, only in the sky.',s:'Each ring is a satellite’s lap around Earth. Think of runners on a track that never ends.',c:'The red dots are public cameras. Picture lots of small windows onto street life.',t:'The orange dots are cities. They’re the bus stops that the flight routes connect.',a:'The aurora is sunlight hitting Earth’s magnetic shield. Think of a glow ring around each pole.'};
document.querySelectorAll('.ex').forEach(function(b){b.onclick=function(){say(EXPL[b.dataset.k])}});
// secret aurora layer (unlocked by catching Ori)
var aur=new THREE.Group(),aurM=[],unlocked=false;aur.visible=false;G.add(aur);
[68,-68].forEach(function(la){var pts=[];for(var n=0;n<=120;n++)pts.push(ll(la+Math.sin(n*.4)*2.5,n/120*360-180,1.01));var m=new THREE.LineBasicMaterial({color:0x4dffb0,transparent:true,opacity:.8,depthWrite:false});aurM.push(m);aur.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts),m))});
function showAurora(){document.querySelector('.row[data-secret]').hidden=false}
try{unlocked=localStorage.getItem('mu')==='1'}catch(e){}
if(unlocked)showAurora();
function catchIt(){if(!unlocked){unlocked=true;try{localStorage.setItem('mu','1')}catch(e){}showAurora();say('Gotcha! Secret layer unlocked: Aurora. You’ll find it in the live map.')}else say('Caught me again. Nice reflexes.')}
// 24h event history (demo data) + time machine
var sd=7;function rnd(){sd=(sd*9301+49297)%233280;return sd/233280}
var EVT=[['quake',35.7,139.7,'Japan'],['quake',-33,-71,'Chile'],['quake',38,142,'Japan Trench'],['quake',-6,105,'Java'],['fire',37,-120,'California'],['fire',-33,150,'New South Wales'],['fire',38,-9,'Portugal'],['storm',15,88,'Bay of Bengal'],['storm',25,-90,'Gulf of Mexico'],['plane',25.2,55.3,'Dubai'],['sat',12.97,77.6,'Bengaluru']],EVL=[];
for(var n=0;n<40;n++){var b=EVT[Math.floor(rnd()*EVT.length)];EVL.push({type:b[0],la:b[1]+(rnd()-.5)*6,lo:b[2]+(rnd()-.5)*8,h:rnd()*24,place:b[3],mag:(4+rnd()*2.4).toFixed(1)})}
EVL.sort(function(a,b){return a.h-b.h});
function evLabel(e){if(e.type==='event')return e.place;return e.type==='quake'?'M'+e.mag+' quake · '+e.place:e.type==='fire'?'Wildfire · '+e.place:e.type==='storm'?'Storm cell · '+e.place:e.type==='plane'?'Aircraft cluster · '+e.place:'ISS pass · '+e.place}
var evGeo=new THREE.BufferGeometry();evGeo.setAttribute('position',new THREE.BufferAttribute(new Float32Array(120),3));evGeo.setAttribute('color',new THREE.BufferAttribute(new Float32Array(120),3));evGeo.setDrawRange(0,0);
var evM=new THREE.PointsMaterial({size:.06,map:tex,vertexColors:true,transparent:true,depthWrite:false}),evPts=new THREE.Points(evGeo,evM);evPts.frustumCulled=false;G.add(evPts);
var tl=document.getElementById('tl'),tlab=document.getElementById('tlab'),tpb=document.getElementById('tpl'),tmv=100,tmOff=0,tpl=null;
function addFeed(e){var d=feedRow(e.type,evLabel(e),new Date(Date.now()-e.h*36e5).toISOString().substr(11,5));feedEl.appendChild(d)}
function tlInput(){tmv=+tl.value;var hAgo=(100-tmv)*.24;tmOff=(100-tmv)*.011;tlab.textContent=tmv>=100?'Live':'−'+Math.floor(hAgo)+'h '+String(Math.round(hAgo%1*60)).padStart(2,'0')+'m';
 var n=0,p=evGeo.attributes.position.array,c=evGeo.attributes.color.array;
 if(tmv<100)EVL.forEach(function(e){if(e.h>=hAgo&&e.h<=hAgo+2.5){var v=ll(e.la,e.lo,1).normalize().multiplyScalar(1.012),col=new THREE.Color(ec[e.type]);p[n*3]=v.x;p[n*3+1]=v.y;p[n*3+2]=v.z;c[n*3]=col.r;c[n*3+1]=col.g;c[n*3+2]=col.b;n++}});
 evGeo.setDrawRange(0,n);evGeo.attributes.position.needsUpdate=true;evGeo.attributes.color.needsUpdate=true;
 if(tmv<100){clearNode(feedEl);EVL.filter(function(e){return e.h>=hAgo}).slice(0,4).forEach(addFeed)}}
function stopPlay(){clearInterval(tpl);tpl=null;tpb.textContent='\u25B6'}
function play(){if(tpl){stopPlay();return}if(+tl.value>=100)tl.value=0;tpb.textContent='\u275A\u275A';tpl=setInterval(function(){tl.value=Math.min(100,+tl.value+.7);tlInput();if(+tl.value>=100)stopPlay()},60)}
tl.oninput=function(){stopPlay();tlInput()};tpb.onclick=play;
// above me
function issAt(m){var u=2*Math.PI*(m/92.68),inc=51.64*Math.PI/180,la=Math.asin(Math.sin(inc)*Math.sin(u)),lo=Math.atan2(Math.cos(inc)*Math.sin(u),Math.cos(u))-2*Math.PI*(m/1436.07);lo=((lo*180/Math.PI)%360+540)%360-180;return[la*180/Math.PI,lo]}
var issM=PM(0xffe08a,.08,0),issP=new THREE.Points(mg,issM);G.add(issP);
function aboveAt(la,lo,label){if(window.__live)return aboveLive(la,lo,label);if(!demoOn()){say('The data service is unavailable, so I cannot report what is above that spot.');return}var v=ll(la,lo,1).normalize();drop(v);var now=Date.now()/60000,pass=-1,len=0,tv=v.clone();
 for(var m=0;m<720;m++){var ip=issAt(now+m);if(ll(ip[0],ip[1],1).normalize().angleTo(tv)<.33){if(pass<0)pass=m;len++}else if(pass>=0)break}
 var d=new Date(),N=Math.floor((d-new Date(d.getFullYear(),0,0))/864e5),dec=23.44*Math.sin(2*Math.PI*(284+N)/365)*Math.PI/180,x=-Math.tan(la*Math.PI/180)*Math.tan(dec),h0=Math.acos(Math.max(-1,Math.min(1,x)))*12/Math.PI,noon=12-lo/15,loc=label==='your location',tz=loc?-d.getTimezoneOffset()/60:0;
 function fm(h){h=((h%24)+24)%24;return String(Math.floor(h)).padStart(2,'0')+':'+String(Math.floor(h%1*60)).padStart(2,'0')}
 var iss=pass<0?'no pass in the next 12 h':pass<2?'overhead right now':'next pass in '+pass+' min'+(len?' (~'+len+' min)':''),ac=12+Math.round(Math.abs(Math.sin(la*12.9+lo*78.2))*40),sun='Sunrise '+fm(noon-h0+tz)+' · Sunset '+fm(noon+h0+tz)+(loc?'':' UTC');
 infoCard(document.getElementById('abovec'),label,[['ISS',null,iss],['Aircraft in view',ac,' (simulated)'],['Sun',null,sun]],'DEMO: figures are simulated. Sun times are approximate; the ISS uses a simplified orbit model.');
 showTab('r','above');say('Above '+label+': ISS '+iss+', about '+ac+' aircraft, '+sun.toLowerCase()+'.')}
function aboveMe(){if(navigator.geolocation){navigator.geolocation.getCurrentPosition(function(p){aboveAt(p.coords.latitude,p.coords.longitude,'your location')},function(){showTab('r','above');say('Location is blocked in this view, so pick a city from the list instead.')},{timeout:6000})}else{showTab('r','above');say('Location isn’t available here, so pick a city from the list.')}}
document.getElementById('locb').onclick=aboveMe;
var csel=document.getElementById('citysel');names.forEach(function(nm,i){var o=document.createElement('option');o.value=i;o.textContent=nm;csel.appendChild(o)});
csel.onchange=function(){if(csel.value!=='')aboveAt(C[+csel.value][0],C[+csel.value][1],names[+csel.value])};
var abc=document.createElement('button');abc.className='chip';abc.textContent='Above me';abc.onclick=aboveMe;chips.insertBefore(abc,chips.firstChild);
// watchlist + alerts
var pins=[];try{pins=cleanPins(JSON.parse(localStorage.getItem('mp')||'[]'))}catch(e){}
var pinG=new THREE.BufferGeometry();pinG.setAttribute('position',new THREE.BufferAttribute(new Float32Array(60),3));var pinM=PM(0xff2d95,.06,1),pinPts=new THREE.Points(pinG,pinM);pinPts.frustumCulled=false;G.add(pinPts);
function pinRender(){var a=pinG.attributes.position.array,box=document.getElementById('pins');clearNode(box);
 pins.forEach(function(p,i){var v=ll(p.la,p.lo,1.01);a[i*3]=v.x;a[i*3+1]=v.y;a[i*3+2]=v.z;var d=document.createElement('div');d.className='pin';d.appendChild(el('span',null,p.name));var x=document.createElement('button');x.textContent='✕';x.setAttribute('aria-label','Remove');x.onclick=function(){pins.splice(i,1);pinSave()};d.appendChild(x);box.appendChild(d)});
 pinG.setDrawRange(0,pins.length);pinG.attributes.position.needsUpdate=true;document.getElementById('pinn').textContent=pins.length?'('+pins.length+')':''}
function pinSave(){try{localStorage.setItem('mp',JSON.stringify(pins))}catch(e){}pinRender()}
function pin(v,name){if(pins.length>=8){say('You can watch up to 8 places.');return}var g=geo(v),n=near(v);pins.push({la:g[0],lo:g[1],name:name||(n.a<.06?names[n.i]:fmt(g))});pinSave();say('Watching '+pins[pins.length-1].name+'. I’ll alert you when something happens nearby.')}
pinRender();
// share a flythrough
var mrec=null,recEl=document.getElementById('recb');
function record(){if(mode!=='app')return;if(!window.MediaRecorder||!cv.captureStream){say('Recording isn’t supported in this browser.');return}if(mrec)return;
 var chunks=[],st=cv.captureStream(30),mt=['video/webm;codecs=vp9','video/webm;codecs=vp8','video/webm'].filter(function(m){return MediaRecorder.isTypeSupported(m)})[0];
 try{mrec=new MediaRecorder(st,mt?{mimeType:mt,videoBitsPerSecond:5e6}:{})}catch(e){mrec=null;say('Recording isn’t available here.');return}
 mrec.ondataavailable=function(e){if(e.data.size)chunks.push(e.data)};
 mrec.onstop=function(){mrec=null;recEl.style.display='none';var url=URL.createObjectURL(new Blob(chunks,{type:'video/webm'}));document.getElementById('vidv').src=url;document.getElementById('vida').href=url;document.getElementById('vid').classList.add('on');document.getElementById('vidc').focus()};
 mrec.start();recEl.style.display='block';say('Recording a short flythrough. Hold steady.');
 [2,4,0,1].forEach(function(ci,j){setTimeout(function(){drop(ll(C[ci][0],C[ci][1],1).normalize());appZ=3.5},j*2200)});setTimeout(function(){if(mrec)mrec.stop()},9000)}
addEventListener('keydown',function(e){if(e.key==='Escape')document.getElementById('vidc').click()});document.getElementById('shareb').onclick=record;document.getElementById('vidc').onclick=function(){document.getElementById('shareb').focus();document.getElementById('vid').classList.remove('on');document.getElementById('vidv').pause()};
// ask the planet
var ALIAS={bangalore:6,bengaluru:6,bombay:5,'new york':1,nyc:1,sf:9,'san francisco':9,'sao paulo':8,'são paulo':8,'mexico city':15};
function findCity(q){for(var k in ALIAS)if(q.indexOf(k)>-1)return ALIAS[k];for(var n=0;n<names.length;n++)if(q.indexOf(names[n].toLowerCase())>-1)return n;return -1}
function setLayers(o){['f','s','c','t','a','q','w','e','d','o','g'].forEach(function(k){lay[k]=o[k]?1:0;var b=document.querySelector('.tg[data-l='+k+']');if(b)b.classList.toggle('on',!!o[k])})}
function runAsk(q){q=q.toLowerCase().trim();if(!q)return;var ci=findCity(q),L={};
 if(/above|overhead|near me|my location/.test(q)){aboveMe();return}
 if(/record|flythrough|share|video/.test(q)){record();return}
 if(/replay|last 24|history|rewind|time machine/.test(q)){tl.value=0;stopPlay();tlInput();play();say('Replaying the last 24 hours. Drag the timeline to scrub.');return}
 if(/^pin\b/.test(q)&&ci>-1){pin(ll(C[ci][0],C[ci][1],1).normalize(),names[ci]);return}
 if(/^(reset|show all|everything)/.test(q)){setLayers({f:1,s:1,c:1,t:1,a:lay.a});say('All layers on.');return}
 var type=/quake|earthquake|seismic/.test(q)?'quake':/fire/.test(q)?'fire':/storm|weather/.test(q)?'storm':null;
 if(/disaster|gdacs|cyclone|flood|volcano/.test(q))L.d=1;if(/outage|blackout|internet/.test(q))L.o=1;if(/conflict|\bwar\b|gdelt|world events/.test(q))L.g=1;if(type==='quake')L.q=1;if(type==='fire')L.w=1;if(type==='storm')L.e=1;if(/flight|plane|aircraft|airport/.test(q))L.f=1;if(/satellite|\biss\b|orbit/.test(q))L.s=1;if(/camera|cctv/.test(q))L.c=1;
 if(/aurora/.test(q)){if(!unlocked){say('That one is a secret. Try catching me on the home page.');return}L.a=1}
 if(!Object.keys(L).length&&ci<0&&!type){say('I didn’t catch that. Try “flights near Tokyo” or “quakes in the last 24 hours”.');return}
 if(Object.keys(L).length||type)setLayers(Object.assign({t:1},L));
 if(ci>-1)drop(ll(C[ci][0],C[ci][1],1).normalize());
 if(type){var list=EVL.filter(function(e){return e.type===type}).slice(0,6);list.forEach(function(e,j){setTimeout(function(){ping.position.copy(ll(e.la,e.lo,1).normalize()).multiplyScalar(1.01);pmat.color.set(ec[e.type]);pingT=1},j*900)});say(list.length+' '+type+' events in the last 24 hours (demo data). Showing them one by one.')}
 else say((ci>-1?'Showing ':'Filtering to ')+Object.keys(L).map(function(k){return{f:'flights',s:'satellites',c:'cameras',a:'aurora',q:'quakes',w:'fires',e:'events',d:'disasters',o:'internet outages',g:'world events'}[k]||''}).filter(Boolean).join(' and ')+(ci>-1?' near '+names[ci]:'')+(demoOn()?'. About '+(20+(ci>-1?ci*7%60:0))+' simulated objects in range (DEMO).':'.'))}
var askq=document.getElementById('askq'),askr=document.getElementById('askr'),SUG=['Flights near Tokyo','Show cameras in London','Earthquakes in the last 24 hours','What’s above me?','Replay the last 24 hours','Pin Dubai','Record a flythrough'];
document.getElementById('askk').textContent=/Mac/.test(navigator.platform)?'⌘K':'Ctrl K';
function sugs(){clearNode(askr);askr.appendChild(el('small',null,'TRY ASKING'));SUG.filter(function(t){return !askq.value||t.toLowerCase().indexOf(askq.value.toLowerCase())>-1}).forEach(function(t){var b=document.createElement('button');b.textContent=t;b.onmousedown=function(e){e.preventDefault();askq.value=t;runAsk(t);askq.blur()};askr.appendChild(b)});askr.classList.add('on')}
askq.onfocus=sugs;askq.oninput=sugs;askq.onblur=function(){askr.classList.remove('on')};
askq.onkeydown=function(e){e.stopPropagation();if(e.key==='Enter'){runAsk(askq.value);askq.blur()}else if(e.key==='Escape')askq.blur()};
addEventListener('keydown',function(e){if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'&&mode==='app'){e.preventDefault();askq.focus()}});
}catch(e){rep(e)}
// ===== live data adapter: switches on only when the Meridian API answers =====
var LIVE=false,API='',LV={},FL=[],FLt=0,SCH={},liveErr={},seenQ=null,D2R=Math.PI/180,tmpC=new THREE.Color();
function apiGet(path,ms){return fetch(API+path,{signal:AbortSignal.timeout(ms||15000),headers:{accept:'application/json'}}).then(function(r){if(!r.ok)throw new Error('HTTP '+r.status);return r.json()})}
function mkPts(max,size,hex,vc){var g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(max*3),3));if(vc)g.setAttribute('color',new THREE.BufferAttribute(new Float32Array(max*3),3));g.setDrawRange(0,0);
 var m=new THREE.PointsMaterial({size:size,map:tex,color:hex,vertexColors:!!vc,transparent:true,depthWrite:false,opacity:.95}),p=new THREE.Points(g,m);p.frustumCulled=false;p.visible=false;G.add(p);return{g:g,m:m,p:p,max:max}}
function fillPts(L,items,R,colorFn){var a=L.g.attributes.position.array,c=L.g.attributes.color&&L.g.attributes.color.array,n=Math.min(items.length,L.max);
 for(var i=0;i<n;i++){var it=items[i],ph=(90-it.lat)*D2R,th=(it.lon+180)*D2R,sp=Math.sin(ph);a[i*3]=-R*sp*Math.cos(th);a[i*3+1]=R*Math.cos(ph);a[i*3+2]=R*sp*Math.sin(th);
  if(c&&colorFn){colorFn(it,tmpC);c[i*3]=tmpC.r;c[i*3+1]=tmpC.g;c[i*3+2]=tmpC.b}}
 L.g.setDrawRange(0,n);L.g.attributes.position.needsUpdate=true;if(c)L.g.attributes.color.needsUpdate=true;return n}
var MODE=(document.querySelector('meta[name=meridian-mode]')||{}).content||'standalone',PV=[];
function demoOn(){return !window.__live&&!window.__noDemo}
function setDataState(st,detail){var tag=document.querySelector('.bar .tag');if(!tag)return;var T={LIVE:'Live data',STALE:'Stale data',PARTIAL:'Partial data',DEMO:'DEMO \u00b7 simulated',UNAVAILABLE:'No data service'};tag.textContent=(T[st]||st)+(detail?' \u00b7 '+detail:'');tag.className='tag s-'+st.toLowerCase();tag.setAttribute('role','status');window.__dstate=st;var b=document.getElementById('dbar');if(b){b.hidden=!(st==='DEMO'||st==='UNAVAILABLE');b.textContent=st==='DEMO'?'DEMO MODE \u2014 everything on this map is simulated. None of it is live data.':'The data service is unavailable, so no data is shown. Retrying\u2026';b.className='dbar '+(st==='DEMO'?'demo':'bad')}if(st==='UNAVAILABLE'){['ac','satn','camn'].forEach(function(i){var n=document.getElementById(i);if(n)n.textContent='\u2014'})}}
function ago(sec){if(sec==null)return 'never';if(sec<90)return sec+'s ago';if(sec<5400)return Math.round(sec/60)+' min ago';return Math.round(sec/3600)+' h ago'}
function overall(list){var k=list.filter(function(p){return p.state!=='UNKNOWN'});if(!k.length)return['PARTIAL','connecting'];var c={};k.forEach(function(p){c[p.state]=(c[p.state]||0)+1});if(c.DEMO)return['DEMO',null];if(c.LIVE===k.length)return['LIVE',null];if(c.UNAVAILABLE===k.length)return['UNAVAILABLE',null];var bad=k.length-(c.LIVE||0);return[(c.STALE&&!c.PARTIAL&&!c.UNAVAILABLE)?'STALE':'PARTIAL',bad+' of '+k.length+' layers degraded']}
function renderData(){var box=document.getElementById('dl');if(!box)return;clearNode(box);PV.forEach(function(p){var row=el('div','dp'),h=el('div','dh');h.appendChild(el('span','dchip s-'+p.state.toLowerCase(),p.state));h.appendChild(el('b',null,p.title));h.appendChild(el('small',null,p.lastSuccess?ago(p.ageSec):'\u2014'));row.appendChild(h);row.appendChild(el('div','dsrc','Source: '+p.source));if(p.failureCode)row.appendChild(el('div','derr','Last problem: '+p.failureCode.replace('_',' ')));if(p.limitations){var d=document.createElement('details');d.appendChild(el('summary',null,'About this data'));d.appendChild(el('p',null,p.limitations+(p.license?' Licence: '+p.license+'.':'')));row.appendChild(d)}box.appendChild(row)})}
function dataSetup(){var lt=document.querySelector('.pnl.l .tabs'),lp=document.querySelector('.pnl.l'),b=el('button',null,'Data');b.dataset.t='data';lt.appendChild(b);bindTab(b);var p=el('div','tp');p.id='t-data';p.hidden=true;p.appendChild(el('p','hint','Third-party open data. It may be delayed, incomplete or wrong. Not for navigation, trading or emergency decisions.'));var l=el('div');l.id='dl';p.appendChild(l);lp.appendChild(p);setupTabs()}
function liveDegrade(id,err){if(err)liveErr[id]=err;else delete liveErr[id]}
function liveVis(){var app=mode==='app',zs=Math.max(.1,Math.min(1.15,(zc-1)/2.6));
 LV.fl.p.visible=app&&!!lay.f;LV.sat.p.visible=app&&!!lay.s;LV.cam.p.visible=app&&!!lay.c;LV.eq.p.visible=app&&!!lay.q;LV.fire.p.visible=app&&!!lay.w;LV.ev.p.visible=app&&!!lay.e;LV.dis.p.visible=app&&!!lay.d;LV.out.p.visible=app&&!!lay.o;LV.gd.p.visible=app&&!!lay.g;if(LV.al)LV.al.p.visible=app&&!!lay.al;if(LV.by)LV.by.p.visible=app&&!!lay.by;
 LV.fl.m.size=.026*zs;LV.sat.m.size=.034*zs;LV.cam.m.size=.042*zs;LV.fire.m.size=.032*zs;LV.ev.m.size=.052*zs;LV.dis.m.size=.055*zs;LV.out.m.size=.062*zs;LV.gd.m.size=.03*zs;
 if(LV.al)LV.al.m.size=.058*zs;if(LV.by)LV.by.m.size=.036*zs;
 LV.eq.m.size=(.054+.012*Math.sin(Date.now()/300))*zs;cityPts.material.size=.048*zs}
function paintFlights(dt){var a=LV.fl.g.attributes.position.array,n=Math.min(FL.length,LV.fl.max);
 for(var i=0;i<n;i++){var f=FL[i];if(dt&&!f.gnd&&f.spd>0&&f.hdg!==null){var d=f.spd*dt,h=f.hdg*D2R;f.lat=Math.max(-85,Math.min(85,f.lat+Math.cos(h)*d/111320));f.lon+=Math.sin(h)*d/(111320*Math.max(.1,Math.cos(f.lat*D2R)));if(f.lon>180)f.lon-=360;else if(f.lon<-180)f.lon+=360}
  var ph=(90-f.lat)*D2R,th=(f.lon+180)*D2R,sp=Math.sin(ph);a[i*3]=-1.004*sp*Math.cos(th);a[i*3+1]=1.004*Math.cos(ph);a[i*3+2]=1.004*sp*Math.sin(th)}
 LV.fl.g.attributes.position.needsUpdate=true}
function pushEvent(e){if(tmv<100)return;var d=feedRow(e.type,evLabel(e),new Date().toISOString().substr(11,5));feedEl.insertBefore(d,feedEl.firstChild);while(feedEl.children.length>4)feedEl.removeChild(feedEl.lastChild);
 ping.position.copy(ll(e.la,e.lo,1).normalize()).multiplyScalar(1.01);pmat.color.set(ec[e.type]);pingT=1;
 var hit=pins.filter(function(p){return ll(p.la,p.lo,1).normalize().angleTo(ll(e.la,e.lo,1).normalize())*6371<1800})[0];if(hit)say('Alert near '+hit.name+': '+evLabel(e)+'.');else if(e.mag>=5.5)say('Alert: '+evLabel(e)+'.')}
function evlRebuild(){EVL.sort(function(a,b){return a.h-b.h})}
function nearN(la,lo){var n=0,k=9/Math.max(.2,Math.cos(la*D2R));for(var i=0;i<FL.length;i++){var f=FL[i];if(Math.abs(f.lat-la)<7&&Math.abs(f.lon-lo)<k)n++}return n}
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function safeUrl(u){return /^https?:\/\//i.test(u||'')?u:null}
function el(tag,cls,text){var n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n}
function bindTab(b){b.onclick=function(){var p=b.closest('.pnl');p.querySelectorAll('.tabs button').forEach(function(x){x.classList.toggle('on',x===b)});p.querySelectorAll('.tp').forEach(function(t){t.hidden=t.id!=='t-'+b.dataset.t})}}
var MK=null,NW=null,CY=null;
function renderIntel(){
 var mk=document.getElementById('mk'),nw=document.getElementById('nw'),cy=document.getElementById('cy');if(!mk)return;
 if(MK){mk.textContent='';var want=['ES=F','^VIX','CL=F','BZ=F','GC=F','BTC-USD','LMT','EURUSD=X'];var pick=want.map(function(sy){return MK.filter(function(x){return x.symbol===sy})[0]}).filter(Boolean);MK.forEach(function(q){if(pick.length<8&&pick.indexOf(q)<0)pick.push(q)});pick.forEach(function(q){var r=el('div','mr');r.appendChild(el('span','mn',q.name));var pr=el('span','mp',q.price.toLocaleString(undefined,{maximumFractionDigits:q.price<10?4:2}));r.appendChild(pr);var c=el('span','mc '+((q.changePct||0)>=0?'up':'dn'),q.changePct==null?'–':((q.changePct>=0?'+':'')+q.changePct.toFixed(2)+'%'));r.appendChild(c);mk.appendChild(r)})}
 if(NW){nw.textContent='';NW.slice(0,8).forEach(function(n){var a=el('a','nl',n.title);var u=safeUrl(n.link);if(u){a.href=u;a.target='_blank';a.rel='noopener noreferrer'}nw.appendChild(a);nw.appendChild(el('small','ns',n.source))})}
 if(cy&&CY){cy.textContent='';var sum=CY.summary||{};var r0=el('div','mr');r0.appendChild(el('span','mn','CISA KEV / Botnet C2s'));r0.appendChild(el('span','mp',(sum.kevCount||0)+' / '+(sum.feodoOnline||0)));cy.appendChild(r0);(CY.cves||[]).slice(0,5).forEach(function(v){var r=el('div','mr');r.appendChild(el('span','mn',v.id));r.appendChild(el('span','mc '+(v.severity==='CRITICAL'||v.severity==='HIGH'?'dn':'up'),v.severity||'CVE'));cy.appendChild(r)})}}
function intelSetup(){
 var lt=document.querySelector('.pnl.l .tabs'),lp=document.querySelector('.pnl.l'),b=el('button',null,'Intel');b.dataset.t='intel';lt.appendChild(b);bindTab(b);
 var p=el('div','tp');p.id='t-intel';p.hidden=true;p.appendChild(el('div','hd','MARKETS'));var m=el('div');m.id='mk';p.appendChild(m);p.appendChild(el('div','hd','CYBER THREATS'));var c=el('div');c.id='cy';p.appendChild(c);p.appendChild(el('div','hd','HEADLINES'));var n=el('div');n.id='nw';p.appendChild(n);lp.appendChild(p)}
var RHINT={dns:'example.com',whois:'example.com',certs:'example.com',ip:'8.8.8.8',bgp:'AS13335 or 1.1.1.1',shodan:'8.8.8.8',mac:'44:38:39',github:'octocat',cve:'CVE-2024-3094'};
function showObj(box,o,depth){Object.keys(o||{}).forEach(function(k){var v=o[k];if(v==null||v===''||(Array.isArray(v)&&!v.length))return;var r=el('div','kv');r.appendChild(el('b',null,k));
 var t=Array.isArray(v)?(typeof v[0]==='object'?v.slice(0,6).map(function(x){return Object.keys(x).map(function(y){return x[y]}).join(' · ')}).join('\n'):v.slice(0,15).join(', ')+(v.length>15?' … +'+(v.length-15):'')):(typeof v==='object'?Object.keys(v).map(function(y){return y+': '+(Array.isArray(v[y])?v[y].join(', '):v[y])}).join('\n'):String(v));
 var sp=el('span',null,t);sp.style.whiteSpace='pre-wrap';r.appendChild(sp);box.appendChild(r)})}
function reconSetup(){
 var rt=document.querySelector('.pnl.r .tabs'),rp=document.querySelector('.pnl.r'),b=el('button',null,'Recon');b.dataset.t='recon';rt.appendChild(b);bindTab(b);
 var p=el('div','tp');p.id='t-recon';p.hidden=true;var sel=el('select','sel');sel.id='rtool';var inp=el('input','rq');inp.id='rq';inp.autocomplete='off';inp.spellcheck=false;var go=el('button','btn p','Look up');go.style.cssText='width:100%;justify-content:center;margin-top:8px';var out=el('div','card2');out.id='rout';
 var note=el('p','hint','Passive lookups through public services. Nothing here scans or contacts the target. Only look up what you are entitled to.');
 [p].forEach(function(x){x.appendChild(sel);x.appendChild(inp);x.appendChild(go);x.appendChild(out);x.appendChild(note)});rp.appendChild(p);
 apiGet('/api/osint',8000).then(function(d){d.tools.forEach(function(t){var o=el('option',null,t.title);o.value=t.id;sel.appendChild(o)});inp.placeholder=RHINT[sel.value]||''}).catch(function(){});
 sel.onchange=function(){inp.placeholder=RHINT[sel.value]||''};
 function run(){var q=inp.value.trim();if(!q)return;out.textContent='Looking up…';go.disabled=true;
  fetch(API+'/api/osint/'+encodeURIComponent(sel.value)+'?q='+encodeURIComponent(q),{signal:AbortSignal.timeout(30000)}).then(function(r){return r.json().then(function(j){return{ok:r.ok,j:j}})}).then(function(x){out.textContent='';
   if(!x.ok){out.appendChild(el('div','kv',(x.j&&x.j.error&&x.j.error.message)||'Lookup failed'));return}
   out.appendChild(el('div','hd',(x.j.source||'').toUpperCase()));showObj(out,x.j.result,0)}).catch(function(){out.textContent='The lookup service did not answer. Try again shortly.'}).then(function(){go.disabled=false})}
 go.onclick=run;inp.onkeydown=function(e){e.stopPropagation();if(e.key==='Enter')run()}}
var LOADERS={
 flights:function(){return apiGet('/api/flights?limit=20000',30000).then(function(d){FL=d.items.map(function(a){return{lat:a.lat,lon:a.lon,hdg:a.hdg,spd:a.spd,alt:a.alt,gnd:a.gnd,callsign:a.callsign}});LV_DATA.fl=FL;
  fillPts(LV.fl,FL,1.004,function(f,c){f.gnd?c.setRGB(.45,.5,.62):f.alt<3000?c.setRGB(.05,.65,1):f.alt<9000?c.setRGB(0,.82,.95):c.setRGB(.38,.4,1)});FLt=Date.now();paintFlights(0);document.getElementById('ac').textContent=d.total.toLocaleString()})},
 satellites:function(){return apiGet('/api/satellites?limit=6000').then(function(d){fillPts(LV.sat,d.items,1.02,null);var iss=d.items.filter(function(x){return x.id===25544})[0];window.__issLive=iss?[iss.lat,iss.lon]:null;document.getElementById('satn').textContent=d.total.toLocaleString()})},
 earthquakes:function(){return apiGet('/api/earthquakes?limit=2500').then(function(d){LV_DATA.eq=d.items;fillPts(LV.eq,d.items,1.006,function(q,c){q.mag>=5?c.setRGB(1,.1,.2):q.mag>=4?c.setRGB(1,.38,0):c.setRGB(1,.62,0)});
  var now=Date.now(),fresh=d.items.filter(function(q){return seenQ&&!seenQ[q.id]});
  EVL=EVL.filter(function(e){return e.type!=='quake'});d.items.forEach(function(q){var h=(now-Date.parse(q.t))/36e5;if(h>=0&&h<=24)EVL.push({type:'quake',la:q.lat,lo:q.lon,h:h,place:q.place||'unknown',mag:(q.mag||0).toFixed(1)})});evlRebuild();
  if(!seenQ){seenQ={};clearNode(feedEl);EVL.filter(function(e){return e.type==='quake'}).slice(0,4).reverse().forEach(function(e){var dv=feedRow('quake',evLabel(e),new Date(now-e.h*36e5).toISOString().substr(11,5));feedEl.insertBefore(dv,feedEl.firstChild)})}
  fresh.slice(0,3).forEach(function(q){pushEvent({type:'quake',la:q.lat,lo:q.lon,place:q.place||'unknown',mag:(q.mag||0).toFixed(1)})});d.items.forEach(function(q){seenQ[q.id]=1})})},
 fires:function(){return apiGet('/api/fires?limit=8000',60000).then(function(d){LV_DATA.fire=d.items;fillPts(LV.fire,d.items,1.005,null);var now=Date.now();EVL=EVL.filter(function(e){return e.type!=='fire'});d.items.slice(0,30).forEach(function(f){var h=f.t?(now-Date.parse(f.t))/36e5:12;if(h>=0&&h<=24)EVL.push({type:'fire',la:f.lat,lo:f.lon,h:h,place:'hotspot'})});evlRebuild()})},
 events:function(){return apiGet('/api/events?limit=600').then(function(d){LV_DATA.ev=d.items;fillPts(LV.ev,d.items,1.007,null);var now=Date.now();EVL=EVL.filter(function(e){return e.type!=='storm'&&e.type!=='event'});d.items.forEach(function(x){var h=x.t?(now-Date.parse(x.t))/36e5:12;if(h>=0&&h<=24)EVL.push({type:x.cat==='severeStorms'?'storm':'event',la:x.lat,lo:x.lon,h:h,place:x.title})});evlRebuild()})},
 disasters:function(){return apiGet('/api/disasters?limit=3000').then(function(d){LV_DATA.dis=d.items;fillPts(LV.dis,d.items,1.008,null)})},
 outages:function(){return apiGet('/api/outages?limit=600').then(function(d){LV_DATA.out=d.items;fillPts(LV.out,d.items,1.009,null)})},
 gdelt:function(){return apiGet('/api/gdelt?limit=3000',45000).then(function(d){LV_DATA.gd=d.items;fillPts(LV.gd,d.items,1.003,function(x,c){x.quad>=3?c.setRGB(.96,.2,.45):c.setRGB(.08,.78,.72)})})},
 providers:function(){return apiGet('/api/providers',10000).then(function(d){PV=d.providers;renderData();var o=overall(PV);setDataState(d.mode==='demo'?'DEMO':o[0],o[1]);PV.forEach(function(p){var b=document.querySelector('.tg[data-l="'+({flights:'f',satellites:'s',cctv:'c',earthquakes:'q',fires:'w',events:'e',disasters:'d',outages:'o',gdelt:'g'}[p.id]||'~')+'"]');if(b&&p.limitations)b.title=p.state+' \u00b7 '+p.limitations})})},
 markets:function(){return apiGet('/api/markets').then(function(d){MK=d.items;renderIntel()})},
 news:function(){return apiGet('/api/news?limit=40').then(function(d){NW=d.items;renderIntel()})},
 cctv:function(){return apiGet('/api/cctv?limit=6000').then(function(d){LV_DATA.cam=d.items;fillPts(LV.cam,d.items,1.006,null);document.getElementById('camn').textContent=d.total.toLocaleString()})},
 alerts:function(){return apiGet('/api/alerts?limit=1500').then(function(d){LV_DATA.al=d.items;fillPts(LV.al,d.items,1.008,null)})},
 buoys:function(){return apiGet('/api/buoys?limit=2000').then(function(d){LV_DATA.by=d.items;fillPts(LV.by,d.items,1.005,null)})},
 spaceWeather:function(){return apiGet('/api/spaceWeather').then(function(d){if(d.kp!=null)kpLive=Number(d.kp)||2})},
 cyber:function(){return apiGet('/api/cyber').then(function(d){CY=d;renderIntel()})}
};
function liveKick(){Object.keys(SCH).forEach(function(k){SCH[k].at=0})}
function liveTick(){if(mode!=='app'||document.hidden)return;var now=Date.now();
 Object.keys(SCH).forEach(function(k){var s=SCH[k];if(s.busy||now-s.at<s.every*1000)return;s.busy=true;s.at=now;LOADERS[k]().then(function(){liveDegrade(k,null)}).catch(function(e){liveDegrade(k,e.message)}).then(function(){s.busy=false})});
 if(FLt&&now-FLt>900){paintFlights((now-FLt)/1000);FLt=now}}
function aboveLive(la,lo,label){drop(ll(la,lo,1).normalize());apiGet('/api/above?lat='+la+'&lon='+lo).then(function(d){
 var tf=function(iso){return new Date(iso).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})},p=d.iss&&d.iss.passes&&d.iss.passes[0],
  iss=p?'next pass '+tf(p.start)+' · max '+p.maxElevationDeg+'° · '+p.durationMin+' min':(d.iss?'no pass in the next 24 h':'unavailable'),ac=d.aircraft?d.aircraft.within100km:'n/a',
  sun=d.sun.polar?(d.sun.polar==='day'?'Polar day':'Polar night'):'Sunrise '+tf(d.sun.sunrise)+' · Sunset '+tf(d.sun.sunset);
 infoCard(document.getElementById('abovec'),label,[['ISS',null,iss],['Aircraft within 100 km',ac],['Quakes (500 km, 24 h)',d.earthquakes?d.earthquakes.within500km24h:'n/a'],['Fire hotspots (100 km)',d.fires?d.fires.within100km:'n/a'],['Sun',null,sun]],'From public feeds; counts depend on provider coverage. Times are in your local time zone.');
 showTab('r','above');say('Above '+label+': ISS '+iss+', '+ac+' aircraft within 100 km.')}).catch(function(){say('I could not reach the data service for that spot.')})}
function buildIndex(items){var g=document.getElementById('idxg');if(!g)return;clearNode(g);items.forEach(function(it){var d=document.createElement('div');d.className='idxi';var dot=document.createElement('i');dot.style.background=it[1];d.appendChild(dot);d.appendChild(document.createTextNode(it[0]));g.appendChild(d)})}
buildIndex([['Flights','#0ea5e9'],['Satellites','#00e5ff'],['Cameras','#10b981'],['Cities','#6366f1']]);
function liveSetup(h){
 window.__sample=h.mode==='demo';window.__noDemo=false;setDataState(window.__sample?'DEMO':'PARTIAL',window.__sample?null:'connecting');try{dataSetup()}catch(e){}
 LV.fl=mkPts(20000,.028,0x0ea5e9,true);LV.sat=mkPts(6000,.038,0x00e5ff,false);LV.eq=mkPts(2500,.075,0xef4444,true);LV.fire=mkPts(8000,.038,0xf97316,false);LV.cam=mkPts(6000,.048,0x10b981,false);LV.ev=mkPts(600,.065,0xa855f7,false);LV.dis=mkPts(3000,.07,0xeab308,false);LV.out=mkPts(600,.085,0xf43f5e,false);LV.gd=mkPts(3000,.034,0x14b8a6,true);LV.al=mkPts(1500,.075,0xfbbf24,false);LV.by=mkPts(2000,.042,0x06b6d4,false);
 buildIndex([['Flights','#0ea5e9'],['Satellites','#00e5ff'],['Cameras','#10b981'],['Cities','#6366f1'],['Quakes','#ef4444'],['Fires','#f97316'],['Events','#a855f7'],['Disasters','#eab308'],['Outages','#f43f5e'],['World','#14b8a6'],['Alerts','#fbbf24'],['Buoys','#06b6d4']]);
 var box=document.querySelector('.tgs'),sec=document.querySelector('.tg[data-l="satmap"]')&&document.querySelector('.tg[data-l="satmap"]').closest('.row');
 [['q','Quakes'],['w','Fires'],['e','Events'],['d','Disasters'],['o','Outages'],['g','World events'],['al','Weather alerts'],['by','Ocean buoys']].forEach(function(pr){lay[pr[0]]=1;var row=document.createElement('div');row.className='row';var tgb=el('button','tg on',pr[1]);tgb.dataset.l=pr[0];row.appendChild(tgb);box.insertBefore(row,sec);var b=row.querySelector('.tg');b.onclick=function(){lay[pr[0]]=lay[pr[0]]?0:1;b.classList.toggle('on')}});
 EVL.length=0;SCH={flights:{every:60},satellites:{every:10},earthquakes:{every:90},fires:{every:600},events:{every:600},cctv:{every:900},disasters:{every:600},outages:{every:600},gdelt:{every:900},alerts:{every:180},buoys:{every:300},spaceWeather:{every:300},cyber:{every:600},markets:{every:120},news:{every:600},providers:{every:30}};Object.keys(SCH).forEach(function(k){SCH[k].at=0;SCH[k].busy=false});
 try{intelSetup();reconSetup()}catch(e){console.warn('[meridian] panels:',e&&e.message)}
 setupTabs();
 LIVE=true;window.__live=true;setInterval(liveTick,1000)}
function liveProbe(){return apiGet('/api/health',10000).then(function(h){if(h&&h.status==='ok'&&!window.__live)liveSetup(h)}).catch(function(e){console.info('[meridian] data service not reachable:',e&&e.message);if(MODE==='server'&&!window.__live){window.__noDemo=true;setDataState('UNAVAILABLE');setTimeout(liveProbe,20000)}})}
function liveInit(){
 if(!/^https?:$/.test(location.protocol)){setDataState('DEMO');return}
 API=(document.querySelector('meta[name=meridian-api-origin]')||{}).content||'';if(API&&!/^https:\/\/[a-z0-9.-]+(:\d+)?$/i.test(API))API='';
 if(MODE==='server'){window.__noDemo=true;EVL.length=0;setDataState('PARTIAL','connecting')}else setDataState('DEMO');
 liveProbe()}
// ===== journey: transit to mission control (six chapters) =====
function calcTops(){tops=secs.map(function(e){return e.offsetTop})}
function secPos(y){for(var k=tops.length-2;k>=0;k--){if(y>=tops[k])return Math.min(tops.length-1,k+(y-tops[k])/Math.max(1,tops[k+1]-tops[k]))}return 0}
addEventListener('resize',calcTops);setInterval(function(){if(mode==='story')calcTops()},1500);
var tun=new THREE.Group(),flashEl=document.getElementById('flash'),dipEl=document.getElementById('dip'),dv=0,curCh=-1,
 chapEl=document.getElementById('chap'),chnEl=document.getElementById('chn'),chtEl=document.getElementById('cht'),haltEl=document.getElementById('halt'),hvelEl=document.getElementById('hvel'),hsegs=[].slice.call(document.querySelectorAll('#hseg i')),hkEl=document.getElementById('hk'),
 CH=['Low orbit','Satellite belt','Debris field','Crystal corridor','Aurora arc','Mission control'],CB=[0,.178,.386,.594,.792,.95,1],
 ZS=[[0,'#0a1428'],[.14,'#0e2750'],[.19,'#03050c'],[.38,'#05070f'],[.41,'#0e0a07'],[.58,'#0b0805'],[.62,'#03111b'],[.78,'#031018'],[.81,'#020a0c'],[.93,'#030a0d'],[1,'#cfe9ff']],
 bgc=new THREE.Color(),zA=new THREE.Color(),zB=new THREE.Color(),fogO=new THREE.Fog(0x000000,14,115),keyL=new THREE.DirectionalLight(0xffffff,.8),ambL=new THREE.AmbientLight(0xffffff,.3),keyT=new THREE.Color(),
 sats=[],rocks=null,rd=[],dmx=new THREE.Object3D(),auM=null;
keyL.position.set(3,4,6);sc.add(ambL,keyL);tun.visible=false;sc.add(tun);
function zoneColor(u,out){for(var k=0;k<ZS.length-1;k++){if(u<=ZS[k+1][0]||k===ZS.length-2){var f2=Math.max(0,Math.min(1,(u-ZS[k][0])/(ZS[k+1][0]-ZS[k][0])));zA.set(ZS[k][1]);zB.set(ZS[k+1][1]);return out.lerpColors(zA,zB,f2)}}return out}
try{
function rnd2(a2,b2){return a2+Math.random()*(b2-a2)}
// gates between chapters
[-120,-225,-330,-430,-510].forEach(function(z){var g=new THREE.Mesh(new THREE.TorusGeometry(11,.05,8,120),new THREE.MeshBasicMaterial({color:0xbff3ff,transparent:true,opacity:.7,blending:THREE.AdditiveBlending,depthWrite:false,fog:false}));g.position.z=z;tun.add(g)});
// 1 low orbit: soft cloud banks
var cvC=document.createElement('canvas');cvC.width=cvC.height=128;var cx3=cvC.getContext('2d');
for(var n=0;n<26;n++){var px3=40+Math.random()*48,py3=44+Math.random()*40,r3=14+Math.random()*22,g4=cx3.createRadialGradient(px3,py3,0,px3,py3,r3);g4.addColorStop(0,'rgba(255,255,255,.5)');g4.addColorStop(1,'rgba(255,255,255,0)');cx3.fillStyle=g4;cx3.fillRect(0,0,128,128)}
var cloudTex=new THREE.CanvasTexture(cvC);
for(var n=0;n<55;n++){var cs=new THREE.Sprite(new THREE.SpriteMaterial({map:cloudTex,color:0x8fa9d8,transparent:true,opacity:rnd2(.05,.16),depthWrite:false,fog:false})),ca=Math.random()*6.283,cr=rnd2(7,24),sz=rnd2(10,26);cs.position.set(Math.cos(ca)*cr,Math.sin(ca)*cr*.6-2,rnd2(-36,-120));cs.scale.set(sz,sz*.6,1);tun.add(cs)}
// 2 satellite belt: stars + spacecraft
var stp=new Float32Array(2400*3);for(var n=0;n<2400;n++){stp[n*3]=rnd2(-70,70);stp[n*3+1]=rnd2(-45,45);stp[n*3+2]=rnd2(-100,-540)}
var sgeo=new THREE.BufferGeometry();sgeo.setAttribute('position',new THREE.BufferAttribute(stp,3));tun.add(new THREE.Points(sgeo,new THREE.PointsMaterial({color:0xffffff,size:.24,map:tex,transparent:true,opacity:.85,depthWrite:false,fog:false})));
var pc2=document.createElement('canvas');pc2.width=64;pc2.height=32;var px4=pc2.getContext('2d');px4.fillStyle='#1c2f6b';px4.fillRect(0,0,64,32);px4.strokeStyle='rgba(160,190,255,.55)';px4.lineWidth=1;for(var n=0;n<=8;n++){px4.beginPath();px4.moveTo(n*8,0);px4.lineTo(n*8,32);px4.stroke()}for(var n=0;n<=4;n++){px4.beginPath();px4.moveTo(0,n*8);px4.lineTo(64,n*8);px4.stroke()}
var panelTex=new THREE.CanvasTexture(pc2),metal=new THREE.MeshStandardMaterial({color:0xc4ccd9,metalness:.6,roughness:.35}),pan=new THREE.MeshStandardMaterial({map:panelTex,color:0xa9c0ff,metalness:.45,roughness:.4,emissive:0x0a1633});
for(var n=0;n<16;n++){var sg2=new THREE.Group();sg2.add(new THREE.Mesh(new THREE.BoxGeometry(.7,.7,1.4),metal));[-1,1].forEach(function(d){var p2=new THREE.Mesh(new THREE.BoxGeometry(3.2,1.5,.05),pan);p2.position.x=d*2.3;sg2.add(p2)});var dsh=new THREE.Mesh(new THREE.CylinderGeometry(.35,.1,.4,12),metal);dsh.position.set(0,.6,.3);sg2.add(dsh);
 var sa=Math.random()*6.283,sr=rnd2(4.5,15);sg2.position.set(Math.cos(sa)*sr,Math.sin(sa)*sr*.7,rnd2(-128,-222));sg2.rotation.set(rnd2(-.6,.6),rnd2(0,6.28),rnd2(-.5,.5));sg2.userData.s=rnd2(-.35,.35);tun.add(sg2);sats.push(sg2)}
// 3 debris field
var RN=170;rocks=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1,1),new THREE.MeshStandardMaterial({color:0x4f545f,roughness:.95,metalness:.05,flatShading:true}),RN);rocks.frustumCulled=false;
for(var n=0;n<RN;n++){var ra=Math.random()*6.283,rr=2.6+Math.pow(Math.random(),.75)*14;rd.push({x:Math.cos(ra)*rr,y:Math.sin(ra)*rr*.8,z:rnd2(-228,-325),s:.3+Math.pow(Math.random(),2.2)*2.4,a:rnd2(0,6),b:rnd2(0,6),va:rnd2(-.4,.4),vb:rnd2(-.4,.4),k:rnd2(.75,1.25)})}
tun.add(rocks);
var sun=document.createElement('canvas');sun.width=sun.height=128;var sx=sun.getContext('2d'),sgd=sx.createRadialGradient(64,64,0,64,64,64);sgd.addColorStop(0,'rgba(255,240,210,1)');sgd.addColorStop(.3,'rgba(255,190,110,.5)');sgd.addColorStop(1,'rgba(255,170,90,0)');sx.fillStyle=sgd;sx.fillRect(0,0,128,128);
var sunS=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(sun),blending:THREE.AdditiveBlending,transparent:true,depthWrite:false,fog:false}));sunS.scale.set(48,48,1);sunS.material.opacity=.6;sunS.position.set(20,11,-345);tun.add(sunS);
// 4 crystal corridor
for(var n=0;n<64;n++){var len=rnd2(6,20),rad=rnd2(.25,.9),cyg=new THREE.CylinderGeometry(rad,rad*rnd2(.55,1.05),len,6),cr2=new THREE.Group();
 cr2.add(new THREE.Mesh(cyg,new THREE.MeshStandardMaterial({color:0xa6e6ff,transparent:true,opacity:.2,roughness:.08,metalness:.25,emissive:0x07344a,side:THREE.DoubleSide,depthWrite:false})));
 cr2.add(new THREE.LineSegments(new THREE.EdgesGeometry(cyg),new THREE.LineBasicMaterial({color:0xbff3ff,transparent:true,opacity:.6,blending:THREE.AdditiveBlending})));
 var ka=Math.random()*6.283,kr=rnd2(3.4,13);cr2.position.set(Math.cos(ka)*kr,Math.sin(ka)*kr,rnd2(-352,-428));cr2.rotation.set(Math.PI/2+rnd2(-.35,.35),rnd2(-.35,.35),rnd2(0,6.28));tun.add(cr2)}
// 5 aurora arc
auM=new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,uniforms:{t:{value:0},c1:{value:new THREE.Color(0x35ffc8)},c2:{value:new THREE.Color(0x6a8cff)}},
 vertexShader:'varying vec2 v;uniform float t;void main(){v=uv;vec3 p=position;p.x+=sin(p.y*.18+t*.6+position.x*.05)*3.;p.z+=sin(position.x*.12+t*.4)*4.;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}',
 fragmentShader:'varying vec2 v;uniform vec3 c1,c2;uniform float t;void main(){float a=smoothstep(0.,.35,v.y)*smoothstep(1.,.4,v.y);float f=.55+.45*sin(v.x*28.+t*1.2)*sin(v.x*11.-t*.7);vec3 c=mix(c1,c2,v.y);gl_FragColor=vec4(c*a*f*.8,a*f*.3);}'});
for(var n=0;n<7;n++){var apl=new THREE.Mesh(new THREE.PlaneGeometry(70,34,48,8),auM);apl.position.set((n%2?1:-1)*(13+n*2.2),5,-436-n*9);apl.rotation.set(-.1,(n%2?-1:1)*.5,0);tun.add(apl)}
// 6 arrival glow
var cc2=document.createElement('canvas');cc2.width=cc2.height=128;var cg3=cc2.getContext('2d'),gr3=cg3.createRadialGradient(64,64,0,64,64,64);gr3.addColorStop(0,'rgba(255,255,255,1)');gr3.addColorStop(.35,'rgba(200,235,255,.7)');gr3.addColorStop(1,'rgba(160,215,255,0)');cg3.fillStyle=gr3;cg3.fillRect(0,0,128,128);
var core=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(cc2),blending:THREE.AdditiveBlending,transparent:true,depthWrite:false,fog:false}));core.scale.set(110,110,1);core.position.z=-575;tun.add(core);
}catch(e){rep(e)}
function updRocks(t){for(var n=0;n<rd.length;n++){var q=rd[n];dmx.position.set(q.x,q.y,q.z);dmx.rotation.set(q.a+q.va*t,q.b+q.vb*t,0);dmx.scale.set(q.s*q.k,q.s,q.s*(2-q.k));dmx.updateMatrix();rocks.setMatrixAt(n,dmx.matrix)}rocks.instanceMatrix.needsUpdate=true}
function warpFx(t,dt,st0){
 var tgF=0,tgD=0;if(st0&&wp>0){tgD=wp<.06?0:wp<.1?(wp-.06)/.04:wp<.14?1-(wp-.1)/.04:0;tgF=wp<.9?0:sm(Math.min(1,(wp-.9)/.085))}
 fv+=(tgF-fv)*(1-Math.exp(-dt*(st0?6:(arr>0?1.5:12))));flashEl.style.opacity=fv<.01?0:fv;dv+=(tgD-dv)*(1-Math.exp(-dt*14));dipEl.style.opacity=dv<.01?0:dv;
 if(!st0||wp<=0){G.visible=true;glow.visible=true;tun.visible=false;tunOn=false;sc.background=null;sc.fog=null;if(cam.fov!==40){cam.fov=40;cam.updateProjectionMatrix()}cam.rotation.z=0;document.body.classList.remove('tun','wp');curCh=-1;return}
 document.body.classList.toggle('wp',wp>.02);
 tunOn=wp>.1;tun.visible=tunOn;G.visible=!tunOn;glow.visible=!tunOn;document.body.classList.toggle('tun',tunOn);
 if(!tunOn){sc.background=null;sc.fog=null;curCh=-1;if(cam.fov!==40){cam.fov=40;cam.updateProjectionMatrix()}cam.rotation.z=0;var e1=sm(Math.min(1,wp/.1));cam.position.set(0,0,zc+(-30-zc)*e1);return}
 var u=Math.min(1,(wp-.1)/.87),zf=u-.04*sm(Math.max(0,Math.min(1,(u-.88)/.12)));
 cam.position.set(Math.sin(u*14)*1.1,Math.cos(u*11)*.7,-30-zf*505);hkEl.textContent=u>.95?'Arriving at mission control':'Keep scrolling';cam.rotation.z=Math.sin(u*9)*.1;
 var fov=40+16*u;if(Math.abs(cam.fov-fov)>.2){cam.fov=fov;cam.updateProjectionMatrix()}
 zoneColor(u,bgc);sc.background=bgc;fogO.color.copy(bgc);sc.fog=fogO;
 keyT.set(u>.38&&u<.6?0xffc58a:u>.6&&u<.8?0x9fe8ff:0xffffff);keyL.color.lerp(keyT,.05);
 var ci=u<CB[1]?0:u<CB[2]?1:u<CB[3]?2:u<CB[4]?3:u<CB[5]?4:5;
 if(ci!==curCh){curCh=ci;chnEl.textContent='0'+(ci+1);chtEl.textContent=CH[ci];chapEl.classList.remove('go');void chapEl.offsetWidth;chapEl.classList.add('go')}
 for(var k=0;k<6;k++)hsegs[k].style.setProperty('--p',Math.max(0,Math.min(1,(u-CB[k])/(CB[k+1]-CB[k]))));
 haltEl.textContent=Math.round(120*Math.pow(4000,u)).toLocaleString()+' km';hvelEl.textContent=Math.round(27600+u*12400).toLocaleString()+' km/h';
 if(u>.3&&u<.64)updRocks(t);
 if(u<.48)sats.forEach(function(g){g.rotation.y+=dt*g.userData.s});
 if(auM)auM.uniforms.t.value=t;
 if(wp>.985&&!warpGo){warpGo=true;openApp(true)}if(wp<.9)warpGo=false}
// story keyframes: z, x(globe offset), y, rotY, rotX, scale
var K=[[5.2,1.3,-.1,.3,.25],[4.9,1.45,0,2.4,.35],[5.2,-1.45,0,3.6,.1],[4.7,1.45,0,5.2,.45],[7.2,0,-2.7,6.2,.2],[5.6,0,-1.6,7.2,.1],[5.6,0,-1.6,7.2,.1]];
function sm(t){return t*t*(3-2*t)}
var cur=[],tgt=[],scrollP=0,sP=0,sY=0,secF=0,wp=0,tops=[],tunOn=false,warpGo=false,fv=0,mx=0,my=0,smx=0,smy=0,W,H,mob=false;
function size(){W=innerWidth;H=innerHeight;mob=W<760;R.setSize(W,H,false);cam.aspect=W/H;cam.updateProjectionMatrix();cam2.aspect=W/H;cam2.updateProjectionMatrix()}
addEventListener('resize',size);size();
addEventListener('pointermove',function(e){mx=e.clientX/W-.5;my=e.clientY/H-.5});
var rm=matchMedia('(prefers-reduced-motion:reduce)').matches;
function clamp(v){return Math.max(0,Math.min(1,v))}
var clock=new THREE.Clock(),active=-1;
function loop(){requestAnimationFrame(loop);try{loop2()}catch(e){rep(e)}}
function loop2(){
 var nw=performance.now(),dt=Math.min(.1,(nw-(loop2.l||nw))/1000);loop2.l=nw;dtG=dt;var t=clock.getElapsedTime(),mxs=Math.max(1,document.documentElement.scrollHeight-H);
 sY+=(scrollY-sY)*(1-Math.exp(-dt*10));sP=clamp(sY/mxs);secF=secPos(sY);wp=clamp((sY-tops[6])/Math.max(1,secs[6].offsetHeight-innerHeight),0,1);pg.style.transform='scaleX('+sP+')';smx+=(mx-smx)*(1-Math.exp(-dt*4));smy+=(my-smy)*(1-Math.exp(-dt*4));
 var s=Math.min(secF,K.length-1.0001);var i=Math.floor(s),f=sm(s-i),a=K[i],b=K[i+1]||a;
 function L(k){return a[k]+(b[k]-a[k])*f}
 var st0=mode==='story';
 if(st0){zc=L(0);cam.position.set(0,0,zc);
  G.position.x=mob?0:L(1);G.position.y=mob?L(2)*.5-.7:L(2);
  G.rotation.y=L(3)+(rm?0:t*.04)+smx*.15;G.rotation.x=L(4)+smy*.1}
 else{arr=Math.max(0,arr-dt);zc+=(appZ-zc)*(1-Math.exp(-dt*(arr>0?2.4:8.5)));cam.position.set(0,0,zc);G.position.x*=Math.exp(-dt*6);G.position.y*=Math.exp(-dt*6);G.quaternion.slerp(Q,1-Math.exp(-dt*9));if(lay.satmap)satTileUpdate()}
 try{warpFx(t,dt,st0)}catch(e){rep(e)}
 var band=function(c,mn){return Math.max(mn,1-Math.abs(secF-c))};
 var FF=st0?band(1,.18):lay.f,SS=st0?band(2,.05):lay.s,CC=st0?band(3,0):lay.c;
 fm.opacity=!demoOn()&&!st0?0:(st0?.55:.78)*FF;plane.material.opacity=!demoOn()&&!st0?0:FF;cityPts.visible=st0||!!lay.t;
 so.children.forEach(function(g){g.children[0].material.opacity=(st0?.28:.48)*SS;g.children[1].material.opacity=SS});
 camM.opacity=!demoOn()&&!st0?0:CC*(.6+.4*Math.sin(t*3));camM.size=.048+.014*Math.sin(t*3);
 glow.position.copy(G.position);
 // plane motion
 var pa=pl.attributes.position.array;for(var k=0;k<arcs.length;k++){var q=(((t*.06+k*.37+tmOff)%1+1)%1)*60,j=Math.floor(q),v=arcs[k][Math.min(60,j)];pa[k*3]=v.x;pa[k*3+1]=v.y;pa[k*3+2]=v.z}
 pl.attributes.position.needsUpdate=true;
 rings.forEach(function(o,k){var p=o.g.attributes.position.array;for(var m=0;m<o.n;m++){var an=t*o.s+m/o.n*Math.PI*2;p[m*3]=Math.cos(an)*o.r;p[m*3+1]=0;p[m*3+2]=Math.sin(an)*o.r}o.g.attributes.position.needsUpdate=true});
 var idx=Math.min(N-1,Math.round(secF));if(idx!==active){active=idx;for(var d=0;d<db.length;d++)db[d].className=d===idx?'on':'';if(mode==='story'){document.getElementById('kscroll').classList.toggle('off',idx===5);document.getElementById('ksT').textContent=idx===0?'Scroll to begin':idx===5?'Keep scrolling to fly there':'Keep scrolling';say(LINES[idx]);sayB.style.display=idx===5&&!mob?'inline-flex':'none'}}
 R.clear();R.render(sc,cam);try{astUpdate(t,i,f);R.clearDepth();R.render(sc2,cam2)}catch(e){rep(e)}}
// rings & satellites live in world-space groups that follow the globe; offset G children properly
function applyTheme3D(dk){paintGlobe(dk);landM.color.set(dk?0x5ee7ff:0x1d4ed8);landM.opacity=dk?.85:.55;landM.size=dk?.014:.009;glow.material.uniforms.k.value=dk?1.6:1.15;
 fm.color.set(dk?0x00e5ff:0x2563eb);plane.material.color.set(dk?0xff7b00:0xe11d48);
 so.children.forEach(function(g){g.children[0].material.color.set(dk?0xcfdcff:0x1e3a8a)});
 mc.color.set(dk?0xff7b00:0xe11d48);mh.color.set(dk?0xff7b00:0xe11d48);stM.opacity=dk?.85:0;if(typeof teth!=='undefined'&&teth)teth.material.color.set(dk?0xaab6cc:0x334155)}
try{liveInit()}catch(e){rep(e)}calcTops();try{applyTheme3D(isDark())}catch(e){rep(e)}t3=true;
loop();
})();
