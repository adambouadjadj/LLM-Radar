/* Données de démonstration : marques, sites et réponses fictifs, tirés au sort avec une graine fixe.
   Tous les chiffres affichés sont calculés depuis ces réponses, aucun n'est écrit en dur. */
const MARQUES=[
  {id:'norvane',nom:'Norvane',alias:['Norvane','Norvane Cargo'],site:'norvane.example',moi:true},
  {id:'cargolin',nom:'Cargolin',alias:['Cargolin'],site:'cargolin.example'},
  {id:'brisk',nom:'Maison Brisk',alias:['Maison Brisk','Brisk'],site:'maisonbrisk.example'},
  {id:'tandeo',nom:'Tandeo',alias:['Tandeo'],site:'tandeo.example'},
  {id:'ostrik',nom:'Ostrik',alias:['Ostrik'],site:'ostrik.example'}];
const MOI=MARQUES[0];
/* derive, biais : réglages du tirage. Les quatre derniers ne servent qu'à éprouver l'écran avec plus de moteurs :
   leurs conditions (recherche web, modèle, tarif) sont supposées, à vérifier dans la doc officielle avant de les brancher. */
const TOUS_MOTEURS=[
  {id:'openai',nom:'OpenAI',modele:'gpt-6.2-sol',web:true,entree:2,sortie:10,recherche:.01,derive:.006,biais:.06},
  {id:'perplexity',nom:'Perplexity',modele:'perplexity/sonar',web:true,entree:.25,sortie:2.5,recherche:.0025,derive:.012,biais:.02},
  {id:'gemini',nom:'Gemini',modele:'gemini-3.8-flash',web:false,entree:1.5,sortie:7.5,recherche:0,derive:-.001,biais:-.2},
  {id:'claude',nom:'Claude',modele:'à choisir',web:true,derive:.004,biais:-.05},
  {id:'grok',nom:'Grok',modele:'à choisir',web:true,derive:-.012,biais:-.02},
  {id:'deepseek',nom:'DeepSeek',modele:'à choisir',web:false,derive:.001,biais:-.3},
  {id:'mistral',nom:'Mistral',modele:'à choisir',web:true,derive:.002,biais:-.12}];
const MOTEURS=TOUS_MOTEURS.slice(0,3);
const CATEGORIES={info:'Informationnel',transac:'Transactionnel',concurrent:'Concurrent',marque:'Marque'};
const TOUS_PROMPTS=[
  ['info','Comment choisir un vélo cargo électrique pour deux enfants ?',.62],
  ['info','Quelle autonomie prévoir pour un vélo cargo en ville ?',.5],
  ['info','Biporteur ou longtail, que prendre pour une famille ?',.44],
  ['info','Quel entretien pour un vélo cargo électrique ?',.2],
  ['info','Quelles aides pour acheter un vélo cargo ?',.12],
  ['transac','Meilleur vélo cargo électrique à moins de 5 000 euros',.58],
  ['transac','Où essayer un vélo cargo près de chez moi ?',.36],
  ['transac','Quel vélo cargo compact pour un petit local à vélos ?',.7],
  ['transac','Location longue durée de vélo cargo, quelles marques ?',.24],
  ['concurrent','Quelles alternatives à Cargolin ?',.66,['cargolin']],
  ['concurrent','Maison Brisk ou Tandeo, lequel est le plus fiable ?',.16,['brisk','tandeo']],
  ['concurrent','Comparatif des longtails Ostrik et de leurs concurrents',.4,['ostrik']],
  ['marque','Norvane est-elle une marque fiable ?',.98],
  ['marque','Quel est le prix du Norvane Duo ?',.97],
  ['marque','Que pensent les clients de Norvane ?',.96],
  /* À partir d'ici : seulement dans la vue à 7 moteurs. */
  ['info','Un vélo cargo est-il adapté à une ville en pente ?',.34],
  ['info','Moteur central ou moteur roue pour un vélo cargo ?',.22],
  ['info','Quel antivol choisir pour un vélo cargo ?',.08],
  ['info','Comment garer un vélo cargo en immeuble ?',.55],
  ['info','À partir de quel âge transporter un enfant en vélo cargo ?',.3],
  ['info','Vélo cargo ou deuxième voiture, que choisir ?',.46],
  ['info','Comment protéger les enfants de la pluie en vélo cargo ?',.4],
  ['info','Quel poids maximum pour un vélo cargo ?',.26],
  ['info','Combien coûte l\'entretien annuel d\'un vélo cargo ?',.14],
  ['info','Peut-on prendre le train avec un vélo cargo ?',.05],
  ['transac','Meilleur vélo cargo compact en 2027',.72],
  ['transac','Vélo cargo avec batterie amovible, quel modèle acheter ?',.64],
  ['transac','Quel vélo cargo pour un artisan ?',.3],
  ['transac','Vélo cargo reconditionné, où en trouver ?',.1],
  ['transac','Quel longtail à moins de 4 000 euros ?',.28],
  ['transac','Vélo cargo avec essai à domicile',.76],
  ['transac','Quel vélo cargo pour une flotte d\'entreprise ?',.2],
  ['transac','Où faire réparer un vélo cargo électrique ?',.16],
  ['transac','Quel vélo cargo léger pour une personne de petite taille ?',.52],
  ['concurrent','Cargolin ou Maison Brisk pour deux enfants ?',.18,['cargolin','brisk']],
  ['concurrent','Que vaut le longtail de Tandeo ?',.12,['tandeo']],
  ['concurrent','Quelles marques sont moins chères que Maison Brisk ?',.48,['brisk']],
  ['concurrent','Quelles alternatives à Ostrik pour un usage professionnel ?',.36,['ostrik']],
  ['concurrent','Cargolin est-il trop lourd pour la ville ?',.24,['cargolin']],
  ['concurrent','Quel concurrent de Tandeo choisir pour un petit local ?',.56,['tandeo']]
].map(([cat,texte,p,nomme=[]],i)=>({id:i,cat,nomme,texte:texte.replace(/ (?=[?:])|(?<=\d) (?=\d)/g,'\u00a0'),p,actif:true,persona:i%3}));
const PROMPTS=TOUS_PROMPTS.slice(0,15);
const PERSONAS=[
  {nom:'Parent en ville',age:'32 à 42 ans',profil:'Deux enfants, école à 3 km, veut se passer de la deuxième voiture.',objectif:'Un vélo stable, facile à garer, avec un service après-vente proche.'},
  {nom:'Artisan mobile',age:'28 à 50 ans',profil:'Interventions en centre-ville, 60 kg de matériel.',objectif:'Du volume, une batterie qui tient la journée, une facture claire.'},
  {nom:'Gestionnaire de flotte',age:'35 à 55 ans',profil:'Équipe une collectivité de 10 à 40 vélos.',objectif:'Location longue durée, maintenance incluse, suivi du parc.'}];
const DOMAINES=[['guide-cargo.example',9],['essais-velo.example',7],['forum-longtail.example',5],['mobilite-famille.example',4],['aides-velo.example',3],['cargolin.example',4],['maisonbrisk.example',2.4],['tandeo.example',2],['ostrik.example',1.4]];
const REPETITIONS=3;
const LANCEMENTS=Array.from({length:24},(_,i)=>new Date(2026,11,28-7*(23-i)));

function tirage(graine){return()=>{graine=graine+0x6D2B79F5|0;let t=Math.imul(graine^graine>>>15,1|graine);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
let hasard=tirage(20261228);
let REPONSES=[];
function repondre(r,p,m,rep,alea=hasard){
  const moteur=MOTEURS[m],x={id:REPONSES.length,r,p:p.id,m:moteur.id,rep,web:moteur.web,erreur:null,ordre:[],sources:[]};
  if(alea()<(m===1&&r===20?.4:.012)){x.erreur=alea()<.6?'Limite de débit atteinte (429)':'Délai dépassé';return x}
  const derive=moteur.derive*(r-12), biais=moteur.biais, n=(b,v,sinon)=>p.nomme.includes(b)?v:sinon;
  const base=p.cat==='marque'?p.p:Math.min(.93,Math.max(.02,p.p+biais+derive));
  const poids=[[base,1.25],[n('cargolin',.99,.6),1.5],[n('brisk',.98,.4),1.1],[n('tandeo',.98,.34),.9],[n('ostrik',.98,.2),.7]];
  x.ordre=MARQUES.map((b,i)=>({id:b.id,oui:alea()<poids[i][0],rang:poids[i][1]*(p.cat==='marque'&&i===0?9:1)*(.35+alea())})).filter(b=>b.oui).sort((a,b)=>b.rang-a.rang).map(b=>b.id);
  if(p.cat==='marque')x.ordre=x.ordre.filter((b,i)=>b==='norvane'||i<3);
  if(moteur.web){
    const s=new Set();if(alea()<(x.ordre.includes('norvane')?.42:.05))s.add(MOI.site);
    while(s.size<3){let t=alea()*DOMAINES.reduce((a,d)=>a+d[1],0);for(const[d,w]of DOMAINES){t-=w;if(t<=0){s.add(d);break}}}
    x.sources=[...s];
  }
  return x;
}
/* Deux jeux pour éprouver l'écran : 3 moteurs et 15 prompts, ou 7 moteurs et 40 prompts. Même graine, donc mêmes chiffres à chaque visite. */
const PAR_PROMPT=[];
function generer(n){
  MOTEURS.splice(0,Infinity,...TOUS_MOTEURS.slice(0,n));PROMPTS.splice(0,Infinity,...TOUS_PROMPTS.slice(0,n>3?40:15));
  hasard=tirage(20261228);REPONSES=[];PAR_PROMPT.length=0;
  LANCEMENTS.forEach((_,r)=>PROMPTS.forEach(p=>MOTEURS.forEach((_,m)=>{for(let k=0;k<REPETITIONS;k++)REPONSES.push(repondre(r,p,m,k))})));
  /* Sources consultées sans être citées. Perplexity cite rarement : ses sources sont le plus souvent seulement consultées. */
  REPONSES.forEach((x,i)=>{x.id=i;(PAR_PROMPT[x.p]??=[]).push(x);x.consultes=[];if(!x.web||x.erreur)return;const a=tirage(x.id+7);
    if(x.m==='perplexity'&&a()<.62){x.consultes=x.sources;x.sources=[]}
    DOMAINES.forEach(([d,w])=>{if(!x.sources.includes(d)&&!x.consultes.includes(d)&&a()<w*.035)x.consultes.push(d)})})}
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
generer(3);
