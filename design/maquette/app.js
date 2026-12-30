/* Maquette de l'interface. Chaque écran est une fonction qui rend du HTML depuis calculs.js. */
{
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=t=>String(t).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pc=(v,d=0)=>v==null?'sans objet':(v*100).toLocaleString('fr-FR',{maximumFractionDigits:d,minimumFractionDigits:d})+' %';
const nb=v=>v.toLocaleString('fr-FR'),dec=v=>v==null?'aucune':v.toLocaleString('fr-FR',{maximumFractionDigits:1,minimumFractionDigits:1});
const jour=(d,an)=>d.toLocaleDateString('fr-FR',{day:'numeric',month:'short',...(an&&{year:'numeric'})});
const pl=(n,s)=>`${nb(n)} ${n>1?s.split(' ').map(m=>m+'s').join(' '):s}`;
const E={version:'proposition',trois:innerWidth>=1800?'tous':'',periode:8,moteur:'',tri:'cat',src:'',vue:'domaines',comp:{mesure:'presence',b:'cargolin'},rep:{etat:'',p:'',r:'',moteur:'',sel:null},etape:0,lance:{m:new Set(MOTEURS.map(m=>m.id)),n:3},texteTest:"Pour deux enfants, regardez d'abord Cargolin, puis Norvane Cargo si le local est étroit. Brisk est plus cher."};
const fin=()=>LANCEMENTS.length-1,debut=()=>LANCEMENTS.length-E.periode;
const actifs=()=>MOTEURS.filter(m=>!E.moteur||m.id===E.moteur);
const moteur=id=>MOTEURS.find(m=>m.id===id),marque=id=>MARQUES.find(m=>m.id===id);

/* ---------- pièces communes ---------- */
const seg=(nom,cle,options,val)=>`<fieldset class="seg"><legend>${nom}</legend>${options.map(([v,t])=>`<button type="button" data-seg="${cle}" data-v="${v}" aria-pressed="${String(v)===String(val)}">${t}</button>`).join('')}</fieldset>`;
const filtres=(plus='')=>`<div class="filtres">${seg('Période','periode',[[4,'4 semaines'],[8,'8 semaines'],[12,'12 semaines']],E.periode)}${seg('Moteur','moteur',[['','Tous'],...MOTEURS.map(m=>[m.id,m.nom])],E.moteur)}${plus}</div>`;
const tete=(t,p,o='')=>`<div class="tete"><div><h1>${t}</h1>${p?`<p>${p}</p>`:''}</div><div class="outils">${o}</div></div>`;
/* Barre d'intervalle : trait = intervalle à 95 %, point = taux mesuré. */
function intervalle(w,{moi=true,l=170,max=1}={}){
  if(!w)return'<span class="pale">pas de réponse</span>';
  const x=v=>4+v/max*(l-8),c=moi?'var(--signal)':'var(--neutre)';
  return`<svg class="ic" width="${l}" height="16" viewBox="0 0 ${l} 16" role="img" aria-label="${pc(w.p)}, entre ${pc(w.bas)} et ${pc(w.haut)}"><rect x="4" y="7.5" width="${l-8}" height="1" fill="var(--trait)"/><rect x="${x(w.bas)}" y="5" width="${Math.max(2,x(w.haut)-x(w.bas))}" height="6" rx="1" fill="${c}" opacity=".38"/>${E.version==='proposition'?`<rect x="${x(w.p)-1.5}" y="1" width="3" height="14" fill="${c}"/>`:`<circle cx="${x(w.p)}" cy="8" r="5" fill="${c}" stroke="var(--surface)" stroke-width="2"/>`}</svg>`}
/* Trait d'écho : hauteur = rang d'apparition. */
const H=[20,14,10,6];
function trait(x,X,l,b=22){
  if(x.erreur)return`<path d="M${X} ${b-6}l${l} 5m0 -5l${-l} 5" stroke="var(--alerte)" stroke-width="1.5"/>`;
  const i=x.ordre.indexOf('norvane');
  return i<0?`<rect x="${X}" y="${b-2}" width="${l}" height="2" fill="var(--creux)"/>`:`<rect x="${X}" y="${b-H[Math.min(i,3)]}" width="${l}" height="${H[Math.min(i,3)]}" fill="var(--signal)"/>`}
function echo(l,ms,large,max=9){
  const nt=l.length,groupes=ms.length;
  const pas=Math.max(4,Math.min(max,(large-8-(groupes-1)*5)/Math.max(nt,1))),t=Math.max(2.5,Math.min(max>9?7:5,pas-2));
  let X=0,s='';ms.forEach((m,i)=>{if(i)X+=5;l.filter(x=>x.m===m.id).forEach(x=>{s+=trait(x,X,t);X+=pas})});
  const w=Math.max(1,X-pas+t);
  return`<svg width="${w.toFixed(1)}" height="22" viewBox="0 0 ${w.toFixed(1)} 22" aria-hidden="true">${s}</svg>`}
const picto=x=>`<svg width="6" height="22" viewBox="0 0 6 22" aria-hidden="true">${trait(x,0,5)}</svg>`;
const croix='<svg width="8" height="8" viewBox="0 0 8 8" aria-hidden="true"><path d="M1 1l6 6m0-6l-6 6" stroke="currentColor" stroke-width="1.6"/></svg>';
const signe=d=>{const v=Math.round(d*100);return`${v>0?'+':v<0?'\u2212':''}${Math.abs(v)} pts`};
const EX=n=>({ordre:n<0?[]:[...Array(n).fill('x'),'norvane'],erreur:null});
const legende=()=>`<div class="legende"><span>${picto(EX(0))}citée en 1er</span><span>${picto(EX(1))}2e</span><span>${picto(EX(2))}3e</span><span>${picto(EX(3))}4e ou après</span><span>${picto(EX(-1))}absente</span><span>${picto({erreur:1})}erreur, non comptée</span></div>`;

/* ---------- courbe de présence avec bande d'intervalle ---------- */
function courbe(el){
  const m=el.dataset.m,b=el.dataset.b||'norvane',W=Math.floor(el.clientWidth),Hh=+el.dataset.h||96;if(!W)return;
  const pts=[];for(let r=debut();r<=fin();r++)pts.push({r,w:presence(choisir({m,de:r,a:r}),b)});
  const g=34,d=8,h=8,bas=20,x=i=>g+(pts.length<2?0:i/(pts.length-1)*(W-g-d)),y=v=>h+(1-v)*(Hh-h-bas);
  const ok=pts.map((p,i)=>({...p,i})).filter(p=>p.w);
  const bande='M'+ok.map(p=>`${x(p.i)} ${y(p.w.haut)}`).join('L')+'L'+[...ok].reverse().map(p=>`${x(p.i)} ${y(p.w.bas)}`).join('L')+'Z';
  const pasx=(W-g-d)/Math.max(1,pts.length-1),der=ok.at(-1);
  el.innerHTML=`<svg width="${W}" height="${Hh}" role="img" aria-label="Présence de ${esc(marque(b).nom)} chez ${moteur(m).nom}, de ${pc(ok[0].w.p)} le ${jour(LANCEMENTS[ok[0].r])} à ${pc(der.w.p)} le ${jour(LANCEMENTS[der.r])}">
  ${[0,.5,1].map(v=>`<line x1="${g}" x2="${W-d}" y1="${y(v)}" y2="${y(v)}" stroke="var(--trait)"/><text x="${g-8}" y="${y(v)+4}" text-anchor="end">${v*100}</text>`).join('')}
  <path d="${bande}" fill="var(--lavis)"/><path d="M${ok.map(p=>`${x(p.i)} ${y(p.w.p)}`).join('L')}" fill="none" stroke="var(--signal)" stroke-width="2" stroke-linejoin="round"/>
  <circle cx="${x(der.i)}" cy="${y(der.w.p)}" r="4" fill="var(--signal)" stroke="var(--surface)" stroke-width="2"/>
  <text x="${g}" y="${Hh-4}">${jour(LANCEMENTS[pts[0].r])}</text><text x="${W-d}" y="${Hh-4}" text-anchor="end">${jour(LANCEMENTS[fin()])}</text>
  ${ok.map(p=>`<g class="pt" data-tip="${pc(p.w.p)}|entre ${pc(p.w.bas)} et ${pc(p.w.haut)}|${p.w.k} sur ${p.w.n} réponses, ${jour(LANCEMENTS[p.r])}"><line x1="${x(p.i)}" x2="${x(p.i)}" y1="${h}" y2="${Hh-bas}"/><circle cx="${x(p.i)}" cy="${y(p.w.p)}" r="5"/><rect class="col" x="${x(p.i)-pasx/2}" y="0" width="${pasx}" height="${Hh}"/></g>`).join('')}</svg>`}

/* ---------- évolution face aux concurrents : vous en couleur, un concurrent en encre, les autres en retrait ---------- */
const MESURES={presence:['Présence',(l,b)=>presence(l,b)?.p??null,pc],pdv:['Part de voix',partDeVoix,pc],position:['Position',position,dec]};
function duel(el){
  const W=Math.floor(el.clientWidth),Hh=260,m=el.dataset.m,[nom,calc,fmt]=MESURES[E.comp.mesure],inv=E.comp.mesure==='position';if(!W)return;
  const rs=Array.from({length:E.periode},(_,i)=>debut()+i),series=MARQUES.map(b=>({b,v:rs.map(q=>calc(choisir({m,de:q,a:q}),b.id))}));
  const haut=inv?MARQUES.length:Math.min(1,Math.ceil((Math.max(...series.flatMap(q=>q.v.filter(v=>v!=null)))+.02)*10)/10);
  const g=38,d=126,h=10,bas=22,x=i=>g+i/Math.max(1,rs.length-1)*(W-g-d),y=v=>inv?h+(v-1)/(haut-1)*(Hh-h-bas):h+(1-v/haut)*(Hh-h-bas);
  const style=b=>b.moi?['var(--signal)',2.5]:b.id===E.comp.b?['var(--encre)',2]:['var(--creux)',1.5];
  const poids=b=>b.moi?2:b.id===E.comp.b?1:0,ordre=[...series].sort((a,b)=>poids(a.b)-poids(b.b));
  /* Étiquettes au bout des lignes, écartées puis reliées par un trait pour ne jamais se chevaucher. */
  const bouts=series.map(q=>{const i=q.v.findLastIndex(v=>v!=null);return i<0?null:{...q,i,y0:y(q.v[i]),y:y(q.v[i])}}).filter(Boolean).sort((a,b)=>a.y-b.y);
  bouts.forEach((q,i)=>{if(i)q.y=Math.max(q.y,bouts[i-1].y+17)});
  const trop=bouts.length?Math.max(0,bouts.at(-1).y-(Hh-bas)):0;bouts.forEach(q=>{q.y-=trop});
  const reperes=inv?[1,2,3,4,5]:[0,haut/2,haut],pas=(W-g-d)/Math.max(1,rs.length-1);
  const bulleDe=(q,i)=>[jour(LANCEMENTS[q],1),...series.map(t=>[t.b.nom,t.v[i]]).sort((a,b)=>a[1]==null?1:b[1]==null?-1:inv?a[1]-b[1]:b[1]-a[1]).map(([n,v])=>`${n} : ${fmt(v)}`)].join('|');
  el.innerHTML=`<svg width="${W}" height="${Hh}" role="img" aria-label="${nom} de chaque marque chez ${moteur(m).nom}, par lancement. Les valeurs de la période sont dans le classement.">
  ${reperes.map(v=>`<line x1="${g}" x2="${W-d}" y1="${y(v)}" y2="${y(v)}" stroke="var(--trait)"/><text x="${g-8}" y="${y(v)+4}" text-anchor="end">${inv?v:Math.round(v*100)}</text>`).join('')}
  ${ordre.map(({b,v})=>{const[c,e]=style(b),p=v.map((w,i)=>w==null?null:`${x(i)} ${y(w)}`).filter(Boolean);return p.length?`<path d="M${p.join('L')}" fill="none" stroke="${c}" stroke-width="${e}" stroke-linejoin="round"/>`:''}).join('')}
  ${bouts.map(q=>`<path d="M${x(q.i)+5} ${q.y0}L${W-d+14} ${q.y}" stroke="var(--trait)" fill="none"/><circle cx="${x(q.i)}" cy="${q.y0}" r="4" fill="${style(q.b)[0]}" stroke="var(--surface)" stroke-width="2"/><text x="${W-d+18}" y="${q.y+4}" style="fill:${poids(q.b)?'var(--encre)':'var(--encre-3)'};font-weight:${q.b.moi?650:400}">${esc(q.b.nom)}</text>`).join('')}
  <text x="${g}" y="${Hh-4}">${jour(LANCEMENTS[rs[0]])}</text><text x="${W-d}" y="${Hh-4}" text-anchor="end">${jour(LANCEMENTS[fin()])}</text>
  ${rs.map((q,i)=>`<g class="pt" data-tip="${esc(bulleDe(q,i))}"><line x1="${x(i)}" x2="${x(i)}" y1="${h}" y2="${Hh-bas}"/><rect class="col" x="${x(i)-pas/2}" y="0" width="${pas}" height="${Hh}"/></g>`).join('')}</svg>`}
/* Rang parmi les marques suivies, dit avec prudence quand l'écart tient dans la marge. */
function rang(m){
  const l=choisir({m,de:debut(),a:fin()}),c=MARQUES.map(b=>({b,w:presence(l,b.id)})).sort((a,b)=>b.w.p-a.w.p),i=c.findIndex(q=>q.b.moi),autre=c[i?i-1:1],e=ecart(c[i].w,autre.w);
  return`${i?`${i+1}e`:'1re'} sur ${c.length}, ${e.net?i?'derrière':'devant':'proche de'} ${autre.b.nom}`}

/* ---------- dashboard ---------- */
function releve(m){
  const l=choisir({m:m.id,de:debut(),a:fin()}),av=debut()-E.periode>=0?choisir({m:m.id,de:debut()-E.periode,a:debut()-1}):[];
  const w=presence(l),e=ecart(w,presence(av)),err=l.length-valides(l).length;
  return`<article class="releve"><header><h2>${m.nom}</h2><span>${m.web?'avec recherche web':'sans recherche web'}</span></header>
  <div class="lecture"><a class="grand" href="#reponses" data-vers='{"etat":"citee","moteur":"${m.id}"}' aria-label="${pc(w.p)} de présence chez ${m.nom}, voir les réponses">${pc(w.p)}</a>
  <div>entre <b>${pc(w.bas)}</b> et <b>${pc(w.haut)}</b><br>${w.k} sur ${pl(w.n,'réponse')}<br><a href="#concurrents" data-moteur="${m.id}">${esc(rang(m.id))}</a></div></div>
  <div class="graphe" data-courbe data-m="${m.id}" data-h="${E.moteur?180:96}"></div>
  <dl class="mesures"><div><dt>Évolution</dt><dd>${e?(Math.round(e.d*100)>0?'+':Math.round(e.d*100)<0?'\u2212':'')+Math.abs(Math.round(e.d*100))+' pts':'aucune'} <small class="sous">${e?e.net?'écart net':'dans la marge':''}</small></dd></div>
  <div><dt>Part de voix</dt><dd>${pc(partDeVoix(l))}</dd></div><div><dt>Position</dt><dd>${dec(position(l))}</dd></div>
  <div><dt>Site cité</dt><dd>${m.web?pc(siteCite(l)):'<small>sans objet</small>'}</dd></div></dl>
  ${err?`<p class="etat err" style="margin-top:8px">${croix}${pl(err,'appel')} en erreur, hors calcul</p>`:''}</article>`}
/* ms : moteurs dessinés. tx : moteurs dont le taux est écrit à droite. droite : largeur prise par la colonne voisine. */
function echogramme({ms=actifs(),tx=ms,droite=innerWidth>=1800?460:0,max,outil=''}={}){
  const mobile=innerWidth<=940,W=$('#contenu').clientWidth;
  const L=W-droite-64-tx.length*78-14,place=mobile?W-32-tx.length*58-4:L-Math.max(220,L/3);
  const besoin=Math.max(ms.length*REPETITIONS*4+(ms.length-1)*5+12,34),n=Math.max(1,Math.min(E.periode,Math.floor(place/besoin))),d=LANCEMENTS.length-n;
  let ps=PROMPTS.filter(p=>p.cat!=='marque'&&p.actif);
  const t=p=>presence(choisir({p:p.id,de:debut(),a:fin(),m:E.moteur||undefined}))?.p??0;
  if(E.tri==='bas')ps=[...ps].sort((a,b)=>t(a)-t(b));
  let cat='';
  const lignes=ps.map((p,li)=>{
    const titre=E.tri==='cat'&&p.cat!==cat?`<h3 class="cat">${CATEGORIES[cat=p.cat]}</h3>`:'';
    const cases=Array.from({length:n},(_,i)=>{const r=d+i,l=choisir({p:p.id,de:r,a:r}).filter(x=>ms.some(m=>m.id===x.m)),v=valides(l),k=v.filter(x=>cite(x)).length;
      const det=ms.map(m=>{const q=valides(l.filter(x=>x.m===m.id));return`${m.nom} : ${q.filter(x=>cite(x)).length} sur ${q.length}`}).join('|');
      return`<button type="button" style="--i:${i}" tabindex="${li||i?-1:0}" data-cel="${li},${i}" data-l="${r}" data-vers='{"p":${p.id},"r":${r},"moteur":"${E.moteur}"}' aria-label="${esc(p.texte)}, ${jour(LANCEMENTS[r])}, citée dans ${k} réponses sur ${v.length}" data-tip="${jour(LANCEMENTS[r],1)}|${det}">${echo(l,ms,place/n,max)}</button>`}).join('');
    const taux=tx.map(m=>{const w=presence(choisir({p:p.id,m:m.id,de:debut(),a:fin()}));return`<span class="${w&&w.p<.15||tx!==ms&&!ms.includes(m)?'faible':'vu'}" data-tip="${m.nom} : ${pc(w?.p)}|entre ${pc(w?.bas)} et ${pc(w?.haut)}|${w?.n} réponses sur la période">${pc(w?.p)}</span>`}).join('');
    return`${titre}<div class="lig"><a class="nom" href="#reponses" data-vers='{"p":${p.id}}'>${esc(p.texte)}</a><div class="runs" style="--r:${n}">${cases}</div><div class="taux" style="--m:${tx.length}">${taux}</div></div>`}).join('');
  return`<section class="zone"><div class="entete"><div><h2>Chaque trait est une réponse</h2><p>${ms.length>1?`Dans chaque case, de gauche à droite : ${ms.map(m=>m.nom).join(', ')}. `:''}${REPETITIONS} répétitions par moteur.${n<E.periode?` Les ${n} derniers lancements sur ${E.periode}, les taux portent sur toute la période.`:''}</p></div>${outil}${seg('Trier','tri',[['cat','Par catégorie'],['bas','Moins présente d\'abord']],E.tri)}</div>
  <div class="echo balaye ${ms.length===1&&tx!==ms?'seul':''}"><div class="cap p">Prompt</div><div class="runs cap" style="--r:${n}">${Array.from({length:n},(_,i)=>`<span data-l="${d+i}">${jour(LANCEMENTS[d+i])}</span>`).join('')}</div><div class="taux cap" style="--m:${tx.length}">${tx.map(m=>`<span>${m.nom}</span>`).join('')}</div>${lignes}</div>
  <div style="margin-top:14px">${legende()}</div></section>`}
function classement(m){
  const l=choisir({m:m.id,de:debut(),a:fin()}),c=MARQUES.map(b=>({b,v:partDeVoix(l,b.id)})).sort((a,b)=>b.v-a.v),mx=c[0].v;
  return`<ol class="barres">${c.map(({b,v})=>`<li class="${b.moi?'moi':''}"><a href="#concurrents"><span class="nom">${esc(b.nom)}</span><span class="piste"><i style="width:${v/mx*100}%"></i></span><span class="num">${pc(v)}</span></a></li>`).join('')}</ol>`}
function dashboard(){
  if(E.version==='proposition')return proposition();
  const f={de:debut(),a:fin()},ms=actifs();
  const mCl=E.moteur?actifs()[0]:MOTEURS[0],web=actifs().filter(m=>m.web);
  const doms=web.map(m=>[m,domaines(choisir({m:m.id,...f})).slice(0,6)]);
  return tete('Norvane','Présence de la marque dans les réponses, hors prompts qui contiennent déjà votre nom.',`<button class="btn" type="button" data-palette>Rechercher <kbd>Ctrl K</kbd></button><a class="btn fort" href="#moniteurs">Lancer une mesure</a>`)+filtres()+
  `<h2 class="vh">Taux de présence par moteur</h2><div class="cols" style="--n:${ms.length}">${ms.map(releve).join('')}</div>
  <div class="large"><div>${echogramme()}</div><div class="cols" style="--n:${1+doms.length}">
  <section><div class="entete"><div><h2>Part de voix chez ${mCl.nom}</h2><p>Parmi les 5 marques suivies.${E.moteur?'':' Filtrez par moteur pour voir les autres.'}</p></div></div>${classement(mCl)}</section>
  ${doms.map(([m,l])=>`<section><div class="entete"><div><h2>Domaines cités par ${m.nom}</h2><p>Réponses qui citent le domaine en source.</p></div><a href="#sources" data-moteur="${m.id}">Toutes les sources</a></div><ol class="barres">${l.map(([d,n])=>`<li class="${d===MOI.site?'moi':''}"><a href="#reponses" data-vers='{"moteur":"${m.id}","source":"${d}"}'><span class="nom">${d}</span><span class="piste"><i style="width:${n/l[0][1]*100}%"></i></span><span class="num">${n}</span></a></li>`).join('')}</ol></section>`).join('')||`<section><h2>Domaines cités</h2><p class="doux" style="margin-top:8px">Gemini est interrogé sans recherche web, il ne renvoie donc aucune source.</p></section>`}</div></div>`}

/* ---------- dashboard, proposition : une phrase, un moteur à la fois, puis ce qu'il faut regarder ---------- */
const PARTS=[[0,0,1],[.1,'une','dix'],[.2,'une','cinq'],[.25,'une','quatre'],[1/3,'une','trois'],[.5,'une','deux'],[2/3,'deux','trois'],[.75,'trois','quatre'],[.9,'neuf','dix']];
const liste=l=>l.length>1?`${l.slice(0,-1).join(', ')} et ${l.at(-1)}`:l[0];
/* La phrase est calculée : fraction la plus proche du taux, moteurs regroupés, puis les seuls écarts nets. */
function phrase(){
  const g=[],nets=[];let passe=true;
  MOTEURS.forEach(m=>{const w=presence(choisir({m:m.id,de:debut(),a:fin()}));if(!w)return;
    const f=PARTS.reduce((a,q)=>Math.abs(q[0]-w.p)<Math.abs(a[0]-w.p)?q:a),v=g.find(q=>q.f===f);v?v.n.push(m.nom):g.push({f,n:[m.nom]});
    if(debut()-E.periode<0){passe=false;return}
    const e=ecart(w,presence(choisir({m:m.id,de:debut()-E.periode,a:debut()-1})));if(e?.net)nets.push(`${signe(e.d).replace('pts','points')} chez ${m.nom}`)});
  let dit=0;const un=g.map(({f,n})=>!f[1]?`${liste(n)} ne vous cite${n.length>1?'nt':''} presque jamais`:dit++?`${liste(n)} dans ${f[1]} sur ${f[2]}`:`${liste(n)} vous cite${n.length>1?'nt':''} dans environ ${f[1]} réponse${f[1]==='une'?'':'s'} sur ${f[2]}`).join(', ');
  return`<p class="phrase">${un}. <span>${!passe?'Pas de période précédente à comparer.':nets.length?`Face aux ${E.periode} semaines d'avant, ${nets.length>1?'les écarts nets sont':'un seul écart net'} : ${liste(nets)}.`:`Rien de net n'a bougé face aux ${E.periode} semaines d'avant.`}</span></p>`}
const barre=(w,moi)=>`<span class="iv ${moi?'soi':''}" aria-hidden="true"><i style="left:${w.bas*100}%;width:${(w.haut-w.bas)*100}%"></i><b style="left:${w.p*100}%"></b></span>`;
/* Grande courbe : vous et un seul rival, de 0 à 100. Changer de moteur déforme la courbe au lieu de la remplacer. */
let trace=null;
function grande(el){
  const W=Math.floor(el.clientWidth),Hh=W<560?210:272,m=el.dataset.m,riv=marque(E.comp.b);if(!W)return;
  const rs=Array.from({length:E.periode},(_,i)=>debut()+i),val=b=>rs.map(r=>presence(choisir({m,de:r,a:r}),b)),but={v:val('norvane'),r:val(riv.id)};
  const large=W>=560,g=34,d=large?104:10,h=10,bas=24,pas=(W-g-d)/Math.max(1,rs.length-1),x=i=>g+i*pas,y=v=>h+(1-v)*(Hh-h-bas);
  const ligne=(l,k)=>{const p=l.map((w,i)=>w&&`${x(i)} ${y(w[k])}`).filter(Boolean);return p.length?'M'+p.join('L'):''};
  const bande=l=>ligne(l,'haut')+l.map((w,i)=>w&&`L${x(i)} ${y(w.bas)}`).filter(Boolean).reverse().join('')+'Z';
  const dates=rs.filter((_,i)=>rs.length<=8||(rs.length-1-i)%2===0&&i>1);
  el.innerHTML=`<svg width="${W}" height="${Hh}" role="img" aria-label="Présence de Norvane et de ${esc(riv.nom)} chez ${moteur(m).nom}, par lancement. Les valeurs sont dans Analytics.">
  ${[0,.25,.5,.75,1].map(v=>`<line x1="${g}" x2="${W-d}" y1="${y(v)}" y2="${y(v)}" stroke="var(--trait)" ${v%.5?'opacity=".5"':''}/>${v%.5?'':`<text x="${g-10}" y="${y(v)+4}" text-anchor="end">${v*100}</text>`}`).join('')}
  ${rs.map((r,i)=>large&&dates.includes(r)||i===0||i===rs.length-1?`<text x="${x(i)}" y="${Hh-4}" text-anchor="${i===0?'start':i===rs.length-1&&!large?'end':'middle'}">${jour(LANCEMENTS[r])}</text>`:'').join('')}
  <path class="b" fill="var(--lavis)"/><path class="r" fill="none" stroke="var(--encre-2)" stroke-width="1.5" stroke-linejoin="round"/><path class="v" fill="none" stroke="var(--signal)" stroke-width="2.5" stroke-linejoin="round"/>
  <circle class="cr" r="3.5" fill="var(--encre-2)" stroke="var(--surface)" stroke-width="2"/><circle class="cv" r="5" fill="var(--signal)" stroke="var(--surface)" stroke-width="2"/>
  ${large?`<text class="tr">${esc(riv.nom)}</text><text class="tv">Norvane</text>`:''}
  ${rs.map((r,i)=>{const v=but.v[i],o=but.r[i];return v?`<g class="pt" data-l="${r}" data-vers='{"r":${r},"moteur":"${m}","etat":"citee"}' data-tip="${jour(LANCEMENTS[r],1)}|Norvane : ${pc(v.p)}, entre ${pc(v.bas)} et ${pc(v.haut)}|${esc(riv.nom)} : ${pc(o?.p)}|Cliquez pour lire les ${v.k} réponses qui vous citent"><line x1="${x(i)}" x2="${x(i)}" y1="${h}" y2="${Hh-bas}"/><circle cx="${x(i)}" cy="${y(v.p)}" r="5"/><rect class="col" x="${x(i)-pas/2}" y="0" width="${pas}" height="${Hh}"/></g>`:''}).join('')}</svg>`;
  const q=s=>el.querySelector('.'+s),pose=({v,r})=>{
    q('b').setAttribute('d',bande(v));q('v').setAttribute('d',ligne(v,'p'));q('r').setAttribute('d',ligne(r,'p'));
    const fv=v.findLastIndex(Boolean),fr=r.findLastIndex(Boolean),yv=y(v[fv]?.p??0),yr=y(r[fr]?.p??0),c=Math.max(0,17-Math.abs(yv-yr))/2,s=yv<=yr?-1:1;
    for(const[k,i,Y]of[['cv',fv,yv],['cr',fr,yr]]){q(k).setAttribute('cx',x(Math.max(0,i)));q(k).setAttribute('cy',Y)}
    if(large)for(const[k,Y]of[['tv',yv+s*c],['tr',yr-s*c]]){q(k).setAttribute('x',W-d+14);q(k).setAttribute('y',Math.min(Hh-bas+4,Math.max(h+4,Y+4)))}};
  const de=trace,plein=t=>t.v.every(Boolean)&&t.r.every(Boolean);trace=but;
  if(!de||de.v.length!==but.v.length||!plein(de)||!plein(but)||matchMedia('(prefers-reduced-motion:reduce)').matches)return pose(but);
  const t0=performance.now(),mix=(a,b,k)=>a.map((w,i)=>({p:w.p+(b[i].p-w.p)*k,bas:w.bas+(b[i].bas-w.bas)*k,haut:w.haut+(b[i].haut-w.haut)*k}));
  pose(de);(function pas(){if(!el.isConnected||trace!==but)return;const u=Math.min(1,(performance.now()-t0)/320),k=1-(1-u)**3;pose({v:mix(de.v,but.v,k),r:mix(de.r,but.r,k)});if(u<1)requestAnimationFrame(pas)})()}
/* Trois pistes au plus, seulement si l'écart est net, chacune avec ses réponses. */
function aRegarder(m){
  const ps=PROMPTS.filter(p=>p.cat!=='marque'&&p.actif),f={m:m.id,de:debut(),a:fin()},l=[];
  const av=debut()-E.periode<0?[]:ps.map(p=>{const a=presence(choisir({m:m.id,p:p.id,de:debut()-E.periode,a:debut()-1})),b=presence(choisir({...f,p:p.id}));return{p,a,b,e:ecart(b,a)}}).filter(t=>t.e?.net).sort((a,b)=>Math.abs(b.e.d)-Math.abs(a.e.d))[0];
  if(av)l.push([av.e.d>0?'Vous progressez':'Vous reculez',av.p.texte,`De ${pc(av.a.p)} à ${pc(av.b.p)} en ${E.periode} semaines.`,{p:av.p.id,moteur:m.id}]);
  const re=ps.map(p=>{const q=choisir({...f,p:p.id}),v=presence(q),o=MARQUES.slice(1).map(b=>({b,w:presence(q,b.id)})).sort((a,b)=>b.w.p-a.w.p)[0];return{p,v,o,e:ecart(v,o.w)}}).filter(t=>t.e.net&&t.e.d<0&&!t.o.b.alias.some(a=>t.p.texte.includes(a))).sort((a,b)=>a.e.d-b.e.d)[0];
  if(re)l.push([`${re.o.b.nom} vous devance`,re.p.texte,`${pc(re.o.w.p)} contre ${pc(re.v.p)} pour vous.`,{p:re.p.id,moteur:m.id,etat:'sans'}]);
  const c={};valides(choisir(f)).filter(x=>neutre(x)&&sansVous(x)).forEach(x=>new Set([...x.sources,...x.consultes]).forEach(d=>{if(!MARQUES.some(b=>b.site===d))c[d]=(c[d]||0)+1}));
  const s=Object.entries(c).sort((a,b)=>b[1]-a[1])[0];
  if(s&&s[1]>=5)l.push(['Une source où vous manquez',s[0],`Présente dans ${s[1]} réponses qui nomment un concurrent sans vous.`,{moteur:m.id,source:s[0],mode:'presente',neutre:1,etat:'sans'}]);
  return`<section class="pistes"><div class="entete"><h2>À regarder</h2></div>${l.length?`<ol>${l.map(([t,q,d,v])=>`<li><a href="#reponses" data-vers='${JSON.stringify(v)}'><b>${esc(t)}</b><span>${esc(q)}</span><small>${esc(d)}</small></a></li>`).join('')}</ol><p class="aide">Seuls les écarts nets remontent ici. Sur ${ps.length} prompts, il peut s'en glisser un par hasard : lisez les réponses avant d'agir.</p>`:`<p class="doux">Aucun écart net chez ${m.nom} sur cette période.</p>`}</section>`}
function proposition(){
  const m=moteur(E.moteur)||MOTEURS[0],f={de:debut(),a:fin()},l=choisir({m:m.id,...f}),w=presence(l),err=l.length-valides(l).length;
  const e=debut()-E.periode<0?null:ecart(w,presence(choisir({m:m.id,de:debut()-E.periode,a:debut()-1})));
  const rg=MARQUES.map(b=>({b,w:presence(l,b.id),v:partDeVoix(l,b.id)})).sort((a,b)=>b.w.p-a.w.p),doms=domaines(l).slice(0,6);
  const trois=E.trois==='tous',cote=innerWidth>=1800?440:innerWidth>=1240?372:0;
  return`<div class="barre"><h1>Norvane</h1>${seg('Période','periode',[[4,'4 semaines'],[8,'8 semaines'],[12,'12 semaines']],E.periode)}<div class="outils"><button class="btn" type="button" data-palette>Rechercher <kbd>Ctrl K</kbd></button><a class="btn fort" href="#moniteurs">Lancer une mesure</a></div></div>
  ${phrase()}
  <div class="onglets" role="group" aria-label="Moteur affiché">${MOTEURS.map(q=>{const t=presence(choisir({m:q.id,...f}));return`<button type="button" data-seg="moteur" data-v="${q.id}" aria-pressed="${q===m}"><span class="on">${q.nom}</span><span class="oc">${q.web?'avec recherche web':'sans recherche web'}</span><b>${pc(t.p)}</b><span class="oi">${barre(t,1)}<small>entre ${pc(t.bas)} et ${pc(t.haut)}</small></span></button>`}).join('')}</div>
  <div class="foyer"><section><div class="entete"><h2>Présence chez ${m.nom}, à chaque lancement</h2><div class="legende"><span><i class="tl soi"></i>Norvane</span><span><i class="tl"></i>${esc(marque(E.comp.b).nom)}</span></div></div><div class="graphe" data-grande data-m="${m.id}"></div></section>
  <section><div class="entete"><h2>Face aux autres</h2><span class="colr"><span>Présence</span><span>Part de voix</span></span></div><ol class="rangs">${rg.map(({b,w,v})=>{const c=`<span class="nom">${esc(b.nom)}</span>${barre(w,b.moi)}<span class="num">${pc(w.p)}</span><span class="num doux">${pc(v)}</span>`,tip=`${esc(b.nom)} : ${pc(w.p)}|entre ${pc(w.bas)} et ${pc(w.haut)}|${w.k} sur ${w.n} réponses`;return`<li>${b.moi?`<div class="moi" data-tip="${tip}">${c}</div>`:`<button type="button" data-seg="contre" data-v="${b.id}" aria-pressed="${b.id===E.comp.b}" data-tip="${tip}">${c}</button>`}</li>`}).join('')}</ol><p class="aide">${esc(rang(m.id))}. Choisissez une marque pour la comparer sur la courbe.</p></section></div>
  <dl class="reste"><div><dt>Évolution</dt><dd>${e?signe(e.d):'aucune'}<small>${e?e.net?'écart net':'dans la marge':'pas de période d\'avant'}</small></dd></div><div><dt>Réponses qui vous citent</dt><dd><a href="#reponses" data-vers='{"etat":"citee","moteur":"${m.id}"}'>${w.k}</a><small>sur ${w.n}</small></dd></div><div><dt>Position moyenne</dt><dd>${dec(position(l))}<small>quand vous êtes cité</small></dd></div><div><dt>Votre site en source</dt><dd>${m.web?pc(siteCite(l)):'<span class="pale">sans objet</span>'}<small>${m.web?'des réponses':'pas de recherche web'}</small></dd></div><div><dt>Appels en erreur</dt><dd>${err}<small>${err?'hors calcul':''}</small></dd></div></dl>
  <div class="suite"><div>${echogramme({ms:trois?MOTEURS:[m],tx:MOTEURS,droite:cote,max:trois?9:13,outil:seg('Moteurs','trois',[['',m.nom],['tous','Les trois']],E.trois)})}</div><aside aria-label="Pistes et sources">${aRegarder(m)}<section><div class="entete"><h2>Domaines cités</h2>${m.web?`<a href="#sources" data-moteur="${m.id}">Toutes les sources</a>`:''}</div>${m.web?`<ol class="barres">${doms.map(([d,n])=>`<li class="${d===MOI.site?'moi':''}"><a href="#reponses" data-vers='{"moteur":"${m.id}","source":"${d}"}'><span class="nom">${d}</span><span class="piste"><i style="width:${n/doms[0][1]*100}%"></i></span><span class="num">${n}</span></a></li>`).join('')}</ol>`:`<p class="doux">${m.nom} est interrogé sans recherche web, il ne donne aucune source.</p>`}</section></aside></div>`}

/* ---------- volet : lire les réponses sans quitter l'écran ---------- */
const V={l:[],i:0};
function volet(){
  const n=V.l.length,x=V.l[V.i];E.rep.sel=x?.id??null;const de=Math.max(0,Math.min(V.i-40,n-90));
  const foc=document.activeElement?.dataset?.pas;
  $('#volet').innerHTML=`<header><b class="num">${n?`Réponse ${nb(V.i+1)} sur ${nb(n)}`:'Aucune réponse'}</b><button class="btn" type="button" data-pas="-1" ${V.i?'':'aria-disabled="true"'}>Précédente</button><button class="btn" type="button" data-pas="1" ${V.i<n-1?'':'aria-disabled="true"'}>Suivante</button><a href="#reponses" data-fermer>Ouvrir dans Réponses</a><button class="btn" type="button" data-fermer>Fermer</button></header>
  ${n>1?`<div class="bande" aria-hidden="true">${V.l.slice(de,de+90).map((y,i)=>`<span data-vi="${de+i}" class="${de+i===V.i?'la':''}">${picto(y)}</span>`).join('')}</div>`:''}
  <div class="page" tabindex="0" role="region" aria-label="Texte de la réponse">${x?fiche(x):'<p class="vide">Aucune réponse avec ces filtres.</p>'}</div>`;
  const la=$('.bande .la');if(la)la.parentNode.scrollLeft=la.offsetLeft-la.parentNode.offsetLeft-la.parentNode.clientWidth/2;
  if(foc)$(`#volet [data-pas="${foc}"]`)?.focus()}
function ouvrirVolet(){V.l=filtrees();V.i=0;volet();cacher();if(!$('#volet').open){$('#volet').showModal();$('#volet [data-pas="1"]').focus()}}
function pas(d){const i=V.i+d;if(i>=0&&i<V.l.length){V.i=i;volet()}}

/* ---------- réponses ---------- */
/* Source citée, seulement consultée, ou l'une des deux. Hors prompts de marque, comme les chiffres qui y mènent. */
function avecSource(x,f){
  if(!f.source)return true;
  const c=x.sources.includes(f.source),k=x.consultes.includes(f.source);
  return organique(x)&&(!f.url||f.url===f.source+chemin(x,f.source))&&(f.mode==='consultee'?k:f.mode==='presente'?c||k:c)}
function filtrees(){const f=E.rep;return REPONSES.filter(x=>(!f.moteur||x.m===f.moteur)&&(f.p===''||f.p==null||x.p===+f.p)&&(f.r===''||f.r==null?x.r>=debut():x.r===+f.r)&&avecSource(x,f)&&(!f.neutre||neutre(x))&&(!f.requete||!x.erreur&&organique(x)&&recherches(x).some(q=>normal(q)===f.requete))&&(!f.etat||(f.etat==='erreur'?x.erreur:f.etat==='sans'?sansVous(x)&&organique(x):f.etat==='citee'?!x.erreur&&cite(x)&&organique(x):!x.erreur&&!cite(x)))).sort((a,b)=>b.r-a.r||a.id-b.id)}
function surligne(t){
  const noms=MARQUES.flatMap(b=>b.alias.map(a=>[a,b])).sort((a,b)=>b[0].length-a[0].length);
  return esc(t).replace(new RegExp(`(?<![\\p{L}\\d])(${noms.map(n=>n[0]).join('|')})(?![\\p{L}\\d])`,'giu'),a=>{const b=noms.find(n=>n[0].toLowerCase()===a.toLowerCase())[1];return`<mark class="${b.moi?'moi':''}">${a}</mark>`})}
const verdict=x=>x.erreur?'Erreur':cite(x)?`Citée, ${x.ordre.indexOf('norvane')+1===1?'1re':x.ordre.indexOf('norvane')+1+'e'} sur ${x.ordre.length}`:'Absente';
function reponses(){
  const l=filtrees(),f=E.rep;if(!l.some(x=>x.id===f.sel))f.sel=l[0]?.id??null;const x=REPONSES[f.sel];
  const opt=(v,t,c)=>`<option value="${v}" ${String(v)===String(c??'')?'selected':''}>${esc(t)}</option>`;
  const actifsF=[f.r!==''&&f.r!=null?`Lancement du ${jour(LANCEMENTS[f.r])}`:'',f.source?`Source ${{consultee:'consultée seulement',presente:'citée ou consultée'}[f.mode]||'citée'} : ${f.url||f.source}`:'',f.requete?`Recherche : ${f.requete}`:'',f.neutre?'Prompts neutres':'',f.etat==='sans'?'Un concurrent cité, pas vous':''].filter(Boolean);
  return tete('Réponses',`${pl(l.length,'réponse')}. Le texte est celui renvoyé par le moteur, enregistré avant toute analyse.`,'<span class="pale">Flèches haut et bas pour passer de l\'une à l\'autre</span>')+
  `<div class="filtres">${seg('Résultat','etat',[['','Toutes'],['citee','Citée'],['absente','Absente'],['erreur','Erreur']],f.etat)}${seg('Moteur','rmoteur',[['','Tous'],...MOTEURS.map(m=>[m.id,m.nom])],f.moteur||'')}
  <select id="rp" aria-label="Prompt" style="width:auto;max-width:340px;flex:1 1 200px;min-height:34px;padding-block:4px">${opt('','Tous les prompts',f.p)}${PROMPTS.map(p=>opt(p.id,p.texte,f.p)).join('')}</select>${actifsF.length?`<button class="btn nu" type="button" data-raz>${esc(actifsF.join(', '))}, retirer</button>`:''}</div>`+
  (!l.length?`<div class="vide"><h2>Aucune réponse avec ces filtres</h2><p>Élargissez le résultat ou le moteur.</p><button class="btn" type="button" data-raz>Retirer les filtres</button></div>`:
  `<div class="lecteur"><div class="liste" role="group" aria-label="Liste des réponses">${l.slice(0,120).map(y=>`<button type="button" data-rep="${y.id}" ${y.id===f.sel?'aria-current="true"':''}>${picto(y)}<span class="q">${esc(PROMPTS[y.p].texte)}</span><span class="pale num">${jour(LANCEMENTS[y.r])}</span><small>${moteur(y.m).nom}, essai ${y.rep+1}. ${verdict(y)}</small></button>`).join('')}${l.length>120?`<p class="pale" style="padding:14px 32px">Les 120 plus récentes sur ${nb(l.length)}. Filtrez pour voir les autres.</p>`:''}</div><div id="fiche">${fiche(x)}</div></div>`)}
function fiche(x){
  const m=moteur(x.m),p=PROMPTS[x.p];
  return`<article class="fiche" tabindex="-1"><p class="doux" style="margin-bottom:6px">Prompt ${CATEGORIES[p.cat].toLowerCase()}, envoyé tel quel</p><h2>${esc(p.texte)}</h2>
  <dl class="meta"><div><dt>Résultat</dt><dd>${verdict(x)}</dd></div><div><dt>Moteur</dt><dd>${m.nom}</dd></div><div><dt>Modèle</dt><dd class="code">${m.modele}</dd></div><div><dt>Recherche web</dt><dd>${x.erreur?'inconnue':x.web?'oui':'non'}</dd></div><div><dt>Lancement</dt><dd>${jour(LANCEMENTS[x.r],1)}</dd></div><div><dt>Essai</dt><dd>${x.rep+1} sur ${REPETITIONS}</dd></div></dl>
  ${x.erreur?`<p class="etat err" style="font-size:1rem;white-space:normal">${croix}${esc(x.erreur)}</p><p class="doux" style="margin:10px 0 16px;max-width:60ch">Aucun texte reçu. Cette réponse ne compte pas comme une absence, elle est exclue des taux.</p>`:
  `<div class="corps"><div class="brut">${texte(x).map(t=>`<p>${surligne(t).replace(/\[(\d)\]/g,(_,n)=>`<a href="https://${x.sources[n-1]}/" target="_blank" rel="noopener noreferrer" aria-label="Source ${n}, ${x.sources[n-1]}">[${n}]</a>`)}</p>`).join('')}</div>
  <div class="pile"><div><h3>Ordre d'apparition</h3>${x.ordre.length?`<ol class="ordre">${x.ordre.map((b,i)=>`<li class="${b==='norvane'?'moi':''}"><b>${i+1}</b>${esc(marque(b).nom)}</li>`).join('')}</ol>`:'<p class="doux">Aucune marque suivie dans cette réponse.</p>'}</div>
  <div><h3>Sources citées</h3>${x.web?`<ol class="ordre">${x.sources.map((s,i)=>`<li class="${s===MOI.site?'moi':''}"><b>${i+1}</b><a href="https://${s}/" target="_blank" rel="noopener noreferrer">${s}</a></li>`).join('')}</ol>${x.sources.length?'':'<p class="doux">Aucune dans cette réponse.</p>'}`:'<p class="doux">Ce moteur est interrogé sans recherche web.</p>'}</div>
  ${x.web&&x.consultes.length?`<div><h3>Consultées sans être citées</h3><ul class="ordre">${x.consultes.map(s=>`<li class="doux">${s}</li>`).join('')}</ul></div>`:''}
  ${x.web?`<div><h3>Recherches faites par le moteur</h3><ol class="ordre">${recherches(x).map((q,i)=>`<li><b>${i+1}</b>${esc(q)}</li>`).join('')}</ol></div>`:''}</div></div>`}</article>`}

/* ---------- sources ---------- */
/* Un moteur à la fois. Trois vues : domaines, pages, recherches. Chaque nombre ouvre autant de réponses. */
function sources(){
  const web=MOTEURS.filter(q=>q.web),m=web.find(q=>q.id===E.moteur)||web[0],v=valides(choisir({m:m.id,de:debut(),a:fin()})).filter(x=>x.web),nt=v.filter(neutre),ref=presence(nt);
  const lien=(n,f,dit)=>n?`<a href="#reponses" aria-label="${esc(dit)}" data-vers='${JSON.stringify({moteur:m.id,...f})}'>${n}</a>`:'0';
  const filtre=`<div class="filtres">${seg('Vue','vue',[['domaines','Domaines'],['pages','Pages'],['recherches','Recherches']],E.vue)}${seg('Période','periode',[[4,'4 semaines'],[8,'8 semaines'],[12,'12 semaines']],E.periode)}${seg('Moteur','moteur',web.map(q=>[q.id,q.nom]),m.id)}</div>`;
  const haut=tete('Sources',`Ce que ${m.nom} lit et cite avant de répondre, et qui est nommé à côté.`)+filtre;
  if(E.vue==='recherches'){
    const g={};v.forEach(x=>new Set(recherches(x).map(normal)).forEach(q=>(g[q]??=[]).push(x)));
    const l=Object.entries(g).sort((a,b)=>b[1].length-a[1].length);
    return haut+`<section class="zone"><div class="entete"><div><h2>${pl(l.length,'recherche')} dans ${pl(v.length,'réponse')}</h2><p>Ce que le moteur a tapé sur le web avant de répondre. Des formulations proches restent séparées.</p></div></div><div class="scroll"><table style="min-width:620px"><thead><tr><th>Recherche</th><th class="num">Réponses</th><th>Prompt</th></tr></thead><tbody>${l.slice(0,40).map(([q,r])=>{const p=[...new Set(r.map(x=>x.p))];return`<tr><td>${esc(q)}</td><td class="num">${lien(r.length,{requete:q},`${r.length} réponses avec cette recherche`)}</td><td class="doux">${p.length>1?`${p.length} prompts`:esc(PROMPTS[p[0]].texte)}</td></tr>`}).join('')}</tbody></table></div></section>`}
  const page=E.vue==='pages',cles={};
  v.forEach(x=>[...x.sources,...x.consultes].forEach(d=>{const k=page?d+chemin(x,d):d;(cles[k]??={k,d,l:[]}).l.push(x)}));
  let l=Object.values(cles).map(t=>{const q=t.l.filter(neutre),c=t.l.filter(x=>x.sources.includes(t.d)).length;return{...t,c,co:t.l.length-c,n:q.length,vous:q.filter(x=>cite(x)).length,sans:q.filter(sansVous).length,b:MARQUES.find(b=>b.site===t.d)}}).sort((a,b)=>b.l.length-a.l.length);
  const total=l.length;if(E.src)l=l.filter(t=>t.sans&&!t.b).sort((a,b)=>b.sans-a.sans);
  const bande=t=>t.n<10?'<span class="pale">trop peu de réponses</span>':`<span class="part" style="--ref:${ref.p*100}%" role="img" aria-label="Vous : ${t.vous}, un concurrent sans vous : ${t.sans}, aucune marque : ${t.n-t.vous-t.sans}"><i class="p1" style="flex-grow:${t.vous}"></i><i class="p2" style="flex-grow:${t.sans}"></i><i class="p3" style="flex-grow:${t.n-t.vous-t.sans}"></i></span>`;
  const f=(t,plus)=>({...(page?{url:t.k}:{}),source:t.d,...plus}),un=page?'page':'domaine';
  return haut+`<section class="zone"><div class="entete"><div><h2>${E.src?`${pl(l.length,un)} où un concurrent est nommé sans vous`:`${pl(total,un)} dans ${pl(v.length,'réponse')}`}</h2><p>Sur les ${nt.length} réponses aux prompts neutres, ceux qui ne nomment aucune marque, Norvane est nommée ${ref.k} fois, soit ${pc(ref.p)}. Le repère vertical reporte ce taux : une barre qui s'arrête avant dit que vous y êtes nommé moins souvent. Un petit écart ne prouve rien.</p></div>${seg('Afficher','src',[['','Toutes'],['sans','Là où vous manquez']],E.src)}<div class="legende" style="flex-basis:100%"><span><i class="cle p1"></i>vous êtes nommé</span><span><i class="cle p2"></i>un concurrent, pas vous</span><span><i class="cle p3"></i>aucune marque suivie</span></div></div>
  ${l.length?`<div class="scroll"><table class="tsources" style="min-width:900px"><thead><tr><th>${page?'Page':'Domaine'}</th><th class="num">Citée</th><th class="num">Consultée seulement</th><th>Qui est nommé, prompts neutres</th><th class="num">Vous nommé</th><th class="num">Concurrent sans vous</th></tr></thead><tbody>
  ${l.map(t=>`<tr class="${t.b?.moi?'moi':''}"><td>${page?`<a class="url" href="https://${t.k}" target="_blank" rel="noopener noreferrer">${esc(titrePage(t.k))}</a><small>${t.k}</small>`:t.d}${t.b?` <span class="pale">${t.b.moi?'vous':esc(t.b.nom)}</span>`:''}</td><td class="num">${lien(t.c,f(t,{mode:'citee'}),`${t.c} réponses citent ${t.k}`)}</td><td class="num">${lien(t.co,f(t,{mode:'consultee'}),`${t.co} réponses consultent ${t.k} sans la citer`)}</td><td style="width:26%">${bande(t)}</td><td class="num">${lien(t.vous,f(t,{mode:'presente',neutre:1,etat:'citee'}),`${t.vous} réponses vous nomment avec ${t.k}`)} sur ${t.n}</td><td class="num">${lien(t.sans,f(t,{mode:'presente',neutre:1,etat:'sans'}),`${t.sans} réponses nomment un concurrent sans vous avec ${t.k}`)}</td></tr>`).join('')}</tbody></table></div>`:'<p class="doux">Aucune source dans ce cas sur la période.</p>'}
  <ul class="aide" style="margin-top:14px;max-width:84ch;display:grid;gap:4px"><li>Une source présente quand un concurrent est nommé n'est pas forcément la page qui parle de lui. Ouvrez-la pour vérifier.</li><li>Sources lues par l'API. Celles affichées dans l'application du moteur peuvent être très différentes.</li><li>Gemini est interrogé sans recherche web, il ne donne aucune source.</li></ul></section>`}

/* ---------- analytics ---------- */
/* Ce qui a bougé : seuls les écarts nets sont listés, et le hasard attendu est annoncé. */
function bouge(ms){
  if(debut()-E.periode<0)return'';
  const c=PROMPTS.filter(p=>p.cat!=='marque'&&p.actif).flatMap(p=>ms.map(m=>{const a=presence(choisir({p:p.id,m:m.id,de:debut()-E.periode,a:debut()-1})),b=presence(choisir({p:p.id,m:m.id,de:debut(),a:fin()}));return{p,m,a,b,e:ecart(b,a)}})).filter(t=>t.e),l=c.filter(t=>t.e.net).sort((a,b)=>Math.abs(b.e.d)-Math.abs(a.e.d));
  const X=v=>6+v*188,h=Math.max(1,Math.round(c.length*.05));
  return`<section class="zone"><div class="entete"><div><h2>Ce qui a bougé</h2><p>${E.periode} semaines contre les ${E.periode} précédentes. ${l.length?`${pl(l.length,'écart net')} sur ${c.length} comparaisons, le reste tient dans la marge. Sur autant de comparaisons, ${h>1?`environ ${h} peuvent`:'une peut'} sembler ${h>1?'nettes':'nette'} par hasard.`:`Aucun écart net sur ${c.length} comparaisons : tout tient dans la marge.`}</p></div></div>
  ${l.length?`<div class="scroll"><table style="min-width:720px"><thead><tr><th>Prompt</th><th>Moteur</th><th class="num">Avant</th><th>De 0 à 100</th><th class="num">Maintenant</th><th class="num">Écart</th></tr></thead><tbody>${l.map(t=>`<tr><td><a href="#reponses" data-vers='{"p":${t.p.id},"moteur":"${t.m.id}"}'>${esc(t.p.texte)}</a></td><td>${t.m.nom}</td><td class="num doux">${pc(t.a.p)}</td><td><svg width="200" height="16" viewBox="0 0 200 16" aria-hidden="true"><rect x="6" y="7.5" width="188" height="1" fill="var(--trait)"/><path d="M${X(t.a.p)} 8H${X(t.b.p)}" stroke="var(--signal)" stroke-width="3"/><circle cx="${X(t.a.p)}" cy="8" r="4" fill="var(--surface)" stroke="var(--encre-3)" stroke-width="1.5"/><circle cx="${X(t.b.p)}" cy="8" r="5" fill="var(--signal)" stroke="var(--surface)" stroke-width="2"/></svg></td><td class="num"><b>${pc(t.b.p)}</b></td><td class="num">${signe(t.e.d)}</td></tr>`).join('')}</tbody></table></div>`:''}</section>`}
function analytics(){
  const f={de:debut(),a:fin()},ms=actifs();
  const cases=['info','transac','concurrent'].map(c=>`<tr><th scope="row" style="border:0;color:var(--encre);font-size:.875rem">${CATEGORIES[c]}</th>${ms.map(m=>{const w=presence(choisir({m:m.id,...f}).filter(x=>PROMPTS[x.p].cat===c)),i=Math.round(w.p*78);
    return`<td><a class="case" href="#reponses" data-vers='{"moteur":"${m.id}"}' style="background:color-mix(in oklab,var(--signal) ${Math.min(i,44)}%,var(--surface))"><b>${pc(w.p)}</b><small>${pc(w.bas)} à ${pc(w.haut)}, ${w.n} rép.</small></a></td>`}).join('')}</tr>`).join('');
  const rangs=ms.map(m=>{const v=valides(choisir({m:m.id,...f}));return[m,v.length,[0,1,2,3].map(i=>v.filter(x=>{const j=x.ordre.indexOf('norvane');return i===3?j>=3:j===i}).length),v.filter(x=>!cite(x)).length]});
  return tete('Analytics','La présence se lit moteur par moteur. Ils ne travaillent pas dans les mêmes conditions, les additionner n\'aurait pas de sens.')+filtres()+
  `<div class="cols" style="--n:${ms.length}">${ms.map(m=>`<section><div class="entete"><h2>${m.nom}</h2><p>présence en %, bande à 95 %</p></div><div class="graphe" data-courbe data-m="${m.id}" data-h="220"></div></section>`).join('')}</div>
  ${bouge(ms)}
  <section class="zone"><div class="entete"><div><h2>Par type de prompt</h2><p>Plus la case est soutenue, plus la marque est présente.</p></div></div><div class="scroll"><table class="matrice" style="min-width:${180+ms.length*170}px"><thead><tr><th></th>${ms.map(m=>`<th scope="col">${m.nom}</th>`).join('')}</tr></thead><tbody>${cases}</tbody></table></div></section>
  <section class="zone"><div class="entete"><div><h2>À quel rang la marque apparaît</h2><p>Nombre de réponses selon l'ordre d'apparition parmi les marques suivies.</p></div></div><div class="scroll"><table class="egal" style="min-width:560px"><thead><tr><th>Moteur</th>${['1re','2e','3e','4e ou après','Absente','Réponses valides'].map(t=>`<th class="num">${t}</th>`).join('')}</tr></thead><tbody>${rangs.map(([m,n,r,a])=>`<tr><td><b>${m.nom}</b></td>${[...r,a,n].map(v=>`<td class="num">${v}</td>`).join('')}</tr>`).join('')}</tbody></table></div></section>
  <section class="zone"><div class="entete"><h2>Valeurs par lancement</h2><p>Les mêmes chiffres que les courbes.</p></div><div class="scroll"><table style="min-width:640px"><thead><tr><th>Lancement</th>${ms.map(m=>`<th class="num">${m.nom}</th><th class="num">Intervalle</th>`).join('')}</tr></thead><tbody>${Array.from({length:E.periode},(_,i)=>fin()-i).map(r=>`<tr><td>${jour(LANCEMENTS[r],1)}</td>${ms.map(m=>{const w=presence(choisir({m:m.id,de:r,a:r}));return`<td class="num"><b>${pc(w.p)}</b></td><td class="num doux">${pc(w.bas)} à ${pc(w.haut)}</td>`}).join('')}</tr>`).join('')}</tbody></table></div></section>
  <section class="zone"><h2>Ce que ces chiffres ne disent pas</h2><ul class="doux" style="margin-top:8px;max-width:80ch;display:grid;gap:6px"><li>L'intervalle vaut pour les prompts suivis, pas pour toutes les questions qu'un client pourrait poser.</li><li>Une réponse d'API n'est pas la réponse exacte de l'application grand public.</li><li>Une marque que vous n'avez pas saisie n'est pas détectée.</li></ul></section>`}

/* ---------- concurrents ---------- */
/* Matrice prompt x marque : votre colonne en couleur, les autres en gris, triée par retard. */
function matrice(m){
  const l=PROMPTS.filter(p=>p.cat!=='marque'&&p.actif).map(p=>{const q=choisir({m:m.id,p:p.id,de:debut(),a:fin()}),c=MARQUES.map(b=>({b,w:presence(q,b.id)})),top=c.slice(1).sort((a,b)=>(b.w?.p??0)-(a.w?.p??0))[0];return{p,c,e:ecart(c[0].w,top.w),top}}).filter(t=>t.e).sort((a,b)=>a.e.d-b.e.d);
  return`<section class="zone"><div class="entete"><div><h2>Qui est cité, prompt par prompt</h2><p>En haut, les prompts où l'on vous devance le plus. L'écart se lit face au concurrent le plus cité, chez ${m.nom}.</p></div></div><div class="scroll"><table class="matrice marques" style="min-width:820px"><thead><tr><th>Prompt</th>${MARQUES.map(b=>`<th class="num">${esc(b.nom)}</th>`).join('')}<th class="num">Écart</th></tr></thead><tbody>${l.map(t=>`<tr><th scope="row">${esc(t.p.texte)}</th>${t.c.map(({b,w})=>`<td><a class="case num" href="#reponses" data-vers='{"p":${t.p.id},"moteur":"${m.id}"}' aria-label="${esc(b.nom)}, ${pc(w.p)}" data-tip="${esc(b.nom)} : ${pc(w.p)}|entre ${pc(w.bas)} et ${pc(w.haut)}|${w.k} sur ${w.n} réponses" style="background:color-mix(in oklab,var(--${b.moi?'signal':'neutre'}) ${Math.round(w.p*44)}%,var(--surface))">${pc(w.p)}</a></td>`).join('')}<td class="num ecart"><b>${signe(t.e.d)}</b><small>${t.e.net?'écart net':'dans la marge'}</small></td></tr>`).join('')}</tbody></table></div></section>`}
function concurrents(){
  const m=E.moteur?moteur(E.moteur):MOTEURS[0],l=choisir({m:m.id,de:debut(),a:fin()}),v=valides(l);
  const lignes=MARQUES.map(b=>({b,w:presence(l,b.id),pv:partDeVoix(l,b.id),po:position(l,b.id)})).sort((a,b)=>b.w.p-a.w.p);
  return tete('Concurrents',`Ce que ${m.nom} répond quand il cite les marques que vous suivez.`,'<button class="btn" type="button" data-info="Dans l\'app : nom, alias et site du concurrent.">Ajouter un concurrent</button>')+
  `<div class="filtres">${seg('Période','periode',[[4,'4 semaines'],[8,'8 semaines'],[12,'12 semaines']],E.periode)}${seg('Moteur','moteur',MOTEURS.map(q=>[q.id,q.nom]),m.id)}</div>
  <section class="zone"><div class="entete"><h2>Classement</h2><p>${v.length} réponses valides</p></div><div class="scroll"><table style="min-width:720px"><thead><tr><th>Marque</th><th class="num">Présence</th><th>Intervalle à 95 %, de 0 à 100</th><th class="num">Part de voix</th><th class="num">Position</th><th class="num">Site cité</th><th class="num">Devant vous</th></tr></thead><tbody>
  ${lignes.map(({b,w,pv,po})=>{const duel=v.filter(x=>cite(x)&&cite(x,b.id)),dv=duel.filter(x=>x.ordre.indexOf(b.id)<x.ordre.indexOf('norvane')).length;return`<tr class="${b.moi?'moi':''}"><td>${esc(b.nom)}${b.moi?' (vous)':''}</td><td class="num">${pc(w.p)}</td><td>${intervalle(w,{moi:!!b.moi,l:240})}</td><td class="num">${pc(pv)}</td><td class="num">${dec(po)}</td><td class="num">${m.web?pc(siteCite(l,b.site)):'sans objet'}</td><td class="num">${b.moi?'':`${dv} fois sur ${duel.length}`}</td></tr>`}).join('')}</tbody></table></div></section>
  <section class="zone"><div class="entete"><div><h2>Évolution face aux autres</h2><p>Chaque point ne porte que sur un lancement. Regardez la tendance, pas un saut isolé.</p></div></div><div class="outils" style="margin-bottom:14px">${seg('Mesure','mesure',Object.entries(MESURES).map(([k,[t]])=>[k,t]),E.comp.mesure)}${seg('Comparer à','contre',MARQUES.slice(1).map(b=>[b.id,b.nom]),E.comp.b)}</div><div class="graphe" data-duel data-m="${m.id}"></div></section>
  ${matrice(m)}`}

/* ---------- prompts ---------- */
const listePrompts=()=>Object.entries(CATEGORIES).map(([c,n])=>`<section class="zone"><div class="entete"><h2>${n}</h2><p>${{info:'Une question générale sur votre marché.',transac:'Une intention d\'achat ou d\'essai.',concurrent:'Une question qui nomme un concurrent.',marque:'Contient votre nom, donc exclu du taux de présence.'}[c]}</p></div><div class="scroll"><table class="serre" style="min-width:620px"><thead><tr><th style="width:44px"><span class="vh">Suivi</span></th><th>Prompt</th>${MOTEURS.map(m=>`<th class="num" style="width:96px">${m.nom}</th>`).join('')}</tr></thead><tbody>${PROMPTS.filter(p=>p.cat===c).map(p=>`<tr><td><input type="checkbox" id="pa${p.id}" data-actif="${p.id}" ${p.actif?'checked':''} aria-label="Suivre ce prompt"></td><td><input id="pt${p.id}" data-prompt="${p.id}" value="${esc(p.texte)}" aria-label="Texte du prompt" style="border-color:transparent;background:none;padding-inline:8px"></td>${MOTEURS.map(m=>`<td class="num">${pc(presence(choisir({p:p.id,m:m.id,de:debut(),a:fin(),organiques:false}))?.p)}</td>`).join('')}</tr>`).join('')}</tbody></table></div></section>`).join('');
const prompts=()=>tete('Prompts',`${PROMPTS.filter(p=>p.actif).length} prompts suivis. Cliquez sur un texte pour le modifier. Il part tel quel au moteur, sans consigne ajoutée.`,'<button class="btn" type="button" data-info="Dans l\'app : une ligne vide s\'ouvre dans la catégorie choisie.">Ajouter un prompt</button>')+listePrompts();

/* ---------- moniteurs et lancement ---------- */
function composeur(){
  const n=PROMPTS.filter(p=>p.actif).length,no=PROMPTS.filter(p=>p.actif&&p.cat!=='marque').length,ms=MOTEURS.filter(m=>E.lance.m.has(m.id)),k=E.lance.n,appels=n*k*ms.length,prix=ms.reduce((a,m)=>a+cout(m)*n*k,0),w=wilson(no*k*.5,no*k);
  return`<div class="duo"><div class="pile"><fieldset class="moteurs"><legend class="vh">Moteurs</legend>${MOTEURS.map(m=>`<label><input type="checkbox" id="lm-${m.id}" data-lm="${m.id}" ${E.lance.m.has(m.id)?'checked':''}><b>${m.nom}</b><span class="code pale">${m.modele}</span><small>${m.web?'Avec recherche web, sources enregistrées.':'Sans recherche web : ce que le modèle sait déjà de vous.'}</small></label>`).join('')}</fieldset>
  <label class="champ" for="reps">Répétitions par prompt : ${k}<input type="range" id="reps" min="1" max="10" value="${k}"><small>Une IA ne répond pas deux fois pareil. Plus vous répétez, plus la marge se resserre.</small></label></div>
  <div class="pile"><div><h3>Marge attendue sur un lancement</h3><p class="aide">Par moteur, au plus large, sur ${pl(no,'prompt')} hors marque.</p><div id="marge" style="margin-top:14px">${intervalle(w,{l:Math.min(420,innerWidth-40)})}</div></div>
  <dl class="bilan"><div><dt>Marge</dt><dd>± ${Math.round((w.haut-w.bas)*50)} pts</dd></div><div><dt>Appels</dt><dd>${nb(appels)}</dd></div><div><dt>Coût estimé</dt><dd>${prix.toLocaleString('fr-FR',{style:'currency',currency:'USD'})}</dd></div></dl>
  <p class="aide">Prix publics des modèles, avec 4 000 tokens lus et 800 écrits par réponse. Le coût réel s'affiche après le lancement.</p>
  <div><button class="btn fort" type="button" id="lancer" ${appels?'':'disabled'}>Lancer ${pl(appels,'appel')}</button></div></div></div><div id="direct" class="direct" aria-live="polite"></div>`}
function moniteurs(){
  const L=[['Suivi hebdomadaire','15 prompts, 3 moteurs, 3 répétitions','Chaque lundi à 8 h',jour(LANCEMENTS[fin()]),'4 janv.'],['Alternatives à Cargolin','1 prompt, 2 moteurs, 10 répétitions','À la demande','14 déc.','aucun']];
  return tete('Moniteurs','Un moniteur relance les mêmes prompts à intervalle fixe. Il tourne tant que l\'application est ouverte.')+
  `<section class="zone"><div class="entete"><h2>Lancer une mesure</h2><p>Simulation, aucun appel réel.</p></div><div id="composeur">${composeur()}</div></section>
  <section class="zone"><div class="entete"><h2>Mesures programmées</h2></div><div class="scroll"><table style="min-width:680px"><thead><tr><th>Moniteur</th><th>Contenu</th><th>Rythme</th><th>Dernier</th><th>Prochain</th></tr></thead><tbody>${L.map(r=>`<tr>${r.map((c,i)=>`<td>${i?c:`<b>${c}</b>`}</td>`).join('')}</tr>`).join('')}</tbody></table></div></section>`}
/* Les réponses arrivent une par une et la marge se resserre : le seul mouvement long de l'app. */
let horloge;
function lancer(){
  clearInterval(horloge);
  const ms=MOTEURS.filter(m=>E.lance.m.has(m.id)),alea=tirage(Date.now()|0),file=[];
  for(let k=0;k<E.lance.n;k++)PROMPTS.filter(p=>p.actif&&p.cat!=='marque').forEach(p=>ms.forEach(m=>file.push([p,m,k])));
  const recu={};ms.forEach(m=>recu[m.id]=[]);
  const z=$('#direct'),L=Math.max(120,z.clientWidth-(innerWidth<=940?180:320));
  const peindre=fini=>{const n=Object.values(recu).flat().length;z.innerHTML=`<h3>${fini?'Mesure terminée':'Mesure en cours'}, ${n} réponses organiques sur ${file.length}</h3><ul>${ms.map(m=>{const w=presence(recu[m.id]);return`<li><b>${m.nom}</b><b class="num">${w?pc(w.p):''}</b>${intervalle(w,{l:L})}<small class="doux num">${w?`± ${Math.round((w.haut-w.bas)*50)} pts`:'en attente'}</small></li>`}).join('')}</ul>`};
  const pousser=n=>{for(const[p,m,k]of file.splice(0,0).concat(file.slice(fait,fait+n)))recu[m.id].push(repondre(fin(),p,MOTEURS.indexOf(m),k,alea));fait+=n};let fait=0;
  if(matchMedia('(prefers-reduced-motion:reduce)').matches){pousser(file.length);return peindre(true)}
  const lot=Math.max(1,Math.ceil(file.length/60));peindre();
  horloge=setInterval(()=>{if(!$('#direct'))return clearInterval(horloge);pousser(lot);const ok=fait>=file.length;peindre(ok);if(ok)clearInterval(horloge)},70)}

/* ---------- fiche de marque, personas, réglages, parcours ---------- */
const formMarque=()=>`<div class="pile"><label class="champ" for="bn">Nom<input id="bn" value="Norvane"></label><label class="champ" for="bs">Site<input id="bs" value="https://norvane.example"></label><div class="champ"><h3>Alias détectés</h3><p class="aide" style="margin:2px 0 8px">Les autres façons d'écrire votre nom.</p><ul class="puces" id="alias">${MOI.alias.map((a,i)=>`<li>${esc(a)}<button type="button" data-alias="${i}" aria-label="Retirer ${esc(a)}" ${i?'':'disabled'}>${i?'×':''}</button></li>`).join('')}</ul><form id="falias" style="display:flex;gap:8px;margin-top:10px"><input id="nalias" aria-label="Nouvel alias" placeholder="Nouvel alias"><button class="btn">Ajouter</button></form></div><label class="champ" for="bd">Description<textarea id="bd">Vélos cargo électriques compacts, conçus pour la ville et les petits locaux.</textarea></label></div>`;
const brand=()=>tete('Brand book','Ce que l\'outil cherche dans les réponses. Un nom mal saisi, et vos mentions ne sont pas comptées.')+`<section class="zone"><div class="duo">${formMarque()}<div class="pile"><label class="champ" for="essai">Tester la détection<small>Collez une réponse d'IA pour vérifier ce qui est reconnu.</small><textarea id="essai" style="min-height:130px">${esc(E.texteTest)}</textarea></label><div class="brut" id="detecte"></div></div></div></section>`;
function detecter(){const z=$('#detecte');if(!z)return;const h=surligne(E.texteTest),n=(h.match(/class="moi"/g)||[]).length;z.innerHTML=`<p>${h}</p><p class="aide" style="margin-top:12px">${n?`Norvane reconnue ${n} fois.`:'Norvane n\'est pas reconnue dans ce texte.'}</p>`}
const personas=()=>tete('Personas','Pour qui les prompts sont écrits. Ils servent à les générer, ils ne sont pas envoyés aux moteurs.','<button class="btn" type="button" data-info="Dans l\'app : une fiche vide s\'ouvre.">Ajouter un persona</button>')+`<div class="cols" style="--n:3">${PERSONAS.map((p,i)=>`<section class="pile"><div><h2>${p.nom}</h2><p class="pale">${p.age}</p></div><label class="champ" for="pf${i}">Profil<textarea id="pf${i}">${p.profil}</textarea></label><label class="champ" for="po${i}">Ce qu'il cherche<textarea id="po${i}">${p.objectif}</textarea></label><div><h3>Prompts liés</h3><ul class="ordre">${PROMPTS.filter(q=>q.persona===i&&q.cat!=='marque').map(q=>`<li>${esc(q.texte)}</li>`).join('')}</ul></div></section>`).join('')}</div>`;
const reglages=()=>tete('Réglages','Les clés restent sur cette machine, en clair, dans <span class="code">data/cles.json</span>. Elles ne sont jamais renvoyées au navigateur.')+`<section class="zone"><div class="entete"><h2>Moteurs et clés</h2><p>Saisie désactivée dans la maquette.</p></div><div class="scroll"><table style="min-width:760px"><thead><tr><th>Moteur</th><th>Modèle</th><th>Recherche web</th><th style="width:34%">Clé API</th><th>État</th></tr></thead><tbody>${MOTEURS.map((m,i)=>`<tr><td><b>${m.nom}</b></td><td><select id="mod-${m.id}" aria-label="Modèle ${m.nom}"><option>${m.modele}</option></select></td><td>${m.web?'oui':'non'}</td><td><input id="acces-${m.id}" disabled placeholder="Enregistrée, finit par 4f2${i}" aria-label="Clé ${m.nom}"></td><td>${i<2?'Vérifiée le 28 déc.':'<span class="etat err">Refusée par Gemini, à remplacer</span>'}</td></tr>`).join('')}</tbody></table></div></section><section class="zone"><h2>Données</h2><p class="doux" style="margin:6px 0 14px">${nb(REPONSES.length)} réponses enregistrées depuis le ${jour(LANCEMENTS[0],1)}.</p><button class="btn" type="button" data-info="Dans l'app : export CSV de toutes les réponses.">Exporter en CSV</button></section>`;
const ETAPES=['Votre site','Votre marque','Vos prompts','Premier lancement'];
function parcours(){
  const c=[`<section class="zone"><form id="fsite" class="pile" style="max-width:640px"><label class="champ" for="url">Adresse du site<small>On lit la page d'accueil pour préremplir la fiche. Vous corrigez ensuite.</small><input id="url" type="url" value="https://norvane.example" required style="min-height:52px;font-size:1.25rem"></label><div><button class="btn fort">Lire le site</button></div></form></section>`,
  `<section class="zone"><div class="duo">${formMarque()}<div class="pile"><div><h2>Concurrents à suivre</h2><p class="aide">Ils servent à calculer la part de voix et la position.</p></div><ul class="ordre">${MARQUES.slice(1).map(b=>`<li>${esc(b.nom)} <span class="pale">${b.site}</span></li>`).join('')}</ul></div></div></section>`,
  listePrompts(),`<section class="zone"><div id="composeur">${composeur()}</div></section>`][E.etape];
  return tete('Nouveau suivi','Quatre étapes, puis vos premiers chiffres.')+`<ol class="etapes">${ETAPES.map((t,i)=>`<li style="display:contents"><button type="button" data-etape="${i}" class="${i<E.etape?'fait':''}" ${i===E.etape?'aria-current="step"':''}>${i+1}. ${t}</button></li>`).join('')}</ol>${c}${E.etape&&E.etape<3?`<section class="zone outils"><button class="btn" type="button" data-etape="${E.etape-1}">Précédent</button><button class="btn fort" type="button" data-etape="${E.etape+1}">Continuer vers : ${ETAPES[E.etape+1].toLowerCase()}</button></section>`:''}`}

/* ---------- navigation ---------- */
const ECRANS={dashboard:['Dashboard',dashboard],reponses:['Réponses',reponses],analytics:['Analytics',analytics],concurrents:['Concurrents',concurrents],sources:['Sources',sources],prompts:['Prompts',prompts],moniteurs:['Moniteurs',moniteurs],marque:['Brand book',brand],personas:['Personas',personas],reglages:['Réglages',reglages],nouveau:['Nouveau suivi',parcours]};
const MENU=[['Lire',['dashboard','reponses','analytics','concurrents','sources']],['Mesurer',['prompts','moniteurs']],['Décrire',['marque','personas']]];
let ici='dashboard';
function rendre(garde){
  const f=garde&&document.activeElement?.id,cel=garde&&document.activeElement?.dataset;
  const s=cel&&cel.seg?`[data-seg="${cel.seg}"][data-v="${cel.v}"]`:null;
  $('#contenu').innerHTML=ECRANS[ici][1]();
  $('#nav').innerHTML=MENU.map(([t,l])=>`<div class="bloc"><h3>${t}</h3>${l.map(lien).join('')}</div>`).join('')+`<div class="bas">${['nouveau','reglages'].map(lien).join('')}</div>`;
  document.title=`${ECRANS[ici][0]}, LLM Radar`;
  $$('[data-courbe]').forEach(courbe);$$('[data-duel]').forEach(duel);$$('[data-grande]').forEach(grande);detecter();
  if(s)$(s)?.focus();else if(f)document.getElementById(f)?.focus();
  if(garde)$('.balaye')?.classList.remove('balaye')}
const lien=k=>`<a href="#${k}" ${k===ici?'aria-current="page"':''}>${ECRANS[k][0]}</a>`;
function aller(){const k=location.hash.slice(1);if(k==='contenu')return;ici=ECRANS[k]?k:'dashboard';fermerMenu();rendre();scrollTo(0,0)}
const fermerMenu=()=>{$('#nav').classList.remove('ouvert');$('#menu').setAttribute('aria-expanded','false')};
addEventListener('hashchange',()=>{aller();$('#contenu').focus({preventScroll:true})});

function vers(v){E.rep={etat:'',p:'',r:'',moteur:'',source:'',url:'',mode:'',neutre:0,requete:'',sel:null,...JSON.parse(v)}}
function choisirReponse(id,focus){E.rep.sel=id;$$('.liste button').forEach(b=>{const o=+b.dataset.rep===id;o?b.setAttribute('aria-current','true'):b.removeAttribute('aria-current');if(o){b.scrollIntoView({block:'nearest'});if(focus)b.focus({preventScroll:true})}});$('#fiche').innerHTML=fiche(REPONSES[id])}
document.addEventListener('click',e=>{
  const c=q=>e.target.closest(q);let b;
  if(E.version==='proposition'&&ici!=='reponses'&&(b=c('main [data-vers]'))){e.preventDefault();vers(b.dataset.vers);return ouvrirVolet()}
  if(b=c('[data-vers]')){vers(b.dataset.vers);if(b.tagName==='BUTTON')location.hash='reponses'}
  if(b=c('[data-moteur]'))E.moteur=b.dataset.moteur;
  if(c('.saut')){e.preventDefault();$('#contenu').focus()}
  if(b=c('[data-seg]')){const{seg:k,v}=b.dataset;if(k==='periode')E.periode=+v;else if(k==='etat')E.rep.etat=v;else if(k==='rmoteur')E.rep.moteur=v;else if(k==='mesure')E.comp.mesure=v;else if(k==='contre')E.comp.b=v;else E[k]=v;rendre(true)}
  if(b=c('[data-rep]'))choisirReponse(+b.dataset.rep);
  if(c('[data-raz]')){vers('{}');rendre()}
  if(b=c('[data-etape]')){E.etape=+b.dataset.etape;rendre();scrollTo(0,0)}
  if(b=c('[data-alias]')){MOI.alias.splice(+b.dataset.alias,1);rendre();$('#nalias')?.focus()}
  if(b=c('[data-info]')){const r=b.getBoundingClientRect();montrer(b.dataset.info,r.left,r.bottom+8);setTimeout(cacher,3200)}
  if(b=c('[data-pas]'))pas(+b.dataset.pas);
  if(b=c('[data-vi]')){V.i=+b.dataset.vi;volet()}
  if(c('[data-fermer]')||e.target===$('#volet'))$('#volet').close();
  if(c('[data-palette]'))ouvrir();
  if(c('#lancer'))lancer();
  if(c('#menu')){const o=$('#nav').classList.toggle('ouvert');$('#menu').setAttribute('aria-expanded',o)}
  if(c('#theme'))theme(sombre()?'light':'dark');
  if(e.target===$('#palette'))$('#palette').close();
});
document.addEventListener('input',e=>{const t=e.target;
  if(t.id==='reps'){E.lance.n=+t.value;$('#composeur').innerHTML=composeur();$('#reps').focus()}
  if(t.id==='essai'){E.texteTest=t.value;detecter()}
  if(t.id==='cherche')chercher(t.value)});
document.addEventListener('change',e=>{const t=e.target;
  if(t.dataset.lm){t.checked?E.lance.m.add(t.dataset.lm):E.lance.m.delete(t.dataset.lm);$('#composeur').innerHTML=composeur();$('#'+t.id).focus()}
  if(t.id==='rp'){E.rep.p=t.value;rendre(true)}
  if(t.dataset.actif){PROMPTS[t.dataset.actif].actif=t.checked;rendre(true)}
  if(t.dataset.prompt)PROMPTS[t.dataset.prompt].texte=t.value.trim()||PROMPTS[t.dataset.prompt].texte;
  if(t.name==='version'){version(t.value);rendre()}});
document.addEventListener('submit',e=>{e.preventDefault();
  if(e.target.id==='falias'){const v=$('#nalias').value.trim();if(v&&/^[\p{L}\d .'-]+$/u.test(v)&&!MOI.alias.includes(v)){MOI.alias.push(v.replace(/\./g,'\\.'));rendre();$('#nalias').focus()}}
  if(e.target.id==='fsite'){E.etape=1;rendre();scrollTo(0,0)}});
document.addEventListener('keydown',e=>{
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();return ouvrir()}
  if($('#volet').open&&/^Arrow(Left|Right)$/.test(e.key)){e.preventDefault();return pas(e.key==='ArrowRight'?1:-1)}
  const cel=e.target.dataset?.cel;
  if(cel){const[l,c]=cel.split(',').map(Number),d={ArrowUp:[-1,0],ArrowDown:[1,0],ArrowLeft:[0,-1],ArrowRight:[0,1]}[e.key],n=d&&$(`[data-cel="${l+d[0]},${c+d[1]}"]`);if(d)e.preventDefault();if(n){e.target.tabIndex=-1;n.tabIndex=0;n.focus()}return}
  if(ici==='reponses'&&!e.target.closest('input,select,textarea,dialog')&&/^Arrow(Up|Down)$/.test(e.key)){const l=$$('.liste button'),i=l.findIndex(b=>+b.dataset.rep===E.rep.sel),n=l[i+(e.key==='ArrowDown'?1:-1)];if(n){e.preventDefault();choisirReponse(+n.dataset.rep,true)}}
  if(e.target.id==='cherche'){const l=$$('#trouve a'),i=l.findIndex(a=>a.classList.contains('vise'));if(/^Arrow(Up|Down)$/.test(e.key)&&l.length){e.preventDefault();const j=(i+(e.key==='ArrowDown'?1:-1)+l.length)%l.length;l[i]?.classList.remove('vise');l[j].classList.add('vise');l[j].scrollIntoView({block:'nearest'})}if(e.key==='Enter'){e.preventDefault();l[Math.max(0,i)]?.click()}}
  if(e.key==='Escape'){cacher();fermerMenu()}});

/* recherche rapide */
function chercher(q){const n=t=>t.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase(),l=[...Object.entries(ECRANS).map(([k,[t]])=>[t,'Écran',k,'']),...PROMPTS.map(p=>[p.texte,'Prompt','reponses',`{"p":${p.id}}`]),...MARQUES.slice(1).map(b=>[b.nom,'Concurrent','concurrents',''])].filter(x=>n(x[0]).includes(n(q))).slice(0,12);
  $('#trouve').innerHTML=l.map((x,i)=>`<li><a href="#${x[2]}" class="${i?'':'vise'}" ${x[3]?`data-vers='${x[3]}'`:''}><span>${esc(x[0])}</span><span class="pale">${x[1]}</span></a></li>`).join('')||'<li class="pale" style="padding:12px">Rien à ce nom.</li>'}
function ouvrir(){$('#cherche').value='';chercher('');if(!$('#palette').open)$('#palette').showModal()}
$('#trouve').addEventListener('click',e=>{if(e.target.closest('a')){$('#palette').close();if(e.target.closest('a').hash===location.hash)setTimeout(rendre)}});

/* infobulle, au survol comme au clavier */
const bulle=$('#bulle');
function montrer(t,x,y){const[a,...r]=t.split('|');bulle.replaceChildren();const b=document.createElement('b');b.textContent=a;bulle.append(b,...r.map(s=>{const d=document.createElement('div');d.textContent=s;return d}));bulle.hidden=false;const w=bulle.offsetWidth,h=bulle.offsetHeight;bulle.style.left=Math.max(8,Math.min(x,innerWidth-w-8))+'px';bulle.style.top=(y+h>innerHeight-8?y-h-32:y)+'px'}
const cacher=()=>bulle.hidden=true;
document.addEventListener('pointermove',e=>{if(e.pointerType==='touch')return;const t=e.target.closest?.('[data-tip]');t?montrer(t.dataset.tip,e.clientX+14,e.clientY+18):e.target.closest?.('[data-info]')||cacher()});
document.addEventListener('focusin',e=>{const t=e.target.closest('[data-tip]');if(t&&t.matches(':focus-visible')){const r=t.getBoundingClientRect();montrer(t.dataset.tip,r.left,r.bottom+6)}else cacher()});
addEventListener('scroll',cacher,{passive:true});
/* Un lancement survolé s'allume à la fois sur la courbe et dans l'échogramme. */
let vise=null;
document.addEventListener('pointerover',e=>{if(E.version!=='proposition')return;const l=e.target.closest?.('main [data-l]')?.dataset.l??null;if(l===vise)return;vise=l;$$('.allume').forEach(n=>n.classList.remove('allume'));if(l)$$(`main [data-l="${l}"]`).forEach(n=>n.classList.add('allume'))});

/* thème, gardé d'une visite à l'autre si le navigateur l'accepte */
const garder=(k,v)=>{try{localStorage.setItem('radar-'+k,v)}catch{}},lire=k=>{try{return localStorage.getItem('radar-'+k)}catch{return null}};
const sombre=()=>{const t=document.documentElement.dataset.theme;return t?t==='dark':matchMedia('(prefers-color-scheme:dark)').matches};
function theme(t){if(t){document.documentElement.dataset.theme=t;garder('theme',t)}$('#theme').textContent=sombre()?'Passer en clair':'Passer en sombre'}
new MutationObserver(()=>theme()).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
theme(lire('theme')||document.documentElement.dataset.theme||'dark');
function version(v){E.version=document.documentElement.dataset.version=v;garder('version',v);$(`[name=version][value="${v}"]`).checked=true}
version(lire('version')==='actuel'?'actuel':'proposition');
let larg=innerWidth;addEventListener('resize',()=>{if(innerWidth===larg)return;larg=innerWidth;if(['dashboard','analytics','concurrents'].includes(ici))rendre(true)});
aller();document.fonts?.ready.then(()=>{$$('[data-courbe]').forEach(courbe);$$('[data-duel]').forEach(duel);$$('[data-grande]').forEach(grande)});
}
