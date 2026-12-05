const qrUrl = 'https://sinterklaasje.vercel.app/?p=6&qr=9c73';
const decoderUrl = '/vendor/jsQR-1.4.0.js';

export function scanQr(host, next) {
  host.insertAdjacentHTML('beforeend', `
    <div class="qr-view">
      <video playsinline muted aria-label="Camerabeeld voor de QR-code"></video>
      <span aria-hidden="true"></span>
    </div>
    <button type="button" class="qr-start">Camera aanzetten</button>
    <p class="qr-status" role="status">Je kunt ook de camera-app gebruiken. Tik daarna op de link die verschijnt.</p>`);
  const video = host.querySelector('video');
  const start = host.querySelector('.qr-start');
  const status = host.querySelector('.qr-status');
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d', {willReadFrequently:true});
  let stream, timer;
  let visit = 0;

  function stop() {
    visit++;
    clearTimeout(timer);
    video.pause();
    video.srcObject = null;
    stream?.getTracks().forEach(track => track.stop());
    stream = null;
  }

  function suspend() {
    stop();
    start.hidden = start.disabled = false;
  }

  start.onclick = async () => {
    const attempt = ++visit;
    start.disabled = true;
    try {
      await import(decoderUrl);
      if (attempt !== visit) return;
      const camera = await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}, width:{ideal:960}}, audio:false});
      if (attempt !== visit) {
        camera.getTracks().forEach(track => track.stop());
        return;
      }
      stream = camera;
      video.srcObject = camera;
      await video.play();
      if (attempt !== visit) return;
      start.hidden = true;
      status.textContent = 'Houd de QR-code in het kader.';
      function check() {
        if (video.readyState >= 2 && video.videoWidth) {
          const scale = Math.min(1, 720 / Math.max(video.videoWidth, video.videoHeight));
          canvas.width = Math.round(video.videoWidth * scale);
          canvas.height = Math.round(video.videoHeight * scale);
          context.drawImage(video, 0, 0, canvas.width, canvas.height);
          const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
          const result = globalThis.jsQR(pixels.data, pixels.width, pixels.height, {inversionAttempts:'dontInvert'});
          if (result?.data === qrUrl) {
            stop();
            next();
            return;
          }
          if (result) status.textContent = 'Dit is een andere QR-code. Zoek die van Digipiet.';
        }
        timer = setTimeout(check, 170);
      }
      check();
    } catch {
      if (attempt !== visit) return;
      suspend();
      status.textContent = 'Camera niet beschikbaar. Scan de code met de camera-app en tik op de link.';
    }
  };
  window.addEventListener('pagehide', suspend);
  return () => {
    window.removeEventListener('pagehide', suspend);
    stop();
  };
}
