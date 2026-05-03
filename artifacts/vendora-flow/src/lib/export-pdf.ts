export function exportPageAsPDF(contentId: string, documentTitle: string) {
  const target = document.getElementById(contentId);
  if (!target) { window.print(); return; }

  // Remove any leftover clone/CSS from a previous call
  document.getElementById("__vf_print_container")?.remove();
  document.getElementById("__vf_print_css")?.remove();

  // Clone the full content tree and move it to <body> level so that the
  // "body > *:not(container)" rule reliably hides everything else —
  // including deeply-nested overflow:hidden wrappers that previously
  // clipped the printed output to the visible viewport height.
  const clone = target.cloneNode(true) as HTMLElement;
  const container = document.createElement("div");
  container.id = "__vf_print_container";
  container.appendChild(clone);
  document.body.appendChild(container);

  const css = document.createElement("style");
  css.id = "__vf_print_css";
  css.textContent = `
    @media print {
      html, body {
        height: auto !important;
        overflow: visible !important;
      }
      /* Hide everything on the page except our top-level clone */
      body > *:not(#__vf_print_container) {
        display: none !important;
        visibility: hidden !important;
      }
      #__vf_print_container {
        display: block !important;
        position: static !important;
        width: 100% !important;
        overflow: visible !important;
        padding: 12px !important;
        box-sizing: border-box !important;
      }
      /* Let every element in the clone be fully visible */
      #__vf_print_container,
      #__vf_print_container * {
        overflow: visible !important;
        print-color-adjust: exact !important;
        -webkit-print-color-adjust: exact !important;
      }
      /* Avoid mid-card page breaks */
      #__vf_print_container [class*="rounded"],
      #__vf_print_container [class*="card"] {
        page-break-inside: avoid;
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
    container.remove();
    document.title = prevTitle;
  }, 1200);
}
