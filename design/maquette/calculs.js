/* Calculs conformes à docs/brief.md. Un taux n'existe que par moteur, jamais fondu en un chiffre global. */
const organique=x=>PROMPTS[x.p].cat!=='marque';
/* Prompt neutre : son texte ne nomme aucune marque, ni la vôtre ni un concurrent. */
const neutre=x=>['info','transac'].includes(PROMPTS[x.p].cat);
const normal=q=>q.toLowerCase().replace(/\s+/g,' ').trim();
const cite=(x,b='norvane')=>x.ordre.includes(b);
/* Un concurrent est nommé, pas la marque suivie. */
const sansVous=x=>!x.erreur&&!cite(x)&&x.ordre.length>0;
function wilson(k,n){if(!n)return null;const z=1.96,p=k/n,d=1+z*z/n,c=(p+z*z/2/n)/d,h=z*Math.sqrt(p*(1-p)/n+z*z/4/n/n)/d;return{p,k,n,bas:Math.max(0,c-h),haut:Math.min(1,c+h)}}
function choisir({m,de,a,p,organiques=true}={}){return(p==null?REPONSES:PAR_PROMPT[p]).filter(x=>(!m||x.m===m)&&(de==null||x.r>=de)&&(a==null||x.r<=a)&&(p==null||x.p===p)&&(!organiques||organique(x)))}
const valides=l=>l.filter(x=>!x.erreur);
function presence(l,b='norvane'){const v=valides(l);return wilson(v.filter(x=>cite(x,b)).length,v.length)}
function partDeVoix(l,b='norvane'){const v=valides(l),t=MARQUES.reduce((a,q)=>a+v.filter(x=>cite(x,q.id)).length,0);return t?v.filter(x=>cite(x,b)).length/t:null}
function position(l,b='norvane'){const v=valides(l).filter(x=>cite(x,b));return v.length?v.reduce((a,x)=>a+x.ordre.indexOf(b)+1,0)/v.length:null}
function siteCite(l,site=MOI.site){const v=valides(l).filter(x=>x.web);return v.length?v.filter(x=>x.sources.includes(site)).length/v.length:null}
function domaines(l){const c={};valides(l).forEach(x=>x.sources.forEach(d=>c[d]=(c[d]||0)+1));return Object.entries(c).sort((a,b)=>b[1]-a[1])}
/* Écart entre deux périodes : « net » si l'intervalle à 95 % de la différence exclut zéro. */
function ecart(a,b){if(!a||!b)return null;const d=a.p-b.p,s=Math.sqrt(a.p*(1-a.p)/a.n+b.p*(1-b.p)/b.n);return{d,net:Math.abs(d)>1.96*s}}
/* Coût : hypothèse de tokens de la maquette, à remplacer par la moyenne réellement mesurée. */
function cout(m){if(m.entree==null)return 0;const e=m.web?4000:60,s=800;return(e*m.entree+s*m.sortie)/1e6+m.recherche}
