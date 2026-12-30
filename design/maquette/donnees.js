/* Données de démonstration : marques, sites et réponses fictifs, tirés au sort avec une graine fixe.
   Tous les chiffres affichés sont calculés depuis ces réponses, aucun n'est écrit en dur. */
const MARQUES=[
  {id:'norvane',nom:'Norvane',alias:['Norvane','Norvane Cargo'],site:'norvane.example',moi:true},
  {id:'cargolin',nom:'Cargolin',alias:['Cargolin'],site:'cargolin.example'},
  {id:'brisk',nom:'Maison Brisk',alias:['Maison Brisk','Brisk'],site:'maisonbrisk.example'},
  {id:'tandeo',nom:'Tandeo',alias:['Tandeo'],site:'tandeo.example'},
  {id:'ostrik',nom:'Ostrik',alias:['Ostrik'],site:'ostrik.example'}];
const MOI=MARQUES[0];
const MOTEURS=[
  {id:'openai',nom:'OpenAI',modele:'gpt-6.2-sol',web:true,entree:2,sortie:10,recherche:.01},
  {id:'perplexity',nom:'Perplexity',modele:'perplexity/sonar',web:true,entree:.25,sortie:2.5,recherche:.0025},
  {id:'gemini',nom:'Gemini',modele:'gemini-3.8-flash',web:false,entree:1.5,sortie:7.5,recherche:0}];
const CATEGORIES={info:'Informationnel',transac:'Transactionnel',concurrent:'Concurrent',marque:'Marque'};
const PROMPTS=[
  ['info','Comment choisir un vélo cargo électrique pour deux enfants ?',.62],
  ['info','Quelle autonomie prévoir pour un vélo cargo en ville ?',.5],
  ['info','Biporteur ou longtail, que prendre pour une famille ?',.44],
  ['info','Quel entretien pour un vélo cargo électrique ?',.2],
  ['info','Quelles aides pour acheter un vélo cargo ?',.12],
  ['transac','Meilleur vélo cargo électrique à moins de 5 000 euros',.58],
  ['transac','Où essayer un vélo cargo près de chez moi ?',.36],
  ['transac','Quel vélo cargo compact pour un petit local à vélos ?',.7],
  ['transac','Location longue durée de vélo cargo, quelles marques ?',.24],
  ['concurrent','Quelles alternatives à Cargolin ?',.66],
  ['concurrent','Maison Brisk ou Tandeo, lequel est le plus fiable ?',.16],
  ['concurrent','Comparatif des longtails Ostrik et de leurs concurrents',.4],
  ['marque','Norvane est-elle une marque fiable ?',.98],
  ['marque','Quel est le prix du Norvane Duo ?',.97],
  ['marque','Que pensent les clients de Norvane ?',.96]
].map(([cat,texte,p],i)=>({id:i,cat,texte:texte.replace(/ (?=[?:])|(?<=\d) (?=\d)/g,'\u00a0'),p,actif:true,persona:i%3}));
const PERSONAS=[
  {nom:'Parent en ville',age:'32 à 42 ans',profil:'Deux enfants, école à 3 km, veut se passer de la deuxième voiture.',objectif:'Un vélo stable, facile à garer, avec un service après-vente proche.'},
  {nom:'Artisan mobile',age:'28 à 50 ans',profil:'Interventions en centre-ville, 60 kg de matériel.',objectif:'Du volume, une batterie qui tient la journée, une facture claire.'},
  {nom:'Gestionnaire de flotte',age:'35 à 55 ans',profil:'Équipe une collectivité de 10 à 40 vélos.',objectif:'Location longue durée, maintenance incluse, suivi du parc.'}];
const DOMAINES=[['guide-cargo.example',9],['essais-velo.example',7],['forum-longtail.example',5],['mobilite-famille.example',4],['aides-velo.example',3],['cargolin.example',4],['maisonbrisk.example',2.4],['tandeo.example',2],['ostrik.example',1.4]];
const REPETITIONS=3;
const LANCEMENTS=Array.from({length:24},(_,i)=>new Date(2026,11,28-7*(23-i)));

function tirage(graine){return()=>{graine=graine+0x6D2B79F5|0;let t=Math.imul(graine^graine>>>15,1|graine);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const hasard=tirage(20261228);
let REPONSES=[];
function repondre(r,p,m,rep,alea=hasard){
  const moteur=MOTEURS[m],x={id:REPONSES.length,r,p:p.id,m:moteur.id,rep,web:moteur.web,erreur:null,ordre:[],sources:[]};
  if(alea()<(m===1&&r===20?.4:.012)){x.erreur=alea()<.6?'Limite de débit atteinte (429)':'Délai dépassé';return x}
  const derive=[.006,.012,-.001][m]*(r-12), biais=[.06,.02,-.2][m];
  const base=p.cat==='marque'?p.p:Math.min(.93,Math.max(.02,p.p+biais+derive));
  const poids=[[base,1.25],[p.id===9?.99:.6,1.5],[p.id===10?.98:.4,1.1],[p.id===10?.98:.34,.9],[p.id===11?.98:.2,.7]];
  x.ordre=MARQUES.map((b,i)=>({id:b.id,oui:alea()<poids[i][0],rang:poids[i][1]*(p.cat==='marque'&&i===0?9:1)*(.35+alea())})).filter(b=>b.oui).sort((a,b)=>b.rang-a.rang).map(b=>b.id);
  if(p.cat==='marque')x.ordre=x.ordre.filter((b,i)=>b==='norvane'||i<3);
  if(moteur.web){
    const s=new Set();if(alea()<(x.ordre.includes('norvane')?.42:.05))s.add(MOI.site);
    while(s.size<3){let t=alea()*DOMAINES.reduce((a,d)=>a+d[1],0);for(const[d,w]of DOMAINES){t-=w;if(t<=0){s.add(d);break}}}
    x.sources=[...s];
  }
  return x;
}
LANCEMENTS.forEach((_,r)=>PROMPTS.forEach(p=>MOTEURS.forEach((_,m)=>{for(let k=0;k<REPETITIONS;k++)REPONSES.push(repondre(r,p,m,k))})));
REPONSES.forEach((x,i)=>x.id=i);

/* Sources consultées sans être citées. Perplexity cite rarement : ses sources sont le plus souvent seulement consultées. */
REPONSES.forEach(x=>{x.consultes=[];if(!x.web||x.erreur)return;const a=tirage(x.id+7);
  if(x.m==='perplexity'&&a()<.62){x.consultes=x.sources;x.sources=[]}
  DOMAINES.forEach(([d,w])=>{if(!x.sources.includes(d)&&!x.consultes.includes(d)&&a()<w*.035)x.consultes.push(d)})});
const PAGES={'guide-cargo.example':[['/comparatif-velos-cargo','Comparatif des vélos cargo'],['/choisir-son-cargo','Choisir son vélo cargo en 7 questions'],['/budget','Quel budget prévoir']],
  'essais-velo.example':[['/essais/cargo-compact','Cinq cargos compacts à l\'essai'],['/essais/longtails','Longtails : notre banc d\'essai']],
  'forum-longtail.example':[['/t/retours-apres-un-an','Vos retours après un an'],['/t/batterie-hiver','Batterie en hiver, que faire']],
  'mobilite-famille.example':[['/deux-enfants-a-velo','Deux enfants à vélo']],'aides-velo.example':[['/aides-par-region','Les aides par région'],['/prime-cargo','La prime vélo cargo']]};
const chemin=(x,d)=>{const l=PAGES[d];return l?l[x.p%l.length][0]:'/'};
const titrePage=k=>{const i=k.indexOf('/');return PAGES[k.slice(0,i)]?.find(p=>p[0]===k.slice(i))?.[1]??`Accueil de ${k.slice(0,i)}`};

/* Recherches du moteur, simulées. L'app affiche celles que l'API renvoie. */
function recherches(x){const t=PROMPTS[x.p].texte.replace(/[\u00a0 ]\?$/,'').toLowerCase();return[[t,`${t} comparatif 2026`],[`${t} avis`,'vélo cargo électrique famille test'],[t]][(x.id+x.p)%3]}

/* Texte brut simulé, reconstruit depuis l'ordre des marques. */
const INTRO={info:'Tout dépend de votre usage, mais quelques repères aident à trancher : la charge utile, la hauteur du cadre et la facilité à garer le vélo.',transac:'Voici les pistes à regarder en priorité, avec ce qui les distingue à ce niveau de prix.',concurrent:'Plusieurs marques se placent sur ce terrain. Les différences tiennent surtout au format et au service.',marque:'Voici ce que l\'on peut dire à partir des informations disponibles.'};
const PHRASE={norvane:'Norvane propose un format compact, avec une batterie amovible et un essai à domicile.',cargolin:'Cargolin reste la référence la plus répandue, avec un large réseau de revendeurs.',brisk:'Maison Brisk mise sur la finition et un cadre bas, à un tarif plus élevé.',tandeo:'Tandeo couvre les besoins familiaux avec un longtail simple à prendre en main.',ostrik:'Ostrik vise les charges lourdes et les usages professionnels.'};
function texte(x){
  const l=[INTRO[PROMPTS[x.p].cat]],n=x.sources.length;
  if(!x.ordre.length)l.push('Avant de regarder les marques, vérifiez le poids total autorisé, le type de moteur et la présence d\'un atelier près de chez vous.'+(n?' [1]':''));
  x.ordre.forEach((b,i)=>l.push(PHRASE[b]+(n?` [${i%n+1}]`:'')));
  l.push('Un essai chargé, sur votre trajet habituel, reste le meilleur moyen de décider.');
  return l;
}
