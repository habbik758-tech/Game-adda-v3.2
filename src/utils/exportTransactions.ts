import { jsPDF } from 'jspdf';
import type { TransactionKind, WalletTransaction } from '../types';

export interface ExportStatementMeta {
  playerName: string;
  playerUid: string;
  filter: 'All' | TransactionKind;
  totalCoins: number;
  depositCoins: number;
  winningCoins: number;
}

function getDateStamp(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function formatExportDate(timestamp: number): string {
  return new Date(timestamp).toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

function safePdfText(value: string): string {
  return value
    .replace(/₹/g, 'INR ')
    .replace(/·/g, '-')
    .replace(/–|—/g, '-')
    .replace(/[^\x20-\x7E]/g, '')
    .trim();
}

function safeCsvCell(raw: string | number): string {
  const str = String(raw ?? '');
  const trimmed = str.replace(/\r?\n/g, ' ');
  const neutralized = /^[=+\-@\t\r]/.test(trimmed) ? `'${trimmed}` : trimmed;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

export function exportTransactionsCsv(
  transactions: WalletTransaction[],
  meta: ExportStatementMeta
): void {
  const headers = ['Date & Time', 'Description', 'Type', 'Wallet', 'Amount', 'Status'];
  const rows = transactions.map((tx) => [
    safeCsvCell(formatExportDate(tx.createdAt)),
    safeCsvCell(tx.text),
    safeCsvCell(tx.kind),
    safeCsvCell(tx.coinBucket ?? 'Deposit'),
    safeCsvCell(tx.amt),
    safeCsvCell(tx.status),
  ]);

  const csvLines = [
    headers.map(safeCsvCell).join(','),
    ...rows.map((r) => r.join(',')),
  ].join('\r\n');

  const blob = new Blob([`\uFEFF${csvLines}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `gamer-adda-transactions-${meta.filter.toLowerCase()}-${getDateStamp()}.csv`;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportTransactionsPdf(
  transactions: WalletTransaction[],
  meta: ExportStatementMeta
): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 14;
  const contentWidth = pageWidth - margin * 2;

  // Branded Top Banner
  doc.setFillColor(13, 11, 20);
  doc.rect(0, 0, pageWidth, 34, 'F');
  doc.setFillColor(147, 51, 234);
  doc.rect(0, 34, pageWidth, 2, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text('GAMER ADDA', margin, 15);

  doc.setTextColor(192, 132, 252);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text('Wallet Transaction Statement', margin, 22);

  doc.setTextColor(200, 194, 220);
  doc.setFontSize(8.5);
  doc.text(`Generated: ${formatExportDate(Date.now())}`, pageWidth - margin, 15, {
    align: 'right',
  });
  doc.text(`Filter: ${meta.filter} (${transactions.length} records)`, pageWidth - margin, 22, {
    align: 'right',
  });

  // Player & Balance Summary Cards
  let y = 44;
  doc.setFillColor(246, 244, 252);
  doc.setDrawColor(220, 212, 240);
  doc.roundedRect(margin, y, contentWidth, 22, 2, 2, 'FD');

  doc.setTextColor(90, 82, 115);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.text('PLAYER', margin + 4, y + 6);
  doc.text('TOTAL COINS', margin + 68, y + 6);
  doc.text('DEPOSIT COINS', margin + 108, y + 6);
  doc.text('WINNING COINS', margin + 146, y + 6);

  doc.setTextColor(20, 16, 32);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text(safePdfText(meta.playerName || 'Player').slice(0, 24), margin + 4, y + 13);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(100, 92, 125);
  doc.text(`UID: ${safePdfText(meta.playerUid || '-')}`, margin + 4, y + 18);

  doc.setTextColor(126, 34, 206);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(meta.totalCoins.toLocaleString('en-IN'), margin + 68, y + 14);
  doc.setTextColor(20, 16, 32);
  doc.text(meta.depositCoins.toLocaleString('en-IN'), margin + 108, y + 14);
  doc.text(meta.winningCoins.toLocaleString('en-IN'), margin + 146, y + 14);

  // Table Columns
  y += 30;
  const colX = {
    date: margin + 2,
    desc: margin + 38,
    type: margin + 104,
    status: margin + 125,
    amt: pageWidth - margin - 2,
  };

  const drawTableHeader = (topY: number) => {
    doc.setFillColor(38, 28, 59);
    doc.rect(margin, topY, contentWidth, 8, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.text('DATE & TIME', colX.date, topY + 5.5);
    doc.text('DESCRIPTION', colX.desc, topY + 5.5);
    doc.text('TYPE', colX.type, topY + 5.5);
    doc.text('STATUS', colX.status, topY + 5.5);
    doc.text('AMOUNT', colX.amt, topY + 5.5, { align: 'right' });
  };

  drawTableHeader(y);
  y += 8;

  transactions.forEach((tx, index) => {
    const descLines = doc.splitTextToSize(safePdfText(tx.text), 62) as string[];
    const rowHeight = Math.max(9, descLines.length * 4.2 + 4);

    if (y + rowHeight > pageHeight - 16) {
      doc.addPage();
      y = 16;
      drawTableHeader(y);
      y += 8;
    }

    if (index % 2 === 1) {
      doc.setFillColor(249, 248, 253);
      doc.rect(margin, y, contentWidth, rowHeight, 'F');
    }

    doc.setDrawColor(232, 227, 244);
    doc.line(margin, y + rowHeight, pageWidth - margin, y + rowHeight);

    const textY = y + 5.5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.8);
    doc.setTextColor(80, 74, 102);
    doc.text(safePdfText(formatExportDate(tx.createdAt)), colX.date, textY);

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(24, 20, 36);
    doc.text(descLines, colX.desc, textY);

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(80, 74, 102);
    doc.text(safePdfText(`${tx.kind}${tx.coinBucket ? ` (${tx.coinBucket})` : ''}`), colX.type, textY);

    if (tx.status === 'Pending') {
      doc.setTextColor(147, 51, 234);
    } else if (tx.status === 'Rejected') {
      doc.setTextColor(190, 24, 93);
    } else {
      doc.setTextColor(22, 163, 74);
    }
    doc.setFont('helvetica', 'bold');
    doc.text(safePdfText(tx.status), colX.status, textY);

    if (tx.status === 'Rejected') {
      doc.setTextColor(140, 134, 155);
    } else if (tx.kind === 'Credit') {
      doc.setTextColor(126, 34, 206);
    } else {
      doc.setTextColor(24, 20, 36);
    }
    doc.text(safePdfText(tx.amt), colX.amt, textY, { align: 'right' });

    y += rowHeight;
  });

  // Footer on every page
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i += 1) {
    doc.setPage(i);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(135, 128, 158);
    doc.text(
      '1 Coin = INR 1  |  Gamer Adda Computer-Generated Statement',
      margin,
      pageHeight - 8
    );
    doc.text(`Page ${i} of ${pageCount}`, pageWidth - margin, pageHeight - 8, {
      align: 'right',
    });
  }

  doc.save(`gamer-adda-transactions-${meta.filter.toLowerCase()}-${getDateStamp()}.pdf`);
}
