/** Thu nhỏ ảnh chụp điện thoại (thường 3–8MB) xuống ~1600px JPEG trước khi tải lên / gửi AI đọc */
export async function thuNhoAnh(file: File, maxCanh = 1600, chatLuong = 0.85): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const tiLe = Math.min(1, maxCanh / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * tiLe);
  canvas.height = Math.round(bitmap.height * tiLe);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Không đọc được ảnh"))), "image/jpeg", chatLuong),
  );
}

export async function blobSangBase64(b: Blob): Promise<string> {
  const buf = new Uint8Array(await b.arrayBuffer());
  let s = "";
  for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode(...buf.subarray(i, i + 0x8000));
  return btoa(s);
}

export function tenFileAnh() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;
}
