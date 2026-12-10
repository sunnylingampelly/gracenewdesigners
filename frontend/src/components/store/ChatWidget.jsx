import { useEffect } from 'react';

// Lead Orbit widgets (lead.vashynova.tech): the chat bot and the lead-capture popup form.
// Mounted only inside PublicLayout, so the admin panel never loads them. Each loader is injected
// once per page load. If the visitor moves to a non-public route in-app (e.g. /admin), the chat
// launcher is hidden and any open popup is closed.
const CHAT_SRC = 'https://lead.vashynova.tech/embed/chat.js';
const CHAT_BOT = 'pzk9yBG8zPL1CLriCMrVI0ik';
const CHAT_HOST_ID = 'leadorbit-chat';

const FORMS_SRC = 'https://lead.vashynova.tech/embed/forms.js';
const POPUP_FORM = 'CxQMkAjV7sLw';

function addScript(src, attrs) {
  if (document.querySelector(`script[src="${src}"]`)) return;
  const s = document.createElement('script');
  s.src = src;
  s.async = true;
  Object.entries(attrs).forEach(([k, v]) => s.setAttribute(k, v));
  document.body.appendChild(s);
}

export default function ChatWidget() {
  useEffect(() => {
    const host = document.getElementById(CHAT_HOST_ID);
    if (host) host.style.display = '';

    // While the chat window is open, drop the "lift above the bottom bar" offset (see index.css).
    if (!window.__gndChatHooks) {
      window.__gndChatHooks = true;
      const mark = open => () => document.getElementById(CHAT_HOST_ID)?.classList.toggle('lo-open', open);
      const lo = (window.LeadOrbit = window.LeadOrbit || {});
      if (lo.chat?._loaded) {
        lo.chat.on('open', mark(true));
        lo.chat.on('close', mark(false));
      } else {
        lo.chat = lo.chat || {};
        lo.chat.q = lo.chat.q || [];
        lo.chat.q.push(['on', 'open', mark(true)], ['on', 'close', mark(false)]);
      }
    }

    addScript(CHAT_SRC, { 'data-bot': CHAT_BOT });
    addScript(FORMS_SRC, { 'data-leadorbit-popup': POPUP_FORM, 'data-mode': 'popup' });

    return () => {
      const el = document.getElementById(CHAT_HOST_ID);
      if (el) el.style.display = 'none';
      window.LeadOrbitForms?.close?.();
    };
  }, []);

  return null;
}
