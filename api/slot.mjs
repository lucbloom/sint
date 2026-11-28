import { createHmac, timingSafeEqual } from 'node:crypto';

import { accuracy } from '../public/flower.mjs';

const messages = [
  {
    recipient: 'DAHLIA_EMAIL',
    subject: 'Dahlia, het eerste geheime bericht!',
    text: 'Hoi Dahlia!\n\nMijn satelliet heeft vier geheime letters opgevangen: BYAR. Zoek elke letter rechts van het pijltje op het scherm. Lees dan de gewone letter links. Typ het woord dat je vindt.\n\nPepernotengroetjes,\nDigipiet'
  },
  {
    recipient: 'TIMOR_EMAIL',
    subject: 'Timor, een geheime opdracht voor de kaartlezer',
    text: 'Hoi Timor!\n\nLees dit raadsel aan Dahlia voor:\n\nIk ben koud en heb een deur.\nMelk blijft bij mij fris van geur.\nZoek op of aan mijn buitenkant.\nDaar ligt een getal voor jullie klaar.\n\nLaat Dahlia het getal op de speurtochtpagina invullen.\n\nPepernotengroetjes,\nDigipiet'
  }
];

function same(left, right) {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  return a.length === b.length && timingSafeEqual(a, b);
}

function reply(body, status = 200) {
  return Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
}

export default {
  async fetch(request) {
    if (request.method !== 'POST') return reply({ error: 'Gebruik het formulier.' }, 405);
    const { RESEND_API_KEY, DIGIPIET_FROM, DAHLIA_EMAIL, TIMOR_EMAIL } = process.env;
    const start = 'Leukerhof';
    if (!RESEND_API_KEY || !DIGIPIET_FROM || !DAHLIA_EMAIL || !TIMOR_EMAIL) {
      return reply({ error: 'De pakjescentrale staat nog uit. Vraag de grote helper om hulp.' }, 503);
    }
    let body;
    try { body = await request.json(); } catch { return reply({ error: 'Het bericht is onleesbaar.' }, 400); }
    const { step, answer, token } = body ?? {};
    const answers = [start.toUpperCase(), 'VEST', '27', '15', 'DAK'];
    const normalize = value => value.trim().toUpperCase();
    const signature = stage => createHmac('sha256', RESEND_API_KEY).update('digipiet-v2:' + start + ':' + stage).digest('hex');
    if (!Number.isInteger(step) || step < 0 || step > answers.length || (step < answers.length && (typeof answer !== 'string' || answer.length > 100))) {
      return reply({ error: 'Dit slot bestaat niet.' }, 400);
    }
    if (step && (typeof token !== 'string' || !same(token, signature(step)))) {
      return reply({ error: 'De radar is zijn plek kwijt. Open de speurtocht opnieuw.' }, 403);
    }
    if (step === answers.length && accuracy(body.drawing) < 80) return reply({error:'Trek nog iets meer van de bloem over.'}, 422);
    if (step < answers.length && !same(normalize(answer), answers[step])) {
      return reply({ error: 'Het slot blijft dicht. Probeer nog eens of pak de hint erbij.' }, 422);
    }
    const message = messages[step];
    if (message) {
      try {
        const sent = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: 'Bearer ' + RESEND_API_KEY,
            'Content-Type': 'application/json',
            'Idempotency-Key': 'digipiet-' + signature('mail-' + step)
          },
          body: JSON.stringify({
            from: DIGIPIET_FROM,
            to: [process.env[message.recipient]],
            subject: message.subject,
            text: message.text
          }),
          signal: AbortSignal.timeout(8000)
        });
        if (!sent.ok) throw new Error('Mailprovider weigerde het bericht (' + sent.status + ')');
      } catch (error) {
        console.error('Digipiet mail:', error.message);
        return reply({ error: 'De post kwam nog niet weg. Druk zo nog eens op de knop.' }, 502);
      }
    }
    return reply({ step: step + 1, token: signature(step + 1) });
  }
};
