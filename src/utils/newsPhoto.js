// A photo for a news post (console > Work > News): 1080 wide at most, JPEG, and inside the shape
// Instagram accepts (4:5 tall to 1.91:1 wide). A taller or wider picture is not cropped, so no words
// on it are lost: it gets a dark border (the site's #080C14).
const MIN_RATIO = 4 / 5;
const MAX_RATIO = 1.91;

export async function fitNewsPhoto(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('unreadable_photo'));
      el.src = url;
    });
    const ratio = img.width / img.height;
    const target = Math.min(MAX_RATIO, Math.max(MIN_RATIO, ratio));
    // The box that holds the whole picture at the target shape, then scaled down to 1080 wide.
    const boxW = ratio >= target ? img.width : img.height * target;
    const scale = Math.min(1, 1080 / boxW);
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(boxW * scale);
    canvas.height = Math.round(canvas.width / target);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#080C14';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const w = img.width * scale;
    const h = img.height * scale;
    ctx.drawImage(img, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.86));
    if (!blob) throw new Error('unreadable_photo');
    return new File([blob], 'news.jpg', { type: 'image/jpeg' });
  } finally {
    URL.revokeObjectURL(url);
  }
}
