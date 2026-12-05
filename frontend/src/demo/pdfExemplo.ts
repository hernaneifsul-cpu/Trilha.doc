// PDF mínimo e válido (uma página, três linhas de texto), gerado no navegador para demonstrações.
// Só usa ASCII: acentos são removidos, então o tamanho em caracteres é o tamanho em bytes.
const limpar = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^\x20-\x7E]/g, "").replace(/[()\\]/g, " ");

export function gerarPdfExemplo(documento: string): File {
  const titulo = limpar(documento) || "Documento";
  const conteudo =
    `BT /F1 20 Tf 72 740 Td (Documento de exemplo) Tj 0 -34 Td /F1 15 Tf (${titulo}) Tj ` +
    `0 -26 Td /F1 10 Tf (Gerado pelo Trilha.Doc para demonstracao) Tj ET`;
  const objetos = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
    `<< /Length ${conteudo.length} >>\nstream\n${conteudo}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];
  let pdf = "%PDF-1.4\n";
  const posicoes: number[] = [];
  objetos.forEach((o, i) => { posicoes.push(pdf.length); pdf += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const xref = pdf.length;
  pdf += `xref\n0 ${objetos.length + 1}\n0000000000 65535 f \n`;
  pdf += posicoes.map((p) => `${String(p).padStart(10, "0")} 00000 n \n`).join("");
  pdf += `trailer\n<< /Size ${objetos.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  const nome = titulo.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "documento";
  return new File([pdf], `${nome}.pdf`, { type: "application/pdf" });
}
