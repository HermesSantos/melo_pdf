chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: "wa-img-to-pdf",
    title: "Salvar imagem como PDF (A4)",
    contexts: ["image"],
    documentUrlPatterns: ["https://web.whatsapp.com/*"]
  });
});

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === "wa-img-to-pdf" && tab && tab.id) {
    chrome.tabs.sendMessage(tab.id, {
      type: "WA_SAVE_IMG_AS_PDF",
      srcUrl: info.srcUrl || null
    });
  }
});

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.type === "WA_DOWNLOAD_PDF" && msg.dataUrl) {
    const filename = msg.filename || `whatsapp-image-${Date.now()}.pdf`;
    chrome.downloads.download({
      url: msg.dataUrl,
      filename,
      saveAs: true
    });
    sendResponse({ ok: true });
  }
});
