export function exportPageAsPDF(contentId: string, documentTitle: string) {
  const old = document.getElementById("__vf_print_css");
  if (old) old.remove();

  const css = document.createElement("style");
  css.id = "__vf_print_css";
  css.textContent = `
    @media print {
      body > * { visibility: hidden !important; }
      #${contentId} {
        visibility: visible !important;
        display: block !important;
        position: fixed !important;
        inset: 0 !important;
        padding: 20px !important;
        z-index: 99999 !important;
        overflow: visible !important;
      }
      #${contentId} * {
        visibility: visible !important;
        print-color-adjust: exact !important;
        -webkit-print-color-adjust: exact !important;
      }
      @page { size: A4 landscape; margin: 10mm; }
    }
  `;
  document.head.appendChild(css);

  const prevTitle = document.title;
  document.title = documentTitle;
  window.print();
  setTimeout(() => {
    css.remove();
    document.title = prevTitle;
  }, 800);
}
