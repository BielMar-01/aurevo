import { VARIATION_ROWS } from "./exercise-variations";

/**
 * Resumo curto de cada exercício do catálogo: como fazer e o cuidado principal. Texto de orientação geral,
 * não substitui um profissional. Quem cria um exercício próprio não tem resumo.
 */
const INFO: Record<string, string> = {
  // Peito
  "supino-reto": "Deitado no banco, desça a barra até o meio do peito e empurre para cima. Pés firmes no chão e escápulas juntas.",
  "supino-inclinado": "Banco inclinado, halteres na altura do peito; empurre para cima sem bater um no outro. Foca a parte de cima do peito.",
  crucifixo: "Braços levemente dobrados, abra como um abraço até sentir o peito alongar e feche sem encostar os halteres.",
  "peck-deck": "Sentado, cotovelos na altura do ombro; una os braços à frente apertando o peito, sem tirar as costas do apoio.",
  crossover: "Em pé entre as polias, traga as mãos para a frente do corpo em arco, com o peito no controle do movimento.",
  flexao: "Corpo em linha reta da cabeça aos pés; desça até o peito quase tocar o chão e empurre de volta.",
  "supino-reto-halteres": "Deitado, halteres na linha do peito; empurre para cima e desça devagar, com amplitude maior que a barra.",
  "supino-inclinado-barra": "Banco inclinado, desça a barra até a parte alta do peito e empurre. Cotovelos a cerca de 45° do corpo.",
  "supino-declinado": "Banco declinado, barra até a parte baixa do peito. Peça ajuda de alguém para tirar e devolver a carga.",
  "supino-maquina": "Sentado, costas apoiadas; empurre as pegadas à frente até quase estender os braços e volte devagar.",
  "crucifixo-inclinado": "No banco inclinado, abra os braços com cotovelos levemente flexionados e feche sobre o peito alto.",
  "crossover-baixo": "Polias baixas; puxe as mãos de baixo para cima e para a frente, trabalhando a parte alta do peito.",
  pullover: "Deitado, um halter com as duas mãos; leve-o para trás da cabeça com braços quase retos e volte pela linha do peito.",
  "flexao-declinada": "Pés elevados num banco; desça o peito mantendo o corpo reto. Dá mais ênfase à parte alta do peito e ao ombro.",
  "flexao-diamante": "Mãos juntas formando um diamante sob o peito; desça com cotovelos junto ao corpo. Foca o tríceps.",
  // Costas
  "barra-fixa": "Pendurado, puxe o peito em direção à barra e desça até estender os braços. Evite balançar o corpo.",
  "puxada-frontal": "Sentado, puxe a barra até a altura do queixo/peito alto, levando os cotovelos para baixo e para trás.",
  "remada-curvada": "Tronco inclinado e coluna reta; puxe a barra em direção ao umbigo, apertando as escápulas.",
  "remada-baixa": "Sentado na polia, puxe o triângulo até o abdômen mantendo o tronco firme e solte devagar.",
  "remada-unilateral": "Apoiado no banco, puxe o halter até a lateral da cintura com o cotovelo colado ao corpo.",
  "puxada-supinada": "Pegada com as palmas para você; puxe a barra ao peito. Envolve mais o bíceps junto com as costas.",
  "puxada-triangulo": "Pegada neutra no triângulo; puxe até o peito alto, cotovelos rente ao corpo.",
  "remada-cavalinho": "Tronco inclinado sobre a barra em T; puxe em direção ao peito mantendo a coluna neutra.",
  "remada-maquina": "Peito apoiado, puxe as pegadas para trás juntando as escápulas e volte com controle.",
  "pulldown-corda": "Em pé na polia alta, braços quase retos; puxe a corda até as coxas isolando as costas.",
  "barra-fixa-supinada": "Barra fixa com as palmas voltadas para você: mais bíceps. Suba até o queixo passar a barra.",
  "terra-romeno": "Quadril para trás com joelhos levemente flexionados; desça a barra rente às pernas e volte estendendo o quadril.",
  "good-morning": "Barra nas costas; incline o tronco à frente com a coluna reta e volte. Carga leve e muita técnica.",
  encolhimento: "Em pé com halteres, suba os ombros em direção às orelhas, segure um instante e solte.",
  "suspensao-barra": "Pendurado na barra com os ombros ativos, pelo tempo marcado. Fortalece pegada, costas e ombros.",
  // Ombros
  desenvolvimento: "Sentado, empurre os halteres da altura das orelhas até quase estender os braços, sem arquear a lombar.",
  "elevacao-lateral": "Braços levemente flexionados, suba os halteres para os lados até a linha do ombro e desça devagar.",
  "elevacao-frontal": "Suba o halter à frente até a altura do ombro, sem balançar o tronco.",
  "crucifixo-inverso": "Tronco inclinado, abra os braços para os lados apertando a parte de trás dos ombros.",
  "desenvolvimento-barra": "Em pé ou sentado, empurre a barra da clavícula até acima da cabeça, abdômen firme.",
  "desenvolvimento-maquina": "Sentado na máquina, empurre as pegadas para cima sem tirar as costas do encosto.",
  arnold: "Comece com as palmas para você, gire as mãos enquanto empurra os halteres para cima e inverta na descida.",
  "elevacao-lateral-polia": "De lado para a polia baixa, suba o braço até a linha do ombro, mantendo tensão contínua.",
  "face-pull": "Polia na altura do rosto, puxe a corda em direção ao rosto abrindo os cotovelos. Ótimo para a postura.",
  "remada-alta": "Puxe a barra rente ao corpo até o peito, cotovelos acima das mãos. Não passe da linha do ombro.",
  "crucifixo-inverso-maquina": "Sentado de frente para o apoio, abra os braços para trás trabalhando a parte posterior dos ombros.",
  // Braços
  "rosca-direta": "Em pé, flexione os cotovelos trazendo a barra aos ombros, sem balançar o corpo, e desça devagar.",
  "rosca-alternada": "Alterne os braços girando a palma para cima durante a subida, um lado de cada vez.",
  "rosca-martelo": "Palmas voltadas uma para a outra; flexione o cotovelo mantendo a pegada neutra. Trabalha também o antebraço.",
  "triceps-polia": "Cotovelos colados ao corpo, estenda os braços para baixo e volte até 90° sem tirar os cotovelos do lugar.",
  "triceps-testa": "Deitado, flexione só os cotovelos levando a barra em direção à testa e estenda.",
  "mergulho-banco": "Mãos no banco atrás de você, desça flexionando os cotovelos e empurre de volta.",
  "mergulho-paralelas": "Nas paralelas, desça até os cotovelos formarem 90° e suba. Tronco levemente inclinado enfatiza o peito.",
  "rosca-punho": "Antebraços apoiados, flexione só os punhos para cima e para baixo, com carga leve.",
  "rosca-scott": "Braços apoiados no banco Scott; flexione completamente sem tirar o cotovelo do apoio.",
  "rosca-concentrada": "Sentado, cotovelo apoiado na parte interna da coxa; flexione o braço de forma lenta e isolada.",
  "rosca-polia": "Na polia baixa, flexione os cotovelos mantendo tensão constante durante todo o movimento.",
  "rosca-inversa": "Pegada com as palmas para baixo; flexione os cotovelos. Trabalha antebraço e a parte externa do braço.",
  "triceps-frances": "Um halter sobre a cabeça; flexione os cotovelos levando-o para trás da nuca e estenda.",
  "triceps-corda": "Na polia alta com a corda, estenda os braços abrindo as pontas no final do movimento.",
  "triceps-coice": "Tronco inclinado, cotovelo junto ao corpo; estenda o braço para trás e volte devagar.",
  "supino-fechado": "Pegada fechada na barra, cotovelos junto ao corpo; desça ao peito e empurre. Foca o tríceps.",
  // Abdômen e lombar
  prancha: "Apoiado nos antebraços e pontas dos pés, corpo reto e abdômen firme, pelo tempo marcado.",
  "prancha-lateral": "De lado, apoiado no antebraço, mantenha o quadril elevado e o corpo em linha reta.",
  abdominal: "Deitado, joelhos dobrados; suba o tronco contraindo o abdômen, sem puxar o pescoço.",
  "elevacao-pernas": "Deitado ou pendurado, suba as pernas até a altura do quadril e desça devagar, sem arquear a lombar.",
  "extensao-lombar": "No banco de extensão, desça o tronco e suba até alinhar o corpo, sem exagerar na curva da lombar.",
  "abdominal-infra": "Deitado, eleve o quadril tirando-o do chão com as pernas dobradas ou esticadas, controlando a descida.",
  "abdominal-maquina": "Sentado na máquina, flexione o tronco contraindo o abdômen e volte com controle.",
  "abdominal-polia": "Ajoelhado na polia alta, flexione o tronco levando os cotovelos aos joelhos.",
  "russian-twist": "Sentado com o tronco inclinado, gire de um lado ao outro, com ou sem peso nas mãos.",
  "roda-abdominal": "Ajoelhado, deslize a roda à frente com o abdômen firme e volte sem afundar a lombar.",
  "mountain-climber": "Em posição de prancha alta, alterne os joelhos ao peito em ritmo rápido.",
  "abdominal-bicicleta": "Deitado, leve o cotovelo ao joelho oposto alternando os lados em movimento de pedalada.",
  "dead-bug": "Deitado, braços e pernas para cima; estenda braço e perna opostos mantendo a lombar no chão.",
  "bird-dog": "Em quatro apoios, estenda braço e perna opostos e segure, mantendo o tronco estável.",
  "hollow-hold": "Deitado, eleve ombros e pernas em formato de banana com a lombar colada ao chão, pelo tempo marcado.",
  "l-sit": "Apoiado nas mãos, mantenha as pernas estendidas à frente, paralelas ao chão, pelo tempo marcado.",
  // Pernas e glúteos
  "agachamento-barra": "Barra nas costas, desça com quadril para trás e joelhos alinhados aos pés até a coxa ficar paralela ao chão.",
  "agachamento-livre": "Pés na largura dos ombros; desça com o peito aberto e volte empurrando o chão.",
  "leg-press": "Pés na plataforma, desça até os joelhos formarem cerca de 90° e empurre sem travar os joelhos.",
  "cadeira-extensora": "Sentado, estenda os joelhos levantando a carga e desça devagar. Isola o quadríceps.",
  afundo: "Dê um passo à frente e desça o joelho de trás em direção ao chão, voltando pela perna da frente.",
  "levantamento-terra": "Barra rente às pernas; empurre o chão e estenda quadril e joelhos juntos, coluna neutra.",
  stiff: "Joelhos levemente flexionados, leve o quadril para trás descendo a barra rente às pernas e volte.",
  "mesa-flexora": "Deitado, flexione os joelhos trazendo os calcanhares aos glúteos e desça com controle.",
  "elevacao-pelvica": "Costas apoiadas no banco, suba o quadril contraindo os glúteos no topo.",
  "cadeira-abdutora": "Sentado, abra as pernas contra a resistência e volte devagar. Foca a lateral do glúteo.",
  "panturrilha-pe": "Em pé na ponta dos pés, suba o máximo possível, segure um instante e desça alongando.",
  "panturrilha-sentado": "Sentado com o peso sobre os joelhos, suba os calcanhares e desça devagar.",
  "agachamento-frontal": "Barra na frente dos ombros, tronco ereto; desça até a coxa ficar paralela ao chão.",
  "agachamento-smith": "No Smith, pés um pouco à frente; desça e suba com o movimento guiado pela barra.",
  "agachamento-hack": "Costas apoiadas na máquina hack, desça flexionando os joelhos e empurre para cima.",
  "agachamento-bulgaro": "Pé de trás apoiado no banco, desça a perna da frente e suba. Treina uma perna de cada vez.",
  passada: "Caminhe dando passos largos, descendo o joelho de trás perto do chão a cada passo.",
  "step-up": "Suba num banco empurrando com a perna da frente e desça com controle, alternando os lados.",
  "cadeira-flexora": "Sentado, flexione os joelhos puxando o apoio para baixo e volte devagar.",
  "cadeira-adutora": "Sentado, junte as pernas contra a resistência, trabalhando a parte interna da coxa.",
  "hip-thrust": "Costas no banco, barra sobre o quadril; suba o quadril apertando os glúteos no topo.",
  "ponte-gluteos": "Deitado, joelhos dobrados, suba o quadril contraindo os glúteos e desça devagar.",
  "coice-polia": "Na polia baixa com tornozeleira, estenda a perna para trás contraindo o glúteo.",
  "panturrilha-leg-press": "No leg press, apenas a ponta dos pés na plataforma; empurre e volte alongando a panturrilha.",
  "terra-sumo": "Pés bem abertos e mãos por dentro das pernas; suba estendendo quadril e joelhos juntos.",
  "stiff-unilateral": "Em uma perna só, incline o tronco à frente levando a outra perna para trás e volte.",
  // Kettlebell
  "kettlebell-swing": "Leve o kettlebell entre as pernas e projete-o à frente com a força do quadril, não dos braços.",
  "kettlebell-goblet": "Segure o kettlebell junto ao peito e agache mantendo o tronco ereto.",
  "kettlebell-clean": "Do chão ao ombro num movimento fluido, com o kettlebell chegando junto ao antebraço.",
  "kettlebell-snatch": "Do chão a acima da cabeça num só movimento, travando o braço em cima.",
  "kettlebell-press": "Do ombro até acima da cabeça, com punho firme e abdômen contraído.",
  "turkish-get-up": "Do chão até em pé segurando o kettlebell acima de você, em etapas lentas e controladas.",
  "kb-swing-um-braco": "Swing com uma mão só; o tronco resiste a girar enquanto o quadril faz a força.",
  "kb-halo": "Contorne a cabeça com o kettlebell, passando perto do rosto, e inverta o sentido.",
  "kb-high-pull": "Puxe o kettlebell do quadril até a altura do peito, cotovelo alto, usando o impulso do quadril.",
  "kb-windmill": "Com o kettlebell acima, incline o tronco para o lado levando a mão livre ao pé; mobilidade e estabilidade.",
  "kb-farmer-walk": "Caminhe segurando um kettlebell em cada mão, postura alta e passos curtos, pelo tempo marcado.",
  "kb-rack-squat": "Kettlebell apoiado no ombro (rack); agache mantendo o cotovelo junto ao corpo.",
  "kb-deadlift": "Kettlebell entre os pés; empurre o chão e estenda o quadril, coluna neutra.",
  "kb-row": "Tronco inclinado, puxe o kettlebell até a lateral da cintura e desça devagar.",
  "kb-thruster": "Agachamento com o kettlebell no ombro, subindo e empurrando acima da cabeça num único movimento.",
  "kb-clean-press": "Leve o kettlebell ao ombro (clean) e empurre acima da cabeça (press) numa sequência.",
  "kb-push-press": "Dobre levemente os joelhos e use o impulso das pernas para empurrar o kettlebell para cima.",
  "kb-bottoms-up": "Segure o kettlebell de cabeça para baixo e empurre para cima: exige estabilidade do ombro e do punho.",
  "kb-lunge": "Afundo com o kettlebell junto ao peito ou ao lado do corpo, alternando as pernas.",
  "kb-russian-twist": "Sentado e inclinado, gire o tronco levando o kettlebell de um lado ao outro.",
  "kb-single-leg-deadlift": "Em uma perna só, incline o tronco com o kettlebell e volte; trabalha posterior e equilíbrio.",
  "kb-sumo-squat": "Pés bem abertos, kettlebell entre as pernas; agache mantendo o tronco ereto.",
  // Cross
  burpee: "Do chão ao salto: peito no chão, levante e salte batendo as mãos acima da cabeça.",
  "box-jump": "Salte com os dois pés na caixa, aterrisse suave e desça com controle.",
  thruster: "Agachamento frontal seguido de empurrada acima da cabeça, num único movimento.",
  "wall-ball": "Agache com a bola e, ao subir, arremesse-a num alvo alto na parede.",
  "double-under": "Pule a corda passando-a duas vezes por salto, com punhos relaxados e saltos curtos.",
  "toes-to-bar": "Pendurado, leve os pés até tocar a barra com controle, sem balançar demais.",
  "clean-and-jerk": "Leve a barra do chão aos ombros (clean) e dali acima da cabeça (jerk).",
  "remo-ergometro": "Empurre com as pernas, incline o tronco e puxe com os braços; volte na ordem inversa.",
  "kipping-pull-up": "Barra fixa com balanço do corpo para ganhar impulso; exige coordenação e ombros saudáveis.",
  "muscle-up": "Da suspensão para o apoio acima da barra ou argolas num movimento contínuo. Avançado.",
  "handstand-push-up": "De ponta-cabeça apoiado na parede, desça a cabeça ao chão e empurre. Avançado.",
  "pistol-squat": "Agachamento numa perna só, com a outra estendida à frente. Exige mobilidade e força.",
  "overhead-squat": "Agachamento com a barra acima da cabeça, braços travados. Exige mobilidade de ombro e quadril.",
  snatch: "Leve a barra do chão a acima da cabeça num só movimento, com pegada aberta.",
  "power-clean": "Leve a barra do chão aos ombros num puxão explosivo, recebendo-a em agachamento parcial.",
  "push-press": "Use o impulso das pernas para empurrar a barra dos ombros até acima da cabeça.",
  "push-jerk": "Impulso das pernas e um segundo mergulho curto sob a barra para travá-la acima da cabeça.",
  "sumo-deadlift-high-pull": "Terra sumô seguido de remada alta, num único movimento fluido.",
  "rope-climb": "Suba a corda usando braços e pernas e desça com controle.",
  "sled-push": "Empurre o trenó com o corpo inclinado e passos fortes, pelo tempo ou distância marcados.",
  "sled-pull": "Puxe o trenó andando de costas ou com cordas, com tronco firme.",
  "sandbag-clean": "Leve o saco de areia do chão ao ombro num movimento explosivo.",
  "sandbag-carry": "Carregue o saco de areia junto ao peito ou nos ombros, caminhando com postura firme.",
  "ghd-sit-up": "No banco GHD, desça o tronco e volte contraindo o abdômen. Cuidado com a lombar.",
  "v-up": "Deitado, suba tronco e pernas ao mesmo tempo formando um V e toque os pés.",
  "dumbbell-snatch": "Do chão a acima da cabeça com um halter, num movimento só, alternando os braços.",
  "devil-press": "Burpee com dois halteres: do chão levante os halteres acima da cabeça num único movimento.",
  "man-maker": "Flexão com halteres, remada de cada lado, levantada e empurrada acima da cabeça.",
  "slam-ball": "Levante a bola acima da cabeça e arremesse-a ao chão com força, agachando para pegá-la.",
  "bear-crawl": "Engatinhe com joelhos a poucos centímetros do chão, mãos e pés opostos juntos, pelo tempo marcado.",
  "handstand-hold": "Segure a parada de mão apoiado na parede, corpo alinhado, pelo tempo marcado.",
  "salto-lateral": "Salte de um lado a outro de uma linha, com os dois pés, em ritmo constante.",
  "ski-erg": "Puxe as alças de cima para baixo usando tronco e braços, mantendo ritmo constante.",
  "assault-bike": "Pedale e empurre as alças ao mesmo tempo, em esforço constante ou em tiros.",
  // Lutas
  "pular-corda": "Saltos curtos e leves, cotovelos junto ao corpo e punhos girando a corda.",
  sombra: "Golpes e esquivas no ar, em movimento, como num combate imaginário.",
  "saco-de-pancada": "Sequências de golpes no saco, mantendo guarda e postura entre as combinações.",
  manopla: "Golpes nas manoplas de um parceiro, em combinações curtas e rápidas.",
  chutes: "Chutes no saco alternando as pernas, girando o quadril a cada golpe.",
  sprawl: "Do em pé, jogue as pernas para trás e volte rápido: defesa de queda e condicionamento.",
  // Corrida e cardio
  corrida: "Ritmo constante e respiração controlada, no tempo ou na distância escolhidos.",
  "tiro-corrida": "Corrida em velocidade máxima por curtas distâncias, com descanso entre os tiros.",
  trote: "Corrida leve, que permite conversar, ótima para aquecer ou para base aeróbica.",
  caminhada: "Caminhada em passo firme, braços soltos e postura ereta.",
  bicicleta: "Pedale em ritmo constante ou em intervalos, ajustando a carga ao objetivo.",
  eliptico: "Movimento contínuo de braços e pernas, com baixo impacto nas articulações.",
  // Mobilidade
  "mobilidade-quadril": "Círculos e aberturas controladas do quadril para ganhar amplitude, sem forçar a dor.",
  "mobilidade-ombro": "Movimentos amplos de ombro, como círculos e rotações, para soltar a articulação.",
  "mobilidade-tornozelo": "Leve o joelho à frente do pé com o calcanhar no chão, ganhando amplitude do tornozelo.",
  "alongamento-posterior": "Estenda a perna e incline o tronco à frente até sentir a parte de trás da coxa alongar.",
  "gato-vaca": "Em quatro apoios, alterne arredondar e arquear a coluna, respirando devagar.",
};

for (const [id, , , , howTo] of VARIATION_ROWS) INFO[id] = howTo;

/** O resumo curto de um exercício do catálogo, se houver. */
export const exerciseSummary = (id: string): string | undefined => INFO[id];

/** Os ids que têm resumo, para os testes. */
export const SUMMARY_IDS = Object.keys(INFO);

/** O tamanho máximo do "como fazer" de um exercício criado pela pessoa. A mesma regra está no banco. */
export const MAX_EXERCISE_DESCRIPTION = 1000;

/**
 * Espaço reservado para imagem ou vídeo de demonstração: o endereço entra aqui, por exercício,
 * quando houver o material. Hoje nenhum exercício tem, e a tela só mostra o que existir.
 */
export interface ExerciseMedia {
  image?: string;
  video?: string;
}
const MEDIA: Record<string, ExerciseMedia> = {};

export interface ExerciseGuide {
  /** O texto de como fazer: o do catálogo ou o que a pessoa escreveu no próprio exercício. */
  howTo: string | null;
  media: ExerciseMedia | null;
}

/** O guia de um exercício: catálogo (pelo id) ou criado pela pessoa (pela descrição dela). */
export function exerciseGuide(id: string, own?: string | null): ExerciseGuide {
  const text = (own ?? "").trim();
  return { howTo: INFO[id] ?? (text || null), media: MEDIA[id] ?? null };
}

/** A chave de um exercício: a do catálogo ("supino-reto") ou o id do exercício criado pela pessoa. A mesma regra está no banco. */
export const EXERCISE_KEY = /^[a-z0-9][a-z0-9-]{0,59}$/;

/** De onde vem a foto própria de um exercício (RN-214): só entrega a quem a guardou. */
export const exercisePhotoSrc = (id: string) => `/api/exercise-photo?id=${encodeURIComponent(id)}`;

/** Acrescenta o endereço da foto própria aos exercícios que têm uma. */
export function withPhotos<T extends { id: string }>(exercises: readonly T[], photos: readonly string[] | undefined): (T & { photo?: string })[] {
  const have = new Set(photos ?? []);
  return exercises.map((exercise) => (have.has(exercise.id) ? { ...exercise, photo: exercisePhotoSrc(exercise.id) } : exercise));
}
