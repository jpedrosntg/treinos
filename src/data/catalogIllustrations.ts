/**
 * Registro oficial das ilustrações 3D de dinossauros do catálogo DINOLIFT.
 *
 * Pasta de assets: `treinos/public/catalog-img/<slug>.png`
 * Baseado em `mapeamento-completo-catalogo-dinolift.md` (102 exercícios Firestore).
 */
export const CATALOG_ILLUSTRATION_SLUGS = new Set<string>([
  // 'abdominal-bicicleta', // pendente: adicionar abdominal-bicicleta.png em public/catalog-img/
  'abdominal-infra',
  'abdominal-na-polia',
  'abdominal-supra-crunch',
  'abducao-de-quadril-na-polia',
  'afundo-passada',
  'afundo-no-smith',
  'agachamento-bulgaro',
  'agachamento-frontal',
  'agachamento-goblet',
  'agachamento-livre-com-barra',
  'agachamento-no-smith',
  'agachamento-no-hack',
  'agachamento-sumo-com-halter',
  'barra-fixa',
  'barra-fixa-supinada-chin-up',
  'bom-dia-good-morning',
  'cadeira-abdutora',
  'cadeira-adutora',
  'cadeira-extensora',
  'cadeira-flexora',
  'caminhada-do-fazendeiro',
  'crossover-na-polia',
  'crucifixo-inclinado-com-halteres',
  'crucifixo-inverso',
  'crucifixo-reto-com-halteres',
  'desenvolvimento-arnold',
  'desenvolvimento-com-halteres',
  'desenvolvimento-militar-com-barra',
  'desenvolvimento-na-maquina',
  'elevacao-de-pernas-na-barra',
  'elevacao-frontal',
  'elevacao-lateral',
  'elevacao-lateral-na-polia',
  'elevacao-pelvica-hip-thrust',
  'encolhimento-com-barra',
  'encolhimento-com-halteres',
  'face-pull',
  'flexora-em-pe',
  'flexao-de-braco',
  'flexao-diamante',
  'giro-russo-russian-twist',
  'gluteo-na-polia-coice',
  'gluteo-quatro-apoios',
  'hiperextensao-lombar-banco-romano',
  'kettlebell-swing',
  'leg-press-45',
  'leg-press-horizontal',
  'levantamento-terra',
  'levantamento-terra-romeno',
  'levantamento-terra-sumo',
  'mergulho-nas-paralelas',
  'mergulho-nas-paralelas-enfase-peito',
  'mergulho-no-banco',
  'mesa-flexora',
  'panturrilha-em-pe',
  'panturrilha-no-leg-press',
  'panturrilha-sentada',
  'panturrilha-unilateral',
  'ponte-de-gluteo',
  'prancha',
  'prancha-lateral',
  'pulldown-com-bracos-estendidos',
  'pullover-com-halter',
  'puxada-com-triangulo',
  'puxada-frontal-no-pulley',
  'puxada-supinada-no-pulley',
  'remada-alta',
  'remada-articulada-maquina',
  'remada-baixa-na-polia',
  'remada-cavalinho',
  'remada-curvada-com-barra',
  'remada-invertida',
  'remada-unilateral-com-halter-serrote',
  'roda-abdominal',
  'rosca-scott',
  'rosca-alternada-com-halteres',
  'rosca-concentrada',
  'rosca-de-punho',
  'rosca-de-punho-inversa',
  'rosca-direta-com-barra',
  'rosca-inclinada-com-halteres',
  'rosca-inversa',
  'rosca-martelo',
  'rosca-na-polia-baixa',
  'stiff',
  'subida-no-banco-step-up',
  'supino-declinado-com-barra',
  'supino-fechado',
  'supino-inclinado-com-barra',
  'supino-inclinado-com-halteres',
  'supino-reto-com-barra',
  'supino-reto-com-halteres',
  'supino-reto-na-maquina',
  'triceps-coice-com-halter',
  'triceps-corda',
  'triceps-frances',
  'triceps-frances-na-polia-corda',
  'triceps-na-polia-pulley',
  'triceps-testa',
  'voador-peck-deck',
]);

/**
 * Aliases oficiais e variações de nome:
 * - Exercício #65 (`puxada-frontal-aquecimento`) reutiliza #67 (`puxada-frontal-no-pulley`).
 * - Variações do catálogo local de preview (`MOCK_CATALOG`) mapeadas para os respectivos PNGs.
 */
export const ILLUSTRATION_SLUG_ALIASES: Record<string, string> = {
  'puxada-frontal-aquecimento': 'puxada-frontal-no-pulley',
  'elevacao-lateral-com-halteres': 'elevacao-lateral',
  'triceps-corda-na-polia': 'triceps-corda',
  'puxada-frontal-aberta': 'puxada-frontal-no-pulley',
  'remada-curvada-pronada': 'remada-curvada-com-barra',
  'rosca-direta-com-barra-w': 'rosca-direta-com-barra',
  'agachamento-livre': 'agachamento-livre-com-barra',
  'elevacao-pelvica-na-barra': 'elevacao-pelvica-hip-thrust',
  'panturrilha-em-pe-na-maquina': 'panturrilha-em-pe',
  'prancha-abdominal-isometrica': 'prancha',
};

export function getCatalogExerciseSlug(name: string): string {
  return String(name || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function getCatalogIllustrationUrl(name: string): string | null {
  const rawSlug = getCatalogExerciseSlug(name);
  if (!rawSlug) return null;
  const resolvedSlug = ILLUSTRATION_SLUG_ALIASES[rawSlug] || rawSlug;
  if (!CATALOG_ILLUSTRATION_SLUGS.has(resolvedSlug)) return null;
  return `${import.meta.env.BASE_URL}catalog-img/${resolvedSlug}.png`;
}
