/* =========================================================
   FOCO DO TREINO — "O que quer treinar hoje?"
   ---------------------------------------------------------
   Conteúdo browser-safe (sem imports de servidor) usado pela
   seção FocoTreino em /treinos.
   Cada foco traz uma rotina pronta: a escolha da pessoa fica
   salva no navegador e a rotina aparece embaixo dos cartões.
   Para trocar um exercício, edite só este arquivo.
   ========================================================= */

export type FocoId = "borda" | "tricks-solo" | "alongamento";

export type Exercicio = {
  /** Nome curto do exercício. */
  nome: string;
  /** Como fazer, em uma frase. */
  detalhe: string;
};

export type Foco = {
  id: FocoId;
  /** Rótulo que aparece no cartão. */
  label: string;
  /** Uma linha explicando o foco. */
  tagline: string;
  /** Tempo aproximado da rotina. */
  duracao: string;
  /** Ordem da rotina. */
  exercicios: Exercicio[];
};

export const FOCOS: Foco[] = [
  {
    id: "borda",
    label: "Borda",
    tagline: "Subir, descer e girar na borda do piso.",
    duracao: "20 min",
    exercicios: [
      {
        nome: "Rolagem na borda",
        detalhe: "Suba e desça da borda em velocidade confortável, 10 vezes para cada lado.",
      },
      {
        nome: "Ollie para a borda",
        detalhe: "Pule para a borda e pise os quatro parafusos, 10 tentativas.",
      },
      {
        nome: "Fakie na borda",
        detalhe: "Suba de fakie e saia girando 180, 10 vezes.",
      },
      {
        nome: "Manual na borda",
        detalhe: "Equilíbrio com as rodas de trás na borda, 10 segundos, 5 vezes.",
      },
      {
        nome: "Descida controlada",
        detalhe: "Desça a borda freando com o calcanhar, 10 vezes, sem correr atrás do shape.",
      },
    ],
  },
  {
    id: "tricks-solo",
    label: "Tricks solo",
    tagline: "Manobras no flatground, no seu ritmo.",
    duracao: "30 min",
    exercicios: [
      {
        nome: "Aquecimento com ollie parado",
        detalhe: "20 ollies parados só para achar o ponto de batida do tail.",
      },
      {
        nome: "Manobra do dia parada",
        detalhe: "Escolha uma manobra da trilha e faça parada até sair 3 vezes seguidas.",
      },
      {
        nome: "Manobra do dia rolando devagar",
        detalhe: "Repita a mesma manobra em velocidade baixa, 10 tentativas.",
      },
      {
        nome: "Série de 10",
        detalhe: "Marque 10 tentativas seguidas e anote quantas saíram — isso é seu progresso.",
      },
      {
        nome: "Gravar o progresso",
        detalhe: "Filme a última série de cima e de lado para ver o que falta ajustar.",
      },
    ],
  },
  {
    id: "alongamento",
    label: "Alongamento",
    tagline: "Soltar o corpo antes e depois de andar.",
    duracao: "10 min",
    exercicios: [
      {
        nome: "Pescoço e ombros",
        detalhe: "Gire os ombros para trás 10 vezes e incline a cabeça para cada lado, 30 segundos.",
      },
      {
        nome: "Quadril girando",
        detalhe: "Mãos na cintura, 10 círculos para cada lado, soltando o quadril.",
      },
      {
        nome: "Isquiotibiais",
        detalhe: "Perna esticada à frente, alcance o pé sem curvar as costas, 30 segundos cada lado.",
      },
      {
        nome: "Panturrilha e tornozelo",
        detalhe: "Gire os tornozelos 10 vezes para cada lado e alongue a panturrilha na parede.",
      },
      {
        nome: "Lombar deitada",
        detalhe: "Deitada, abrace os joelhos por 30 segundos e depois gire os joelhos para cada lado.",
      },
    ],
  },
];

/** Rótulos na ordem em que aparecem na tela. */
export const FOCO_LABELS = FOCOS.map((f) => f.label);

/** Busca um foco pelo id (undefined se não existir). */
export const getFoco = (id: string | null): Foco | undefined =>
  FOCOS.find((f) => f.id === id);
