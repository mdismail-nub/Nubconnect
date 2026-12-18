/**
 * Minimal dependency-free PDF writer that embeds a rendered timetable image
 * on a single landscape A4 page. The image must be JPEG bytes (DCTDecode).
 */

const A4_LANDSCAPE = { width: 842, height: 595 }; // points

export function buildImagePdf(
  jpegBytes: Uint8Array,
  imageWidth: number,
  imageHeight: number,
  title: string,
): Uint8Array {
  const margin = 24;
  const availW = A4_LANDSCAPE.width - margin * 2;
  const availH = A4_LANDSCAPE.height - margin * 2;
  const scale = Math.min(availW / imageWidth, availH / imageHeight);
  const drawW = Math.round(imageWidth * scale);
  const drawH = Math.round(imageHeight * scale);
  const x = Math.round((A4_LANDSCAPE.width - drawW) / 2);
  const y = Math.round((A4_LANDSCAPE.height - drawH) / 2);

  const encoder = new TextEncoder();
  const chunks: Uint8Array[] = [];
  const offsets: number[] = [];
  let length = 0;

  const push = (data: string | Uint8Array) => {
    const bytes = typeof data === 'string' ? encoder.encode(data) : data;
    chunks.push(bytes);
    length += bytes.length;
  };
  const beginObject = (id: number) => {
    offsets[id] = length;
    push(`${id} 0 obj\n`);
  };

  const safeTitle = title.replace(/[()\\]/g, ' ').slice(0, 120);
  const content = `q\n${drawW} 0 0 ${drawH} ${x} ${y} cm\n/Im1 Do\nQ\n`;

  push('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n');

  beginObject(1);
  push('<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

  beginObject(2);
  push('<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n');

  beginObject(3);
  push(
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${A4_LANDSCAPE.width} ${A4_LANDSCAPE.height}] ` +
      `/Resources << /XObject << /Im1 4 0 R >> >> /Contents 5 0 R >>\nendobj\n`,
  );

  beginObject(4);
  push(
    `<< /Type /XObject /Subtype /Image /Width ${imageWidth} /Height ${imageHeight} ` +
      `/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpegBytes.length} >>\nstream\n`,
  );
  push(jpegBytes);
  push('\nendstream\nendobj\n');

  beginObject(5);
  push(`<< /Length ${content.length} >>\nstream\n${content}endstream\nendobj\n`);

  beginObject(6);
  push(`<< /Title (${safeTitle}) /Creator (NUB Connect) >>\nendobj\n`);

  const xrefStart = length;
  push('xref\n0 7\n');
  push('0000000000 65535 f \n');
  for (let id = 1; id <= 6; id += 1) {
    push(`${String(offsets[id]).padStart(10, '0')} 00000 n \n`);
  }
  push(`trailer\n<< /Size 7 /Root 1 0 R /Info 6 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`);

  const out = new Uint8Array(length);
  let pos = 0;
  for (const chunk of chunks) {
    out.set(chunk, pos);
    pos += chunk.length;
  }
  return out;
}

/** Convert a PNG data URL to JPEG bytes via canvas (white background). */
export async function pngDataUrlToJpeg(
  dataUrl: string,
): Promise<{ bytes: Uint8Array; width: number; height: number }> {
  const image = new Image();
  await new Promise<void>((resolve, reject) => {
    image.onload = () => resolve();
    image.onerror = () => reject(new Error('Unable to read rendered timetable image.'));
    image.src = dataUrl;
  });
  const canvas = document.createElement('canvas');
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas is not available in this browser.');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(image, 0, 0);
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/jpeg', 0.92),
  );
  if (!blob) throw new Error('Unable to encode timetable image.');
  const bytes = new Uint8Array(await blob.arrayBuffer());
  return { bytes, width: canvas.width, height: canvas.height };
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}
