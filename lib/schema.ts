/* Registre du portail. Pour ajouter une rubrique : une entrée dans KINDS suffit
   (menu, formulaire, liste, recherche, export et droits sont générés).
   Les libellés sont [français, anglais]. La valeur enregistrée est toujours la française. */
export type L = [string, string];

export const MODULES: Record<string, L> = {
  presidency: ['Présidence', 'Presidency'],
  dg: ['Direction Générale', 'General Management'],
  legal: ['Cellule Juridique', 'Legal'],
  finance: ['Finance', 'Finance'],
  partners: ['Développement & Partenariats', 'Development & Partnerships'],
  marketing: ['Marketing & Communication', 'Marketing & Communications'],
  portfolio: ['Projets', 'Projects'],
  innovation: ['Innovation', 'Innovation'],
  aiproducts: ['Nos Produits IA', 'Our AI Products'],
  library: ['Bibliothèque', 'Library'],
};
export const ACTIONS: Record<string, L> = { view: ['Consulter', 'View'], add: ['Ajouter', 'Add'], edit: ['Modifier', 'Edit'], delete: ['Supprimer', 'Delete'], download: ['Télécharger', 'Download'] };
export const PUBLIC_MODULES = ['portfolio']; // consultables par tous les comptes
export const LOCKED_MODULES = ['presidency']; // Président-Fondateur uniquement, aucun droit attribuable
export const MSG_POLES = ['presidency', 'dg', 'legal', 'finance', 'partners', 'marketing', 'innovation', 'aiproducts'];

const f = (k: string, l: L, t = 'text', o?: any) => ({ k, l, t, o });
const NAME: L = ['Intitulé', 'Title'], DESC: L = ['Description', 'Description'], DUE: L = ['Échéance', 'Due date'], DATE: L = ['Date', 'Date'];
const ORG = f('org', ['Organisation', 'Organisation'], 'ref', 'org');
const FILE = (l: L = ['Fichier', 'File']) => f('file', l, 'file');
const PRIORITY = f('priority', ['Priorité', 'Priority'], 'select', [['Basse', 'Low'], ['Moyenne', 'Medium'], ['Haute', 'High']]);
const STATUTS: L[] = [['À explorer', 'To explore'], ['Premier contact établi', 'First contact made'], ['En discussion', 'In discussion'], ['Proposition transmise', 'Proposal sent'], ['En négociation', 'In negotiation'], ['En attente de réponse', 'Awaiting reply'], ['Collaboration confirmée', 'Partnership confirmed'], ['Suspendu', 'On hold'], ['Clôturé', 'Closed']];
const PROGRESS: L[] = [['À faire', 'To do'], ['En cours', 'In progress'], ['Terminé', 'Done']];

// media : plusieurs pièces jointes de tous formats, envoyées en flux.
type Kind = { m: string; l: L; f: ReturnType<typeof f>[]; cols: string[]; media?: boolean };
export const KINDS: Record<string, Kind> = {
  pnote: { m: 'presidency', l: ['Documents confidentiels', 'Confidential documents'], cols: ['name', 'date'], media: true,
    f: [f('name', NAME), f('date', DATE, 'date'), f('description', ['Note', 'Note'], 'area')] },
  agenda: { m: 'presidency', l: ['Agenda et rendez-vous', 'Agenda'], cols: ['date', 'name', 'contact', 'status'], media: true,
    f: [f('name', ['Objet', 'Subject']), f('date', DATE, 'date'), f('contact', ['Interlocuteur', 'Contact']), f('status', ['Avancement', 'Progress'], 'select', PROGRESS), f('description', ['Note', 'Note'], 'area')] },

  idea: { m: 'innovation', l: ['Idées et produits', 'Ideas & products'], cols: ['name', 'type', 'owner', 'status'], media: true,
    f: [f('name', NAME), f('type', ['Nature', 'Nature'], 'select', [['Produit', 'Product'], ['Service', 'Service']]), f('problem', ['Problème à résoudre', 'Problem to solve'], 'area'), f('market', ['Clients visés', 'Target customers']), f('description', ['Solution proposée', 'Proposed solution'], 'area'), f('revenue', ['Comment BIN le vendra', 'How BIN will sell it'], 'area'), f('owner', ['Responsable', 'Owner'], 'user'), f('status', ['Étape', 'Stage'], 'select', [['Idée', 'Idea'], ['Étude', 'Study'], ['Prototype', 'Prototype'], ['En développement', 'In development'], ['Prêt à vendre', 'Ready to sell'], ['Abandonné', 'Dropped']])] },
  strategy: { m: 'innovation', l: ['Stratégies de croissance', 'Growth strategies'], cols: ['name', 'owner', 'due', 'status'], media: true,
    f: [f('name', NAME), f('goal', ['Objectif visé', 'Goal'], 'area'), f('description', ['Actions prévues', 'Planned actions'], 'area'), f('owner', ['Responsable', 'Owner'], 'user'), f('due', DUE, 'date'), f('status', ['Avancement', 'Progress'], 'select', PROGRESS)] },

  aiproduct: { m: 'aiproducts', l: ['Produits', 'Products'], cols: ['name', 'version', 'status'], media: true,
    f: [f('name', ['Nom du produit', 'Product name']), f('version', ['Version', 'Version']), f('status', ['Étape', 'Stage'], 'select', [['En développement', 'In development'], ['Prêt à vendre', 'Ready to sell'], ['Commercialisé', 'On sale']]), f('description', DESC, 'area')] },

  news: { m: 'dg', l: ['Informations à tous', 'Announcements'], cols: ['name', 'description'], f: [f('name', ['Titre', 'Title']), f('description', ['Message visible par tous au tableau de bord', 'Message shown to everyone on the dashboard'], 'area')] },
  decision: { m: 'dg', l: ['Décisions et orientations', 'Decisions & directions'], cols: ['name', 'date', 'status'],
    f: [f('name', NAME), f('date', DATE, 'date'), f('description', DESC, 'area'), f('status', ['Suivi', 'Follow-up'], 'select', PROGRESS), FILE()] },
  meeting: { m: 'dg', l: ['Réunions et comptes rendus', 'Meetings & minutes'], cols: ['name', 'date'],
    f: [f('name', ['Objet', 'Subject']), f('date', DATE, 'date'), f('description', ['Compte rendu', 'Minutes'], 'area'), FILE()] },
  goal: { m: 'dg', l: ['Objectifs', 'Objectives'], cols: ['name', 'owner', 'due', 'status'],
    f: [f('name', ['Objectif', 'Objective']), f('owner', ['Responsable', 'Owner'], 'user'), f('due', DUE, 'date'), f('status', ['Avancement', 'Progress'], 'select', PROGRESS), f('description', DESC, 'area')] },

  doc: { m: 'legal', l: ['Documents', 'Documents'], cols: ['name', 'category', 'attention', 'due'],
    f: [f('name', ['Titre', 'Title']), f('category', ['Catégorie', 'Category'], 'category'), f('description', DESC, 'area'), f('attention', ['Attention particulière', 'Needs attention'], 'select', [['Non', 'No'], ['Oui', 'Yes']]), f('due', DUE, 'date'), f('org', ['Organisation associée', 'Related organisation'], 'ref', 'org'), f('case', ['Démarche associée', 'Related opportunity'], 'ref', 'case'), f('allowed', ['Restreindre à', 'Restrict to'], 'users'), FILE(['Document (PDF, Word, Excel ou image)', 'Document (PDF, Word, Excel or image)'])] },
  category: { m: 'legal', l: ['Catégories', 'Categories'], cols: ['name'], f: [f('name', ['Nom', 'Name'])] },

  expense: { m: 'finance', l: ['Dépenses à payer', 'Expenses to be paid'], cols: ['date', 'name', 'amount', 'status', 'file'],
    f: [f('name', ['Achat effectué', 'Purchase made']), f('amount', ['Prix (FCFA)', 'Price (FCFA)'], 'money'), f('date', ['Date de l’achat', 'Purchase date'], 'date'), f('status', ['Statut', 'Status'], 'select', [['À payer', 'To be paid'], ['Payé', 'Paid']]), f('note', ['Observation', 'Note'], 'area'), FILE(['Preuve justificative (facture)', 'Proof (invoice)'])] },
  op: { m: 'finance', l: ['Ressources et opérations', 'Funds & operations'], cols: ['date', 'name', 'type', 'status', 'amount'],
    f: [f('date', DATE, 'date'), f('name', NAME), f('type', ['Type', 'Type'], 'select', [['Recette', 'Income'], ['Dépense', 'Expense'], ['Prévision', 'Forecast'], ['Ajustement', 'Adjustment']]), f('status', ['Statut', 'Status'], 'select', [['Payé', 'Paid'], ['En attente', 'Pending']]), f('category', ['Catégorie', 'Category']), f('amount', ['Montant (FCFA)', 'Amount (FCFA)'], 'money'), f('note', ['Observation ou justification', 'Note or justification'], 'area'), FILE()] },

  org: { m: 'partners', l: ['Organisations', 'Organisations'], cols: ['name', 'sector', 'country', 'contact', 'email', 'phone'],
    f: [f('name', ['Nom', 'Name']), f('sector', ['Secteur d’activité', 'Industry']), f('type', ['Type de structure', 'Organisation type']), f('country', ['Pays et localisation', 'Country and location']), f('contact', ['Contact principal', 'Main contact']), f('function', ['Fonction', 'Position']), f('email', ['E-mail', 'Email'], 'email'), f('phone', ['Téléphone', 'Phone']), f('site', ['Site web', 'Website']), f('relation', ['Nature de la relation', 'Relationship']), f('note', ['Observations', 'Notes'], 'area')] },
  case: { m: 'partners', l: ['Démarches', 'Opportunities'], cols: ['name', 'org', 'owner', 'due', 'priority', 'status'],
    f: [f('name', NAME), ORG, f('object', ['Objet de la collaboration', 'Purpose']), f('description', DESC, 'area'), f('owner', ['Responsable du suivi', 'Follow-up owner'], 'user'), f('opened', ['Date d’ouverture', 'Opening date'], 'date'), f('next', ['Prochaine action', 'Next action']), f('due', DUE, 'date'), PRIORITY, f('status', ['Statut', 'Status'], 'select', STATUTS)] },
  follow: { m: 'partners', l: ['Partenariats', 'Partnerships'], cols: ['name', 'type', 'org', 'due'],
    f: [f('name', NAME), f('type', ['Nature', 'Nature'], 'select', [['Partenariat actif', 'Active partnership'], ['Partenariat en négociation', 'Partnership under negotiation'], ['Convention signée', 'Signed agreement'], ['Projet de collaboration', 'Collaboration project'], ['Engagement réciproque', 'Mutual commitment'], ['Compte rendu de réunion', 'Meeting minutes']]), ORG, f('due', DUE, 'date'), f('note', ['Détails', 'Details'], 'area'), FILE()] },

  campaign: { m: 'marketing', l: ['Campagnes', 'Campaigns'], cols: ['name', 'channel', 'start', 'due', 'status'],
    f: [f('name', NAME), f('channel', ['Canal', 'Channel']), f('audience', ['Public visé', 'Target audience']), f('start', ['Début', 'Start'], 'date'), f('due', ['Fin', 'End'], 'date'), f('status', ['Avancement', 'Progress'], 'select', PROGRESS), f('description', DESC, 'area'), FILE()] },
  post: { m: 'marketing', l: ['Calendrier des publications', 'Content calendar'], cols: ['date', 'name', 'channel', 'status'],
    f: [f('name', NAME), f('channel', ['Canal', 'Channel']), f('date', ['Date de publication', 'Publication date'], 'date'), f('status', ['Statut', 'Status'], 'select', [['Idée', 'Idea'], ['En préparation', 'In preparation'], ['Programmée', 'Scheduled'], ['Publiée', 'Published']]), f('description', ['Texte', 'Copy'], 'area'), FILE(['Visuel', 'Visual'])] },

  asset: { m: 'library', l: ['Fichiers', 'Files'], cols: ['name', 'folder'], f: [f('name', ['Nom', 'Name']), f('folder', ['Dossier', 'Folder']), f('section', ['Pôle', 'Department']), f('allowed', ['Restreindre à', 'Restrict to'], 'users')], media: true },

  project: { m: 'portfolio', l: ['Projets', 'Projects'], cols: ['company', 'name', 'status'],
    f: [f('company', ['Entreprise concernée', 'Target company']), f('name', ['Nom du projet', 'Project name']), f('status', ['Avancement', 'Progress'], 'select', [['En préparation', 'In preparation'], ['À proposer', 'To be proposed'], ['Proposé', 'Proposed'], ['Retenu', 'Selected'], ['Non retenu', 'Not selected']])] },
};
export const COLUMN_TYPES: Record<string, L> = { text: ['Texte', 'Text'], number: ['Nombre', 'Number'], money: ['Montant (FCFA)', 'Amount (FCFA)'], date: ['Date', 'Date'], file: ['Fichier', 'File'] };

const all = ['view', 'add', 'edit', 'delete', 'download'];
export const ROLES: Record<string, Record<string, string[]>> = {
  'Directeur Général': { dg: all, legal: all, finance: all, partners: all, marketing: all, portfolio: all, innovation: all, aiproducts: all, library: all },
  'Ingénieur': { innovation: all, aiproducts: ['view', 'add', 'edit', 'download'] },
  'Responsable des Affaires Juridiques et Contractuelles': { legal: all },
  'Responsable des Affaires Financières': { finance: all },
  'Collaborateur Finance': { finance: ['view'] },
  'Responsable Développement et Partenariats': { partners: all, portfolio: all },
  'Collaborateur Développement et Partenariats': { partners: ['view'] },
  'Responsable Marketing et Communication': { marketing: all },
};
export const CATEGORIES: L[] = [['Documents constitutifs', 'Incorporation documents'], ['Statuts et règlements intérieurs', 'Articles and internal rules'], ['Documents administratifs', 'Administrative documents'], ['Contrats et conventions', 'Contracts and agreements'], ['Documents fiscaux', 'Tax documents'], ['Documents juridiques', 'Legal documents'], ['Documents relatifs aux associés', 'Shareholder documents'], ['Correspondances officielles', 'Official correspondence']];
