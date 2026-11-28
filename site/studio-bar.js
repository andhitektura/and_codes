/* studio-bar.js — the studio's top bar, the same in every studio app (and_hub, and_projects, and_atlas, and_codes).
 * It replaces studio-switch.js. Change it in one place and every app shows the change.
 *
 * Put placeholders in the app's header, in this order, and load this file after them:
 *   <span data-studio-brand></span>     the language button (EN/MK, as on andhitektura.com), then the studio mark
 *                                        and the app's name, linking to the app's home; hovering it (or a first tap
 *                                        on a phone) shows the other studio apps, each in its own colour
 *   ... the app's own middle (breadcrumbs, search) ...
 *   <span data-studio-switch></span>    the globe: the studio's website
 *   <span data-studio-profile></span>   the profile button and its menu (the app's admin items, sign out)
 *   <script src="studio-bar.js" data-app="projects" data-home="#/" data-staff="1" defer></script>
 *
 * data-app    hub | projects | atlas | codes: names the app in the brand and marks its shortcut
 * data-home   where the brand links (default: the site root)
 * data-staff  "1" shows the staff-only apps; an app that learns this later calls studioBar.setStaff(true|false)
 *
 * From the app:
 *   studioBar.setUser({ name, email })            who is signed in (otherwise it asks Cloudflare Access itself)
 *   studioBar.setMenu([{ label, href } | { label, onClick }, ...])   the app's items at the top of the profile menu
 *   studioBar.setStaff(true|false)
 *   studioBar.onLang(fn)       what the language button does (the app switches and re-renders); without it the
 *                              button only flips <html lang>
 *   studioBar.onSearch(fn)     what a plain question typed in ANDi's bubble does (fn(text)); without it the bubble
 *                              only sends messages
 * The language follows <html lang>.
 *
 * ANDi sits in the bottom-right corner of every app, with a bubble: type to search the app, or @ to write to a
 * person or a channel in the hub's chat (functions/api/chat in and_hub; it lets projects and atlas in).
 */
(() => {
  if (window.studioBar) return;
  const me = document.currentScript;
  const current = me?.dataset.app || '';
  const home = me?.dataset.home || '/';
  let staff = me?.dataset.staff === '1';
  const wide = Number(me?.dataset.wide) || 0;

  // The apps, in the same order and colours as the cards on andhitektura.com/team/.
  const APPS = [
    { id: 'hub', href: 'https://hub.andhitektura.com/', mark: 'hb', accent: '#f0c84b', staff: true,
      en: ['hub', 'Team hub: dashboard, news, chat'], mk: ['hub', 'Тимски центар: табла, вести, разговор'] },
    { id: 'projects', href: 'https://projects.andhitektura.com/', mark: 'pr', accent: '#64aaaa', staff: false,
      en: ['projects', 'Project boards and timelines'], mk: ['projects', 'Табли и рокови на проектите'] },
    { id: 'atlas', href: 'https://atlas.andhitektura.com/', mark: 'at', accent: '#46a064', staff: true,
      en: ['atlas', 'The studio’s encyclopedia'], mk: ['atlas', 'Енциклопедија на студиото'] },
    { id: 'codes', href: 'https://andhitektura.github.io/and_codes/', mark: '§', accent: '#e14b4b', staff: false,
      en: ['codes', 'Building regulations, consolidated'], mk: ['codes', 'Градежни прописи, консолидирани'] },
  ];
  const T = {
    en: { lang: 'Македонски', bubble: 'Search, or @ to write to someone', bubbleNoSearch: 'Type @ to write to someone',
      sent: 'Sent to', open: 'Open', noHub: 'Sign in to the hub to write from here', openHub: 'Open the chat',
      noMatch: 'No one by that name', failed: 'Could not send. Try again in the hub.', andi: 'ANDi', channel: 'channel', person: 'person', nothingYet: 'Write the message after the name, then Enter.',
      apps: 'Studio apps', site: 'studio ANDhitektura website', here: 'you are here', profile: 'Profile',
      signOut: 'Sign out', signIn: 'Sign in', all: 'All tools' },
    mk: { lang: 'English', bubble: 'Барај, или @ за порака до некого', bubbleNoSearch: 'Напиши @ за порака до некого',
      sent: 'Испратено до', open: 'Отвори', noHub: 'Најави се во хабот за да пишуваш од тука', openHub: 'Отвори го разговорот',
      noMatch: 'Нема никој со тоа име', failed: 'Не се испрати. Обиди се во хабот.', andi: 'АНДи', channel: 'канал', person: 'личност', nothingYet: 'Напиши ја пораката по името, па Enter.',
      apps: 'Апликации на студиото', site: 'Веб-страница на студио ANDhitektura', here: 'тука сте', profile: 'Профил',
      signOut: 'Одјава', signIn: 'Најава', all: 'Сите алатки' },
  };
  const lang = () => ((document.documentElement.lang || 'en').toLowerCase().startsWith('mk') ? 'mk' : 'en');
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const site = () => (lang() === 'mk' ? 'https://andhitektura.com/mk/' : 'https://andhitektura.com/');
  const team = () => (lang() === 'mk' ? 'https://andhitektura.com/mk/team/' : 'https://andhitektura.com/team/');

  const MARK = `<svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" style="fill-rule:evenodd;clip-rule:evenodd;stroke-linecap:round;stroke-linejoin:round;stroke-miterlimit:1.5" viewBox="31914.6 21319.23 2455.47 767.47"><g xmlns="http://www.w3.org/2000/svg"><path d="M0 11.3a2.84 2.84 0 1 0 5.67 0 2.84 2.84 0 0 0-5.67 0M-16.3-8.54H4.62l.43.01q.22.02.39.18c.26.24.23.51.23.81v6.53c0 .11-.01.32.02.43.07.3.32.52.63.54h3.91l.44.01c.3.01.56.22.64.51q.04.22.03.43v17.86l-.01.43a.6.6 0 0 1-.19.39c-.25.26-.52.22-.81.22h-26.59a1 1 0 0 1-.41-.11.7.7 0 0 1-.29-.34q-.06-.2-.05-.41V-7.64q-.02-.21.04-.42a.7.7 0 0 1 .67-.48" style="fill:#e1e1e1;fill-rule:nonzero" transform="translate(34063.08 21550.4)scale(27.0691)"/><path d="M0-28.36h15.47q.13-.01.28.02.31.07.46.35c.1.18.09.37.09.56v12.26c0 .19-.02.37.06.56q.13.3.44.39.13.04.28.03h4.08q.15 0 .28-.02.31-.1.46-.38c.09-.18.07-.37.07-.56v-12.26c0-.19-.02-.37.07-.56a.7.7 0 0 1 .45-.37l.28-.02h4.09q.13 0 .28.03.3.1.44.39c.08.19.06.37.06.56V-.82q0 .14-.03.28a.7.7 0 0 1-.37.45c-.19.09-.37.07-.56.07H11.5c-.21 0-.36.02-.55-.11a.7.7 0 0 1-.31-.49l-.01-.58v-3.5c0-.19.02-.38-.06-.57a.8.8 0 0 0-.44-.39l-.28-.03H5.76q-.13 0-.27.03a.7.7 0 0 0-.46.37c-.09.19-.07.37-.07.56v4.08a.7.7 0 0 1-.3.5c-.18.14-.33.13-.55.13H.03a.7.7 0 0 1-.74-.73V-27.6a.7.7 0 0 1 .19-.53.7.7 0 0 1 .52-.23" style="fill:#e1e1e1;fill-rule:nonzero" transform="translate(32777.85 22087)scale(27.0691)"/><path d="M0-11.35a2.83 2.83 0 1 0 5.68 0 2.83 2.83 0 0 0-5.68 0m-4.96-8.5h26.88q.13 0 .25.02.27.09.41.33c.11.18.1.31.1.5V7.62c0 .19.01.32-.09.5a.7.7 0 0 1-.41.34c-.14.04-.36.03-.5.03h-3.92q-.12 0-.24-.03a.7.7 0 0 1-.42-.33c-.1-.17-.09-.3-.09-.49v-9.4c0-.09 0-.42-.02-.51a.7.7 0 0 0-.28-.44l-.24-.11q-.12-.04-.24-.03h-4.18a.7.7 0 0 0-.71.64v9.92l-.02.25q-.04.12-.11.24a1 1 0 0 1-.44.28c-.1.02-.42.01-.52.01H-4.88q-.13 0-.25-.02a.7.7 0 0 1-.53-.55l-.01-.51v-26.62a.7.7 0 0 1 .71-.64" style="fill:#e1e1e1;fill-rule:nonzero" transform="translate(32068.08 21856.69)scale(27.0691)"/></g></svg>`;
  const ANDI = `<svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" style="fill-rule:evenodd;clip-rule:evenodd;stroke-linecap:round;stroke-linejoin:round;stroke-miterlimit:1.5" viewBox="31122.03 18543.31 3129.94 3188.98"><g xmlns="http://www.w3.org/2000/svg"><path d="m34133.86 21614.17 58.02 58.02" style="fill:none;stroke:#7d7d7d;stroke-width:52.08px;stroke-linecap:round;stroke-miterlimit:1.5" transform="matrix(.8 0 0 .8 6755.9 4251.97)"/><path d="m34191.88 21672.19 178.2 178.2" style="fill:none;stroke:#e1e1e1;stroke-width:125.73px;stroke-linecap:round;stroke-miterlimit:1.5" transform="translate(11471.8 7250.04)scale(.66279)"/><path d="M4086.61 472.44a70.9 70.9 0 0 1 70.87 70.87 70.9 70.9 0 0 1-70.87 70.86 70.9 70.9 0 0 1-70.86-70.86 70.9 70.9 0 0 1 70.86-70.87m0 26.85a44.04 44.04 0 0 0-44.01 44.02 44.03 44.03 0 0 0 44.01 44.01 44.03 44.03 0 0 0 44.02-44.01 44.04 44.04 0 0 0-44.02-44.02" style="fill:#e1e1e1" transform="translate(24432.93 20160.24)scale(2.32749)"/><circle cx="4086.61" cy="543.31" r="70.87" style="fill:#f0c84b" transform="translate(28188.98 20216.54)scale(.83333)"/><circle cx="4086.61" cy="543.31" r="70.87" style="fill:#64aaaa" transform="translate(24488.19 19291.34)scale(1.66667)"/><circle cx="4086.61" cy="543.31" r="70.87" style="fill:#46a064" transform="matrix(2.5 0 0 2.5 21082.68 18188.98)"/><circle cx="4086.61" cy="543.31" r="70.87" style="fill:#e14b4b" transform="translate(18031.5 16968.5)scale(3.33333)"/><path d="M4251.97 271.65a35.45 35.45 0 0 0-35.43-35.43h-637.8a35.45 35.45 0 0 0-35.43 35.43v637.8a35.45 35.45 0 0 0 35.43 35.43h637.8a35.45 35.45 0 0 0 35.43-35.43z" style="fill:#e1e1e1" transform="matrix(2.50016 0 0 2.5 23030.91 18897.64)"/><circle cx="4086.61" cy="543.31" r="70.87" style="fill:#232323" transform="matrix(3.1252 0 0 3.125 20314.2 18336.62)"/><circle cx="4086.61" cy="543.31" r="70.87" style="fill:#232323" transform="matrix(2.08347 0 0 2.08333 23877.42 18976.38)"/><path d="M4062.99 759.56c0-28.09-42.34-50.9-94.49-50.9s-94.48 22.81-94.48 50.9v134.42c0 28.09 42.33 50.9 94.48 50.9s94.49-22.81 94.49-50.9z" style="fill:#232323" transform="matrix(.93756 0 0 1.74038 28907.28 19261.06)"/><path d="M4062.99 767.58c0-32.52-21.17-58.92-47.24-58.92h-94.49c-26.07 0-47.24 26.4-47.24 58.92v118.38c0 32.52 21.17 58.92 47.24 58.92h94.49c26.07 0 47.24-26.4 47.24-58.92z" style="fill:#232323" transform="matrix(.62504 0 0 .50117 30767.64 20255.08)"/><path d="M4062.99 767.58c0-32.52-21.17-58.92-47.24-58.92h-94.49c-26.07 0-47.24 26.4-47.24 58.92v118.38c0 32.52 21.17 58.92 47.24 58.92h94.49c26.07 0 47.24-26.4 47.24-58.92z" style="fill:#232323" transform="matrix(.62504 0 0 .50117 29822.7 20255.08)"/><path d="M4062.99 780.57c0-39.69-42.34-71.91-94.49-71.91s-94.48 32.22-94.48 71.91v92.4c0 39.69 42.33 71.91 94.48 71.91s94.49-32.22 94.49-71.91z" style="fill:#232323" transform="matrix(.95132 0 0 1.25 29205.72 19724.41)"/></g></svg>`;
  // where the chat lives: '' on the hub itself; data-hub overrides it (local testing)
  const HUB = me?.dataset.hub ?? (location.hostname === 'hub.andhitektura.com' ? '' : 'https://hub.andhitektura.com');
  const ICON = {
    grid: '<svg viewBox="0 0 16 16" aria-hidden="true" fill="currentColor"><rect x="1" y="1" width="4" height="4" rx=".6"/><rect x="6" y="1" width="4" height="4" rx=".6"/><rect x="11" y="1" width="4" height="4" rx=".6"/><rect x="1" y="6" width="4" height="4" rx=".6"/><rect x="6" y="6" width="4" height="4" rx=".6"/><rect x="11" y="6" width="4" height="4" rx=".6"/><rect x="1" y="11" width="4" height="4" rx=".6"/><rect x="6" y="11" width="4" height="4" rx=".6"/><circle cx="13" cy="13" r="2.1" fill="#e14b4b"/></svg>',
    globe: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.6 2.6 3.9 5.6 3.9 9s-1.3 6.4-3.9 9M12 3C9.4 5.6 8.1 8.6 8.1 12s1.3 6.4 3.9 9"/></svg>',
    person: '<svg viewBox="0 0 10 10" aria-hidden="true" fill="currentColor"><circle cx="5" cy="2.6" r="2.3"/><path d="M0.6 10C0.9 7 2.7 5.6 5 5.6S9.1 7 9.4 10Z"/></svg>',
    chev: '<svg viewBox="0 0 10 10" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M2.5 4l2.5 2.5L7.5 4"/></svg>',
  };

  const css = `
.sb-brand{display:inline-flex;align-items:center;gap:10px;flex:none;text-decoration:none;color:#e1e1e1;line-height:1}
.sb-brand svg{height:22px;width:auto;display:block}
.sb-brand svg path{fill:#e1e1e1!important}
.sb-name{font-weight:700;font-size:16px;letter-spacing:.03em;white-space:nowrap}
.sb-switch{display:inline-flex;align-items:center;flex:none}
.sb-wrap{position:relative;display:inline-flex;align-items:center;flex:none}
.sb-icon{all:unset;box-sizing:border-box;flex:none;display:inline-grid;place-items:center;width:34px;height:34px;border-radius:999px;color:#a0a0a0;cursor:pointer;transition:color .15s,background .15s}
.sb-icon:hover{color:#e1e1e1;background:#2c2c2c}
.sb-icon svg{width:18px;height:18px;display:block}
.sb-icon:focus-visible,.sb-prof:focus-visible,.sb-brand:focus-visible{outline:2px solid #f0c84b;outline-offset:2px}
.sb-apps{position:absolute;z-index:1000;top:calc(100% + 6px);left:-10px;box-sizing:border-box;min-width:270px;padding:8px;background:#1c1c1c;border:2px solid #555;border-radius:12px;box-shadow:0 10px 32px rgb(0 0 0 / .5);font-size:14px;line-height:1.3;text-align:left;opacity:0;visibility:hidden;transform:translateY(-4px);transition:opacity .15s,transform .15s,visibility 0s .15s}
.sb-apps::before{content:'';position:absolute;left:0;right:0;top:-10px;height:10px}
.sb-wrap.sb-open .sb-apps{opacity:1;visibility:visible;transform:none;transition:opacity .15s,transform .15s}
.sb-app{display:grid;grid-template-columns:32px minmax(0,1fr);gap:10px;align-items:center;padding:7px 8px;border-radius:8px;text-decoration:none;color:#e1e1e1}
.sb-app:hover,.sb-app:focus-visible{background:#2c2c2c;outline:none}
.sb-app .sb-mark{border-color:var(--sb-accent);color:var(--sb-accent)}
.sb-app .sb-t{color:var(--sb-accent);font-weight:700;font-size:15px;letter-spacing:.02em}
.sb-app[aria-current="page"]{background:#262626}
.sb-prof{all:unset;box-sizing:border-box;flex:none;display:inline-flex;align-items:center;gap:8px;padding:3px 8px 3px 3px;border-radius:999px;color:#afafaf;cursor:pointer;white-space:nowrap;transition:background .15s,color .15s}
.sb-prof:hover,.sb-prof[aria-expanded="true"]{background:#2c2c2c;color:#e1e1e1}
.sb-av{box-sizing:border-box;width:28px;height:28px;border-radius:50%;display:inline-grid;place-items:center;background:#64aaaa;color:#232323;font-weight:700;font-size:12px;letter-spacing:.02em;flex:none}
.sb-av svg{width:13px;height:13px}
.sb-av.sb-anon{background:transparent;border:1.5px solid #555;color:#afafaf}
.sb-chev{width:10px;height:10px;display:block}
.sb-pop{position:fixed;z-index:1000;box-sizing:border-box;width:280px;max-width:calc(100vw - 16px);max-height:calc(100vh - 16px);overflow:auto;padding:8px;background:#1c1c1c;border:2px solid #555;border-radius:12px;box-shadow:0 10px 32px rgb(0 0 0 / .5);color:#e1e1e1;font-family:inherit;font-size:14px;line-height:1.3;text-align:left}
.sb-pop[hidden]{display:none}
.sb-head{padding:4px 8px 8px;font-size:11px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:#8c8c8c}
.sb-list{list-style:none;margin:0;padding:0}
.sb-item{all:unset;box-sizing:border-box;width:100%;display:grid;grid-template-columns:32px minmax(0,1fr);gap:10px;align-items:center;padding:7px 8px;border-radius:8px;color:inherit;cursor:pointer}
.sb-item:hover,.sb-item:focus-visible,.sb-item[aria-current="page"]{background:#2c2c2c;outline:none}
.sb-mark{box-sizing:border-box;width:32px;height:32px;display:grid;place-items:center;border:2px solid var(--sb-accent);border-radius:6px;color:var(--sb-accent);font-weight:700;font-size:13px}
.sb-mark svg{width:18px;height:18px}
.sb-t{display:block;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sb-s{display:block;font-size:12px;color:#a0a0a0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sb-here{color:var(--sb-accent);font-weight:400;font-size:11px;margin-left:6px}
.sb-who{display:grid;grid-template-columns:36px minmax(0,1fr);gap:10px;align-items:center;padding:6px 8px 10px;border-bottom:1px solid #3a3a3a;margin-bottom:6px}
.sb-who .sb-av{width:36px;height:36px;font-size:14px}
.sb-act{all:unset;box-sizing:border-box;display:block;width:100%;padding:8px 10px;border-radius:8px;color:#e1e1e1;cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sb-act:hover,.sb-act:focus-visible{background:#2c2c2c;outline:none}
.sb-act.sb-quiet{color:#afafaf}
.sb-sep{height:1px;background:#3a3a3a;margin:6px 0}
.sb-lang{all:unset;box-sizing:border-box;flex:none;display:inline-grid;place-items:center;width:30px;height:30px;border:2px solid #e1e1e1;border-radius:5px;color:#e1e1e1;font-size:11.5px;font-weight:700;letter-spacing:.03em;cursor:pointer;transition:background-color .2s,color .2s;margin-right:4px}
.sb-lang:hover,.sb-lang:focus-visible{background:#e1e1e1;color:#232323}
.sb-lang:focus-visible{outline:2px solid #f0c84b;outline-offset:2px}
.sb-andi{position:fixed;right:max(12px,env(safe-area-inset-right));bottom:max(12px,env(safe-area-inset-bottom));z-index:900;display:flex;align-items:flex-end;gap:8px;font-family:inherit;pointer-events:none}
.sb-andi>*,.sb-andi .sb-andi-btn,.sb-andi .sb-bub-in{pointer-events:auto}
.sb-andi-btn{all:unset;box-sizing:border-box;flex:none;width:64px;height:65px;cursor:pointer;border-radius:12px;transition:transform .25s cubic-bezier(.22,1,.36,1)}
.sb-andi-btn svg{width:100%;height:100%;display:block}
.sb-andi-btn:hover{transform:translateY(-2px) rotate(-3deg)}
.sb-andi-btn:focus-visible{outline:2px solid #f0c84b;outline-offset:3px}
.sb-bub{position:relative;margin-bottom:34px;width:230px;max-width:calc(100vw - 92px);transition:width .25s cubic-bezier(.22,1,.36,1)}
.sb-andi.sb-on .sb-bub{width:360px}
.sb-bub-box{display:flex;align-items:center;gap:6px;background:#e1e1e1;color:#232323;border-radius:12px 12px 2px 12px;padding:8px 12px;box-shadow:0 6px 22px rgb(0 0 0 / .35)}
.sb-andi .sb-bub-in{all:unset;flex:1;min-width:0;width:auto;padding:0!important;border:0!important;background:none!important;box-shadow:none!important;font-size:14px;line-height:1.3;color:#232323!important}
.sb-andi .sb-bub-in::placeholder{color:#555;opacity:1}
.sb-bub-to{flex:none;background:#232323;color:#e1e1e1;border-radius:999px;padding:2px 8px;font-size:12px;font-weight:700;white-space:nowrap;max-width:45%;overflow:hidden;text-overflow:ellipsis;cursor:pointer}
.sb-sug{position:absolute;left:0;right:0;bottom:calc(100% + 6px);margin:0;padding:6px;list-style:none;background:#1c1c1c;border:2px solid #555;border-radius:12px;box-shadow:0 10px 32px rgb(0 0 0 / .5);color:#e1e1e1;font-size:14px;max-height:50vh;overflow:auto}
.sb-sug[hidden]{display:none}
.sb-sug li{display:flex;align-items:center;gap:8px;padding:7px 8px;border-radius:8px;cursor:pointer}
.sb-sug li[aria-selected="true"],.sb-sug li:hover{background:#2c2c2c}
.sb-sug .sb-av{width:24px;height:24px;font-size:10px}
.sb-sug .sb-hash{width:24px;text-align:center;color:#f0c84b;font-weight:700}
.sb-sug .sb-kind{margin-left:auto;font-size:11px;color:#8c8c8c}
.sb-sug .sb-note{color:#afafaf;cursor:default}
.sb-sug .sb-note:hover{background:none}
.sb-sug a{color:#f0c84b}
@media (max-width:640px){.sb-andi:not(.sb-on) .sb-bub{display:none}.sb-andi-btn{width:46px;height:47px}.sb-bub{margin-bottom:28px}}
@media print{.sb-andi{display:none}}
@media (max-width:640px){.sb-prof .sb-pname,.sb-prof .sb-chev{display:none}.sb-prof{padding:3px}}
`;

  let user = null, items = [], askedAccess = false, langFn = null, searchFn = null;
  let sw, globe, appsBox, wrap, prof, popProf;

  const initials = (n) => String(n || '?').trim().split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase();
  const visible = () => APPS.filter((a) => staff || !a.staff || a.id === current);

  function renderBrand(el) {
    const app = APPS.find((a) => a.id === current);
    el.innerHTML = `${MARK}<span class="sb-name">${esc(app ? app[lang()][0] : current)}</span>`;
    el.setAttribute('aria-label', `studio ANDhitektura · ${app ? app[lang()][0] : current}`);
  }

  function renderSwitch() {
    const L = lang(), t = T[L];
    if (globe) { globe.href = site(); globe.title = t.site; globe.setAttribute('aria-label', t.site); }
    if (!appsBox) return;
    appsBox.setAttribute('aria-label', t.apps);
    appsBox.innerHTML = `<div class="sb-head">${esc(t.apps)}</div>` + visible().map((a) => {
      const [name, text] = a[L], here = a.id === current;
      return `<a class="sb-app" href="${here ? esc(home) : a.href}" style="--sb-accent:${a.accent}"${here ? ' aria-current="page"' : ''}>`
        + `<span class="sb-mark" aria-hidden="true">${esc(a.mark)}</span>`
        + `<span><span class="sb-t">${esc(name)}${here ? `<span class="sb-here">${esc(t.here)}</span>` : ''}</span><span class="sb-s">${esc(text)}</span></span></a>`;
    }).join('');
  }

  function renderProfile() {
    if (!prof) return;
    const t = T[lang()];
    if (user) {
      prof.innerHTML = `<span class="sb-av" aria-hidden="true">${esc(initials(user.name || user.email))}</span><span class="sb-pname">${esc(user.name || user.email)}</span>${ICON.chev.replace('<svg', '<svg class="sb-chev"')}`;
    } else {
      prof.innerHTML = `<span class="sb-av sb-anon" aria-hidden="true">${ICON.person}</span>`;
    }
    prof.title = t.profile;
    prof.setAttribute('aria-label', t.profile);
    const who = user ? `<div class="sb-who"><span class="sb-av" aria-hidden="true">${esc(initials(user.name || user.email))}</span><span><span class="sb-t">${esc(user.name || '')}</span><span class="sb-s">${esc(user.email || '')}</span></span></div>` : '';
    const own = items.map((it, i) => (it.href
      ? `<a class="sb-act" href="${esc(it.href)}" data-i="${i}">${esc(it.label)}</a>`
      : `<button type="button" class="sb-act" data-i="${i}">${esc(it.label)}</button>`)).join('');
    const tail = user
      ? `${staff ? `<a class="sb-act sb-quiet" href="${team()}">${esc(t.all)}</a>` : ''}<a class="sb-act sb-quiet" href="/cdn-cgi/access/logout">${esc(t.signOut)}</a>`
      : `<a class="sb-act" href="https://hub.andhitektura.com/">${esc(t.signIn)}</a>`;
    popProf.innerHTML = `${who}${own}${own ? '<div class="sb-sep"></div>' : ''}${tail}`;
  }

  function fit() { /* the shortcuts live under the logo now; nothing to fold */ }

  const pops = [];
  function popup(btn, pop, render, align) {
    const place = () => {
      const r = btn.getBoundingClientRect(), w = pop.offsetWidth;
      pop.style.top = Math.round(r.bottom + 8) + 'px';
      const left = align === 'right' ? r.right - w : r.left;
      pop.style.left = Math.round(Math.max(8, Math.min(left, window.innerWidth - w - 8))) + 'px';
    };
    const open = () => { pops.forEach((p) => p.close()); render(); pop.hidden = false; btn.setAttribute('aria-expanded', 'true'); place(); };
    const close = (focus) => { if (pop.hidden) return; pop.hidden = true; btn.setAttribute('aria-expanded', 'false'); if (focus) btn.focus(); };
    btn.setAttribute('aria-haspopup', 'true');
    btn.setAttribute('aria-expanded', 'false');
    btn.addEventListener('click', (e) => { e.stopPropagation(); pop.hidden ? open() : close(); });
    window.addEventListener('resize', () => { if (!pop.hidden) place(); });
    const p = { pop, close };
    pops.push(p);
    return p;
  }

  async function askAccess() {
    if (askedAccess || user) return;
    askedAccess = true;
    try {
      const r = await fetch('/cdn-cgi/access/get-identity', { credentials: 'same-origin' });
      if (!r.ok) return;
      const j = await r.json();
      if (!user && j && j.email) { user = { name: j.name || j.email.split('@')[0], email: j.email }; renderProfile(); }
    } catch (e) { /* not behind Access (the public codes site): the menu offers Sign in */ }
  }


  // ---------- ANDi and the bubble ----------
  let andi, bub, input, sug, toChip, target = null, dir = null, dirLoad = null, sel = 0, shown = [];
  const hubApi = async (path, body) => {
    const same = HUB === '';
    const r = await fetch(HUB + '/api/chat/' + path, body === undefined
      ? { credentials: 'include' }
      : { method: 'POST', credentials: 'include', headers: { 'Content-Type': same ? 'application/json' : 'text/plain;charset=UTF-8' }, body: JSON.stringify(body) });
    if (!r.ok) throw new Error(String(r.status));
    return r.json();
  };
  // Who and where one can write to: the team and every conversation with a title (channels, project and note chats).
  function loadDir() {
    if (dir) return Promise.resolve(dir);
    return (dirLoad ||= Promise.all([hubApi('people'), hubApi('conversations')]).then(([people, convs]) => {
      const meEmail = convs.me?.email;
      dir = [
        ...people.filter((p) => p.email !== meEmail).map((p) => ({ kind: 'person', name: p.name, email: p.email })),
        ...convs.conversations.filter((c) => c.kind !== 'dm' && c.title).map((c) => ({ kind: 'channel', name: c.title, id: c.id })),
      ];
      return dir;
    }).catch((e) => { dirLoad = null; throw e; }));
  }
  const atToken = () => { const m = /(?:^|\s)@([^@]*)$/.exec(input.value.slice(0, input.selectionStart ?? input.value.length)); return m ? m[1] : null; };
  function placeholder() {
    input.placeholder = target ? T[lang()].nothingYet : (searchFn ? T[lang()].bubble : T[lang()].bubbleNoSearch);
  }
  function paintTarget() {
    toChip.hidden = !target;
    if (target) { toChip.textContent = (target.kind === 'channel' ? '# ' : '@') + target.name; toChip.title = T[lang()].open; }
    placeholder();
  }
  function note(html) { sug.innerHTML = `<li class="sb-note">${html}</li>`; sug.hidden = false; shown = []; }
  async function suggest() {
    const q = atToken();
    if (q == null) { sug.hidden = true; shown = []; return; }
    let list;
    try { list = await loadDir(); } catch (e) {
      return note(`${esc(T[lang()].noHub)} · <a href="https://hub.andhitektura.com/#/~chat" target="_blank" rel="noopener">${esc(T[lang()].openHub)}</a>`);
    }
    const n = q.trim().toLowerCase();
    shown = list.filter((x) => !n || x.name.toLowerCase().includes(n)).slice(0, 8);
    if (!shown.length) return note(esc(T[lang()].noMatch));
    sel = Math.min(sel, shown.length - 1);
    sug.innerHTML = shown.map((x, i) => `<li role="option" data-i="${i}" aria-selected="${i === sel}">${x.kind === 'person'
      ? `<span class="sb-av" aria-hidden="true">${esc(initials(x.name))}</span>` : '<span class="sb-hash" aria-hidden="true">#</span>'}<span>${esc(x.name)}</span><span class="sb-kind">${esc(T[lang()][x.kind])}</span></li>`).join('');
    sug.hidden = false;
  }
  function pick(i) {
    const x = shown[i];
    if (!x) return;
    target = x;
    const caret = input.selectionStart ?? input.value.length;
    input.value = (input.value.slice(0, caret).replace(/(^|\s)@[^@]*$/, '$1') + input.value.slice(caret)).replace(/^\s+/, '');
    sug.hidden = true; shown = [];
    paintTarget();
    input.focus();
  }
  async function submit() {
    const text = input.value.trim();
    if (!target) {
      if (text && searchFn) { searchFn(text); input.value = ''; setOpen(false); }
      return;
    }
    if (!text) return;
    input.disabled = true;
    try {
      const conv = target.kind === 'person' ? await hubApi('conversations', { kind: 'dm', with: target.email }) : { id: target.id };
      await hubApi(`c/${conv.id}/messages`, { body: text });
      const name = target.name;
      input.value = ''; target = null; paintTarget();
      note(`${esc(T[lang()].sent)} ${esc(name)} · <a href="https://hub.andhitektura.com/#/~chat/${conv.id}"${HUB ? ' target="_blank" rel="noopener"' : ''}>${esc(T[lang()].open)}</a>`);
    } catch (e) {
      note(`${esc(T[lang()].failed)} · <a href="https://hub.andhitektura.com/#/~chat" target="_blank" rel="noopener">${esc(T[lang()].openHub)}</a>`);
    } finally { input.disabled = false; input.focus(); }
  }
  function setOpen(on) {
    andi.classList.toggle('sb-on', on);
    andi.querySelector('.sb-andi-btn').setAttribute('aria-expanded', String(on));
    if (on) input.focus(); else { sug.hidden = true; input.blur(); }
  }
  function mountAndi() {
    if (me?.dataset.andi === '0') return;
    andi = document.createElement('div');
    andi.className = 'sb-andi';
    andi.innerHTML = `<div class="sb-bub"><ul class="sb-sug" role="listbox" hidden></ul><div class="sb-bub-box"><span class="sb-bub-to" hidden></span><input class="sb-bub-in" type="text" autocomplete="off" spellcheck="false" enterkeyhint="send"></div></div>`
      + `<button type="button" class="sb-andi-btn" aria-expanded="false">${ANDI}</button>`;
    document.body.appendChild(andi);
    bub = andi.querySelector('.sb-bub'); input = andi.querySelector('.sb-bub-in'); sug = andi.querySelector('.sb-sug'); toChip = andi.querySelector('.sb-bub-to');
    const btn = andi.querySelector('.sb-andi-btn');
    const paintBtn = () => { btn.title = T[lang()].andi; btn.setAttribute('aria-label', T[lang()].andi); input.setAttribute('aria-label', input.placeholder); };
    btn.addEventListener('click', () => setOpen(!andi.classList.contains('sb-on')));
    input.addEventListener('focus', () => andi.classList.add('sb-on'));
    input.addEventListener('input', () => { sel = 0; suggest(); });
    input.addEventListener('keydown', (e) => {
      if (!sug.hidden && shown.length && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
        e.preventDefault(); sel = (sel + (e.key === 'ArrowDown' ? 1 : shown.length - 1)) % shown.length; suggest(); return;
      }
      if ((e.key === 'Enter' || e.key === 'Tab') && !sug.hidden && shown.length) { e.preventDefault(); pick(sel); return; }
      if (e.key === 'Enter') { e.preventDefault(); submit(); return; }
      if (e.key === 'Backspace' && !input.value && target) { target = null; paintTarget(); return; }
      if (e.key === 'Escape') { e.stopPropagation(); if (!sug.hidden) sug.hidden = true; else setOpen(false); }
    });
    sug.addEventListener('mousedown', (e) => { const li = e.target.closest('li[data-i]'); if (li) { e.preventDefault(); pick(Number(li.dataset.i)); } });
    toChip.addEventListener('click', () => { target = null; paintTarget(); input.focus(); });
    document.addEventListener('click', (e) => { if (!andi.contains(e.target) && andi.classList.contains('sb-on') && !input.value && !target) setOpen(false); });
    // "/" from anywhere that isn't a text field opens the bubble
    document.addEventListener('keydown', (e) => {
      if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return;
      const t = e.target;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      e.preventDefault(); setOpen(true);
    });
    new MutationObserver(() => { paintTarget(); paintBtn(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
    paintTarget(); paintBtn();
  }

  function mount() {
    const style = document.createElement('style');
    style.textContent = css;
    document.head.appendChild(style);

    const brandSlot = document.querySelector('[data-studio-brand]');
    if (brandSlot) {
      // One button that shows the language in use and switches to the other, as on andhitektura.com.
      const lb = document.createElement('button');
      lb.type = 'button';
      lb.className = 'sb-lang';
      const paintLang = () => { lb.textContent = lang().toUpperCase(); lb.title = `${lang().toUpperCase()} → ${T[lang()].lang}`; lb.setAttribute('aria-label', T[lang()].lang); };
      lb.addEventListener('click', () => {
        if (langFn) return langFn();
        document.documentElement.lang = lang() === 'mk' ? 'en' : 'mk';
      });
      const a = document.createElement('a');
      a.className = 'sb-brand';
      a.href = home;
      renderBrand(a);
      paintLang();
      // the studio apps, under the logo: on hover or keyboard focus; on a touch screen the first tap opens them
      wrap = document.createElement('span');
      wrap.className = 'sb-wrap';
      appsBox = document.createElement('nav');
      appsBox.className = 'sb-apps';
      wrap.append(a, appsBox);
      brandSlot.replaceWith(lb, wrap);
      renderSwitch();
      let timer = 0;
      const open = () => { clearTimeout(timer); wrap.classList.add('sb-open'); };
      const close = (now) => { clearTimeout(timer); timer = setTimeout(() => wrap.classList.remove('sb-open'), now ? 0 : 180); };
      wrap.addEventListener('mouseenter', open);
      wrap.addEventListener('mouseleave', () => close());
      wrap.addEventListener('focusin', open);
      wrap.addEventListener('focusout', (e) => { if (!wrap.contains(e.relatedTarget)) close(true); });
      a.addEventListener('click', (e) => {
        if (window.matchMedia('(hover: none)').matches && !wrap.classList.contains('sb-open')) { e.preventDefault(); open(); }
      });
      document.addEventListener('click', (e) => { if (!wrap.contains(e.target)) close(true); });
      document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && wrap.classList.contains('sb-open')) { close(true); a.focus(); } });
      new MutationObserver(() => { renderBrand(a); paintLang(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
    }

    const swSlot = document.querySelector('[data-studio-switch]');
    if (swSlot) {
      sw = document.createElement('span');
      sw.className = 'sb-switch';
      globe = document.createElement('a');
      globe.className = 'sb-icon sb-globe';
      globe.innerHTML = ICON.globe;
      sw.append(globe);
      swSlot.replaceWith(sw);
      renderSwitch();
    }

    const profSlot = document.querySelector('[data-studio-profile]');
    if (profSlot) {
      prof = document.createElement('button');
      prof.type = 'button';
      prof.className = 'sb-prof';
      popProf = document.createElement('div');
      popProf.className = 'sb-pop';
      popProf.hidden = true;
      profSlot.replaceWith(prof);
      document.body.appendChild(popProf);
      popup(prof, popProf, renderProfile, 'right');
      popProf.addEventListener('click', (e) => {
        const b = e.target.closest('[data-i]');
        if (!b) return;
        const it = items[Number(b.dataset.i)];
        pops.forEach((p) => p.close());
        if (it && it.onClick) { e.preventDefault(); it.onClick(); }
      });
      renderProfile();
      setTimeout(askAccess, 400);
    }

    document.addEventListener('click', (e) => pops.forEach((p) => { if (!p.pop.contains(e.target)) p.close(); }));
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      const open = pops.find((p) => !p.pop.hidden);
      if (open) { e.stopPropagation(); open.close(true); }
    }, true);
    mountAndi();
    new MutationObserver(() => { renderSwitch(); renderProfile(); fit(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  }

  window.studioBar = {
    setUser(u) { user = u && (u.name || u.email) ? { name: u.name || '', email: u.email || '' } : null; renderProfile(); fit(); },
    setMenu(list) { items = Array.isArray(list) ? list.filter((x) => x && x.label) : []; renderProfile(); },
    setStaff(v) { staff = !!v; renderSwitch(); renderProfile(); },
    onLang(fn) { langFn = typeof fn === 'function' ? fn : null; },
    onSearch(fn) { searchFn = typeof fn === 'function' ? fn : null; if (input) placeholder(); },
  };
  window.studioSwitch = window.studioBar; // the old name, for apps not yet updated
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount);
  else mount();
})();
