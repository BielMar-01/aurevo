/**
 * Mini devocional: um versículo por dia, escolhido pela data (o mesmo para todo mundo no mesmo dia,
 * mesmo sem rede). Recurso opcional, desligado por padrão.
 */
export interface Verse {
  ref: string;
  text: string;
}

export const VERSES: readonly Verse[] = [
  { ref: "Salmos 23:1", text: "O Senhor é o meu pastor; nada me faltará." },
  { ref: "Salmos 46:1", text: "Deus é o nosso refúgio e fortaleza, socorro bem presente na angústia." },
  { ref: "Salmos 119:105", text: "Lâmpada para os meus pés é a tua palavra, e luz para o meu caminho." },
  { ref: "Provérbios 3:5", text: "Confia no Senhor de todo o teu coração e não te estribes no teu próprio entendimento." },
  { ref: "Provérbios 3:6", text: "Reconhece-o em todos os teus caminhos, e ele endireitará as tuas veredas." },
  { ref: "Isaías 41:10", text: "Não temas, porque eu sou contigo; não te assombres, porque eu sou o teu Deus; eu te fortaleço, e te ajudo, e te sustento." },
  { ref: "Josué 1:9", text: "Esforça-te, e tem bom ânimo; não pasmes, nem te espantes, porque o Senhor teu Deus é contigo, por onde quer que andares." },
  { ref: "Filipenses 4:13", text: "Posso todas as coisas em Cristo que me fortalece." },
  { ref: "Filipenses 4:6", text: "Não estejais inquietos por coisa alguma; antes as vossas petições sejam em tudo conhecidas diante de Deus pela oração e súplica, com ação de graças." },
  { ref: "Romanos 8:28", text: "E sabemos que todas as coisas contribuem juntamente para o bem daqueles que amam a Deus." },
  { ref: "Jeremias 29:11", text: "Porque eu bem sei os pensamentos que penso de vós, diz o Senhor; pensamentos de paz, e não de mal, para vos dar o fim que esperais." },
  { ref: "Mateus 11:28", text: "Vinde a mim, todos os que estais cansados e oprimidos, e eu vos aliviarei." },
  { ref: "João 3:16", text: "Porque Deus amou o mundo de tal maneira que deu o seu Filho unigênito, para que todo aquele que nele crê não pereça, mas tenha a vida eterna." },
  { ref: "João 14:27", text: "Deixo-vos a paz, a minha paz vos dou; não vo-la dou como o mundo a dá. Não se turbe o vosso coração, nem se atemorize." },
  { ref: "Salmos 27:1", text: "O Senhor é a minha luz e a minha salvação; a quem temerei? O Senhor é a força da minha vida; de quem me recearei?" },
  { ref: "Salmos 37:5", text: "Entrega o teu caminho ao Senhor; confia nele, e ele o fará." },
  { ref: "Salmos 121:1-2", text: "Levantarei os meus olhos para os montes, de onde vem o meu socorro. O meu socorro vem do Senhor, que fez os céus e a terra." },
  { ref: "Provérbios 16:3", text: "Confia ao Senhor as tuas obras, e teus pensamentos serão estabelecidos." },
  { ref: "Provérbios 4:23", text: "Sobre tudo o que se deve guardar, guarda o teu coração, porque dele procedem as saídas da vida." },
  { ref: "Eclesiastes 3:1", text: "Tudo tem o seu tempo determinado, e há tempo para todo o propósito debaixo do céu." },
  { ref: "Isaías 40:31", text: "Mas os que esperam no Senhor renovarão as forças, subirão com asas como águias; correrão, e não se cansarão; caminharão, e não se fatigarão." },
  { ref: "Lamentações 3:22-23", text: "As misericórdias do Senhor não têm fim; novas são cada manhã; grande é a tua fidelidade." },
  { ref: "Mateus 6:33", text: "Mas buscai primeiro o reino de Deus, e a sua justiça, e todas estas coisas vos serão acrescentadas." },
  { ref: "Mateus 5:16", text: "Assim resplandeça a vossa luz diante dos homens, para que vejam as vossas boas obras e glorifiquem a vosso Pai, que está nos céus." },
  { ref: "Romanos 12:2", text: "Não vos conformeis com este mundo, mas transformai-vos pela renovação do vosso entendimento." },
  { ref: "Romanos 15:13", text: "Ora, o Deus de esperança vos encha de todo o gozo e paz em crença, para que abundeis em esperança." },
  { ref: "1 Coríntios 13:4", text: "O amor é sofredor, é benigno; o amor não é invejoso; o amor não trata com leviandade, não se ensoberbece." },
  { ref: "1 Coríntios 13:13", text: "Agora, pois, permanecem a fé, a esperança e o amor, estes três, mas o maior destes é o amor." },
  { ref: "Gálatas 5:22", text: "Mas o fruto do Espírito é: amor, gozo, paz, longanimidade, benignidade, bondade, fé, mansidão, temperança." },
  { ref: "Efésios 4:32", text: "Antes sede uns para com os outros benignos, misericordiosos, perdoando-vos uns aos outros." },
  { ref: "Efésios 2:8", text: "Porque pela graça sois salvos, por meio da fé; e isto não vem de vós; é dom de Deus." },
  { ref: "Colossenses 3:23", text: "E tudo quanto fizerdes, fazei-o de coração, como ao Senhor, e não aos homens." },
  { ref: "1 Tessalonicenses 5:16-18", text: "Regozijai-vos sempre. Orai sem cessar. Em tudo dai graças, porque esta é a vontade de Deus em Cristo Jesus para convosco." },
  { ref: "2 Timóteo 1:7", text: "Porque Deus não nos deu o espírito de temor, mas de fortaleza, e de amor, e de moderação." },
  { ref: "Hebreus 11:1", text: "Ora, a fé é o firme fundamento das coisas que se esperam, e a prova das coisas que se não veem." },
  { ref: "Hebreus 13:5", text: "Porque ele disse: Não te deixarei, nem te desampararei." },
  { ref: "Tiago 1:5", text: "Se algum de vós tem falta de sabedoria, peça-a a Deus, que a todos dá liberalmente, e não o lança em rosto, e ser-lhe-á dada." },
  { ref: "Tiago 4:8", text: "Chegai-vos a Deus, e ele se chegará a vós." },
  { ref: "1 Pedro 5:7", text: "Lançando sobre ele toda a vossa ansiedade, porque ele tem cuidado de vós." },
  { ref: "1 João 4:19", text: "Nós o amamos a ele porque ele nos amou primeiro." },
  { ref: "Salmos 34:8", text: "Provai e vede que o Senhor é bom; bem-aventurado o homem que nele confia." },
  { ref: "Salmos 90:12", text: "Ensina-nos a contar os nossos dias, de tal maneira que alcancemos corações sábios." },
  { ref: "Salmos 118:24", text: "Este é o dia que fez o Senhor; regozijemo-nos e alegremo-nos nele." },
  { ref: "Salmos 139:14", text: "Louvar-te-ei, porque de um modo assombroso, de um modo maravilhoso fui feito; maravilhosas são as tuas obras." },
  { ref: "Provérbios 15:1", text: "A resposta branda desvia o furor, mas a palavra dura suscita a ira." },
  { ref: "Provérbios 17:17", text: "O amigo ama em todo o tempo, e na angústia se faz o irmão." },
  { ref: "Provérbios 18:10", text: "Torre forte é o nome do Senhor; os justos correm para ela, e estão seguros." },
  { ref: "Isaías 43:2", text: "Quando passares pelas águas, estarei contigo; e quando pelos rios, eles não te submergirão." },
  { ref: "Isaías 26:3", text: "Tu conservarás em paz aquele cujo propósito está firme em ti; porque ele confia em ti." },
  { ref: "Miqueias 6:8", text: "Que pratiques a justiça, e ames a benignidade, e andes humildemente com o teu Deus." },
  { ref: "Deuteronômio 31:6", text: "Esforçai-vos, e tende bom ânimo; o Senhor teu Deus é quem vai contigo; não te deixará, nem te desamparará." },
  { ref: "Mateus 7:7", text: "Pedi, e dar-se-vos-á; buscai, e encontrareis; batei, e abrir-se-vos-á." },
  { ref: "Mateus 22:39", text: "Amarás o teu próximo como a ti mesmo." },
  { ref: "João 15:12", text: "O meu mandamento é este: Que vos ameis uns aos outros, assim como eu vos amei." },
  { ref: "João 8:32", text: "E conhecereis a verdade, e a verdade vos libertará." },
  { ref: "Romanos 8:31", text: "Se Deus é por nós, quem será contra nós?" },
  { ref: "2 Coríntios 12:9", text: "A minha graça te basta, porque o meu poder se aperfeiçoa na fraqueza." },
  { ref: "Salmos 16:11", text: "Na tua presença há plenitude de alegria, à tua mão direita há delícias perpetuamente." },
  { ref: "Salmos 55:22", text: "Lança o teu cuidado sobre o Senhor, e ele te susterá." },
  { ref: "Provérbios 22:6", text: "Instrui o menino no caminho em que deve andar, e, até quando envelhecer, não se desviará dele." },
];

/** O primeiro dia da contagem: o versículo do dia vem do número do dia a partir dele. */
const EPOCH = Date.UTC(2026, 0, 1);

/** Passo entre um dia e o seguinte; coprimo com o total, para percorrer todos antes de repetir. */
const STEP = 7;

/** O versículo de um dia (AAAA-MM-DD). O mesmo dia dá sempre o mesmo versículo, e dias seguidos mudam. */
export function verseOfDay(day: string): Verse {
  const number = Math.round((Date.parse(`${day}T12:00:00Z`) - EPOCH) / 86_400_000);
  const index = (((number * STEP) % VERSES.length) + VERSES.length) % VERSES.length;
  return VERSES[index]!;
}

const shift = (day: string, amount: number) =>
  new Date(Date.parse(`${day}T12:00:00Z`) + amount * 86_400_000).toISOString().slice(0, 10);

export interface DevotionalStats {
  /** Dias seguidos até hoje; enquanto hoje não é marcado, a de ontem continua valendo. */
  streak: number;
  /** A maior sequência que já houve. */
  best: number;
  total: number;
  doneToday: boolean;
  /** Os últimos dias, do mais antigo para hoje, para o desenho da sequência. */
  recent: { day: string; done: boolean }[];
}

/** A ofensiva do devocional: os dias marcados, a sequência atual e a melhor. */
export function devotionalStats(days: Iterable<string>, today: string, recent = 14): DevotionalStats {
  const done = new Set([...days].filter((day) => day <= today));
  let cursor = done.has(today) ? today : shift(today, -1);
  let streak = 0;
  while (done.has(cursor)) {
    streak += 1;
    cursor = shift(cursor, -1);
  }
  let best = 0;
  let run = 0;
  let previous: string | null = null;
  for (const day of [...done].sort()) {
    run = previous && shift(previous, 1) === day ? run + 1 : 1;
    best = Math.max(best, run);
    previous = day;
  }
  return {
    streak,
    best,
    total: done.size,
    doneToday: done.has(today),
    recent: Array.from({ length: recent }, (_, i) => {
      const day = shift(today, i - (recent - 1));
      return { day, done: done.has(day) };
    }),
  };
}
