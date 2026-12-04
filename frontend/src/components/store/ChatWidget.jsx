import { useEffect } from 'react';

// Lead Orbit chat widget (lead.vashynova.tech). Mounted only inside PublicLayout, so the admin panel
// never loads it. The loader is injected once per page load; it adds <div id="leadorbit-chat"> to
// <body>, which we hide while the visitor is on a non-public route (e.g. after an in-app jump to /admin).
const SRC = 'https://lead.vashynova.tech/embed/chat.js';
const BOT = 'pzk9yBG8zPL1CLriCMrVI0ik';
const HOST_ID = 'leadorbit-chat';

export default function ChatWidget() {
  useEffect(() => {
    const host = document.getElementById(HOST_ID);
    if (host) host.style.display = '';

    if (!document.querySelector(`script[src="${SRC}"]`)) {
      const s = document.createElement('script');
      s.src = SRC;
      s.async = true;
      s.setAttribute('data-bot', BOT);
      document.body.appendChild(s);
    }

    return () => {
      const el = document.getElementById(HOST_ID);
      if (el) el.style.display = 'none';
    };
  }, []);

  return null;
}
