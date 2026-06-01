export interface Formulaire {
  id: number;
  nom_formulaire: string;
}

export interface Criterion {
  id: number;
  formulaire_id: number;
  nom_critere: string;
  categorie: string;
}

export interface EvalNote {
  note: number;
  date_saisie: string;
}