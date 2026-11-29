import { Report } from './data';

const BY_SYMPTOM: Record<string, Report> = {
  'elec:disj': {
    diagnosis: 'Surcharge sur le circuit : trop d’appareils puissants branchés en même temps.',
    advice: ['Débrancher le radiateur d’appoint', 'Réarmer le disjoncteur', 'Répartir les appareils sur plusieurs prises'],
    urgency: 'faible',
    needsIntervention: false,
  },
  'elec:diff': {
    diagnosis: 'Défaut d’isolement probable sur un appareil électroménager.',
    advice: ['Débrancher tous les appareils du circuit', 'Réarmer le différentiel', 'Rebrancher un par un pour trouver le coupable'],
    urgency: 'moyenne',
    needsIntervention: false,
  },
  'elec:prise': {
    diagnosis: 'Prise ou connexion défectueuse en amont : remplacement à prévoir.',
    advice: ['Ne plus utiliser la prise', 'Vérifier que le disjoncteur du circuit est enclenché'],
    urgency: 'moyenne',
    needsIntervention: true,
  },
  'vmc:bruit': {
    diagnosis: 'Roulement du moteur de VMC usé ou bouches encrassées.',
    advice: ['Nettoyer les bouches d’extraction à l’eau savonneuse', 'Vérifier que rien n’obstrue la sortie en toiture'],
    urgency: 'faible',
    needsIntervention: true,
  },
  'vmc:arret': {
    diagnosis: 'Moteur de VMC à l’arrêt : alimentation ou moteur HS.',
    advice: ['Vérifier le disjoncteur dédié à la VMC', 'Ne pas laisser la VMC à l’arrêt plusieurs semaines (humidité)'],
    urgency: 'moyenne',
    needsIntervention: true,
  },
  'borne:charge': {
    diagnosis: 'Borne en défaut de communication avec le véhicule.',
    advice: ['Réarmer le disjoncteur de la borne', 'Débrancher puis rebrancher le câble côté voiture', 'Lire le code affiché'],
    urgency: 'moyenne',
    needsIntervention: true,
  },
  'borne:code': {
    diagnosis: 'Code d’erreur lié à un défaut de terre ou de protection différentielle.',
    advice: ['Réarmer la protection de la borne', 'Noter le code s’il réapparaît'],
    urgency: 'moyenne',
    needsIntervention: true,
  },
};

export function mockReport(category: string, symptomId: string): Report {
  return (
    BY_SYMPTOM[`${category}:${symptomId}`] ?? {
      diagnosis: 'Diagnostic à confirmer sur place après échange en visio.',
      advice: ['Couper le circuit concerné si le problème persiste', 'Ne pas ouvrir le tableau électrique'],
      urgency: 'moyenne',
      needsIntervention: true,
    }
  );
}

export function mockQuote(category: string) {
  if (category === 'borne') return { label: 'Diagnostic et réparation borne (déplacement inclus)', amountHT: 180 };
  if (category === 'vmc') return { label: 'Remplacement moteur VMC simple flux', amountHT: 320 };
  return { label: 'Intervention électricien (1 h + petit matériel)', amountHT: 120 };
}
