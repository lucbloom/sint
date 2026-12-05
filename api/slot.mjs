import { accuracy, requiredCoverage } from '../public/flower.mjs';

function reply(body, status = 200) {
  return Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
}

function containsStreet(answer, street) {
  const letters = answer.normalize('NFD').replace(/\p{M}/gu, '').toUpperCase().replace(/[^A-Z]/g, '');
  // A free start in every row lets the street appear anywhere in a sentence.
  let previous = Array.from({ length: street.length + 1 }, (_, i) => i);
  for (const letter of letters) {
    const row = [0];
    for (let i = 1; i <= street.length; i++) {
      row[i] = Math.min(row[i - 1] + 1, previous[i] + 1,
        previous[i - 1] + Number(letter !== street[i - 1]));
    }
    if (row[street.length] <= 2) return true;
    previous = row;
  }
  return false;
}

export default {
  async fetch(request) {
    if (request.method !== 'POST') return reply({ error: 'Gebruik het formulier.' }, 405);
    let body;
    try { body = await request.json(); } catch { return reply({ error: 'Het bericht is onleesbaar.' }, 400); }
    const { step, answer } = body ?? {};
    const answers = ['LEUKERHOF', null, null, 'MIJTER', '7777', null, '15', 'OZOSNEL', null, 'S', 'KERSTMAN', 'KNECHT'];
    const normalize = value => value.trim().toUpperCase();
    if (!Number.isInteger(step) || answers[step] === null || step < 0 || step > answers.length || (step < answers.length && (typeof answer !== 'string' || (step !== 0 && answer.length > 100)))) {
      return reply({ error: 'Dit slot bestaat niet.' }, 400);
    }
    if (step === answers.length && accuracy(body.drawing) < requiredCoverage) return reply({error:'Trek nog iets meer van de bloem over.'}, 422);
    if (step < answers.length && !(step === 0 ? containsStreet(answer, answers[0]) : normalize(answer) === answers[step])) {
      return reply({ error: 'Het slot blijft dicht. Probeer nog eens of pak de hint erbij.' }, 422);
    }
    return reply({ step: step + 1 });
  }
};
