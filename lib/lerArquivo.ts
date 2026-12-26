// Tira o texto de uma foto ou PDF no próprio aparelho (nada é enviado para servidor):
// PDF com texto -> pdf.js; foto ou PDF escaneado -> OCR (Tesseract, português).
// O leitor de OCR é baixado na primeira foto e fica guardado no navegador.
const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? '';

const ehPdf = (f: File) => f.type === 'application/pdf' || /\.pdf$/i.test(f.name);

/** Tons de cinza e tamanho bom para o OCR */
async function preparar(origem: CanvasImageSource, largura: number, altura: number): Promise<HTMLCanvasElement> {
  const escala = Math.min(1600 / largura, 3600 / altura, 3);
  const c = document.createElement('canvas');
  c.width = Math.round(largura * escala);
  c.height = Math.round(altura * escala);
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.imageSmoothingQuality = 'high';
  g.fillStyle = '#fff';
  g.fillRect(0, 0, c.width, c.height);
  g.drawImage(origem, 0, 0, c.width, c.height);
  const img = g.getImageData(0, 0, c.width, c.height);
  const px = img.data;
  for (let i = 0; i < px.length; i += 4) {
    px[i] = px[i + 1] = px[i + 2] = 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2];
  }
  g.putImageData(img, 0, 0);
  return c;
}

async function ocr(telas: HTMLCanvasElement[]): Promise<string> {
  const { createWorker, PSM } = await import('tesseract.js');
  const worker = await createWorker('por');
  try {
    await worker.setParameters({ tessedit_pageseg_mode: PSM.SINGLE_BLOCK });
    let texto = '';
    for (const t of telas) texto += `${(await worker.recognize(t)).data.text}\n`;
    return texto;
  } finally {
    await worker.terminate();
  }
}

async function textoDoPdf(arquivo: File, aviso: (t: string) => void): Promise<string> {
  // carregado de public/pdfjs (o webpack do Next não empacota bem o pdf.js)
  const pdfjs: any = await import(/* webpackIgnore: true */ `${location.origin}${BASE}/pdfjs/pdf.min.mjs`);
  pdfjs.GlobalWorkerOptions.workerSrc = `${BASE}/pdfjs/pdf.worker.min.mjs`;
  const doc = await pdfjs.getDocument({ data: new Uint8Array(await arquivo.arrayBuffer()) }).promise;
  try {
    let texto = '';
    const paginas = Math.min(doc.numPages, 5);
    for (let n = 1; n <= paginas; n++) {
      const itens = (await (await doc.getPage(n)).getTextContent()).items as { str: string; transform: number[]; width: number }[];
      // junta o que está na mesma altura da página: "Total" à esquerda e o valor à direita
      const linhas: { y: number; partes: { x: number; s: string }[] }[] = [];
      for (const it of itens) {
        if (!it.str.trim()) continue;
        const [x, y] = [it.transform[4], it.transform[5]];
        const l = linhas.find((k) => Math.abs(k.y - y) < 3);
        if (l) l.partes.push({ x, s: it.str });
        else linhas.push({ y, partes: [{ x, s: it.str }] });
      }
      linhas.sort((a, b) => b.y - a.y);
      texto += linhas.map((l) => l.partes.sort((a, b) => a.x - b.x).map((p) => p.s).join(' ')).join('\n') + '\n';
    }
    if (texto.replace(/\s/g, '').length > 30) return texto;

    // PDF escaneado: desenha as páginas e passa no OCR
    aviso('Lendo o PDF escaneado…');
    const telas: HTMLCanvasElement[] = [];
    for (let n = 1; n <= paginas; n++) {
      const pagina = await doc.getPage(n);
      const vp = pagina.getViewport({ scale: 2 });
      const c = document.createElement('canvas');
      c.width = vp.width;
      c.height = vp.height;
      await pagina.render({ canvasContext: c.getContext('2d')!, viewport: vp }).promise;
      telas.push(await preparar(c, c.width, c.height));
    }
    return ocr(telas);
  } finally {
    doc.destroy();
  }
}

export async function textoDoArquivo(arquivo: File, aviso: (t: string) => void): Promise<string> {
  if (ehPdf(arquivo)) {
    aviso('Lendo o PDF…');
    return textoDoPdf(arquivo, aviso);
  }
  aviso('Lendo a foto… (a primeira vez demora mais)');
  let bmp: ImageBitmap;
  try {
    bmp = await createImageBitmap(arquivo, { imageOrientation: 'from-image' });
  } catch {
    throw new Error('Não consegui abrir esse arquivo. Use uma foto (JPG ou PNG) ou um PDF.');
  }
  const tela = await preparar(bmp, bmp.width, bmp.height);
  bmp.close();
  return ocr([tela]);
}
