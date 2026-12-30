// Champs de la fiche de marque, communs à la création et au Brand book.
export type ValeursFiche = {
  nom?: string; url?: string; alias?: string[]; offre?: string; description_courte?: string; description_longue?: string; points_forts?: string[]; pays?: string; sensible_casse?: boolean; exclusions?: string[];
};
export const ChampsFiche = ({ v = {}, guide = false }: { v?: ValeursFiche; guide?: boolean }) => (
  <>
    <label className="champ">Nom<input name="nom" required maxLength={100} defaultValue={v.nom} /></label>
    <label className={guide ? 'champ relief' : 'champ'}>Autres écritures du nom<small>Une par ligne. Sans elles, une mention écrite autrement ne serait pas comptée.{guide && ' Pensez au nom avec ou sans espace, au sigle, à l\'ancien nom. Exemple : Escale Bleue et EscaleBleue. Accents et majuscules sont déjà gérés.'}</small>
      <textarea name="alias" defaultValue={v.alias?.join('\n')} style={{ minHeight: 64 }} /></label>
    <label className="choix"><input type="checkbox" name="sensible_casse" defaultChecked={v.sensible_casse} />Respecter les majuscules, si le nom est aussi un mot courant</label>
    <label className="champ">Expressions à ignorer<small>Une par ligne, si le nom sert aussi à dire autre chose. Exemple : Costa Rica pour la marque Costa.</small>
      <textarea name="exclusions" defaultValue={v.exclusions?.join('\n')} style={{ minHeight: 64 }} /></label>
    <label className="champ">Site<input name="url" required maxLength={300} defaultValue={v.url} /></label>
    <div className="ligne-form">
      <label className="champ" style={{ flexGrow: 3 }}>Ce que vous vendez<small>Au pluriel, en quelques mots : croisières, logiciels de paie.</small><input name="offre" maxLength={100} defaultValue={v.offre} /></label>
      <label className="champ">Pays<small>Deux lettres.</small><input name="pays" required maxLength={2} pattern="[A-Za-z]{2}" defaultValue={v.pays ?? 'FR'} /></label>
    </div>
    <label className="champ">Description courte<textarea name="description_courte" maxLength={500} defaultValue={v.description_courte} style={{ minHeight: 64 }} /></label>
    <label className="champ">Description détaillée<textarea name="description_longue" maxLength={4000} defaultValue={v.description_longue} /></label>
    <label className="champ">Points forts<small>Un par ligne.</small><textarea name="points_forts" defaultValue={v.points_forts?.join('\n')} /></label>
  </>
);
