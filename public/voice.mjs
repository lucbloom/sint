const key = 'digipiet-stem';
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
export function recordVoice(host, next) {
  const record = button(host, '🎙 Opnemen', 'record');
  const again = button(host, 'Overnieuw', 'voice-small');
  const status = document.createElement('p');
  status.setAttribute('role','status');
  host.append(status);
  const proceed = button(host, 'Naar het letterslot', '');
  let saved = !!readClip();
  let active = true;
  let recorder, stream, timer;
  function release() {
    clearTimeout(timer);
    stream?.getTracks().forEach(track => track.stop());
    stream = null;
  }
  function idle(message) {
    status.textContent = message;
    record.disabled = saved;
    record.hidden = false;
    again.hidden = !saved;
    proceed.hidden = !saved;
    record.textContent = saved ? '✓ Opgenomen' : '🎙 Opnemen';
  }
  async function start() {
    if (recorder?.state === 'recording') {
      record.disabled = true;
      recorder.stop();
      return;
    }
    record.disabled = true;
    record.hidden = again.hidden = proceed.hidden = true;
    status.textContent = 'Microfoon openen…';
    try {
      stream = await navigator.mediaDevices.getUserMedia({audio:true});
      if (!active) { release(); return; }
      recorder = new MediaRecorder(stream);
      const chunks = [];
      recorder.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
      recorder.onstop = () => {
        release();
        if (!active) return;
        const blob = new Blob(chunks, {type:recorder.mimeType || chunks[0]?.type});
        if (!blob.size) { idle('Er is niets opgenomen. Probeer het nog eens.'); return; }
        const reader = new FileReader();
        reader.onload = () => {
          if (!active) return;
          try {
            localStorage.setItem(key,reader.result);
            saved = true;
            idle('Stem opgeslagen op dit apparaat.');
          } catch { idle('Opslaan lukt niet. Controleer de vrije ruimte en probeer opnieuw.'); }
        };
        reader.onerror = () => idle('De opname kon niet worden gelezen.');
        reader.readAsDataURL(blob);
      };
      recorder.start();
      status.textContent = 'Ik luister…';
      record.hidden = record.disabled = false;
      record.textContent = '■ Stop opname';
      timer = setTimeout(() => { if (recorder.state === 'recording') record.click(); }, 6000);
    } catch {
      release();
      if (active) idle('De microfoon opent niet. Geef deze site toegang tot je microfoon en probeer opnieuw.');
    }
  }
  record.onclick = again.onclick = start;
  proceed.onclick = next;
  idle(saved ? 'Stem opgeslagen op dit apparaat.' : '');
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
  speaker.onclick = async () => {
    try { audio.currentTime = 0; await audio.play(); }
    catch { status.textContent = 'De opname kon niet worden afgespeeld.'; }
  };
  return () => audio.pause();
}
