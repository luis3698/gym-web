import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

// Generador de PDF compartido entre el recibo de venta de productos y el recibo de
// inscripción de gimnasio, para que ambos comprobantes tengan el mismo formato.
export function downloadReceiptPdf({
  fileName,
  docTitle,
  receiptNumber,
  dateLabel,
  infoLines = [],
  items = [],
  totals = [],
  footerLines = [],
}) {
  const doc = new jsPDF();

  doc.setFontSize(16);
  doc.text('GymManager Pro', 14, 16);
  doc.setFontSize(12);
  doc.text(docTitle, 14, 24);

  doc.setFontSize(9);
  doc.setTextColor(100);
  doc.text(`N.º de recibo: ${receiptNumber}`, 14, 31);
  doc.text(`Fecha: ${dateLabel}`, 14, 36);

  let y = 44;
  doc.setFontSize(10);
  doc.setTextColor(30);
  infoLines.forEach((line) => {
    doc.text(line, 14, y);
    y += 5;
  });

  autoTable(doc, {
    startY: y + 3,
    head: [['Concepto', 'Cant.', 'Valor unitario', 'Subtotal']],
    body: items.map((it) => [it.label, it.qty ?? '—', it.unitPrice ?? '—', it.amount]),
    styles: { fontSize: 9 },
    headStyles: { fillColor: [79, 70, 229] },
    columnStyles: { 1: { halign: 'center' }, 2: { halign: 'right' }, 3: { halign: 'right' } },
  });

  let finalY = doc.lastAutoTable.finalY + 8;
  totals.forEach((t) => {
    doc.setFontSize(t.bold ? 12 : 10);
    doc.setFont(undefined, t.bold ? 'bold' : 'normal');
    doc.setTextColor(t.bold ? 20 : 60);
    doc.text(t.label, 140, finalY);
    doc.text(t.amount, 196, finalY, { align: 'right' });
    finalY += 7;
  });

  doc.setFont(undefined, 'normal');
  doc.setFontSize(9);
  doc.setTextColor(100);
  footerLines.forEach((line) => {
    finalY += 5;
    doc.text(line, 14, finalY);
  });

  doc.save(fileName);
}
