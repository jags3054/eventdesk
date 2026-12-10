// Event videos: work out how to play a saved video link.
// Supports files uploaded to Supabase, YouTube (incl. Shorts), Instagram reels/posts and Facebook videos.

export const VIDEO_MAX_MB = 50; // Supabase Free plan upload limit per file
export const VIDEO_BUCKET = 'event-videos';

export function videoSource(url) {
  const u = String(url || '').trim();
  if (!u) return null;

  let m = u.match(/(?:youtube\.com\/(?:watch\?(?:[^#]*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([\w-]{11})/i);
  if (m) {
    return {
      kind: 'youtube', label: 'YouTube', id: m[1], vertical: /\/shorts\//i.test(u),
      embed: `https://www.youtube-nocookie.com/embed/${m[1]}?autoplay=1&rel=0&playsinline=1&modestbranding=1`,
      poster: `https://i.ytimg.com/vi/${m[1]}/hqdefault.jpg`,
    };
  }

  m = u.match(/instagram\.com\/(?:[\w.]+\/)?(reels?|p|tv)\/([\w-]+)/i);
  if (m) {
    const type = m[1].toLowerCase() === 'reels' ? 'reel' : m[1].toLowerCase();
    return { kind: 'instagram', label: 'Instagram', vertical: true, embed: `https://www.instagram.com/${type}/${m[2]}/embed` };
  }

  if (/^https?:\/\/(www\.|m\.|web\.)?(facebook\.com|fb\.watch)\//i.test(u)) {
    return { kind: 'facebook', label: 'Facebook', vertical: /\/reel\//i.test(u), embed: `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(u)}&show_text=false&autoplay=true` };
  }

  if (/^https?:\/\/\S+\.(mp4|webm|mov|m4v)(\?\S*)?(#\S*)?$/i.test(u)) {
    return { kind: 'file', label: 'Video', src: u };
  }
  return null;
}

// Path of an uploaded file inside the event-videos bucket, from its public URL (for deleting it later)
export function storagePathFromUrl(url, bucket = VIDEO_BUCKET) {
  const marker = `/storage/v1/object/public/${bucket}/`;
  const i = String(url || '').indexOf(marker);
  return i < 0 ? null : decodeURIComponent(url.slice(i + marker.length).split(/[?#]/)[0]);
}

// Grab a frame from a video file on the phone/computer to use as its cover photo.
// Best effort: returns null if the browser cannot decode the video (for example HEVC .mov on some browsers).
export function coverFromVideo(file, atSecond = 1, timeoutMs = 8000) {
  return new Promise((resolve) => {
    if (typeof document === 'undefined') return resolve(null);
    const url = URL.createObjectURL(file);
    const v = document.createElement('video');
    let done = false;
    const finish = (blob) => { if (done) return; done = true; URL.revokeObjectURL(url); resolve(blob); };
    const timer = setTimeout(() => finish(null), timeoutMs);
    v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = url;
    v.onerror = () => { clearTimeout(timer); finish(null); };
    v.onloadedmetadata = () => { v.currentTime = Math.min(atSecond, Math.max(0, (v.duration || 1) / 3)); };
    v.onseeked = () => {
      try {
        const w = Math.min(960, v.videoWidth || 960);
        const h = Math.round(w * ((v.videoHeight || 540) / (v.videoWidth || 960)));
        const c = document.createElement('canvas');
        c.width = w; c.height = h;
        c.getContext('2d').drawImage(v, 0, 0, w, h);
        c.toBlob((b) => { clearTimeout(timer); finish(b); }, 'image/jpeg', 0.82);
      } catch { clearTimeout(timer); finish(null); }
    };
  });
}
