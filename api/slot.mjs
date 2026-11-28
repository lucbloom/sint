import { accuracy } from '../public/flower.mjs';

function reply(body, status = 200) {
  return Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
}

export default {
  async fetch(request) {
    if (request.method !== 'POST') return reply({ error: 'Gebruik het formulier.' }, 405);
    let body;
    try { body = await request.json(); } catch { return reply({ error: 'Het bericht is onleesbaar.' }, 400); }
    const { step, answer } = body ?? {};
    const answers = ['LEUKERHOF', 'VEST', '27', '15', 'DAK'];
    const normalize = value => value.trim().toUpperCase();
    if (!Number.isInteger(step) || step < 0 || step > answers.length || (step < answers.length && (typeof answer !== 'string' || answer.length > 100))) {
      return reply({ error: 'Dit slot bestaat niet.' }, 400);
    }
    if (step === answers.length && accuracy(body.drawing) < 80) return reply({error:'Trek nog iets meer van de bloem over.'}, 422);
    if (step < answers.length && normalize(answer) !== answers[step]) {
      return reply({ error: 'Het slot blijft dicht. Probeer nog eens of pak de hint erbij.' }, 422);
    }
    return reply({ step: step + 1 });
  }
};
