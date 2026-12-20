export const BINGO_CALLS: readonly string[] = [
  "Começou o jogo, só eu e mais nenhum!",
  "Um patinho à procura de um par!",
  "É a conta do mentiroso!",
  "Pés da mesa de bar!",
  "Dedos da mão, fora o anel!",
  "Pingo no pé, meia dúzia!",
  "Vidas do gato, miau!",
  "Deita que vira infinito!",
  "Pingo na cabeça, lá vem ele!",
  "Camisa do rei Pelé!",
  "Um poste e um poste, cadê a rede?",
  "Uma dúzia de ovos, sem quebrar!",
  "Deu azar pro gato preto!",
  "Duas semanas sem ver o salário!",
  "Valsa da debutante, tira o pai pra dançar!",
  "Já vota e ainda pede a mesada!",
  "Quase dezoito, segura a chave do carro!",
  "Já pode dirigir, só falta o carro!",
  "Último suspiro dos adolescentes!",
  "Um pato botou um ovo!",
  "Pedi carta, fechei no baralho!",
  "Dois patinhos na lagoa!",
  "Camisa do Jordan, cesta na cartela!",
  "Um dia inteiro sem dormir!",
  "É Natal, cadê meu presente?",
  "As letras do alfabeto, de A a Z!",
  "Três vezes nove, pode fazer a conta!",
  "Fevereiro quando tá com pressa!",
  "Fevereiro quando ganha uma diária!",
  "Trintou e já reclama da coluna!",
  "Dezembro acabou, estoura a champanhe!",
  "Boca cheia de dentes, até os do juízo!",
  "Idade de Cristo, amém, minha gente!",
  "O dobro de quem tem dezessete!",
  "Trinta e cinco, a metade de setenta!",
  "Três dúzias, haja omelete!",
  "Febre? Espera mais um pouquinho!",
  "Calibre do velho faroeste!",
  "Quarenta? Só no ano que vem!",
  "Idade do lobo, auuuu!",
  "Quarentão com um de experiência!",
  "Vira as horas do dia de trás pra frente!",
  "Quarenta e três, quem marcou bate o pé!",
  "Duas cadeirinhas na varanda!",
  "Fim do primeiro tempo, seu juiz!",
  "O intervalo acabou, já voltou o jogo!",
  "Quarenta e sete, quem não marcou não se mete!",
  "Dois dias de molho no sofá!",
  "Sete vezes sete, sem calculadora!",
  "Meio século, respeita a história!",
  "Uma boa ideia, com limão e gelo!",
  "Baralho inteiro, sem os curingas!",
  "Cinquenta e três, olha a pedra da vez!",
  "Baralho com os dois curingas!",
  "Dois ganchos, pendura a rede!",
  "Sete vezes oito, vale um biscoito!",
  "Cinquenta e sete, segura o confete!",
  "O Brasil foi campeão lá na Suécia!",
  "Falta um minuto pra virar a hora!",
  "Uma hora no relógio, meu povo!",
  "Alô, Brasília! É o nosso DDD!",
  "Alô, Goiânia! Atende aí!",
  "Alô, Tocantins! Tem sinal aí?",
  "Casas do xadrez, xeque-mate!",
  "Alô, Cuiabá! Tá calor aí?",
  "Duas meias, cadê o sapato?",
  "Alô, Campo Grande! É ligação a cobrar!",
  "Sessenta e oito, molha o biscoito!",
  "Vira de cabeça pra baixo e dá na mesma!",
  "Tri do Brasil, a taça veio do México!",
  "Setenta e um, quem tá por um?",
  "Seis dúzias, chama o caminhão de ovos!",
  "Setenta e três, é agora ou outra vez!",
  "Setenta e quatro, mia que nem gato!",
  "Três quartos de cem, marque aí, meu bem!",
];

export function bingoCall(number: number) {
  return Number.isInteger(number) && number >= 1 && number <= 75
    ? BINGO_CALLS[number - 1]
    : "";
}

export const BINGO_COLUMNS = [
  { letter: "B", min: 1, max: 15 },
  { letter: "I", min: 16, max: 30 },
  { letter: "N", min: 31, max: 45 },
  { letter: "G", min: 46, max: 60 },
  { letter: "O", min: 61, max: 75 },
] as const;

export type WinningRule = "horizontal" | "vertical" | "full";

export function hasWon(cardNumbers: number[], rule: WinningRule, drawnNumbers: number[]) {
  const called = new Set(drawnNumbers);
  const lines: number[][] = [];

  if (rule === "horizontal") {
    for (let row = 0; row < 5; row += 1) lines.push(cardNumbers.slice(row * 5, row * 5 + 5));
  }
  if (rule === "vertical") {
    for (let column = 0; column < 5; column += 1) {
      lines.push(Array.from({ length: 5 }, (_, row) => cardNumbers[row * 5 + column] ?? -1));
    }
  }
  if (rule === "full") lines.push(cardNumbers);

  return lines.some((line) => line.every((number) => number === 0 || called.has(number)));
}

export function numberLabel(number: number) {
  return `${BINGO_COLUMNS[Math.floor((number - 1) / 15)]?.letter ?? ""}-${String(number).padStart(2, "0")}`;
}

export function ruleLabel(rule: WinningRule) {
  if (rule === "horizontal") return "Complete uma linha horizontal";
  if (rule === "vertical") return "Complete uma coluna vertical";
  return "Complete a cartela inteira";
}
