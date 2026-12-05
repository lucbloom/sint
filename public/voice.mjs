const key = 'digipiet-stem';
export function clearVoiceClip() {
  try { localStorage.removeItem(key); } catch {}
}
function readClip() {
  try { return localStorage.getItem(key); } catch { return null; }
}
function button(host, text, className) {
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = text;
  b.className = className;
  host.append(b);
  return b;
}
function showWave(status, stream) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  const line = document.createElementNS(svg.namespaceURI, 'path');
  svg.setAttribute('class', 'voice-wave');
  svg.setAttribute('viewBox', '0 0 320 60');
  svg.setAttribute('aria-hidden', 'true');
  svg.append(line);
  status.after(svg);
  let context, source, analyser, frame;
  const samples = new Uint8Array(512);
  try {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (Audio) {
      context = new Audio();
      source = context.createMediaStreamSource(stream);
      analyser = context.createAnalyser();
      analyser.fftSize = samples.length;
      source.connect(analyser);
      if (context.state === 'suspended') context.resume().catch(() => {});
    }
  } catch { analyser = null; }
  function draw(time) {
    const live = analyser && context.state === 'running';
    if (live) analyser.getByteTimeDomainData(samples);
    let path = 'M0 30';
    for (let i = 0; i < 32; i++) {
      let amplitude = 0;
      if (live) {
        for (let j = i * 16; j < (i + 1) * 16; j++) {
          amplitude = Math.max(amplitude, Math.abs(samples[j] - 128) / 128);
        }
        amplitude = Math.min(1, amplitude * 2.8);
      } else {
        amplitude = Math.abs(Math.sin(i * .49 + time / 215) * Math.cos(i * .17 - time / 340));
      }
      const y = 30 + (i % 2 ? 1 : -1) * amplitude * 25;
      path += ' L' + (5 + 10 * i) + ' ' + y.toFixed(1);
    }
    line.setAttribute('d', path + ' L320 30');
    frame = requestAnimationFrame(draw);
  }
  draw(performance.now());
  return () => {
    cancelAnimationFrame(frame);
    svg.remove();
    source?.disconnect();
    if (context) context.close().catch(() => {});
  };
}
export function recordVoice(host, next) {
  const record = button(host, '🎙 Opnemen', 'record');
  const status = document.createElement('p');
  status.setAttribute('role','status');
  host.append(status);
  const proceed = button(host, 'Naar het letterslot', '');
  let saved = !!readClip();
  let active = true;
  let recorder, stream, timer, stopWave;
  function release() {
    clearTimeout(timer);
    stopWave?.();
    stopWave = null;
    stream?.getTracks().forEach(track => track.stop());
    stream = null;
  }
  function idle(message = '') {
    choose.hidden = true;
    status.textContent = message;
    record.disabled = false;
    record.classList.toggle('verified', saved);
    record.hidden = false;
    proceed.hidden = !saved;
    record.textContent = saved ? 'Verificatie gelukt' : '🎙 Opnemen';
    record.setAttribute('aria-label', saved ? 'Verificatie gelukt. Tik om opnieuw op te nemen.' : 'Opnemen');
  }
  const picker = document.createElement('input');
  picker.type = 'file';
  picker.accept = 'audio/*';
  picker.hidden = true;
  host.append(picker);
  const choose = button(host, 'Kies een geluidsopname', 'voice-small');
  choose.hidden = true;
  choose.onclick = () => picker.click();
  function problem(message) {
    if (!active) return;
    idle(message);
    choose.hidden = false;
  }
  function save(blob) {
    if (!active) return;
    if (!blob?.size) { problem('Er is niets opgenomen. Probeer het nog eens.'); return; }
    record.disabled = true;
    proceed.hidden = true;
    status.textContent = 'Opname bewaren…';
    const reader = new FileReader();
    reader.onload = () => {
      if (!active) return;
      try {
        localStorage.setItem(key, reader.result);
        saved = true;
        idle();
      } catch { problem('Opslaan lukt niet. Probeer een kortere opname.'); }
    };
    reader.onerror = () => problem('De opname kon niet worden gelezen.');
    reader.readAsDataURL(blob);
  }
  picker.onchange = () => {
    const file = picker.files[0];
    if (file) save(file);
    picker.value = '';
  };
  async function start() {
    if (recorder?.state === 'recording') {
      record.disabled = true;
      recorder.stop();
      return;
    }
    record.disabled = true;
    record.hidden = proceed.hidden = choose.hidden = true;
    record.classList.remove('verified');
    status.textContent = 'Microfoon openen…';
    try {
      if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
        problem('Open deze pagina in Safari of Chrome om op te nemen, of kies een geluidsbestand.');
        return;
      }
      stream = await navigator.mediaDevices.getUserMedia({audio:true});
      if (!active) { release(); return; }
      const mimeType = ['audio/mp4','audio/webm;codecs=opus','audio/webm'].find(type => MediaRecorder.isTypeSupported?.(type));
      recorder = new MediaRecorder(stream, mimeType ? {mimeType} : undefined);
      const chunks = [];
      recorder.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
      let failed = false;
      recorder.onerror = () => {
        failed = true;
        release();
        problem('De opname is onderbroken. Probeer het opnieuw of kies een geluidsbestand.');
      };
      recorder.onstop = () => {
        release();
        if (!failed) save(new Blob(chunks, {type:chunks[0]?.type || recorder.mimeType}));
      };
      recorder.start();
      status.textContent = 'Ik luister…';
      stopWave = showWave(status, stream);
      record.hidden = record.disabled = false;
      record.textContent = '■ Stop opname';
      record.setAttribute('aria-label', 'Stop opname');
      timer = setTimeout(() => { if (recorder.state === 'recording') record.click(); }, 6000);
    } catch (error) {
      release();
      problem(error.name === 'NotAllowedError'
        ? 'Geen microfoontoegang. Sta de microfoon toe in de browser of kies een geluidsopname.'
        : 'De microfoon kon niet starten. Probeer het opnieuw of kies een geluidsopname.');
    }
  }
  record.onclick = start;
  proceed.onclick = next;
  idle();
  return () => {
    active = false;
    if (recorder?.state === 'recording') recorder.stop();
    release();
  };
}
export function playVoice(host, recover) {
  const clip = readClip();
  const speaker = button(host,'🔊','voice-speaker');
  speaker.setAttribute('aria-label','Speel de opgenomen stem af');
  if (!clip) {
    speaker.disabled = true;
    const link = button(host,'Neem eerst je stem op','voice-small');
    link.onclick = recover;
    return () => {};
  }
  const audio = new Audio(clip);
  const status = document.createElement('p');
  status.setAttribute('role','status');
  host.append(status);
  let frame;
  let decodedDuration = 0;
  let attemptedDecode = false;
  function paint() {
    const duration = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : decodedDuration;
    const fraction = audio.ended ? 1 : duration ? Math.min(1, audio.currentTime / duration) : 0;
    speaker.style.setProperty('--played', (100 * fraction) + '%');
  }
  function tick() {
    paint();
    if (!audio.paused && !audio.ended) frame = requestAnimationFrame(tick);
  }
  // Some MediaRecorder clips omit the duration from their container metadata.
  async function resolveDuration() {
    paint();
    if (Number.isFinite(audio.duration) || attemptedDecode) return;
    attemptedDecode = true;
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    let context;
    try {
      context = new AudioContext();
      const bytes = await (await fetch(clip)).arrayBuffer();
      decodedDuration = (await context.decodeAudioData(bytes)).duration;
    } catch { /* Playback can still use duration updates from the media element. */ }
    finally { if (context) await context.close().catch(() => {}); }
  }
  audio.onloadedmetadata = resolveDuration;
  audio.ondurationchange = paint;
  audio.onplaying = () => { cancelAnimationFrame(frame); tick(); };
  audio.onpause = audio.onended = () => { cancelAnimationFrame(frame); paint(); };
  speaker.onclick = async () => {
    try {
      if (audio.currentTime > 0) audio.currentTime = 0;
      paint();
      await audio.play();
      status.textContent = '';
    } catch { status.textContent = 'De opname kon niet worden afgespeeld.'; }
  };
  return () => {
    audio.onplaying = audio.onpause = audio.onended = audio.ondurationchange = audio.onloadedmetadata = null;
    cancelAnimationFrame(frame);
    audio.pause();
  };
}
