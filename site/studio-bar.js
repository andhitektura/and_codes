/* studio-bar.js — the studio's top bar, the same in every studio app (and_hub, and_projects, and_atlas, and_codes).
 * It replaces studio-switch.js. Change it in one place and every app shows the change.
 *
 * Put placeholders in the app's header, in this order, and load this file after them:
 *   <span data-studio-brand></span>     the language button (EN/MK, as on andhitektura.com), then the studio mark
 *                                        and the app's name, linking to the app's home; hovering it (or a first tap
 *                                        on a phone) shows the other studio apps, each in its own colour
 *   ... the app's own middle (breadcrumbs, search) ...
 *   <span data-studio-switch></span>    nothing any more (the studio's website is in the logo's menu); kept so old pages
 *                                        don't break
 *   <span data-studio-profile></span>   the profile button and its menu (the app's admin items, sign out)
 *   <script src="studio-bar.js" data-app="projects" data-home="#/" data-staff="1" defer></script>
 *
 * data-app    hub | projects | atlas | codes | vault: names the app in the brand and marks its shortcut
 * data-home   where the brand links (default: the site root)
 * data-staff  "1" shows the staff-only apps; an app that learns this later calls studioBar.setStaff(true|false)
 *
 * From the app:
 *   studioBar.setUser({ name, email })            who is signed in (otherwise it asks Cloudflare Access itself)
 *   studioBar.setMenu([{ label, href } | { label, onClick }, ...])   the app's items at the top of the profile menu
 *   studioBar.setStaff(true|false)
 *   studioBar.onLang(fn)       what the language button does (the app switches and re-renders); without it the
 *                              button only flips <html lang>
 *   studioBar.setLang('en'|'mk')   change the person's primary language (kept in the hub, /api/chat/prefs; every
 *                              site starts in it) and switch this page; the language button does the same
 *   studioBar.personName(p)    a person's name for the page's language (name_en / name_mk, the other when empty)
 *   studioBar.onSearch(fn)     search for ANDi's bubble: fn(text) returns (a promise of) [{ title, sub, href }], shown
 *                              above the bubble as you type; Enter opens the first. Without it the bubble only writes
 *                              to people. (An fn that returns nothing is called once, on Enter.)
 *   studioBar.formatMessage(text), studioBar.itemCard(item, msg)   the chat's message formatting and attachment
 *                              cards, for the hub's chat pages (with msg: ANDi's card of task changes gets its Apply)
 *   studioBar.applyChanges(msgId, item)   applies such a card (projects API, as the signed-in person); resolves to the
 *                              message as it is now
 *   studioBar.setUtilities([{ id, label, accent, icon, el, onShow }])   the app's own tools (Links, Tree…),
 *                              shown as icons in the top bar, left of the profile, after Bookmarks (built in). A click
 *                              opens the tool in the side panel at the right of the window; a click on the open one
 *                              closes it. (el: the element, or a function returning it, moved in while shown and put
 *                              back after; onShow runs as it opens; icon: an <svg>, else one is picked by id.) With el
 *                              set, <html> gets the class sb-tools, so the app can hide its own side column.
 *                              { onClick } alone just calls onClick.
 *   studioBar.addPanelTab({ id, label, accent, icon, el | render(body) }, { first })   one more tab in the side panel
 *   studioBar.openPanel(id), studioBar.closePanel(), studioBar.panelTab()   open on a tab / close / the open tab's id
 *   studioBar.toggleBookmark(item), studioBar.isBookmarked(url), studioBar.onBookmarks(fn), studioBar.setBookmarkText(fn)
 *                              Bookmarks: one list for everything kept (a message, a page, an act, a note: the old
 *                              "pins" too). Kept per person in the hub (/api/chat/bookmarks); on the public codes site,
 *                              which can't reach the hub, in this browser. onBookmarks(fn) calls fn(list) whenever it
 *                              changes; setBookmarkText(async (item) => text | null) lets the app give the full text
 *                              of its own items for "Copy all".
 * Each tab in the side panel shows its icon before its name. The tools have no buttons in the top bar: the panel's
 * tabs (and the keyboard shortcuts) open them. The panel is 460px wide and runs from under the top bar down to ANDi's
 * level, beside ANDi (on a phone: full width, above ANDi). While it is open ANDi's box is its last row (the dock); in an
 * open conversation the chat's own text box takes that place. Opening, the box folds flat into a dot and the panel opens
 * out of it; closing runs backwards. On a phone nothing takes the focus on opening, so the keyboard waits for a tap.
 * The side panel floats over the page at the right, above ANDi, as a rounded card (<html> has sb-side-on while it is
 * open); the page stays where it is. The last open tab is remembered in
 * this browser and opens again on the next page.
 * ANDi hides while the expanded chat is open, and wherever the app sets <html class="sb-no-andi"> (the hub's chat page).
 * It also hides while the app shows a modal (a .scrim, an open <dialog>, or [aria-modal="true"]), so it never covers
 * the modal's buttons (<html> gets sb-modal meanwhile).
 *   studioBar.showUtility(id)  opens that tool in the side panel (true if it could)
 * The language follows <html lang>.
 *
 * ANDi sits in the bottom-right corner of every app, with a bubble: type to search the app, or @ to write to a
 * person or a channel in the hub's chat (functions/api/chat in and_hub; it lets projects and atlas in).
 * Opening ANDi opens the chat above it: favourites first, then direct contacts, then the channels and project chats
 * you are in. A conversation opens in the panel to read and reply, or expanded: the hub's chat.html in a popup over
 * the page, like the team popups on andhitektura.com (backdrop, card, round close; Esc or a click outside closes it),
 * standing on the bottom of the screen so the text box is there, newest messages at the bottom.
 * Between the panel and ANDi sit the app's utilities (setUtilities).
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
    { id: 'vault', href: 'https://vault.andhitektura.com/', mark: 'vt', accent: '#a08cdc', staff: true,
      en: ['vault', 'Studio notes, linked'], mk: ['vault', 'Белешки на студиото, поврзани'] },
  ];
  const T = {
    en: { lang: 'Македонски', bubble: 'Search, or @ to write to someone', bubbleNoSearch: 'Type @ to write to someone',
      sent: 'Sent to', open: 'Open', noHub: 'Sign in to the hub to write from here', openHub: 'Open the chat',
      noMatch: 'No one by that name', failed: 'Could not send. Try again in the hub.', andi: 'ANDi', channel: 'channel', person: 'person', nothingYet: 'Write the message after the name, then Enter.',
      apps: 'Studio apps', site: 'studio ANDhitektura website', here: 'you are here', profile: 'Profile',
      signOut: 'Sign out', signIn: 'Sign in', all: 'All tools', settings: 'Settings',
      notebook: 'Ask me about the studio, or keep notes (# = just a note)', andiDraft: 'Check the task and press Create', andiStuck: 'ANDi could not finish this answer. Ask again.', apply: 'Apply', applying: 'Applying…', applied: (n) => `✓ Applied (${n})`, notApplied: (n) => `${n} could not be applied`, newTask: 'new', chgF: { due_date: 'due', start_date: 'start', status: 'status', priority: 'priority', title: 'title', assignee_ids: 'who' }, chat: 'Chat', favs: 'Favourites', direct: 'Direct', channels: 'Channels and projects', allChannels: 'All channels',
      star: 'Add to favourites', unstar: 'Remove from favourites', popout: 'Expand', back: 'Back', closeTool: 'Back to the chat', close: 'Close',
      reply: 'Write a message…', send: 'Send', noMsgs: 'No messages yet. Say hello.', you: 'you', deleted: 'deleted',
      empty: 'Open a channel in the hub to join it.', unread: (n) => `${n} unread`,
      attach: 'Attach', attachTitle: 'Attach', findItems: 'Find a task, project, topic…', pasteLink: 'Or paste a studio link (https://…andhitektura.com/…)',
      file: 'A file from this computer', fileInWindow: 'Files: in the chat window', uploading: 'Uploading…', uploadFailed: 'Upload failed', tooBig: 'Files up to 25 MB',
      bookmark: 'Bookmark', bookmarked: 'Bookmarked', unbookmarked: 'Removed from bookmarks', bookmarks: 'Bookmarks', noBookmarks: 'Nothing bookmarked yet. Use the bookmark on a message, an act or a note.', bmHere: 'Kept in this browser.', copyAll: 'Copy all', copied: (n) => `Copied: ${n}`,
      edit: 'Edit', annTag: 'Announcement', editing: 'Editing your message', editingThread: 'Editing the thread', cancelEdit: 'Stop editing', edited: 'edited', history: 'Edit history', now: 'Now', original: 'Original',
      remove: 'Remove', makeTask: 'Make a task', pickProject: 'Which project is the task for?', noProjects: 'No projects to pick from.',
      tf: { title: 'New task', name: 'Title', project: 'Project', personal: 'No project (personal)', alsoFor: 'Also for', personalMade: 'Personal task made', pickProject: 'Pick a project…', assignee: 'Assigned to', nobody: 'Nobody yet', me: '(you)',
        phase: 'Phase', noPhase: 'No phase', status: 'Status', priority: 'Priority', start: 'Start', due: 'Due', notes: 'Notes',
        statuses: { todo: 'To do', doing: 'In progress', review: 'In review', done: 'Done' }, priorities: ['Low', 'Normal', 'High'],
        create: 'Create', cancel: 'Cancel', openFull: 'Open in projects', loading: 'Loading the projects…', made: 'Task made in', open: 'Open',
        noReach: 'Projects can’t be reached from here just now.', needTitle: 'Give the task a title.', needProject: 'Pick a project.',
        errors: { not_on_task: 'Tick that person under “Also for” first.', only_leads_assign: 'Only the project’s leads can give a task to someone else.', not_a_member: 'That person isn’t on the project.', forbidden: 'You can’t make tasks in that project.', signed_out: 'Sign in to projects first.' } },
      lk: { title: 'Link to a project', pick: 'Pick a project…', link: 'Link', cancel: 'Cancel', linked: 'Linked to', open: 'Open', noReach: 'The hub can’t be reached from here just now.', failed: 'Couldn’t link it' },
      linkProject: 'Link to a project',
      fromChat: 'From the chat', nothingFound: 'Nothing found', results: 'Results', searching: 'Searching…',
      titleReq: 'Thread title (needed)', needTitle: 'A new thread needs a title', replyThread: 'Reply in the thread', threads: 'Threads',
      replies: (n) => (n === 1 ? '1 reply' : `${n} replies`), noReplies: 'Reply', noThreads: 'No threads yet. Give the first one a title.',
      unknown: (c) => `No command ${c}`, pageMark: 'Page', orTry: 'or try',
      acts: { task: 'made a task', bookmark: 'bookmarked it', forward: 'forwarded it', share: 'shared a link' },
      cmds: [['/s', 'search this site'], ['/task', 'make a task'], ['/bookmark', 'bookmark this page'], ['@', 'write to someone or a channel'], ['?', 'keyboard shortcuts (outside a text box)']],
      keysTitle: 'Keyboard shortcuts', keysNote: 'Outside a text box.',
      keys: [['A', 'open or close ANDi and the panel'], ['C', 'chat', 'chat'], ['B', 'bookmarks', 'bookmarks'], ['L', 'links', 'links'], ['T', 'tree', 'tree'], ['[  ]', 'previous / next tab'], ['/', 'write to ANDi'], ['Ctrl K', 'search'], ['Esc', 'close'], ['?', 'this list']],
      rot: ['<b>/s</b> to search this site', '<b>@</b> to write to someone', '<b>/task</b> to make a task', '<b>/bookmark</b> to keep this page'],
      rotChat: ['<b>/s</b> to search the chat', '<b>/task</b> to make a task', '<b>/bookmark</b> to keep it', '<b>@</b> to ping someone'],
      kinds: { task: 'task', project: 'project', file: 'file', note: 'note', message: 'message', announcement: 'announcement', topic: 'topic', link: 'link', 'model-element': 'model' } },
    mk: { lang: 'English', bubble: 'Барај, или @ за порака до некого', bubbleNoSearch: 'Напиши @ за порака до некого',
      sent: 'Испратено до', open: 'Отвори', noHub: 'Најави се во хабот за да пишуваш од тука', openHub: 'Отвори го разговорот',
      noMatch: 'Нема никој со тоа име', failed: 'Не се испрати. Обиди се во хабот.', andi: 'АНДи', channel: 'канал', person: 'личност', nothingYet: 'Напиши ја пораката по името, па Enter.',
      apps: 'Апликации на студиото', site: 'Веб-страница на студио ANDhitektura', here: 'тука сте', profile: 'Профил',
      signOut: 'Одјава', signIn: 'Најава', all: 'Сите алатки', settings: 'Поставки',
      notebook: 'Прашај ме за студиото, или чувај белешки (# = само белешка)', andiDraft: 'Провери ја задачата и притисни Креирај', andiStuck: 'ANDi не успеа да го заврши одговорот. Прашај пак.', apply: 'Примени', applying: 'Се применува…', applied: (n) => `✓ Применето (${n})`, notApplied: (n) => `${n} не се применија`, newTask: 'нова', chgF: { due_date: 'рок', start_date: 'почеток', status: 'статус', priority: 'приоритет', title: 'наслов', assignee_ids: 'кој' }, chat: 'Разговор', favs: 'Омилени', direct: 'Директни', channels: 'Канали и проекти', allChannels: 'Сите канали',
      star: 'Додај во омилени', unstar: 'Отстрани од омилени', popout: 'Прошири', back: 'Назад', closeTool: 'Назад кон разговорот', close: 'Затвори',
      reply: 'Напиши порака…', send: 'Испрати', noMsgs: 'Уште нема пораки. Поздрави.', you: 'ти', deleted: 'избришана',
      empty: 'Отвори канал во хабот за да се приклучиш.', unread: (n) => `${n} непрочитани`,
      attach: 'Прикачи', attachTitle: 'Прикачи', findItems: 'Најди задача, проект, тема…', pasteLink: 'Или залепи линк од студиото (https://…andhitektura.com/…)',
      file: 'Датотека од овој компјутер', fileInWindow: 'Датотеки: во прозорецот за разговор', uploading: 'Се прикачува…', uploadFailed: 'Прикачувањето не успеа', tooBig: 'Датотеки до 25 MB',
      bookmark: 'Обележи', bookmarked: 'Обележано', unbookmarked: 'Тргнато од обележаните', bookmarks: 'Обележани', noBookmarks: 'Уште нема обележани. Користи го знакот на пораката, актот или белешката.', bmHere: 'Се чуваат во овој прелистувач.', copyAll: 'Копирај сè', copied: (n) => `Копирани: ${n}`,
      edit: 'Уреди', annTag: 'Објава', editing: 'Ја уредуваш пораката', editingThread: 'Ја уредуваш темата', cancelEdit: 'Откажи уредување', edited: 'уредено', history: 'Историја на уредувања', now: 'Сега', original: 'Оригинал',
      remove: 'Отстрани', makeTask: 'Направи задача', pickProject: 'За кој проект е задачата?', noProjects: 'Нема проекти за избор.',
      tf: { title: 'Нова задача', name: 'Наслов', project: 'Проект', personal: 'Без проект (лична)', alsoFor: 'Исто и за', personalMade: 'Направена е лична задача', pickProject: 'Избери проект…', assignee: 'Доделено на', nobody: 'Никој засега', me: '(ти)',
        phase: 'Фаза', noPhase: 'Без фаза', status: 'Статус', priority: 'Приоритет', start: 'Почеток', due: 'Рок', notes: 'Белешки',
        statuses: { todo: 'За работа', doing: 'Во тек', review: 'На преглед', done: 'Готово' }, priorities: ['Низок', 'Нормален', 'Висок'],
        create: 'Направи', cancel: 'Откажи', openFull: 'Отвори во projects', loading: 'Се вчитуваат проектите…', made: 'Задачата е направена во', open: 'Отвори',
        noReach: 'Проектите засега не се достапни од тука.', needTitle: 'Дај ѝ наслов на задачата.', needProject: 'Избери проект.',
        errors: { not_on_task: 'Прво штиклирај ја таа личност под „Исто и за“.', only_leads_assign: 'Само водачите на проектот можат да доделат задача некому друг.', not_a_member: 'Таа личност не е на проектот.', forbidden: 'Не можеш да правиш задачи во тој проект.', signed_out: 'Прво најави се во projects.' } },
      lk: { title: 'Поврзи со проект', pick: 'Избери проект…', link: 'Поврзи', cancel: 'Откажи', linked: 'Поврзано со', open: 'Отвори', noReach: 'Хабот засега не е достапен од тука.', failed: 'Не успеа поврзувањето' },
      linkProject: 'Поврзи со проект',
      fromChat: 'Од разговорот', nothingFound: 'Ништо не е најдено', results: 'Резултати', searching: 'Се бара…',
      titleReq: 'Наслов на темата (задолжителен)', needTitle: 'Новата тема бара наслов', replyThread: 'Одговори во темата', threads: 'Теми',
      replies: (n) => (n === 1 ? '1 одговор' : `${n} одговори`), noReplies: 'Одговори', noThreads: 'Уште нема теми. Дај ѝ наслов на првата.',
      unknown: (c) => `Нема команда ${c}`, pageMark: 'Страница', orTry: 'или пробај',
      acts: { task: 'направи задача', bookmark: 'ја обележа', forward: 'ја препрати', share: 'сподели линк' },
      cmds: [['/s', 'барај на сајтот'], ['/task', 'нова задача'], ['/bookmark', 'обележи ја страницата'], ['@', 'напиши некому или на канал'], ['?', 'кратенки на тастатурата (надвор од поле за текст)']],
      keysTitle: 'Кратенки на тастатурата', keysNote: 'Надвор од поле за текст.',
      keys: [['A', 'отвори или затвори АНДи и панелот'], ['C', 'разговор', 'chat'], ['B', 'обележани', 'bookmarks'], ['L', 'врски', 'links'], ['T', 'дрво', 'tree'], ['[  ]', 'претходна / следна картичка'], ['/', 'пиши на АНДи'], ['Ctrl K', 'барај'], ['Esc', 'затвори'], ['?', 'оваа листа']],
      rot: ['<b>/s</b> за барање на сајтот', '<b>@</b> за порака до некого', '<b>/task</b> за нова задача', '<b>/bookmark</b> за да ја зачуваш страницата'],
      rotChat: ['<b>/s</b> за барање во разговорот', '<b>/task</b> за нова задача', '<b>/bookmark</b> за да ја зачуваш', '<b>@</b> за да спомнеш некого'],
      kinds: { task: 'задача', project: 'проект', file: 'датотека', note: 'белешка', message: 'порака', announcement: 'објава', topic: 'тема', link: 'линк', 'model-element': 'модел' } },
  };
  const lang = () => ((document.documentElement.lang || 'en').toLowerCase().startsWith('mk') ? 'mk' : 'en');
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const site = () => (lang() === 'mk' ? 'https://andhitektura.com/mk/' : 'https://andhitektura.com/');
  const team = () => (lang() === 'mk' ? 'https://andhitektura.com/mk/team/' : 'https://andhitektura.com/team/');

  const MARK = `<svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" style="fill-rule:evenodd;clip-rule:evenodd;stroke-linecap:round;stroke-linejoin:round;stroke-miterlimit:1.5" viewBox="31914.6 21319.23 2455.47 767.47"><g xmlns="http://www.w3.org/2000/svg"><path d="M0 11.3a2.84 2.84 0 1 0 5.67 0 2.84 2.84 0 0 0-5.67 0M-16.3-8.54H4.62l.43.01q.22.02.39.18c.26.24.23.51.23.81v6.53c0 .11-.01.32.02.43.07.3.32.52.63.54h3.91l.44.01c.3.01.56.22.64.51q.04.22.03.43v17.86l-.01.43a.6.6 0 0 1-.19.39c-.25.26-.52.22-.81.22h-26.59a1 1 0 0 1-.41-.11.7.7 0 0 1-.29-.34q-.06-.2-.05-.41V-7.64q-.02-.21.04-.42a.7.7 0 0 1 .67-.48" style="fill:#e1e1e1;fill-rule:nonzero" transform="translate(34063.08 21550.4)scale(27.0691)"/><path d="M0-28.36h15.47q.13-.01.28.02.31.07.46.35c.1.18.09.37.09.56v12.26c0 .19-.02.37.06.56q.13.3.44.39.13.04.28.03h4.08q.15 0 .28-.02.31-.1.46-.38c.09-.18.07-.37.07-.56v-12.26c0-.19-.02-.37.07-.56a.7.7 0 0 1 .45-.37l.28-.02h4.09q.13 0 .28.03.3.1.44.39c.08.19.06.37.06.56V-.82q0 .14-.03.28a.7.7 0 0 1-.37.45c-.19.09-.37.07-.56.07H11.5c-.21 0-.36.02-.55-.11a.7.7 0 0 1-.31-.49l-.01-.58v-3.5c0-.19.02-.38-.06-.57a.8.8 0 0 0-.44-.39l-.28-.03H5.76q-.13 0-.27.03a.7.7 0 0 0-.46.37c-.09.19-.07.37-.07.56v4.08a.7.7 0 0 1-.3.5c-.18.14-.33.13-.55.13H.03a.7.7 0 0 1-.74-.73V-27.6a.7.7 0 0 1 .19-.53.7.7 0 0 1 .52-.23" style="fill:#e1e1e1;fill-rule:nonzero" transform="translate(32777.85 22087)scale(27.0691)"/><path d="M0-11.35a2.83 2.83 0 1 0 5.68 0 2.83 2.83 0 0 0-5.68 0m-4.96-8.5h26.88q.13 0 .25.02.27.09.41.33c.11.18.1.31.1.5V7.62c0 .19.01.32-.09.5a.7.7 0 0 1-.41.34c-.14.04-.36.03-.5.03h-3.92q-.12 0-.24-.03a.7.7 0 0 1-.42-.33c-.1-.17-.09-.3-.09-.49v-9.4c0-.09 0-.42-.02-.51a.7.7 0 0 0-.28-.44l-.24-.11q-.12-.04-.24-.03h-4.18a.7.7 0 0 0-.71.64v9.92l-.02.25q-.04.12-.11.24a1 1 0 0 1-.44.28c-.1.02-.42.01-.52.01H-4.88q-.13 0-.25-.02a.7.7 0 0 1-.53-.55l-.01-.51v-26.62a.7.7 0 0 1 .71-.64" style="fill:#e1e1e1;fill-rule:nonzero" transform="translate(32068.08 21856.69)scale(27.0691)"/></g></svg>`;
  const ANDI = `<svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" style="fill-rule:evenodd;clip-rule:evenodd;stroke-linecap:round;stroke-linejoin:round;stroke-miterlimit:1.5" viewBox="31122.03 18543.31 3129.94 3188.98"><g><g class="a-dot a-d0"><circle cx="4086.61" cy="543.31" r="70.87" style="fill:#f0c84b" transform="translate(28188.98 20216.54)scale(.83333)"/></g><g class="a-dot a-d1"><circle cx="4086.61" cy="543.31" r="70.87" style="fill:#64aaaa" transform="translate(24488.19 19291.34)scale(1.66667)"/></g><g class="a-dot a-d2"><circle cx="4086.61" cy="543.31" r="70.87" style="fill:#46a064" transform="matrix(2.5 0 0 2.5 21082.68 18188.98)"/></g><g class="a-dot a-d3"><circle cx="4086.61" cy="543.31" r="70.87" style="fill:#e14b4b" transform="translate(18031.5 16968.5)scale(3.33333)"/></g><path d="M4251.97 271.65a35.45 35.45 0 0 0-35.43-35.43h-637.8a35.45 35.45 0 0 0-35.43 35.43v637.8a35.45 35.45 0 0 0 35.43 35.43h637.8a35.45 35.45 0 0 0 35.43-35.43z" style="fill:#e1e1e1" transform="matrix(2.50016 0 0 2.5 23030.91 18897.64)"/><g class="a-eyes"><g class="a-eye"><circle cx="4086.61" cy="543.31" r="70.87" style="fill:#232323" transform="matrix(3.1252 0 0 3.125 20314.2 18336.62)"/></g><g class="a-eye"><circle cx="4086.61" cy="543.31" r="70.87" style="fill:#232323" transform="matrix(2.08347 0 0 2.08333 23877.42 18976.38)"/></g></g><g class="a-m a-m1"><path d="M4062.99 759.56c0-28.09-42.34-50.9-94.49-50.9s-94.48 22.81-94.48 50.9v134.42c0 28.09 42.33 50.9 94.48 50.9s94.49-22.81 94.49-50.9z" style="fill:#232323" transform="matrix(.93756 0 0 1.74038 28907.28 19261.06)"/></g><path d="M4062.99 767.58c0-32.52-21.17-58.92-47.24-58.92h-94.49c-26.07 0-47.24 26.4-47.24 58.92v118.38c0 32.52 21.17 58.92 47.24 58.92h94.49c26.07 0 47.24-26.4 47.24-58.92z" style="fill:#232323" transform="matrix(.62504 0 0 .50117 30767.64 20255.08)"/><path d="M4062.99 767.58c0-32.52-21.17-58.92-47.24-58.92h-94.49c-26.07 0-47.24 26.4-47.24 58.92v118.38c0 32.52 21.17 58.92 47.24 58.92h94.49c26.07 0 47.24-26.4 47.24-58.92z" style="fill:#232323" transform="matrix(.62504 0 0 .50117 29822.7 20255.08)"/><g class="a-m a-m2"><path d="M4062.99 780.57c0-39.69-42.34-71.91-94.49-71.91s-94.48 32.22-94.48 71.91v92.4c0 39.69 42.33 71.91 94.48 71.91s94.49-32.22 94.49-71.91z" style="fill:#232323" transform="matrix(.95132 0 0 1.25 29205.72 19724.41)"/></g></g></svg>`;
  // where the chat lives: '' on the hub itself; data-hub overrides it (local testing)
  const HUB = me?.dataset.hub ?? (location.hostname === 'hub.andhitektura.com' ? '' : 'https://hub.andhitektura.com');
  const ICON = {
    grid: '<svg viewBox="0 0 16 16" aria-hidden="true" fill="currentColor"><rect x="1" y="1" width="4" height="4" rx=".6"/><rect x="6" y="1" width="4" height="4" rx=".6"/><rect x="11" y="1" width="4" height="4" rx=".6"/><rect x="1" y="6" width="4" height="4" rx=".6"/><rect x="6" y="6" width="4" height="4" rx=".6"/><rect x="11" y="6" width="4" height="4" rx=".6"/><rect x="1" y="11" width="4" height="4" rx=".6"/><rect x="6" y="11" width="4" height="4" rx=".6"/><circle cx="13" cy="13" r="2.1" fill="#e14b4b"/></svg>',
    globe: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.6 2.6 3.9 5.6 3.9 9s-1.3 6.4-3.9 9M12 3C9.4 5.6 8.1 8.6 8.1 12s1.3 6.4 3.9 9"/></svg>',
    person: '<svg viewBox="0 0 10 10" aria-hidden="true" fill="currentColor"><circle cx="5" cy="2.6" r="2.3"/><path d="M0.6 10C0.9 7 2.7 5.6 5 5.6S9.1 7 9.4 10Z"/></svg>',
    chev: '<svg viewBox="0 0 10 10" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M2.5 4l2.5 2.5L7.5 4"/></svg>',
    star: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/></svg>',
    pop: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 4h6v6M20 4l-8 8M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg>',
    back: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>',
    clip: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20.5 11.5l-8.2 8.2a5 5 0 0 1-7.1-7.1l8.6-8.6a3.4 3.4 0 0 1 4.8 4.8l-8.6 8.6a1.7 1.7 0 0 1-2.4-2.4l7.9-7.9"/></svg>',
    mark: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M6 3.5h12v17l-6-4.2-6 4.2z"/></svg>',
    task: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="3.5" width="17" height="17" rx="3"/><path d="M8 12.5l3 3 5.5-6"/></svg>',
    edit: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4"/></svg>',
    chat: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M4 5.5h16v11H10l-4.5 3.5v-3.5H4z"/></svg>',
    x: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    link: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1.2 1.2"/><path d="M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1.2-1.2"/></svg>',
    pin: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 3.5h6l-1 5.5 3.5 3.5v1.5h-11V12.5L10 9z"/><path d="M12 14v6.5"/></svg>',
    tree: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3.5" width="7" height="5" rx="1"/><rect x="14" y="10" width="7" height="5" rx="1"/><rect x="14" y="17" width="7" height="4.5" rx="1"/><path d="M6.5 8.5v11h7.5M6.5 12.5h7.5"/></svg>',
    tool: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="7.5"/><circle cx="12" cy="12" r="2.5" fill="currentColor" stroke="none"/></svg>',
    send: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="M3.4 20.4l17.5-7.5a1 1 0 0 0 0-1.8L3.4 3.6a.9.9 0 0 0-1.3 1l1.8 6.4 9 1-9 1-1.8 6.4a.9.9 0 0 0 1.3 1z"/></svg>',
  };

  const css = `
/* iOS sends a tap on plain page content to the page only when it looks clickable: with this, a tap outside a menu reaches
   the document's click handlers, so the menus (and the app's own) close. Touch screens only; no cursor shows there. */
@media (hover:none){html,body{cursor:pointer}}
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
.sb-av.sb-bot{background:#f0c84b;color:#232323}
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
.sb-site{margin-top:6px;position:relative}
.sb-site::before{content:'';position:absolute;left:8px;right:8px;top:-4px;border-top:1.5px solid #333}
.sb-site .sb-mark svg{width:18px;height:18px}
.sb-site .sb-t{color:#e1e1e1}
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
.sb-andi-btn svg{width:100%;height:100%;display:block;overflow:visible}
.sb-andi-btn:hover{transform:translateY(-2px) rotate(-3deg)}
/* ANDi is a character: he blinks; while he works on an answer the speech-bubble dots light up in turn and he looks at
   them; when the answer lands his mouth moves for a moment. Still for anyone who asks for less motion. */
.sb-andi-btn svg g{transform-box:fill-box;transform-origin:center}
.sb-andi-btn .a-eye{animation:sb-blink 6s infinite}
.sb-andi-btn .a-eyes{transition:transform .4s ease}
.sb-andi-btn.sb-think .a-eyes{transform:translate(-70px,-60px)}
.sb-andi-btn.sb-think .a-dot{animation:sb-dot 1.3s ease-in-out infinite}
.sb-andi-btn.sb-think .a-d1{animation-delay:.18s}.sb-andi-btn.sb-think .a-d2{animation-delay:.36s}.sb-andi-btn.sb-think .a-d3{animation-delay:.54s}
.sb-andi-btn.sb-talk .a-m{animation:sb-talk .22s ease-in-out infinite alternate}
.sb-andi-btn.sb-talk .a-m2{animation-delay:.11s}
.sb-andi-btn.sb-talk .a-dot{animation:sb-pop .45s ease-out 1 both}
.sb-andi-btn.sb-talk .a-d1{animation-delay:.08s}.sb-andi-btn.sb-talk .a-d2{animation-delay:.16s}.sb-andi-btn.sb-talk .a-d3{animation-delay:.24s}
.sb-andi-btn.sb-unread .a-d3{opacity:0}
.sb-andi-n.sb-pop{animation:sb-pop .45s ease-out}
@keyframes sb-pop{0%,100%{transform:scale(1)}45%{transform:scale(1.45)}}
@keyframes sb-blink{0%,93%,100%{transform:scaleY(1)}95.5%{transform:scaleY(.12)}}
@keyframes sb-dot{0%,70%,100%{opacity:.35;transform:scale(.8)}30%{opacity:1;transform:scale(1.15)}}
@keyframes sb-talk{from{transform:scaleY(1)}to{transform:scaleY(.4)}}
@media (prefers-reduced-motion:reduce){.sb-andi-btn svg g{animation:none!important;transition:none!important}.sb-andi-btn.sb-think .a-dot{opacity:.5}.sb-andi-n.sb-pop{animation:none}}
.sb-andi-btn:focus-visible{outline:2px solid #f0c84b;outline-offset:3px}
.sb-bub{position:relative;margin-bottom:34px;width:230px;max-width:calc(100vw - 92px);transition:width .25s cubic-bezier(.22,1,.36,1)}
.sb-andi.sb-on .sb-bub{width:360px}
.sb-bub-box{display:flex;align-items:center;gap:6px;background:#e1e1e1;color:#232323;border-radius:12px 12px 2px 12px;padding:8px 12px;box-shadow:0 6px 22px rgb(0 0 0 / .35)}
:is(.sb-andi,.sb-dock) .sb-bub-in{all:unset;flex:1;min-width:0;width:auto;padding:0!important;border:0!important;background:none!important;box-shadow:none!important;font-size:14px;line-height:1.3;color:#232323!important}
:is(.sb-andi,.sb-dock) .sb-bub-in::placeholder{color:#555;opacity:1}
:is(.sb-andi,.sb-dock) .sb-bub-in.sb-noph::placeholder{color:transparent}
@media (min-width:641px){.sb-andi.sb-on .sb-bub{width:calc(var(--sb-side-w) - 68px)}.sb-andi .sb-bub-box{padding:13px 14px;border-radius:14px 14px 2px 14px}.sb-andi .sb-bub-in{font-size:15px}html .sb-side{bottom:calc(max(12px,env(safe-area-inset-bottom)) + 92px);height:calc(100vh - 192px);height:calc(100dvh - 192px)}}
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
.sb-andi-btn{position:relative}
.sb-andi-n{position:absolute;top:calc(7.4% - 10px);left:calc(17% - 10px);min-width:20px;height:20px;padding:0 5px;box-sizing:border-box;border-radius:999px;background:#e14b4b;color:#fff;font-size:11px;font-weight:700;line-height:20px;text-align:center;pointer-events:none}
.sb-andi-n[hidden]{display:none}
.sb-stack{position:absolute;right:0;bottom:calc(100% + 10px);display:none;flex-direction:column;align-items:flex-end;gap:8px;pointer-events:auto}
.sb-andi.sb-on .sb-stack{display:flex}
.sb-andi.sb-sugon .sb-panel,.sb-andi.sb-sugon .sb-utils{display:none}
.sb-panel{box-sizing:border-box;width:360px;max-width:calc(100vw - 24px);height:min(520px,calc(100vh - 220px));display:flex;flex-direction:column;background:#1c1c1c;color:#e1e1e1;border:2px solid #555;border-radius:14px;box-shadow:0 12px 36px rgb(0 0 0 / .5);font-size:14px;line-height:1.35;overflow:hidden;text-align:left}
.sb-ph{display:flex;align-items:center;gap:6px;padding:8px 8px 8px 12px;border-bottom:1.5px solid #333;flex:none}
.sb-ph b{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:15px}
.sb-ph .sb-ph-k{color:#8c8c8c;font-size:12px;font-weight:400;margin-left:6px}
.sb-ib{all:unset;box-sizing:border-box;flex:none;display:inline-grid;place-items:center;width:30px;height:30px;border-radius:8px;color:#a0a0a0;cursor:pointer}
.sb-ib:hover{background:#2c2c2c;color:#e1e1e1}
.sb-ib:focus-visible{outline:2px solid #f0c84b;outline-offset:1px}
.sb-ib svg{width:17px;height:17px}
.sb-ib.sb-faved{color:#f0c84b}
.sb-ib.sb-faved svg{fill:currentColor}
.sb-pl{flex:1;overflow:auto;padding:6px}
.sb-sec{margin:6px 6px 4px;font-size:11px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:#7d7d7d}
.sb-row{display:grid;grid-template-columns:28px minmax(0,1fr) auto;align-items:center;gap:8px;padding:6px;border-radius:8px;cursor:pointer}
.sb-row:hover,.sb-row:focus-visible{background:#2c2c2c;outline:none}
.sb-row .sb-av{width:28px;height:28px;font-size:11px}
.sb-row .sb-hash{display:grid;place-items:center;width:28px;height:28px;border-radius:8px;border:1.5px solid #555;color:#f0c84b;font-weight:700}
.sb-row .sb-hash.sb-ctx{color:#64aaaa}
.sb-rt{display:block;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.sb-rs{display:block;color:#8c8c8c;font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.sb-row.sb-unr .sb-rs{color:#e1e1e1}
.sb-re{display:flex;align-items:center;gap:2px}
.sb-re .sb-ib{width:26px;height:26px;opacity:.55}
.sb-row:hover .sb-re .sb-ib,.sb-re .sb-ib.sb-faved{opacity:1}
.sb-cnt{min-width:18px;height:18px;padding:0 5px;box-sizing:border-box;border-radius:999px;background:#e14b4b;color:#fff;font-size:11px;font-weight:700;line-height:18px;text-align:center}
.sb-pnote{margin:10px 8px;color:#afafaf;font-size:13px}
.sb-pnote a,.sb-more{color:#f0c84b}
.sb-more{display:block;margin:6px;font-size:13px;text-decoration:none}
.sb-msgs{flex:1;overflow:auto;padding:10px 12px;display:flex;flex-direction:column;gap:6px}
.sb-msgs::before{content:'';margin-top:auto}
.sb-m{max-width:85%;align-self:flex-start}
.sb-m.sb-mine{align-self:flex-end}
.sb-mw{font-size:11px;color:#8c8c8c;margin:4px 2px 2px}
.sb-mine .sb-mw{text-align:right}
.sb-mb{background:#2c2c2c;border-radius:12px 12px 12px 3px;padding:7px 10px;white-space:pre-wrap;overflow-wrap:anywhere}
.sb-mine .sb-mb{background:#e1e1e1;color:#232323;border-radius:12px 12px 3px 12px}
.sb-mb a{color:inherit;text-decoration:underline}
.sb-mb.sb-busy{color:#afafaf;font-style:italic}.sb-mb.sb-busy::after{content:'';display:inline-block;width:1.2em;text-align:left;animation:sb-dots 1.2s steps(4,end) infinite}
@keyframes sb-dots{0%{content:''}25%{content:'.'}50%{content:'..'}75%{content:'...'}}
.sb-mb.sb-del{font-style:italic;color:#8c8c8c;background:none;border:1px dashed #555}
.sb-th{all:unset;box-sizing:border-box;display:block;width:100%;padding:9px 11px 8px 12px;border:1.5px solid #383838;border-left:4px solid #f0c84b;border-radius:10px;background:#262626;cursor:pointer}
.sb-th:hover,.sb-th:focus-visible{border-color:#555;border-left-color:#f0c84b;background:#2c2c2c}
.sb-th.sb-root{cursor:default;margin-bottom:4px}
.sb-th.sb-root .sb-thb{white-space:pre-wrap;overflow-wrap:anywhere;margin-top:5px;font-size:14px;color:#e1e1e1}
.sb-th.sb-root .sb-thb a{color:inherit;text-decoration:underline}
.sb-th b{display:block;font-size:15px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.sb-th span{display:block;font-size:12px;color:#afafaf;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.sb-th em{display:inline-block;margin-top:6px;padding:2px 9px;border-radius:999px;background:#3a3420;font-style:normal;color:#f0c84b;font-weight:700;font-size:12px}
.sb-mt{font-weight:700;margin-bottom:2px}
.sb-acts{font-size:11px;color:#7d7d7d;margin:2px 4px 0}
.sb-mine .sb-acts{text-align:right}
.sb-rule{font-size:11px;color:#7d7d7d;margin:6px 2px 0;text-transform:uppercase;letter-spacing:.08em}
.sb-at{font-weight:700;color:#f0c84b;text-decoration:none!important}
.sb-mine .sb-mb .sb-at{color:#8a6a00}
:is(.sb-andi,.sb-side) .sb-ttl{all:unset;box-sizing:border-box;display:block;margin:0 8px;padding:7px 10px!important;border-radius:10px;background:#2c2c2c!important;color:#e1e1e1!important;font-size:14px;font-weight:700;flex:none}
:is(.sb-andi,.sb-side) .sb-ttl:focus{box-shadow:0 0 0 2px #f0c84b!important}
:is(.sb-andi,.sb-side) .sb-ttl.sb-need{box-shadow:0 0 0 2px #e14b4b!important}
.sb-tw{position:relative;flex:1;min-width:0;display:flex}
.sb-rot{position:absolute;left:0;right:0;top:50%;translate:0 -50%;display:flex;gap:.3em;white-space:nowrap;overflow:hidden;pointer-events:none;font-size:14px;line-height:1.35;color:#555}
.sb-cmp .sb-rot{left:10px;right:10px;color:#7d7d7d}
.sb-rot[hidden]{display:none}
.sb-rot-w{position:relative;flex:1;min-width:0;height:1.35em;overflow:hidden}
.sb-rot-c{position:absolute;left:0;top:0;white-space:nowrap;transition:transform .45s cubic-bezier(.22,1,.36,1),opacity .45s}
.sb-rot-c b{color:#232323;font-weight:700}
.sb-cmp .sb-rot-c b{color:#f0c84b}
.sb-rot-c.sb-out{transform:translateY(-110%);opacity:0}
.sb-rot-c.sb-in{transform:translateY(110%);opacity:0;transition:none}
@media (prefers-reduced-motion:reduce){.sb-rot-c{transition:none}}
.sb-cmp{display:flex;align-items:flex-end;gap:6px;padding:8px;border-top:1.5px solid #333;flex:none}
:is(.sb-andi,.sb-side) .sb-cmp textarea{all:unset;box-sizing:border-box;flex:1;min-width:0;max-height:140px;padding:8px 10px!important;border-radius:10px;background:#2c2c2c!important;color:#e1e1e1!important;font-size:14px;line-height:1.35;white-space:pre-wrap;overflow-wrap:anywhere;overflow:auto;border:0!important;box-shadow:none!important}
.sb-cmp .sb-ib{width:36px;height:36px;background:#f0c84b;color:#232323}
.sb-cmp .sb-ib:hover{background:#ffd95e;color:#232323}
.sb-mb p{margin:0}.sb-mb p+p,.sb-mb ul,.sb-mb ol,.sb-mb pre,.sb-mb blockquote{margin:6px 0 0}.sb-mb ul,.sb-mb ol{padding-left:18px}
.sb-mb code{font-family:ui-monospace,Menlo,Consolas,monospace;font-size:12.5px;background:rgb(127 127 127 / .22);padding:1px 4px;border-radius:4px}
.sb-mb pre{white-space:pre-wrap;background:rgb(127 127 127 / .18);padding:6px 8px;border-radius:6px}.sb-mb pre code{background:none;padding:0}
.sb-mb blockquote{border-left:3px solid currentColor;opacity:.85;padding-left:8px}
.sb-m{position:relative}
.sb-macts{position:absolute;top:-10px;right:4px;display:none;gap:2px;background:#1c1c1c;border:1.5px solid #555;border-radius:8px;padding:1px}
.sb-mine .sb-macts{right:auto;left:4px}
.sb-m:hover .sb-macts,.sb-m:focus-within .sb-macts,.sb-root:hover .sb-macts,.sb-root:focus-within .sb-macts{display:flex}
.sb-th.sb-root{position:relative}
.sb-th.sb-ann{background:#2e2919;border-color:#5e4f22;border-left-color:#f0c84b}
.sb-ann-tag{display:inline-block;margin-bottom:3px;padding:1px 7px;border-radius:999px;background:#f0c84b;color:#232323;font-size:10px;font-weight:700;letter-spacing:.06em;text-transform:uppercase}
.sb-plink{display:inline-flex;align-items:center;gap:5px;padding:1px 8px;border-radius:999px;background:#64aaaa;color:#1c1c1c!important;font-weight:700;font-size:.92em;text-decoration:none!important;white-space:nowrap;vertical-align:baseline}
.sb-plink span{font-weight:400}
.sb-ed{all:unset;cursor:pointer;font-size:11px;color:#8c8c8c;text-decoration:underline dotted;margin-left:4px;white-space:nowrap}
.sb-mine .sb-mb .sb-ed{color:#666}
.sb-ed:hover{color:#f0c84b}
.sb-pend.sb-editing{color:#f0c84b;font-weight:700;padding-bottom:4px}.sb-pend.sb-editing span{flex:1}
.sb-ver{background:#262626;border-left:4px solid #555;border-radius:10px;padding:7px 10px;white-space:pre-wrap;overflow-wrap:anywhere}
.sb-ver.sb-cur{border-left-color:#f0c84b}
.sb-ver small{display:block;font-size:11px;color:#8c8c8c;margin-bottom:3px}
.sb-ver b{display:block}
.sb-macts .sb-ib{width:24px;height:24px}.sb-macts .sb-ib svg{width:14px;height:14px}
.sb-item{display:grid;grid-template-columns:auto minmax(0,1fr);gap:0 8px;align-items:center;margin-top:6px;padding:7px 9px;border:1.5px solid #555;border-radius:10px;background:#232323;color:#e1e1e1!important;text-decoration:none!important;white-space:normal}
.sb-item:hover{border-color:#f0c84b}
.sb-item-k{grid-row:span 2;font-size:10px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#232323;background:var(--sb-accent,#e1e1e1);border-radius:5px;padding:2px 5px;align-self:start;margin-top:2px}
.sb-item b{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.sb-item span:last-child{font-size:12px;color:#8c8c8c;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.sb-chg{margin-top:6px;padding:8px 10px;border:1.5px solid #f0c84b;border-radius:10px;background:#232323;color:#e1e1e1;white-space:normal}
.sb-chg-h{display:flex;gap:8px;align-items:center;margin-bottom:4px}.sb-chg-h .sb-item-k{grid-row:auto;margin:0}
.sb-chg ul{margin:0;padding:0;list-style:none;display:grid;gap:5px;font-size:13px}.sb-chg li small{color:#8c8c8c}.sb-chg li span{display:block;color:#afafaf;font-size:12px}
.sb-chg-b{all:unset;box-sizing:border-box;margin-top:8px;padding:5px 14px;border-radius:999px;background:#f0c84b;color:#232323;font-weight:700;font-size:13px;cursor:pointer}.sb-chg-b[disabled]{opacity:.6;cursor:default}
.sb-chg-ok{margin:8px 0 0;color:#46a064;font-weight:700;font-size:13px}.sb-chg-err{margin:4px 0 0;color:#f08a8a;font-size:12px}
.sb-item img{grid-column:1/-1;max-width:100%;max-height:180px;border-radius:6px;margin-top:6px}
.sb-pend{display:flex;align-items:center;gap:6px;margin:0 8px;padding:6px 8px 0;font-size:12px;color:#afafaf}
.sb-pend .sb-item{flex:1;margin:0}
.sb-cmp .sb-ib.sb-att{background:none;color:#a0a0a0;width:32px}
.sb-cmp .sb-ib.sb-att:hover{background:#2c2c2c;color:#e1e1e1}
.sb-pick{flex:1;display:flex;flex-direction:column;min-height:0}
:is(.sb-andi,.sb-side) .sb-pick input{all:unset;box-sizing:border-box;margin:8px;padding:8px 10px!important;border-radius:10px;background:#2c2c2c!important;color:#e1e1e1!important;font-size:14px;border:0!important}
.sb-pick .sb-pl{padding-top:0}
.sb-prow{display:grid;grid-template-columns:auto minmax(0,1fr);gap:0 8px;align-items:center;padding:7px 8px;border-radius:8px;cursor:pointer}
.sb-prow:hover,.sb-prow:focus-visible{background:#2c2c2c;outline:none}
.sb-prow .sb-item-k{grid-row:span 2}
.sb-prow b{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.sb-prow span:last-child{font-size:12px;color:#8c8c8c;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.sb-toast{position:absolute;left:50%;bottom:64px;translate:-50% 0;background:#e1e1e1;color:#232323;padding:5px 10px;border-radius:999px;font-size:12px;font-weight:700;max-width:90%;text-align:center;cursor:pointer}
.sb-panel{position:relative}
.sb-bm{display:flex;align-items:center;gap:4px}.sb-bm .sb-item{flex:1;margin:4px 0}
.sb-bmh{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:2px 0 6px;color:#a0a0a0;font-size:12px}
.sb-bmh button{all:unset;cursor:pointer;padding:4px 10px;border:1.5px solid #555;border-radius:999px;color:#e1e1e1;font-size:12px}
.sb-bmh button:hover,.sb-bmh button:focus-visible{border-color:#a77ed6}
.sb-sug .sb-res{display:block;min-width:0}.sb-sug .sb-res b{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.sb-sug .sb-res span{display:block;font-size:12px;color:#8c8c8c;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.sb-utils{display:flex;flex-wrap:wrap;justify-content:flex-end;gap:6px}
.sb-util.sb-cur{border-color:var(--sb-accent,#e1e1e1);background:#2c2c2c}
.sb-panel.sb-uv{background:var(--bg,#1c1c1c);color:var(--ink,#e1e1e1);border-color:var(--sb-accent,#555)}
.sb-uv .sb-ph{border-bottom-color:var(--line,#333)}
.sb-uv .sb-ib{color:var(--mute,#a0a0a0)}
.sb-uv .sb-ib:hover{background:var(--line,#2c2c2c);color:var(--ink,#e1e1e1)}
.sb-udot{flex:none;width:9px;height:9px;border-radius:50%;background:var(--sb-accent,#e1e1e1)}
.sb-uv .sb-ph b{font-size:12px;letter-spacing:.14em;text-transform:uppercase}
.sb-ubody{flex:1;min-height:0;display:flex;flex-direction:column}
.sb-ubody>*{flex:1;min-height:0;overflow:auto;opacity:1!important;visibility:visible!important}
.sb-dlg{width:min(210mm,calc(100vw - 10mm));max-width:none;height:calc(100dvh - 8mm);max-height:none;margin:auto auto 0;padding:0;border:0;background:none;overflow:visible}
.sb-dlg::backdrop{background:rgb(18 18 18 / .78)}
.sb-dlg[open] .sb-dlg-card{animation:sb-rise .45s cubic-bezier(.22,1,.36,1)}
@keyframes sb-rise{from{opacity:0;transform:translateY(18px)}}
.sb-dlg-card{height:100%;border-radius:14px 14px 0 0;overflow:hidden;background:#232323;box-shadow:0 0 0 3px #232323,0 0 0 5px #8a8a8a}
.sb-dlg iframe{display:block;width:100%;height:100%;border:0;background:#232323}
html.sb-dlg-on{overflow:hidden}
html.sb-dlg-on .sb-andi,html.sb-no-andi .sb-andi,html.sb-modal .sb-andi{display:none}
@media (max-width:640px){.sb-dlg{width:100vw;height:100dvh;margin:0;max-height:none}.sb-dlg-card{border-radius:0;box-shadow:none}}
.sb-utils[hidden]{display:none}
.sb-util{all:unset;box-sizing:border-box;display:inline-flex;align-items:center;gap:6px;padding:6px 12px 6px 10px;border-radius:999px;background:#1c1c1c;border:2px solid #555;color:#e1e1e1;font-size:13px;font-weight:700;cursor:pointer;box-shadow:0 6px 18px rgb(0 0 0 / .35)}
.sb-util::before{content:'';width:9px;height:9px;border-radius:50%;background:var(--sb-accent,#e1e1e1)}
.sb-util:hover{border-color:var(--sb-accent,#e1e1e1)}
.sb-util:focus-visible{outline:2px solid #f0c84b;outline-offset:2px}
@media (max-width:640px){.sb-andi:not(.sb-on) .sb-bub{display:none}.sb-andi-btn{width:46px;height:47px}.sb-bub{margin-bottom:28px}.sb-panel{width:calc(100vw - 24px);height:min(480px,calc(100vh - 200px))}}
@media print{.sb-andi,.sb-side,.sb-tbar,.sb-keys{display:none}}
html.sb-kb .sb-side{top:calc(var(--sb-vvt,0px) + 8px);bottom:auto;height:calc(var(--sb-vvh,100dvh) - 16px)}
html.sb-kb .sb-andi{bottom:calc(var(--sb-kbb,0px) + 8px)}
html.sb-kb.sb-side-on .sb-andi{display:none}
html.sb-kb .sb-dlg{inset:var(--sb-vvt,0px) 0 auto;height:var(--sb-vvh,100dvh);margin:0 auto}
.sb-bub.sb-tmode .sb-bub-box,.sb-bub.sb-tmode .sb-sug{display:none}
.sb-tf{box-sizing:border-box;display:grid;grid-template-columns:1fr 1fr;gap:8px 10px;max-height:calc(100vh - 140px);overflow:auto;padding:12px 14px;background:#e1e1e1;color:#232323;border-radius:14px 14px 2px 14px;box-shadow:0 6px 22px rgb(0 0 0 / .35);font-size:13px;line-height:1.3;text-align:left}
.sb-tf[hidden]{display:none}
.sb-tf-h{grid-column:1/-1;display:flex;align-items:center;gap:8px;font-weight:700;font-size:15px}
.sb-tf-h::before{content:'';width:10px;height:10px;border-radius:3px;background:#f0c84b;flex:none}
.sb-tf label{display:grid;gap:3px;min-width:0;color:#555;font-size:12px}
.sb-tf .sb-tf-w{grid-column:1/-1}
.sb-tf :is(input,select,textarea){all:revert;box-sizing:border-box;width:100%;min-width:0;margin:0;padding:6px 8px;border:1.5px solid #aaa;border-radius:8px;background:#fff;color:#232323;font:inherit;font-size:13px}
.sb-tf textarea{resize:vertical;min-height:58px;max-height:200px}
.sb-tf input.sb-tf-title{font-size:15px;font-weight:700}
.sb-tf :is(input,select,textarea):focus{outline:2px solid #f0c84b;outline-offset:0;border-color:#232323}
.sb-tf .sb-need{border-color:#e14b4b}
.sb-tf-ppl{grid-column:1/-1;display:grid;gap:3px;color:#555;font-size:12px}
.sb-tf-ppl[hidden]{display:none}
.sb-tf-ppl div{display:flex;flex-wrap:wrap;gap:4px 12px}
.sb-tf .sb-tf-ppl label{display:inline-flex;align-items:center;gap:5px;color:#232323;font-size:13px}
.sb-tf .sb-tf-ppl input{width:auto;padding:0}
.sb-tf-msg{grid-column:1/-1;margin:0;color:#b02a2a;font-size:12px}
.sb-tf-msg:empty{display:none}
.sb-tf-b{grid-column:1/-1;display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-top:2px}
.sb-tf-b button{all:unset;box-sizing:border-box;padding:7px 14px;border-radius:999px;border:1.5px solid #232323;font-size:13px;font-weight:700;cursor:pointer}
.sb-tf-b button:focus-visible{outline:2px solid #f0c84b;outline-offset:2px}
.sb-tf-b [data-tf="create"]{background:#232323;color:#e1e1e1;margin-left:auto}
.sb-tf-b [data-tf="create"][disabled]{opacity:.5;cursor:default}
.sb-tf-b [data-tf="full"]{border-color:transparent;text-decoration:underline;padding-left:2px;padding-right:2px;font-weight:400}

.sb-keys{position:fixed;z-index:1001;right:max(16px,env(safe-area-inset-right));bottom:calc(max(12px,env(safe-area-inset-bottom)) + 80px);box-sizing:border-box;width:320px;max-width:calc(100vw - 24px);max-height:calc(100vh - 120px);overflow:auto;padding:12px 14px;background:#1c1c1c;color:#e1e1e1;border:2px solid #555;border-radius:14px;box-shadow:0 12px 36px rgb(0 0 0 / .5);font-family:inherit;font-size:14px;line-height:1.35;text-align:left}
.sb-keys[hidden]{display:none}
.sb-keys b{display:block;font-size:15px;margin-bottom:2px}
.sb-keys p{margin:0 0 8px;color:#8c8c8c;font-size:12px}
.sb-keys dl{display:grid;grid-template-columns:auto 1fr;gap:6px 12px;margin:0;align-items:center}
.sb-keys dt{justify-self:start;white-space:pre}
.sb-keys kbd{display:inline-block;min-width:12px;padding:2px 7px;border:1.5px solid #555;border-bottom-width:3px;border-radius:6px;background:#2c2c2c;color:#e1e1e1;font:inherit;font-size:12px;font-weight:700;text-align:center}
.sb-keys dd{margin:0;color:#afafaf}
.sb-tbar{display:none!important}
.sb-tbar .sb-icon{position:relative}
.sb-tbar .sb-icon:hover{color:var(--sb-accent,#e1e1e1)}
.sb-tbar .sb-icon[aria-pressed="true"]{color:var(--sb-accent,#e1e1e1);background:#2c2c2c}
.sb-tbar .sb-icon[aria-pressed="true"]::after{content:'';position:absolute;left:9px;right:9px;bottom:1px;height:2px;border-radius:2px;background:var(--sb-accent,#e1e1e1)}
:root{--sb-side-w:460px}
.sb-side{position:fixed;z-index:34;right:max(16px,env(safe-area-inset-right));bottom:calc(max(12px,env(safe-area-inset-bottom)) + 80px);box-sizing:border-box;width:var(--sb-side-w);max-width:calc(100vw - 24px);height:calc(100vh - 180px);height:calc(100dvh - 180px);display:flex;flex-direction:column;overflow:hidden;background:#1c1c1c;color:var(--ink,#e1e1e1);border:2px solid var(--sb-accent,#555);border-radius:14px;box-shadow:0 12px 36px rgb(0 0 0 / .5);font-family:inherit;font-size:14px;line-height:1.4;text-align:left}
.sb-side[hidden]{display:none}
.sb-sh{display:flex;align-items:center;gap:2px;padding:6px 6px 0 8px;border-bottom:1.5px solid var(--line,#333);flex:none}
.sb-stabs{display:flex;flex:1;min-width:0;overflow-x:auto;scrollbar-width:none}
.sb-stab{all:unset;box-sizing:border-box;display:inline-flex;align-items:center;gap:6px;padding:9px 10px 8px;margin-bottom:-1.5px;border-bottom:2px solid transparent;color:var(--mute,#a0a0a0);font-size:12px;letter-spacing:.12em;text-transform:uppercase;white-space:nowrap;cursor:pointer}
.sb-stab-i{display:inline-grid;place-items:center;flex:none;color:var(--sb-accent,#e1e1e1)}.sb-stab-i svg{width:15px;height:15px;display:block}
.sb-stab:hover{color:var(--ink,#e1e1e1)}
.sb-stab[aria-selected="true"]{color:var(--ink,#e1e1e1);border-bottom-color:var(--sb-accent,#e1e1e1)}
.sb-stab:focus-visible{outline:2px solid #f0c84b;outline-offset:-2px}
.sb-side .sb-stabs{flex-wrap:wrap;overflow:visible}
.sb-side .sb-stab{padding:8px 7px 7px;gap:5px;letter-spacing:.06em}
.sb-side .sb-ib{color:var(--mute,#a0a0a0)}
.sb-side .sb-ib:hover{background:var(--line,#2c2c2c);color:var(--ink,#e1e1e1)}
.sb-sbody{flex:1;min-height:0;display:flex;flex-direction:column;overflow:auto}
.sb-sbody>*{flex:1;min-height:0;overflow:auto;opacity:1!important;visibility:visible!important}
.sb-sbody>.sb-pl{padding:6px 10px}
.sb-andi .sb-stack{display:none!important}
.sb-sbody>.sb-panel{width:auto;max-width:none;height:auto;border:0;border-radius:0;box-shadow:none;overflow:hidden;background:transparent}
@media (max-width:640px){
.sb-side{left:12px;right:12px;width:auto;max-width:none;bottom:calc(max(12px,env(safe-area-inset-bottom)) + 60px);height:calc(100dvh - 140px)}
.sb-tbar .sb-icon{width:30px;height:30px}
.sb-stabs{flex-wrap:wrap;overflow:visible}
.sb-stab{padding:8px 7px 7px;gap:5px;letter-spacing:.06em}
.sb-stab::before{width:7px;height:7px}
}
@media (max-width:640px){.sb-prof .sb-pname,.sb-prof .sb-chev{display:none}.sb-prof{padding:3px}}
/* ANDi's box inside the open panel: the panel runs down to ANDi, the box is its last row (the chat's own text box
   takes its place while a conversation is open) */
.sb-dock{flex:none;border-top:1.5px solid var(--line,#333);padding:8px;max-height:75%;overflow:visible;display:flex;flex-direction:column}
.sb-dock[hidden]{display:none}
.sb-dock .sb-bub{width:auto!important;max-width:none;margin:0;transition:none}
.sb-dock .sb-bub-box{background:#2c2c2c;color:#e1e1e1;border-radius:10px;box-shadow:none;padding:9px 11px}
.sb-dock .sb-bub-in{color:#e1e1e1!important;font-size:14px!important}
.sb-dock .sb-bub-in::placeholder{color:#8c8c8c}
.sb-dock .sb-rot{color:#8c8c8c}.sb-dock .sb-rot-c b{color:#e1e1e1}
.sb-dock .sb-bub-to{background:#e1e1e1;color:#232323}
.sb-dock .sb-sug{max-height:min(50vh,360px)}
.sb-dock .sb-tf{max-height:none;overflow:auto;border-radius:10px;box-shadow:none;background:#262626;color:#e1e1e1;color-scheme:dark}
.sb-dock .sb-tf label,.sb-dock .sb-tf-ppl{color:#afafaf}
.sb-dock .sb-tf :is(input,select,textarea){background:#2c2c2c;color:#e1e1e1;border-color:#444}
.sb-dock .sb-tf :is(input,select,textarea):focus{border-color:#f0c84b}
.sb-dock .sb-tf .sb-tf-ppl label{color:#e1e1e1}
.sb-dock .sb-tf-b button{border-color:#e1e1e1;color:#e1e1e1}
.sb-dock .sb-tf-b [data-tf="create"]{background:#f0c84b;color:#232323;border-color:#f0c84b}
.sb-dock .sb-tf-b [data-tf="full"]{border-color:transparent}
.sb-dock .sb-tf-msg{color:#f08a8a}
.sb-dock:has(.sb-tmode){overflow:auto}
html .sb-side{bottom:max(12px,env(safe-area-inset-bottom));right:calc(max(12px,env(safe-area-inset-right)) + 74px);height:calc(100vh - 112px);height:calc(100dvh - 112px)}
@media (max-width:640px){html .sb-side{left:12px;right:12px;bottom:calc(max(12px,env(safe-area-inset-bottom)) + 55px);height:calc(100vh - 135px);height:calc(100dvh - 135px)}}
html.sb-kb .sb-side{top:calc(var(--sb-vvt,0px) + 8px);bottom:auto;height:calc(var(--sb-vvh,100dvh) - 16px)}
@media (max-width:640px){html:has(.sb-side :is(textarea,select,input:not([type=checkbox]):not([type=radio]):not([type=file])):focus) .sb-side,.sb-side.sb-full{z-index:960;inset:0;width:auto;height:100vh;height:100dvh;border:0;border-radius:0;box-shadow:none;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)}html.sb-kb:has(.sb-side :is(textarea,select,input:not([type=checkbox]):not([type=radio]):not([type=file])):focus) .sb-side,html.sb-kb .sb-side.sb-full{top:var(--sb-vvt,0px);bottom:auto;height:var(--sb-vvh,100dvh);padding-bottom:0}html:has(.sb-side :is(textarea,select,input:not([type=checkbox]):not([type=radio]):not([type=file])):focus) .sb-andi,html:has(.sb-side.sb-full) .sb-andi{display:none}}
.sb-ghost{position:fixed;z-index:950;pointer-events:none;margin:0}
`;

  let user = null, items = [], askedAccess = false, langFn = null, searchFn = null, utils = [];
  let appsBox, wrap, prof, popProf, tbar, side, sideTabsEl, sideBody, sideCur = null, sideShown = null, extraTabs = [];

  const initials = (n) => String(n || '?').trim().split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase();
  // A person's name in the page's language: name_en / name_mk (from the projects app's People), the other one when
  // it is empty, then the plain `name`. `key` is for joined names (who / who_en / who_mk).
  const pn = (p, key = 'name') => (p ? (lang() === 'mk' ? p[key + '_mk'] || p[key + '_en'] : p[key + '_en'] || p[key + '_mk']) || p[key] || '' : '');
  // The name to show for an email (a message's author, the last writer in a chat): the team member's, in the page's
  // language; `fallback` (the name saved with the message) for anyone not on the list.
  // the signed-in person's name: from the team list once the chat has loaded it (it has both names), else as given
  const myName = () => (user ? nameOf(user.email, pn(user)) || user.email : '');
  const nameOf = (email, fallback) => {
    const e = String(email || '').toLowerCase();
    let p = null;
    try { p = e && (chat.people || []).find((x) => x.email === e); } catch (err) { /* the chat isn't set up yet */ }
    return (p && pn(p)) || fallback || e.split('@')[0];
  };
  const visible = () => APPS.filter((a) => staff || !a.staff || a.id === current);

  function renderBrand(el) {
    const app = APPS.find((a) => a.id === current);
    el.innerHTML = `${MARK}<span class="sb-name">${esc(app ? app[lang()][0] : current)}</span>`;
    el.setAttribute('aria-label', `studio ANDhitektura · ${app ? app[lang()][0] : current}`);
  }

  function renderSwitch() {
    const L = lang(), t = T[L];
    if (!appsBox) return;
    appsBox.setAttribute('aria-label', t.apps);
    appsBox.innerHTML = `<div class="sb-head">${esc(t.apps)}</div>` + visible().map((a) => {
      const [name, text] = a[L], here = a.id === current;
      return `<a class="sb-app" href="${here ? esc(home) : a.href}" style="--sb-accent:${a.accent}"${here ? ' aria-current="page"' : ''}>`
        + `<span class="sb-mark" aria-hidden="true">${esc(a.mark)}</span>`
        + `<span><span class="sb-t">${esc(name)}${here ? `<span class="sb-here">${esc(t.here)}</span>` : ''}</span><span class="sb-s">${esc(text)}</span></span></a>`;
    }).join('')
      // the studio's website, last, under a line
      + `<a class="sb-app sb-site" href="${site()}" style="--sb-accent:#e1e1e1"><span class="sb-mark" aria-hidden="true">${ICON.globe}</span>`
      + `<span><span class="sb-t">andhitektura.com</span><span class="sb-s">${esc(t.site)}</span></span></a>`;
  }

  let prefSynced = false;
  function renderProfile() {
    if (user && !prefSynced) { prefSynced = true; setTimeout(syncPanelPref, 0); }
    if (!prof) return;
    const t = T[lang()];
    if (user) {
      prof.innerHTML = `<span class="sb-av" aria-hidden="true">${esc(initials(myName()))}</span><span class="sb-pname">${esc(myName())}</span>${ICON.chev.replace('<svg', '<svg class="sb-chev"')}`;
    } else {
      prof.innerHTML = `<span class="sb-av sb-anon" aria-hidden="true">${ICON.person}</span>`;
    }
    prof.title = t.profile;
    prof.setAttribute('aria-label', t.profile);
    const who = user ? `<div class="sb-who"><span class="sb-av" aria-hidden="true">${esc(initials(myName()))}</span><span><span class="sb-t">${esc(myName())}</span><span class="sb-s">${esc(user.email || '')}</span></span></div>` : '';
    const own = items.map((it, i) => (it.href
      ? `<a class="sb-act" href="${esc(it.href)}" data-i="${i}">${esc(it.label)}</a>`
      : `<button type="button" class="sb-act" data-i="${i}">${esc(it.label)}</button>`)).join('');
    const tail = user
      ? `${staff ? `<a class="sb-act" href="${HUB || ''}/#/~settings">${esc(t.settings)}</a><a class="sb-act sb-quiet" href="${team()}">${esc(t.all)}</a>` : ''}<a class="sb-act sb-quiet" href="/cdn-cgi/access/logout">${esc(t.signOut)}</a>`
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
        ...people.filter((p) => p.email !== meEmail).map((p) => ({ kind: 'person', get name() { return pn(p); }, also: [p.name_en, p.name_mk].join(' '), email: p.email })),
        ...convs.conversations.filter((c) => c.kind !== 'dm' && c.title).map((c) => ({ kind: 'channel', name: c.title, id: c.id })),
      ];
      return dir;
    }).catch((e) => { dirLoad = null; throw e; }));
  }
  const atToken = () => { const m = /(?:^|\s)@([^@]*)$/.exec(input.value.slice(0, input.selectionStart ?? input.value.length)); return m ? m[1] : null; };
  const chatHere = () => current !== 'codes';
  function placeholder() {
    input.placeholder = target ? T[lang()].nothingYet : (searchFn ? T[lang()].bubble : T[lang()].bubbleNoSearch);
    paintBubRot();
  }
  function paintBubRot() {
    const r = bub?.querySelector('.sb-rot');
    if (!r) return;
    const on = chatHere() && !target && !input.value;
    r.hidden = !on;
    if (on) { r.querySelector('.sb-rot-f').textContent = (searchFn ? T[lang()].bubble.split(',')[0] : T[lang()].chat) + ', ' + T[lang()].orTry; fillRot(r, T[lang()].rot); }
    input.classList.toggle('sb-noph', on);
  }
  function paintTarget() {
    toChip.hidden = !target;
    if (target) { toChip.textContent = (target.kind === 'channel' ? '# ' : '@') + target.name; toChip.title = T[lang()].open; }
    placeholder();
  }
  function note(html) { sug.innerHTML = `<li class="sb-note">${html}</li>`; sug.hidden = false; shown = []; andi.classList.add('sb-sugon'); }
  let searchSeq = 0, searchTimer = 0;
  async function searchNow(text) {
    const seq = ++searchSeq;
    let res;
    try { res = await searchFn(text); } catch (e) { res = []; }
    if (seq !== searchSeq || atToken() != null || target) return;
    if (!Array.isArray(res)) return;
    shown = res.slice(0, 8).map((r) => ({ kind: 'result', name: r.title, sub: r.sub || '', href: r.href }));
    if (!shown.length) return note(esc(T[lang()].nothingFound));
    sel = Math.min(sel, shown.length - 1);
    sug.innerHTML = shown.map((x, i) => `<li role="option" data-i="${i}" aria-selected="${i === sel}"><span class="sb-res"><b>${esc(x.name)}</b><span>${esc(x.sub)}</span></span></li>`).join('');
    sug.hidden = false;
    andi.classList.add('sb-sugon');
  }
  async function suggest() {
    const q = atToken();
    // after "/": the commands
    if (q == null && /^\/\S*$/.test(input.value)) {
      const w = input.value.slice(1).toLowerCase();
      const cmds = chatHere() ? T[lang()].cmds.filter(([c]) => c.startsWith('/')) : T[lang()].cmds.slice(0, 1);
      shown = cmds.filter(([c]) => c.slice(1).startsWith(w)).map(([c, d]) => ({ kind: 'cmd', name: c, sub: d }));
      if (!shown.length) { sug.hidden = true; andi.classList.remove('sb-sugon'); return; }
      sel = Math.min(sel, shown.length - 1);
      sug.innerHTML = shown.map((x, i) => `<li role="option" data-i="${i}" aria-selected="${i === sel}"><span class="sb-hash" aria-hidden="true">/</span><span><b>${esc(x.name)}</b> ${esc(x.sub)}</span></li>`).join('');
      sug.hidden = false; andi.classList.add('sb-sugon');
      return;
    }
    if (q == null && input.value.startsWith('/') && !/^\/(s|search)\s/i.test(input.value)) { sug.hidden = true; shown = []; andi.classList.remove('sb-sugon'); return; }
    if (q == null) {
      const text = input.value.replace(/^\/(s|search)\s+/i, '').trim();
      // a plain question: the app's own search, when it gives results back
      if (text.length > 1 && !target && searchFn && searchFn.length !== 0 && searchFn.returnsResults !== false) {
        clearTimeout(searchTimer);
        searchTimer = setTimeout(() => searchNow(text), 160);
        return;
      }
      sug.hidden = true; shown = []; andi.classList.remove('sb-sugon'); return;
    }
    let list;
    try { list = await loadDir(); } catch (e) {
      return note(`${esc(T[lang()].noHub)} · <a href="https://hub.andhitektura.com/#/~chat" target="_blank" rel="noopener">${esc(T[lang()].openHub)}</a>`);
    }
    const n = q.trim().toLowerCase();
    shown = list.filter((x) => !n || `${x.name} ${x.also || ''}`.toLowerCase().includes(n)).slice(0, 8);
    if (!shown.length) return note(esc(T[lang()].noMatch));
    sel = Math.min(sel, shown.length - 1);
    sug.innerHTML = shown.map((x, i) => `<li role="option" data-i="${i}" aria-selected="${i === sel}">${x.kind === 'person'
      ? `<span class="sb-av" aria-hidden="true">${esc(initials(x.name))}</span>` : '<span class="sb-hash" aria-hidden="true">#</span>'}<span>${esc(x.name)}</span><span class="sb-kind">${esc(T[lang()][x.kind])}</span></li>`).join('');
    sug.hidden = false;
    andi.classList.add('sb-sugon');
  }
  function pick(i) {
    const x = shown[i];
    if (!x) return;
    if (x.kind === 'cmd') {
      sug.hidden = true; shown = []; andi.classList.remove('sb-sugon');
      if (x.name === '/bookmark') { bubbleCommand('/bookmark'); return; }
      input.value = x.name + ' '; paintBubRot(); input.focus();
      return;
    }
    if (x.kind === 'result') {
      input.value = ''; sug.hidden = true; shown = []; andi.classList.remove('sb-sugon');
      setOpen(false);
      if (x.href) location.href = x.href;
      return;
    }
    target = x;
    const caret = input.selectionStart ?? input.value.length;
    input.value = (input.value.slice(0, caret).replace(/(^|\s)@[^@]*$/, '$1') + input.value.slice(caret)).replace(/^\s+/, '');
    sug.hidden = true; shown = []; andi.classList.remove('sb-sugon');
    paintTarget();
    input.focus();
  }
  // Commands in the bubble: /s (/search) searches this app, /task makes a task (pick the project), /bookmark keeps this page.
  function bubbleCommand(text) {
    const m = /^\/(\w+)\s*([\s\S]*)$/.exec(text);
    if (!m) return false;
    const t = T[lang()];
    const name = m[1].toLowerCase(), args = m[2].trim();
    if ((name === 's' || name === 'search') && searchFn) { input.value = args; sel = 0; paintBubRot(); input.focus(); suggest(); return true; }
    if (name === 'bookmark' || name === 'b') {
      input.value = ''; paintBubRot();
      addBookmark({ kind: 'link', app: current || '', ref: location.hash || location.pathname, title: (args || document.title).slice(0, 120), subtitle: t.pageMark, url: location.href })
        .then(() => note(esc(t.bookmarked)), () => note(`${esc(t.failed)} · <a href="${HUB_URL}/" target="_blank" rel="noopener">${esc(t.openHub)}</a>`));
      return true;
    }
    if (name === 'help' || !chatHere()) { note(t.cmds.map(([c, d]) => `<b>${esc(c)}</b> ${esc(d)}`).join(' · ')); return true; }
    if (name === 'task') {
      input.value = ''; paintBubRot();
      openTaskBox({ body: args || document.title, author_name: chat.me?.name || '', conv_id: 0, id: 0, page: location.href });
      return true;
    }
    note(esc(t.unknown('/' + name)) + ' · ' + t.cmds.map(([c]) => `<b>${esc(c)}</b>`).join(' '));
    return true;
  }
  async function submit() {
    const text = input.value.trim();
    if (!target && text.startsWith('/') && bubbleCommand(text)) return;
    if (!target) {
      if (text && searchFn) {
        if (shown[0]?.kind === 'result') return pick(sel || 0);
        const r = searchFn(text);
        if (!r || typeof r.then !== 'function') { input.value = ''; setOpen(false); }
      }
      return;
    }
    if (!text) return;
    if (target.kind === 'channel') {
      const id = target.id;
      input.value = ''; target = null; paintTarget();
      popout(id, text);
      return;
    }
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
  // ---------- the rolling hint over an empty text box: a fixed lead, and a command that rolls over every few seconds ----------
  const rotHtml = (lead) => `<span class="sb-rot" aria-hidden="true"><span class="sb-rot-f">${esc(lead)}</span><span class="sb-rot-w"><span class="sb-rot-c"></span></span></span>`;
  let rotN = 0;
  function rollHints() {
    rotN++;
    document.querySelectorAll(':is(.sb-andi,.sb-side) .sb-rot:not([hidden]) .sb-rot-c').forEach((el) => {
      const list = el.closest('.sb-cmp') ? T[lang()].rotChat : T[lang()].rot;
      el.classList.add('sb-out');
      setTimeout(() => {
        el.innerHTML = list[rotN % list.length];
        el.classList.remove('sb-out'); el.classList.add('sb-in');
        void el.offsetWidth;
        el.classList.remove('sb-in');
      }, 450);
    });
  }
  function fillRot(box, list) { const c = box?.querySelector('.sb-rot-c'); if (c && !c.innerHTML) c.innerHTML = list[rotN % list.length]; }
  // ---------- message formatting and attachment cards (shared with the hub's chat pages) ----------
  // A bare link to a project (projects.andhitektura.com/#/p/2026-07/board) shows as a teal tag with the project's number
  // (and the tab or task), so it says which project it is; any other link shows as itself. u is already escaped.
  function linkHtml(u) {
    const m = /^https:\/\/projects\.andhitektura\.com\/#\/p\/([^/?#\s]+)(?:\/(\w+))?(?:\?(\S*))?$/.exec(u);
    if (!m) return `<a href="${u}" target="_blank" rel="noopener">${u}</a>`;
    let ref = m[1];
    try { ref = decodeURIComponent(ref); } catch (e) { /* as written */ }
    const q = new URLSearchParams((m[3] || '').replace(/&amp;/g, '&'));
    const extra = q.get('task') ? ` · ${T[lang()].kinds.task} ${esc(q.get('task'))}` : m[2] && m[2] !== 'board' ? ` · ${esc(m[2])}` : '';
    return `<a class="sb-plink" href="${u}" target="_blank" rel="noopener" title="${u}"><span aria-hidden="true">▦</span>${esc(ref)}${extra}</a>`;
  }
  // A small Markdown: **bold**, *italic*, ~~struck~~, `code`, ```code blocks```, > quotes, - lists, 1. lists, [text](link).
  // Everything is escaped first; links only to https.
  function inline(t) {
    const codes = [];
    let h = esc(t).replace(/`([^`\n]+)`/g, (_, c) => `\u0000${codes.push(c) - 1}\u0000`);
    h = h.replace(/\[([^\]\n]+)\]\((https:\/\/[^\s)]+)\)/g, (_, txt, u) => `<a href="${u}" target="_blank" rel="noopener">${txt}</a>`)
      .replace(/(^|[^"'>=])(https:\/\/[^\s<]+[^\s<.,;:!?)])/g, (_, pre, u) => `${pre}${linkHtml(u)}`)
      .replace(/\*\*([^*\n]+)\*\*/g, '<b>$1</b>')
      .replace(/(^|[^*\w])\*([^*\n]+)\*(?!\w)/g, '$1<i>$2</i>')
      .replace(/(^|[^\w])_([^_\n]+)_(?!\w)/g, '$1<i>$2</i>')
      .replace(/~~([^~\n]+)~~/g, '<s>$1</s>');
    return h.replace(/\u0000(\d+)\u0000/g, (_, i) => `<code>${codes[Number(i)]}</code>`);
  }
  // @ mentions in a formatted message: the names it pinged, highlighted (a channel or a project as a link).
  function markMentions(html, mentions) {
    if (!Array.isArray(mentions) || !mentions.length) return html;
    for (const x of mentions) {
      if (!x || !x.name) continue;
      const at = '@' + esc(x.name);
      const href = x.kind === 'conv' ? `${HUB_URL}/#/~chat/${Number(x.id)}` : x.kind === 'project' ? String(x.url || '') : '';
      const tag = href && /^https:\/\//.test(href) ? `<a class="sb-at" href="${esc(href)}" target="_blank" rel="noopener" data-at-kind="${x.kind}" data-at-id="${esc(x.id ?? '')}">${at}</a>`
        : `<span class="sb-at">${at}</span>`;
      html = html.split(at).join(tag);
    }
    return html;
  }
  function formatMessage(src, mentions) {
    return markMentions(formatBlocks(src), mentions);
  }
  function formatBlocks(src) {
    const lines = String(src || '').replace(/\r/g, '').split('\n');
    const out = [];
    let i = 0;
    while (i < lines.length) {
      const l = lines[i];
      if (/^```/.test(l)) {
        const buf = [];
        for (i++; i < lines.length && !/^```/.test(lines[i]); i++) buf.push(lines[i]);
        i++;
        out.push(`<pre><code>${esc(buf.join('\n'))}</code></pre>`);
      } else if (/^>\s?/.test(l)) {
        const buf = [];
        for (; i < lines.length && /^>\s?/.test(lines[i]); i++) buf.push(inline(lines[i].replace(/^>\s?/, '')));
        out.push(`<blockquote>${buf.join('<br>')}</blockquote>`);
      } else if (/^\s*[-*•]\s+/.test(l)) {
        const buf = [];
        for (; i < lines.length && /^\s*[-*•]\s+/.test(lines[i]); i++) buf.push(`<li>${inline(lines[i].replace(/^\s*[-*•]\s+/, ''))}</li>`);
        out.push(`<ul>${buf.join('')}</ul>`);
      } else if (/^\s*\d+[.)]\s+/.test(l)) {
        const buf = [];
        for (; i < lines.length && /^\s*\d+[.)]\s+/.test(lines[i]); i++) buf.push(`<li>${inline(lines[i].replace(/^\s*\d+[.)]\s+/, ''))}</li>`);
        out.push(`<ol>${buf.join('')}</ol>`);
      } else if (!l.trim()) {
        i++;
      } else {
        const buf = [];
        for (; i < lines.length && lines[i].trim() && !/^(```|>|\s*[-*•]\s|\s*\d+[.)]\s)/.test(lines[i]); i++) buf.push(inline(lines[i]));
        out.push(`<p>${buf.join('<br>')}</p>`);
      }
    }
    return out.join('');
  }
  const KIND_ACCENT = { task: '#f0c84b', project: '#64aaaa', file: '#e1e1e1', note: '#46a064', message: '#a77ed6', announcement: '#e14b4b', topic: '#64aaaa', link: '#afafaf', 'model-element': '#64aaaa' };
  function itemCard(it, m) {
    if (!it || !it.url) return '';
    const t = T[lang()];
    if (it.app === 'andi' && it.meta?.changes) return changesCard(it, m);
    const img = it.kind === 'file' && /^image\//.test(it.meta?.type || '') ? `<img src="${esc(it.url)}" alt="" loading="lazy">` : '';
    const draft = it.app === 'andi' && it.meta?.draft ? ` data-draft="${esc(JSON.stringify(it.meta.draft))}" title="${esc(t.andiDraft)}"` : '';
    return `<a class="sb-item" href="${esc(it.url)}" target="_blank" rel="noopener"${draft} style="--sb-accent:${KIND_ACCENT[it.kind] || '#afafaf'}">`
      + `<span class="sb-item-k">${esc(t.kinds[it.kind] || it.kind)}</span><b>${esc(it.title)}</b><span>${esc(it.subtitle || '')}</span>${img}</a>`;
  }
  // ANDi's card of task changes (and new tasks): a list, and Apply; once applied, what came of it.
  function changesCard(it, m) {
    const t = T[lang()], ch = it.meta.changes, done = it.meta.applied;
    const val = (k, v) => (v == null || v === '' ? '—' : k === 'status' ? t.tf.statuses[v] || v : k === 'priority' ? t.tf.priorities[v] ?? v : k === 'assignee_ids' ? (Array.isArray(v) ? v.length : v) : /_date$/.test(k) ? fmtDay(v) : v);
    const rows = (ch.updates || []).map((u) => `<li><b>${esc(u.t)}</b> <small>${esc(u.p || t.tf.personal)}</small>${Object.entries(u.s || {}).map(([k, v]) => `<span>${esc(t.chgF[k] || k)}: ${esc(k === 'assignee_ids' ? u.b?.who || '—' : val(k, u.b?.[k]))} → ${esc(k === 'assignee_ids' ? String(v.length) : val(k, v))}</span>`).join('')}</li>`)
      .concat((ch.creates || []).map((d) => `<li>+ <b>${esc(d.title)}</b> <small>${esc(t.newTask)} · ${esc(d.label || '')}</small>${d.due_date ? `<span>${esc(t.chgF.due_date)}: ${esc(fmtDay(d.due_date))}</span>` : ''}</li>`));
    const foot = done ? `<p class="sb-chg-ok">${esc(t.applied(done.ok))}</p>${done.failed?.length ? `<p class="sb-chg-err">${esc(t.notApplied(done.failed.length))}: ${esc(done.failed.map((f) => f.error || '?').join(', '))}</p>` : ''}`
      : m?.id ? `<button type="button" class="sb-chg-b" data-apply="${m.id}">${esc(t.apply)}</button>` : '';
    return `<div class="sb-chg"><div class="sb-chg-h"><span class="sb-item-k" style="--sb-accent:#f0c84b">ANDi</span><b>${esc(it.title)}</b></div><ul>${rows.join('')}</ul>${foot}</div>`;
  }
  const fmtDay = (d) => { try { return new Date(d + 'T12:00:00').toLocaleDateString(lang() === 'mk' ? 'mk-MK' : 'en-GB', { weekday: 'short', day: 'numeric', month: 'short' }); } catch (e) { return d; } };
  // Apply ANDi's card: the changes with the projects API (tasks/batch) and the new tasks one by one, all as the
  // signed-in person; then the hub keeps what came of it on the card. Returns the message as it is now.
  async function applyChanges(msgId, item) {
    const ch = item?.meta?.changes;
    if (!ch) throw new Error('nothing');
    const results = [];
    if (ch.updates?.length) {
      try { results.push(...((await projApi('tasks/batch', { changes: ch.updates.map((u) => ({ id: u.id, ...u.s })) })).results || [])); }
      catch (e) { ch.updates.forEach((u) => results.push({ id: u.id, ok: false, error: e.code || e.message })); }
    }
    for (const d of ch.creates || []) {
      const body = { title: d.title, notes: d.notes || '', status: 'todo', priority: d.priority ?? 1, assignee_ids: d.assignee_ids || [], due_date: d.due_date || null };
      try {
        if (d.project_id) await projApi(`projects/${d.project_id}/tasks`, body);
        else await projApi('tasks', { ...body, people: d.people_ids || [] });
        results.push({ id: 0, ok: true });
      } catch (e) { results.push({ id: 0, ok: false, error: e.code || e.message }); }
    }
    if (!PROJ) window.dispatchEvent(new CustomEvent('studio:task', { detail: { project: 0 } }));
    return hubApi(`m/${msgId}/applied`, { results });
  }
  const messageItem = (m, conv) => ({
    kind: 'message', app: 'hub', ref: String(m.id),
    title: String(m.body || m.item?.title || '').replace(/[*_`~>#]/g, '').trim().slice(0, 120) || '…',
    subtitle: `${nameOf(m.author_email, m.author_name)} · ${conv ? convTitle(conv) : ''}`.replace(/ · $/, ''),
    url: `${HUB_URL}/#/~chat/${m.conv_id}/${m.id}`,
  });
  // A task from a message: the projects app opens its new-task form, filled in (#/p/:id/board?newtask=…&notes=…).
  function taskUrl(projectId, m, conv) {
    const first = String(m.title || m.body || m.item?.title || '').split('\n').find((x) => x.trim()) || '';
    const title = first.replace(/[*_`~>#]/g, '').trim().slice(0, 120);
    if (!m.id) return `https://projects.andhitektura.com/#/p/${projectId}/board?newtask=${encodeURIComponent(title)}&notes=${encodeURIComponent(m.page || '')}`;
    const notes = `${m.body || ''}${m.item ? `\n\n${m.item.title}: ${m.item.url}` : ''}\n\n${T[lang()].fromChat} (${m.author_name}${conv ? ', ' + convTitle(conv) : ''}): ${HUB_URL}/#/~chat/${m.conv_id}/${m.id}`.trim();
    return `https://projects.andhitektura.com/#/p/${projectId}/board?newtask=${encodeURIComponent(title)}&notes=${encodeURIComponent(notes.slice(0, 3800))}`;
  }
  // ---------- the task form in ANDi's box ----------
  // /task, or the task button on a message: ANDi's box grows into the projects app's new-task form (project, title,
  // who, phase, status, priority, dates, notes) and makes the task with the projects API. The hub and atlas call it
  // across the site with the person's own projects cookie (projects lets only them, and only this). If projects can't
  // be reached, "Open in projects" carries what was typed to the app's own form.
  const PROJ = current === 'projects' ? '' : 'https://projects.andhitektura.com';
  const projApi = async (path, data) => {
    const opt = { credentials: PROJ ? 'include' : 'same-origin' };
    if (data) Object.assign(opt, { method: 'POST', headers: { 'Content-Type': PROJ ? 'text/plain;charset=UTF-8' : 'application/json' }, body: JSON.stringify(data) });
    const r = await fetch(`${PROJ}/api/${path}`, opt);
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { const e = new Error(j.error || String(r.status)); e.code = j.error || (r.status === 403 ? 'forbidden' : ''); throw e; }
    return j;
  };
  let tf = null; // { el, msg, conv, project: { id, members, phases, my_role } }; no project = a personal task
  let projMe = null; // the signed-in person in projects (their id there)
  function taskTitleOf(m) {
    const first = String(m.title || m.body || m.item?.title || '').split('\n').find((x) => x.trim()) || '';
    return first.replace(/[*_`~>#]/g, '').trim().slice(0, 120);
  }
  function taskNotesOf(m, conv) {
    if (!m.id) return m.page && m.body !== m.page ? m.page : '';
    return `${m.body || ''}${m.item ? `\n\n${m.item.title}: ${m.item.url}` : ''}\n\n${T[lang()].fromChat} (${m.author_name}${conv ? ', ' + convTitle(conv) : ''}): ${HUB_URL}/#/~chat/${m.conv_id}/${m.id}`.trim().slice(0, 7900);
  }
  // The task form and the link form open inside the panel, as ANDi's box does: on every site, panel open or shut.
  function toPanel() { if (andi && !sideCur) toggleAndi(true, true); }
  async function openTaskBox(msg, conv) {
    if (!andi) return;
    closeTaskBox();
    const t = T[lang()].tf;
    const el = document.createElement('form');
    el.className = 'sb-tf';
    el.noValidate = true;
    el.setAttribute('aria-label', t.title);
    const opt = (v, l, sel) => `<option value="${esc(v)}"${sel ? ' selected' : ''}>${esc(l)}</option>`;
    const pre = msg.prefill || null; // a task ANDi drafted: { title, notes, project_id, assignee_ids, people_ids, due_date, priority }
    el.innerHTML = `<div class="sb-tf-h">${esc(t.title)}</div>`
      + `<label class="sb-tf-w">${esc(t.name)}<input class="sb-tf-title" name="title" maxlength="300" value="${esc(msg.prefill ? msg.prefill.title || '' : taskTitleOf(msg))}"></label>`
      + `<label class="sb-tf-w">${esc(t.project)}<select name="project"><option value="">${esc(t.loading)}</option></select></label>`
      + `<div class="sb-tf-ppl" hidden><span>${esc(t.alsoFor)}</span><div></div></div>`
      + `<div class="sb-tf-ppl sb-tf-who"><span>${esc(t.assignee)}</span><div></div></div>`
      + `<label>${esc(t.phase)}<select name="phase_id" disabled></select></label>`
      + `<label>${esc(t.status)}<select name="status">${Object.entries(t.statuses).map(([k, l]) => opt(k, l, k === 'todo')).join('')}</select></label>`
      + `<label>${esc(t.priority)}<select name="priority">${t.priorities.map((l, i) => opt(i, l, i === (pre?.priority ?? 1))).join('')}</select></label>`
      + `<label>${esc(t.start)}<input type="date" name="start_date"></label>`
      + `<label>${esc(t.due)}<input type="date" name="due_date" value="${esc(pre?.due_date || '')}"></label>`
      + `<label class="sb-tf-w">${esc(t.notes)}<textarea name="notes" rows="3" maxlength="8000">${esc(pre ? pre.notes || '' : taskNotesOf(msg, conv))}</textarea></label>`
      + `<p class="sb-tf-msg" role="alert"></p>`
      + `<div class="sb-tf-b"><button type="button" data-tf="cancel">${esc(t.cancel)}</button><button type="button" data-tf="full">${esc(t.openFull)}</button><button type="submit" data-tf="create">${esc(t.create)}</button></div>`;
    toPanel();
    bub.prepend(el);
    bub.classList.add('sb-tmode');
    paintDock();
    tf = { el, msg, conv, project: null, pre };
    setOpen(true, true);
    el.querySelector('.sb-tf-title').focus();
    el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-tf]')?.dataset.tf;
      if (b === 'cancel') { closeTaskBox(); input.focus(); }
      if (b === 'full') taskToFullForm();
    });
    el.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeTaskBox(); input.focus(); }
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); el.requestSubmit(); }
      if (e.key === 'Enter' && e.target.tagName === 'INPUT') e.preventDefault(); // Enter in a field doesn't send half a task
    });
    el.addEventListener('change', (e) => {
      e.target.classList.remove('sb-need');
      if (e.target.name === 'project') loadTaskProject(Number(e.target.value) || 0);
      if (e.target.name === 'person') personalWho();
    });
    el.addEventListener('submit', (e) => { e.preventDefault(); createTask(); });
    try {
      if (!projMe) projMe = (await projApi('me')).me || {};
      const { projects } = await projApi('projects');
      if (tf?.el !== el) return;
      const list = projects.filter((p) => p.status !== 'archived' && p.my_role !== 'viewer' && p.my_role !== 'collaborator');
      const sel = el.querySelector('[name="project"]');
      const here = (/#\/p\/(\d+)/.exec(PROJ === '' ? location.hash : '') || [])[1];
      const want = pre ? String(pre.project_id || '') : here;
      sel.innerHTML = opt('', t.personal) + list.map((p) => opt(p.id, [p.code, p.name].filter(Boolean).join(' · '), String(p.id) === want)).join('');
      loadTaskProject(Number(sel.value) || 0);
    } catch (e) {
      if (tf?.el !== el) return;
      el.querySelector('[name="project"]').innerHTML = opt('', '—');
      taskMsg(t.errors[e.code] || t.noReach);
    }
  }
  // Whom the task is assigned to: one checkbox per person (several can be ticked); `keep` stays ticked if listed.
  function paintWho(list, keep) {
    const t = T[lang()].tf;
    tf.el.querySelector('.sb-tf-who div').innerHTML = list.map((x) => `<label><input type="checkbox" name="assignee" value="${x.id}"${keep.includes(x.id) ? ' checked' : ''}> ${esc(pn(x) || x.email || '?')}${x.id === projMe?.id ? ' ' + esc(t.me) : ''}</label>`).join('')
      || `<small>${esc(t.nobody)}</small>`;
  }
  const whoTicked = () => [...tf.el.querySelectorAll('[name="assignee"]:checked')].map((x) => Number(x.value));
  async function loadTaskProject(id) {
    if (!tf) return;
    const el = tf.el, t = T[lang()].tf;
    const ph = el.querySelector('[name="phase_id"]');
    const ppl = el.querySelector('.sb-tf-ppl:not(.sb-tf-who)');
    tf.project = null;
    ph.disabled = true;
    ph.innerHTML = '';
    el.querySelector('.sb-tf-who div').innerHTML = '';
    ppl.hidden = true;
    el.querySelector('[data-tf="full"]').hidden = !id;
    if (!id) return loadPersonal();
    try {
      const p = await projApi(`projects/${id}`);
      if (!tf || tf.el !== el || Number(el.querySelector('[name="project"]').value) !== id) return;
      tf.project = { id, ...p };
      const meId = projMe?.id;
      const canAssign = p.my_role === 'admin' || p.my_role === 'lead' || !!projMe?.is_admin;
      const people = (p.members || []).filter((x) => x.role !== 'viewer' && (canAssign || x.id === meId));
      paintWho(people, tf.pre?.project_id === id && tf.pre.assignee_ids?.length ? tf.pre.assignee_ids : [meId]);
      ph.innerHTML = `<option value="">${esc(t.noPhase)}</option>` + (p.phases || []).map((x) => `<option value="${x.id}">${esc((lang() === 'mk' ? x.name_mk : x.name_en) || x.name_mk || x.name_en || '')}</option>`).join('');
      ph.disabled = false;
      taskMsg('');
    } catch (e) { taskMsg(t.errors[e.code] || t.noReach); }
  }
  // No project: a personal task. The studio's people can be added to it; it can only be given to its maker or them.
  let taskPeople = null;
  async function loadPersonal() {
    const el = tf.el, t = T[lang()].tf;
    const ppl = el.querySelector('.sb-tf-ppl:not(.sb-tf-who)');
    try {
      if (!taskPeople) taskPeople = (await projApi('people/directory')).people || [];
      if (!tf || tf.el !== el || el.querySelector('[name="project"]').value) return;
      const others = taskPeople.filter((x) => x.id !== projMe?.id);
      const also = !tf.pre?.project_id ? tf.pre?.people_ids || [] : [];
      ppl.querySelector('div').innerHTML = others.map((x) => `<label><input type="checkbox" name="person" value="${x.id}"${also.includes(x.id) ? ' checked' : ''}> ${esc(pn(x) || '?')}</label>`).join('');
      ppl.hidden = !others.length;
      el.querySelector('[name="phase_id"]').innerHTML = `<option value="">—</option>`;
      personalWho(!tf.pre?.project_id && tf.pre?.assignee_ids?.length ? tf.pre.assignee_ids : [projMe?.id]);
      taskMsg('');
    } catch (e) { taskMsg(t.errors[e.code] || t.noReach); }
  }
  // a personal task can be given to its maker and to the people ticked under "Also for"
  function personalWho(keep) {
    if (!tf || tf.project) return;
    const picked = [...tf.el.querySelectorAll('[name="person"]:checked')].map((x) => Number(x.value));
    const list = [projMe || {}, ...(taskPeople || []).filter((x) => picked.includes(x.id))].filter((x) => x.id);
    paintWho(list, keep || whoTicked());
  }
  function taskMsg(text) { if (tf) tf.el.querySelector('.sb-tf-msg').textContent = text; }
  function taskFields() {
    const f = new FormData(tf.el), v = (k) => String(f.get(k) || '').trim();
    return { project: Number(v('project')) || 0, people: f.getAll('person').map(Number), title: v('title'), notes: v('notes'), status: v('status') || 'todo', priority: Number(v('priority') || 1),
      assignee_ids: f.getAll('assignee').map(Number), phase_id: Number(v('phase_id')) || null, start_date: v('start_date') || null, due_date: v('due_date') || null };
  }
  async function createTask() {
    if (!tf) return;
    const t = T[lang()].tf, el = tf.el, x = taskFields();
    if (!x.title) { el.querySelector('[name="title"]').classList.add('sb-need'); taskMsg(t.needTitle); return; }
    const btn = el.querySelector('[data-tf="create"]');
    btn.disabled = true;
    const { project, people, ...body } = x;
    try {
      if (!project) {
        const made = await projApi('tasks', { ...body, phase_id: undefined, people });
        if (tf.msg?.id) logAct(tf.msg, 'task', { project: t.personal });
        closeTaskBox();
        const url = `https://projects.andhitektura.com/#/?task=${made.task?.id || ''}`;
        note(`${esc(t.personalMade)} · <a href="${esc(url)}"${PROJ ? ' target="_blank" rel="noopener"' : ''}>${esc(t.open)}</a>`);
        if (!PROJ) window.dispatchEvent(new CustomEvent('studio:task', { detail: { project: 0, task: made } }));
        return;
      }
      const made = await projApi(`projects/${project}/tasks`, body);
      const name = el.querySelector('[name="project"]').selectedOptions[0]?.textContent || '';
      if (tf.msg?.id) logAct(tf.msg, 'task', { project: name });
      closeTaskBox();
      const url = `https://projects.andhitektura.com/#/p/${project}/board?task=${made.id || made.task?.id || ''}`;
      note(`${esc(t.made)} <b>${esc(name)}</b> · <a href="${esc(url)}"${PROJ ? ' target="_blank" rel="noopener"' : ''}>${esc(t.open)}</a>`);
      if (!PROJ) window.dispatchEvent(new CustomEvent('studio:task', { detail: { project, task: made } }));
    } catch (e) {
      btn.disabled = false;
      taskMsg(t.errors[e.code] || `${t.noReach} (${e.message})`);
    }
  }
  function taskToFullForm() {
    if (!tf) return;
    const x = taskFields();
    if (!x.project) { tf.el.querySelector('[name="project"]').classList.add('sb-need'); taskMsg(T[lang()].tf.needProject); return; }
    openTaskForm(`https://projects.andhitektura.com/#/p/${x.project}/board?newtask=${encodeURIComponent(x.title)}&notes=${encodeURIComponent(x.notes.slice(0, 3800))}`);
    closeTaskBox();
  }
  function closeTaskBox() {
    if (!tf) return;
    tf.el.remove();
    tf = null;
    bub.classList.remove('sb-tmode');
    paintDock();
  }
  // Linking a bookmark (an act, a note, a message…) to a project: ANDi's box asks which project, the hub keeps the link
  // (/api/chat/refs), and the project's Bookmarks tab in projects shows it. The public codes site can't reach the hub,
  // so there it opens the hub's small /link page in a window of its own.
  async function linkToProject(item) {
    if (!item || !item.title || !item.url) return false;
    if (!chatHere() || !andi) {
      window.open(`${HUB_URL}/link?lang=${lang()}&item=${encodeURIComponent(JSON.stringify(item))}`, 'sb-link', 'width=500,height=620');
      return true;
    }
    closeTaskBox();
    const t = T[lang()].lk;
    const el = document.createElement('form');
    el.className = 'sb-tf';
    el.noValidate = true;
    el.setAttribute('aria-label', t.title);
    el.innerHTML = `<div class="sb-tf-h">${esc(t.title)}</div><div class="sb-tf-w">${itemCard(item)}</div>`
      + `<label class="sb-tf-w">${esc(T[lang()].tf.project)}<select name="project"><option value="">${esc(T[lang()].tf.loading)}</option></select></label>`
      + `<p class="sb-tf-msg" role="alert"></p>`
      + `<div class="sb-tf-b"><button type="button" data-tf="cancel">${esc(t.cancel)}</button><button type="submit" data-tf="create">${esc(t.link)}</button></div>`;
    toPanel();
    bub.prepend(el);
    bub.classList.add('sb-tmode');
    paintDock();
    tf = { el, msg: null, conv: null, project: null };
    setOpen(true, true);
    el.addEventListener('click', (e) => {
      if (e.target.closest('.sb-item')) e.preventDefault(); // the card only shows what is being linked
      if (e.target.closest('[data-tf]')?.dataset.tf === 'cancel') { closeTaskBox(); input.focus(); }
    });
    el.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeTaskBox(); input.focus(); } });
    el.addEventListener('submit', async (e) => {
      e.preventDefault();
      const sel = el.querySelector('[name="project"]'), pid = Number(sel.value);
      if (!pid) { sel.classList.add('sb-need'); taskMsg(T[lang()].tf.needProject); return; }
      const btn = el.querySelector('[data-tf="create"]');
      btn.disabled = true;
      try {
        await hubApi('refs', { project_id: pid, item });
        const name = sel.selectedOptions[0]?.textContent || '';
        closeTaskBox();
        const url = `https://projects.andhitektura.com/#/p/${pid}/bookmarks`;
        note(`${esc(t.linked)} <b>${esc(name)}</b> · <a href="${esc(url)}"${current === 'projects' ? '' : ' target="_blank" rel="noopener"'}>${esc(t.open)}</a>`);
        if (current === 'projects') window.dispatchEvent(new CustomEvent('studio:ref', { detail: { project: pid } }));
      } catch (err) { btn.disabled = false; taskMsg(`${t.failed} (${err.message})`); }
    });
    try {
      const list = await hubApi('items?kind=project&q=');
      if (tf?.el !== el) return true;
      const here = current === 'projects' ? (/#\/p\/(\d+)/.exec(location.hash) || [])[1] : '';
      el.querySelector('[name="project"]').innerHTML = `<option value="">${esc(t.pick)}</option>`
        + list.map((p) => `<option value="${esc(p.ref)}"${p.ref === here ? ' selected' : ''}>${esc(p.title)}</option>`).join('');
      el.querySelector('[name="project"]').focus();
    } catch (err) { if (tf?.el === el) taskMsg(t.noReach); }
    return true;
  }
  function openTaskForm(url) {
    if (current === 'projects' && location.hostname === 'projects.andhitektura.com') location.href = url;
    else window.open(url, '_blank', 'noopener');
  }

  // ---------- the chat panel above ANDi ----------
  // Favourites, direct contacts, and the channels and project chats I'm in, from the hub's chat API. A conversation
  // opens in the panel (read, reply) or in a window of its own (the hub's chat.html). Polls while open.
  const HUB_URL = 'https://hub.andhitektura.com';
  const chat = { convs: null, people: null, me: null, open: null, msgs: [], timer: 0, badgeTimer: 0, failed: false, pending: null, view: 'chat', pick: null, thread: null, lastId: 0 };
  let panel, badge;
  const popoutUrl = (id) => `${HUB || ''}/chat?embed=1${lang() === 'mk' ? '&lang=mk' : ''}${id ? '#' + id : ''}`;
  // Expanding the chat: the hub's chat.html in a popup over the page (a <dialog>), as the team popups on
  // andhitektura.com open: dark backdrop, the card rising in, a round close. Kept once made, so it opens fast again.
  let dlg, dlgFrame;
  const hubOrigin = () => (HUB === '' ? location.origin : HUB_URL);
  function popout(id, draft, msg) {
    if (!dlg) {
      dlg = document.createElement('dialog');
      dlg.className = 'sb-dlg';
      dlg.innerHTML = '<div class="sb-dlg-card"><iframe allow="clipboard-write" referrerpolicy="strict-origin"></iframe></div>';
      document.body.appendChild(dlg);
      dlgFrame = dlg.querySelector('iframe');
      dlgFrame.title = T[lang()].chat;
      dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
      dlg.addEventListener('close', () => {
        document.documentElement.classList.remove('sb-dlg-on');
        loadConvs().then(() => { if (chat.view === 'chat' && !chat.open) renderList(); });
      });
      window.addEventListener('message', (e) => {
        if (e.source === dlgFrame.contentWindow && e.data && e.data.type === 'and-chat-close' && dlg.open) dlg.close();
      });
    }
    if (!dlgFrame.src || dlgFrame.dataset.lang !== lang()) {
      dlgFrame.dataset.lang = lang();
      const u = popoutUrl(id);
      const i = u.indexOf('#');
      const extra = draft ? `&draft=${encodeURIComponent(draft)}` : '';
      dlgFrame.src = i < 0 ? u + extra : u.slice(0, i) + extra + u.slice(i) + (msg ? '/' + msg : '');
    } else dlgFrame.contentWindow?.postMessage({ type: 'and-chat-open', id: id || 0, draft: draft || '', msg: msg || 0 }, hubOrigin());
    if (andi?.classList.contains('sb-on')) setOpen(false);
    document.documentElement.classList.add('sb-dlg-on');
    if (!dlg.open) dlg.showModal();
    dlgFrame.focus();
  }
  const fmtTime = (iso) => {
    const d = new Date(iso), now = new Date(), loc = lang() === 'mk' ? 'mk-MK' : 'en-GB';
    return d.toDateString() === now.toDateString() ? d.toLocaleTimeString(loc, { hour: '2-digit', minute: '2-digit' })
      : d.toLocaleDateString(loc, { day: 'numeric', month: 'short' });
  };
  // Message text: escaped, links clickable (studio and https links only), **bold** as in the hub.
  const fmtBody = (t) => esc(t).replace(/\*\*([^*\n]+)\*\*/g, '<b>$1</b>')
    .replace(/https:\/\/[^\s<]+[^\s<.,;:!?)]/g, (u) => `<a href="${u}" target="_blank" rel="noopener">${u}</a>`);
  const convTitle = (c) => {
    if (c.kind !== 'dm') return c.title;
    const other = (c.members || []).find((m) => m.email !== chat.me?.email) || (c.members || [])[0];
    return other ? pn(other) : T[lang()].direct;
  };
  const totalUnread = () => (chat.convs || []).reduce((n, c) => n + (c.muted ? 0 : c.unread || 0), 0);
  function paintBadge() {
    if (!badge) return;
    const n = totalUnread();
    const was = badge.hidden ? 0 : parseInt(badge.textContent, 10) || 0;
    badge.textContent = n > 99 ? '99+' : String(n);
    badge.hidden = !n;
    // the unread count lives in ANDi's red speech-bubble dot; it pops when the count goes up
    const btn = badge.parentElement;
    btn?.classList.toggle('sb-unread', !!n);
    if (btn && n > was) { badge.classList.remove('sb-pop'); void badge.offsetWidth; badge.classList.add('sb-pop'); }
  }
  async function loadConvs() {
    try {
      const [r, people] = await Promise.all([hubApi('conversations'), chat.people ? chat.people : hubApi('people')]);
      const first = !chat.people;
      chat.convs = r.conversations; chat.me = r.me; chat.people = people; chat.failed = false;
      if (first) renderProfile(); // now with the name in both languages
    } catch (e) { chat.failed = true; }
    paintBadge();
  }
  function rowHtml(x) {
    const c = x.conv;
    const unread = c && !c.muted ? c.unread || 0 : 0;
    const icon = x.person ? `<span class="sb-av${x.person.bot ? ' sb-bot' : ''}" aria-hidden="true">${esc(initials(pn(x.person)))}</span>`
      : `<span class="sb-hash${c.kind === 'context' ? ' sb-ctx' : ''}" aria-hidden="true">#</span>`;
    const sub = c && c.last_id ? `${nameOf(c.last_email, c.last_name)}: ${(c.last_body || T[lang()].deleted).replace(/\*\*/g, '')}` : (x.person ? (x.person.bot ? T[lang()].notebook : x.person.email) : '');
    const fav = !!(c && c.fav);
    return `<div class="sb-row${unread ? ' sb-unr' : ''}" role="button" tabindex="0" data-conv="${c ? c.id : ''}" data-email="${x.person ? esc(x.person.email) : ''}">${icon}
      <span><span class="sb-rt">${esc(x.name)}</span><span class="sb-rs">${esc(sub)}</span></span>
      <span class="sb-re">${unread ? `<span class="sb-cnt" title="${esc(T[lang()].unread(unread))}">${unread}</span>` : ''}<button type="button" class="sb-ib${fav ? ' sb-faved' : ''}" data-fav="${fav ? 0 : 1}" title="${esc(fav ? T[lang()].unstar : T[lang()].star)}" aria-label="${esc(fav ? T[lang()].unstar : T[lang()].star)}">${ICON.star}</button></span></div>`;
  }
  function renderList() {
    if (!panel || chat.open || chat.view !== 'chat') return;
    const t = T[lang()];
    const head = `<div class="sb-ph"><b>${esc(t.chat)}${totalUnread() ? `<span class="sb-ph-k">${esc(t.unread(totalUnread()))}</span>` : ''}</b>
      <button type="button" class="sb-ib" data-act="popout" title="${esc(t.popout)}" aria-label="${esc(t.popout)}">${ICON.pop}</button></div>`;
    if (chat.failed || !chat.convs) {
      panel.innerHTML = head + `<div class="sb-pl"><p class="sb-pnote">${chat.failed
        ? `${esc(t.noHub)} · <a href="${HUB_URL}/#/~chat" target="_blank" rel="noopener">${esc(t.openHub)}</a>` : '…'}</p></div>`;
      return;
    }
    const meEmail = chat.me?.email;
    const order = (a, b) => !!b.person?.bot - !!a.person?.bot || ((b.conv?.unread || 0) > 0) - ((a.conv?.unread || 0) > 0) || String(b.conv?.last_at || '').localeCompare(String(a.conv?.last_at || '')) || a.name.localeCompare(b.name);
    const dmOf = (email) => chat.convs.find((c) => c.kind === 'dm' && (c.members || []).some((m) => m.email === email));
    const contacts = (chat.people || []).filter((p) => p.email !== meEmail).map((p) => ({ name: pn(p), person: p, conv: dmOf(p.email) }));
    const rooms = chat.convs.filter((c) => c.kind !== 'dm' && (c.joined || c.fav)).map((c) => ({ name: c.title, conv: c }));
    const all = [...contacts, ...rooms];
    const favs = all.filter((x) => x.conv?.fav).sort(order);
    const rest = (list) => list.filter((x) => !x.conv?.fav).sort(order);
    const sec = (label, list) => (list.length ? `<p class="sb-sec">${esc(label)}</p>${list.map(rowHtml).join('')}` : '');
    const ch = rest(rooms);
    panel.innerHTML = head + `<div class="sb-pl">${sec(t.favs, favs)}${sec(t.direct, rest(contacts))}${sec(t.channels, ch)}
      ${!ch.length && !favs.some((x) => !x.person) ? `<p class="sb-pnote">${esc(t.empty)}</p>` : ''}
      <a class="sb-more" href="${HUB_URL}/#/~chat"${HUB ? ' target="_blank" rel="noopener"' : ''}>${esc(t.allChannels)} →</a></div>`;
  }
  const actsLine = (m) => (m.acts && m.acts.length ? `<div class="sb-acts">${m.acts.map((a) => esc(`${nameOf(a.email, a.name)} ${T[lang()].acts[a.kind] || a.kind}`)).join(' · ')}</div>` : '');
  function threadRow(m) {
    const t = T[lang()];
    const n = m.reply_count || 0;
    const sn = String(m.body || m.item?.title || '').replace(/[*_`~>#]/g, '').replace(/\s+/g, ' ').trim();
    return `<button type="button" class="sb-th${m.announce ? ' sb-ann' : ''}" data-thread="${m.id}">${m.announce ? `<span class="sb-ann-tag">📣 ${esc(t.annTag)}</span>` : ''}<b>${esc(m.title || sn.slice(0, 60) || '…')}</b>`
      + `<span>${esc(nameOf(m.author_email, m.author_name))} · ${esc(fmtTime(m.created_at))}${m.title && sn ? ' · ' + esc(sn.slice(0, 80)) : ''}</span>`
      + `<em>${esc(n ? t.replies(n) : t.noReplies)}</em></button>`;
  }
  function msgActs(m) {
    const t = T[lang()];
    if (m.deleted) return '';
    const b = (act, icon, text) => `<button type="button" class="sb-ib" data-mact="${act}" data-m="${m.id}" title="${esc(text)}" aria-label="${esc(text)}">${icon}</button>`;
    return `<span class="sb-macts">${b('mark', ICON.mark, t.bookmark)}${b('task', ICON.task, t.makeTask)}${m.author_email === chat.me?.email ? b('edit', ICON.edit, t.edit) : ''}</span>`;
  }
  const edMark = (m) => (m.edited_at && !m.deleted && m.author_email !== 'andi' ? `<button type="button" class="sb-ed" data-edits="${m.id}" title="${esc(T[lang()].history)}">(${esc(T[lang()].edited)})</button>` : '');
  function rootCard(m) { // the thread itself, on top of its replies
    const t = T[lang()];
    return `<div class="sb-th sb-root${m.announce ? ' sb-ann' : ''}">${msgActs(m)}${m.announce ? `<span class="sb-ann-tag">📣 ${esc(t.annTag)}</span>` : ''}<b>${esc(m.title || '…')}</b><span>${esc(m.author_email === chat.me?.email ? t.you : nameOf(m.author_email, m.author_name))} · ${esc(fmtTime(m.created_at))}${edMark(m)}</span>`
      + `<div class="sb-thb">${m.deleted ? esc(t.deleted) : formatMessage(m.body, m.mentions) + itemCard(m.item, m)}</div>${actsLine(m)}</div>`;
  }
  // ANDi's answer still "thinking" after 90 s will not come (the server gave up): show it as such, stop waiting
  const busyNow = (m) => !!m.pending && Date.now() - new Date(m.edited_at || m.created_at) < 90000;
  function msgHtml(m, prev) {
    const mine = m.author_email === chat.me?.email;
    const showWho = !prev || prev.author_email !== m.author_email || new Date(m.created_at) - new Date(prev.created_at) > 10 * 60 * 1000;
    const t = T[lang()];
    const acts = msgActs(m);
    return `<div class="sb-m${mine ? ' sb-mine' : ''}">${showWho ? `<div class="sb-mw">${esc(mine ? t.you : nameOf(m.author_email, m.author_name))} · ${esc(fmtTime(m.created_at))}</div>` : ''}${acts}
      <div class="sb-mb${m.deleted ? ' sb-del' : ''}${busyNow(m) ? ' sb-busy' : ''}">${m.deleted ? esc(t.deleted) : busyNow(m) ? esc(String(m.body || '').replace(/…$/, '')) : m.pending ? esc(t.andiStuck) : (m.title ? `<div class="sb-mt">${esc(m.title)}</div>` : '') + formatMessage(m.body, m.mentions) + itemCard(m.item, m) + edMark(m)}</div>${actsLine(m)}</div>`;
  }
  function renderConv(keepDraft) {
    andiMood();
    const c = chat.open;
    if (!panel || !c || chat.pick || chat.view !== 'chat') return;
    const t = T[lang()];
    if (chat.hist) { // the versions of an edited message, newest first
      const l = chat.hist.list;
      panel.innerHTML = `<div class="sb-ph"><button type="button" class="sb-ib" data-act="histback" title="${esc(t.back)}" aria-label="${esc(t.back)}">${ICON.back}</button><b>${esc(t.history)}</b></div>`
        + `<div class="sb-msgs">${l ? l.map((v, i) => `<div class="sb-ver${v.current ? ' sb-cur' : ''}"><small>${esc(v.current ? t.now + ' · ' : i === l.length - 1 ? t.original + ' · ' : '')}${esc(fmtTime(v.written_at))}</small>${v.title ? `<b>${esc(v.title)}</b>` : ''}${v.body ? formatMessage(v.body) : ''}</div>`).join('') : '<p class="sb-pnote">…</p>'}</div>`;
      paintDock();
      return;
    }
    const draft = keepDraft ? panel.querySelector('textarea')?.value || '' : '';
    const ttlDraft = keepDraft ? panel.querySelector('.sb-ttl')?.value || '' : '';
    const ed = chat.editing;
    const edRoot = !!ed && c.threaded && !ed.parent_id;
    const fav = !!c.fav;
    const th = chat.thread;
    const newThread = c.threaded && !th;
    const list = th ? `${rootCard(th.root)}<p class="sb-rule">${esc(th.replies.length ? t.replies(th.replies.length) : t.noReplies)}</p>${th.replies.map((m, i) => msgHtml(m, th.replies[i - 1])).join('')}`
      : newThread ? (chat.msgs.length ? chat.msgs.map(threadRow).join('') : `<p class="sb-pnote">${esc(t.noThreads)}</p>`)
      : chat.msgs.length ? chat.msgs.map((m, i) => msgHtml(m, chat.msgs[i - 1])).join('') : `<p class="sb-pnote">${esc(t.noMsgs)}</p>`;
    const ph = th ? t.replyThread : t.reply.replace('…', '');
    panel.innerHTML = `<div class="sb-ph"><button type="button" class="sb-ib" data-act="back" title="${esc(t.back)}" aria-label="${esc(t.back)}">${ICON.back}</button>
      <b>${esc(th ? th.root.title || convTitle(c) : convTitle(c))}</b>
      <button type="button" class="sb-ib${fav ? ' sb-faved' : ''}" data-act="fav" title="${esc(fav ? t.unstar : t.star)}" aria-label="${esc(fav ? t.unstar : t.star)}">${ICON.star}</button>
      <button type="button" class="sb-ib" data-act="popout" title="${esc(t.popout)}" aria-label="${esc(t.popout)}">${ICON.pop}</button></div>
      <div class="sb-msgs">${list}</div>
      ${ed ? `<div class="sb-pend sb-editing"><span>✎ ${esc(edRoot ? t.editingThread : t.editing)}</span><button type="button" class="sb-ib" data-act="unedit" title="${esc(t.cancelEdit)}" aria-label="${esc(t.cancelEdit)}">${ICON.x}</button></div>` : ''}
      ${(newThread && !ed) || edRoot ? `<input class="sb-ttl" type="text" maxlength="120" placeholder="${esc(t.titleReq)}" aria-label="${esc(t.titleReq)}" value="${esc(ttlDraft)}">` : ''}
      ${chat.pending ? `<div class="sb-pend">${itemCard(chat.pending)}<button type="button" class="sb-ib" data-act="unattach" title="${esc(t.remove)}" aria-label="${esc(t.remove)}">${ICON.x}</button></div>` : ''}
      <form class="sb-cmp"><button type="button" class="sb-ib sb-att" data-act="attach" title="${esc(t.attach)}" aria-label="${esc(t.attach)}">${ICON.clip}</button><span class="sb-tw"><textarea rows="1" aria-label="${esc(ph)}"></textarea>${rotHtml(ph + ', ' + t.orTry)}</span>
      <button type="submit" class="sb-ib" title="${esc(t.send)}" aria-label="${esc(t.send)}">${ICON.send}</button></form>`;
    const box = panel.querySelector('.sb-msgs');
    box.scrollTop = box.scrollHeight;
    const ta = panel.querySelector('textarea');
    ta.value = draft;
    paintPanelRot();
    paintDock();
  }
  // the message box grows with its text, up to a few lines, then scrolls; also after a draft or an edit is put in
  function fitTa(ta) {
    if (!ta || !ta.isConnected) return;
    ta.style.height = 'auto';
    if (ta.scrollHeight) ta.style.height = Math.min(140, ta.scrollHeight) + 'px';
  }
  function paintPanelRot() {
    const r = panel?.querySelector('.sb-cmp .sb-rot');
    if (!r) return;
    const ta = panel.querySelector('.sb-cmp textarea');
    r.hidden = !!ta?.value;
    fitTa(ta);
    fillRot(r, T[lang()].rotChat);
  }
  async function markRead() {
    const c = chat.open, last = chat.msgs[chat.msgs.length - 1];
    if (!c || !last) return;
    try { await hubApi(`c/${c.id}/read`, { id: last.id }); } catch (e) { /* next time */ }
    const lc = (chat.convs || []).find((x) => x.id === c.id);
    if (lc) { lc.unread = 0; lc.joined = 1; }
    paintBadge();
  }
  async function openConv(id, email) {
    try {
      if (!id && email) id = (await hubApi('conversations', { kind: 'dm', with: email })).id;
      const c = await hubApi(`c/${id}`);
      chat.open = c; chat.msgs = c.messages || []; chat.pending = null; chat.view = 'chat'; chat.thread = null; chat.lastId = c.last_id || 0;
      chat.editing = null; chat.hist = null;
      chat.editSince = chat.msgs.reduce((a, m) => [a, m.created_at, m.edited_at, m.last_reply_at].filter(Boolean).sort().pop(), '') || '1970-01-01T00:00:00.000Z';
      renderConv();
      if (!touch()) panel.querySelector('textarea')?.focus();
      markRead();
      schedule();
    } catch (e) { chat.failed = true; chat.open = null; renderList(); }
  }
  function closeConv() {
    chat.editing = null; chat.hist = null;
    if (chat.thread) { chat.thread = null; renderConv(true); return; } // from a thread back to the channel's threads
    chat.open = null; chat.msgs = []; chat.pending = null; paintDock(); loadConvs().then(renderList); schedule();
  }
  async function openThread(rootId) {
    if (!chat.open) return;
    chat.editing = null; chat.hist = null;
    try {
      const r = await hubApi(`c/${chat.open.id}/t/${rootId}`);
      chat.thread = { root: r.root, replies: r.replies };
      renderConv();
      if (!touch()) panel.querySelector('textarea')?.focus();
    } catch (e) { toast(T[lang()].failed); }
  }
  // new messages: threads and replies alike; a reply counts on its thread, and shows when that thread is open
  function takeMsgs(fresh) {
    // ANDi's own "…" has arrived: the stand-in shown right after sending goes
    if (fresh.some((m) => m.author_email === 'andi') || chat.msgs.some((m) => m.id === 0 && Date.now() - new Date(m.created_at) > 20000)) chat.msgs = chat.msgs.filter((m) => m.id !== 0);
    for (const m of fresh) {
      if (m.id <= (chat.lastId || 0)) { if (m.edited_at) mergeEdit(m); continue; } // an edit of one already here
      chat.lastId = Math.max(chat.lastId || 0, m.id);
      const has = (list) => list.some((x) => x.id === m.id);
      if (!chat.open.threaded || !m.parent_id) { if (!has(chat.msgs)) chat.msgs.push(m); continue; }
      const root = chat.msgs.find((x) => x.id === m.parent_id);
      if (root && !(chat.thread && has(chat.thread.replies))) { root.reply_count = (root.reply_count || 0) + 1; }
      if (chat.thread && chat.thread.root.id === m.parent_id && !has(chat.thread.replies)) chat.thread.replies.push(m);
    }
  }
  // the chat is on screen: in the side panel (its Chat tab), or ANDi is open
  const chatShown = () => sideCur === 'chat' || !!andi?.classList.contains('sb-on');
  async function poll() {
    if (!chatShown() || document.hidden) return;
    if (chat.open) {
      try {
        const fresh = await hubApi(`c/${chat.open.id}/messages?after=${chat.lastId || 0}&since=${encodeURIComponent(chat.editSince || '1970-01-01T00:00:00.000Z')}`);
        if (fresh.length && chat.open) {
          const wasBusy = andiBusy();
          const box = panel.querySelector('.sb-msgs');
          const atEnd = box && box.scrollHeight - box.scrollTop - box.clientHeight < 40;
          takeMsgs(fresh);
          renderConv(true);
          const b2 = panel.querySelector('.sb-msgs');
          if (b2 && !atEnd) b2.scrollTop = b2.scrollHeight - (box.scrollHeight - box.scrollTop);
          markRead();
          if (wasBusy !== andiBusy()) schedule();
        }
      } catch (e) { /* keep trying */ }
    } else { await loadConvs(); renderList(); }
  }
  // ANDi is still writing an answer in the open conversation (pending): check back often until it's there
  const andiBusy = () => !!chat.open && chat.msgs.some(busyNow);
  // ANDi's face follows the open ANDi conversation: thinking while an answer is pending, talking for a moment after.
  var moodBusy = false, talkTimer = 0; // var: renderConv may run before this line
  function andiMood() {
    const btn = andi?.querySelector('.sb-andi-btn');
    if (!btn) return;
    const busy = andiBusy(); // only ANDi's answers are ever pending
    btn.classList.toggle('sb-think', busy);
    if (moodBusy && !busy) { btn.classList.add('sb-talk'); clearTimeout(talkTimer); talkTimer = setTimeout(() => btn.classList.remove('sb-talk'), 1800); }
    moodBusy = busy;
  }
  function schedule() {
    clearInterval(chat.timer);
    if (andi && chatShown()) chat.timer = setInterval(poll, chat.open ? (andiBusy() ? 1200 : 4000) : 20000);
  }
  // Commands in the panel: /bookmark and /task act on the open thread (or keep the conversation); the others, and
  // /search, open the expanded chat, which has them all.
  function panelCommand(text) {
    const m = /^\/(\w+)\s*([\s\S]*)$/.exec(text);
    if (!m) return false;
    const name = m[1].toLowerCase(), args = m[2].trim();
    const on = chat.thread?.root || null;
    if (name === 'bookmark' || name === 'b') {
      const c = chat.open;
      const item = on ? messageItem(on, c) : { kind: 'link', app: 'hub', ref: 'chat-' + c.id, title: convTitle(c), subtitle: T[lang()].chat, url: `${HUB_URL}/#/~chat/${c.id}` };
      addBookmark(item).then(() => { toast(T[lang()].bookmarked); if (on) logAct(on, 'bookmark'); }, () => toast(T[lang()].failed));
      return true;
    }
    if (name === 'task') { openTaskBox(on || { body: args, author_name: chat.me?.name || '', id: 0, page: `${HUB_URL}/#/~chat/${chat.open.id}` }); return true; }
    popout(chat.open.id, text, on?.id);
    return true;
  }
  async function logAct(m, kind, data) {
    try { const r = await hubApi(`m/${m.id}/activity`, { kind, data }); m.acts = r.acts; if (chat.open && chat.view === 'chat' && !chat.pick) renderConv(true); } catch (e) { /* done anyway */ }
  }
  // Editing one of my messages (a thread's title and first message too): the text box takes it, Send saves.
  function startEdit(m) {
    if (!chat.editing) chat.draft = { body: panel.querySelector('textarea')?.value || '', title: panel.querySelector('.sb-ttl')?.value || '' };
    chat.editing = m;
    renderConv();
    const ta = panel.querySelector('textarea');
    ta.value = m.body || '';
    const ttl = panel.querySelector('.sb-ttl');
    if (ttl) ttl.value = m.title || '';
    paintPanelRot();
    ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length);
  }
  function stopEdit() {
    chat.editing = null;
    renderConv();
    const ta = panel.querySelector('textarea');
    if (ta) ta.value = chat.draft?.body || '';
    const ttl = panel.querySelector('.sb-ttl');
    if (ttl) ttl.value = chat.draft?.title || '';
    chat.draft = null;
    paintPanelRot();
  }
  async function showHist(id) {
    chat.hist = { id, list: null };
    renderConv();
    try { chat.hist.list = await hubApi(`m/${id}/edits`); } catch (e) { chat.hist = null; toast(T[lang()].failed); }
    renderConv();
  }
  function mergeEdit(m) { // the same message wherever it shows (the channel's list, the open thread)
    for (const x of [...chat.msgs, ...(chat.thread ? [chat.thread.root, ...chat.thread.replies] : [])]) {
      if (x.id === m.id) Object.assign(x, { body: m.body, title: m.title, edited_at: m.edited_at, mentions: m.mentions, item: m.item, pending: m.pending });
    }
    if (m.edited_at && m.edited_at > (chat.editSince || '')) chat.editSince = m.edited_at;
  }
  async function saveEdit(form) {
    const m = chat.editing, ta = form.querySelector('textarea'), ttl = panel.querySelector('.sb-ttl');
    const b = { body: ta.value.trim() };
    if (ttl) { b.title = ttl.value.trim(); if (!b.title) { ttl.classList.add('sb-need'); ttl.focus(); toast(T[lang()].needTitle); return; } }
    chat.sending = true;
    try {
      mergeEdit(await hubApi(`m/${m.id}/edit`, b));
      chat.editing = null;
      renderConv();
      const t2 = panel.querySelector('textarea');
      if (t2) t2.value = chat.draft?.body || '';
      chat.draft = null;
      paintPanelRot();
    } catch (e) { toast(T[lang()].failed); } finally { chat.sending = false; }
  }
  async function sendMsg(form) {
    const ta = form.querySelector('textarea');
    const body = ta.value.trim();
    if (!chat.open || chat.sending) return; // a second tap on Send while the first is still on its way
    if (chat.editing) return saveEdit(form);
    if (body.startsWith('/') && panelCommand(body)) { ta.value = ''; paintPanelRot(); return; }
    if (!body && !chat.pending) return;
    const ttlIn = panel.querySelector('.sb-ttl');
    const title = ttlIn?.value.trim() || '';
    if (ttlIn && !title) { ttlIn.classList.add('sb-need'); ttlIn.focus(); toast(T[lang()].needTitle); return; }
    const msg = { body };
    if (chat.pending) msg.item = chat.pending;
    if (title) msg.title = title;
    if (chat.thread) msg.parent_id = chat.thread.root.id;
    ta.disabled = true;
    chat.sending = true;
    form.querySelector('[type="submit"]')?.setAttribute('disabled', '');
    try {
      const m = await hubApi(`c/${chat.open.id}/messages`, msg);
      takeMsgs([m]);
      if (chat.open.kind === 'dm' && (chat.open.members || []).some((x) => x.bot) && body && !body.startsWith('#')) {
        chat.msgs.push({ id: 0, conv_id: chat.open.id, author_email: 'andi', author_name: 'ANDi', body: '…', pending: 1, created_at: new Date().toISOString(), acts: [] });
        schedule();
      }
      ta.value = ''; chat.pending = null;
      if (ttlIn) ttlIn.value = '';
      renderConv();
      panel.querySelector('textarea')?.focus();
    } catch (e) {
      ta.disabled = false;
      form.querySelector('[type="submit"]')?.removeAttribute('disabled');
      ta.placeholder = T[lang()].failed;
    } finally { chat.sending = false; }
  }
  async function toggleFav(id, email, fav) {
    try {
      if (!id && email) id = (await hubApi('conversations', { kind: 'dm', with: email })).id;
      await hubApi(`c/${id}/fav`, { fav: !!fav });
      if (chat.open && chat.open.id === id) { chat.open.fav = fav ? 1 : 0; renderConv(true); }
      await loadConvs();
      renderList();
    } catch (e) { /* stays as it was */ }
  }
  function toast(msg, ms = 1600) {
    const el = document.createElement('div');
    el.className = 'sb-toast';
    el.textContent = msg;
    panel.appendChild(el);
    el.addEventListener('click', () => el.remove());
    setTimeout(() => el.remove(), ms);
  }
  // A list to pick from, inside the panel: things to attach (mode 'attach') or a project for a new task (mode 'task').
  function renderPick() {
    const t = T[lang()], pk = chat.pick;
    const rows = pk.results == null ? `<p class="sb-pnote">${esc(t.searching)}</p>`
      : pk.results.length ? pk.results.map((it, i) => `<div class="sb-prow" role="button" tabindex="0" data-pi="${i}" style="--sb-accent:${KIND_ACCENT[it.kind] || '#afafaf'}"><span class="sb-item-k">${esc(t.kinds[it.kind] || it.kind)}</span><b>${esc(it.title)}</b><span>${esc(it.subtitle || '')}</span></div>`).join('')
      : `<p class="sb-pnote">${esc(pk.mode === 'task' ? t.noProjects : t.nothingFound)}</p>`;
    const extra = pk.mode === 'attach'
      ? `<div class="sb-prow" role="button" tabindex="0" data-act="file" style="--sb-accent:#e1e1e1"><span class="sb-item-k">${esc(t.kinds.file)}</span><b>${esc(HUB === '' ? t.file : t.fileInWindow)}</b><span></span></div>` : '';
    const body = `<div class="sb-ph"><button type="button" class="sb-ib" data-act="pickback" title="${esc(t.back)}" aria-label="${esc(t.back)}">${ICON.back}</button><b>${esc(pk.mode === 'task' ? t.pickProject : t.attachTitle)}</b></div>
      <div class="sb-pick"><input type="text" class="sb-pq" placeholder="${esc(pk.mode === 'task' ? t.findItems.replace(/,.*$/, '…') : t.findItems)}" value="${esc(pk.q)}" autocomplete="off">
      <div class="sb-pl">${extra}${rows}${pk.mode === 'attach' ? `<p class="sb-pnote">${esc(t.pasteLink)}</p>` : ''}</div></div>`;
    const q = panel.querySelector('.sb-pq');
    const caret = q ? q.selectionStart : null;
    panel.innerHTML = body;
    const nq = panel.querySelector('.sb-pq');
    nq.focus();
    if (caret != null) nq.setSelectionRange(caret, caret);
  }
  let pickTimer = 0;
  async function loadPick() {
    const pk = chat.pick;
    if (!pk) return;
    const q = pk.q.trim();
    // a pasted studio link becomes a link item straight away
    if (pk.mode === 'attach' && /^https:\/\/([\w-]+\.)*andhitektura\.com\//.test(q)) {
      pk.results = [{ kind: 'link', app: '', ref: '', title: q.replace(/^https:\/\//, '').slice(0, 120), subtitle: '', url: q }];
      return renderPick();
    }
    try {
      const list = await hubApi(`items?q=${encodeURIComponent(q)}${pk.mode === 'task' ? '&kind=project' : ''}`);
      if (chat.pick === pk) { pk.results = list; renderPick(); }
    } catch (e) { if (chat.pick === pk) { pk.results = []; renderPick(); } }
  }
  function startPick(mode, msg) {
    chat.pick = { mode, msg, q: '', results: null };
    renderPick();
    loadPick();
  }
  function endPick() { chat.pick = null; renderConv(true); panel.querySelector('textarea')?.focus(); }
  async function choosePick(i) {
    const pk = chat.pick, it = pk?.results?.[i];
    if (!it) return;
    if (pk.mode === 'attach') { chat.pending = it; endPick(); return; }
    openTaskForm(taskUrl(it.ref, pk.msg, chat.open));
    if (pk.msg?.id) logAct(pk.msg, 'task', { project: it.title });
    endPick();
  }
  function attachFile() {
    if (HUB !== '') { popout(chat.open?.id); return; }
    const f = document.createElement('input');
    f.type = 'file';
    f.hidden = true;
    document.body.appendChild(f); // some browsers drop the choice of an input that is not in the page
    f.addEventListener('change', async () => {
      const file = f.files[0];
      f.remove();
      if (!file || !chat.open) return;
      if (file.size > 25 * 1024 * 1024) { toast(T[lang()].tooBig); return; }
      toast(T[lang()].uploading);
      try {
        const r = await fetch(`/api/chat/c/${chat.open.id}/files`, { method: 'POST', credentials: 'same-origin',
          headers: { 'Content-Type': 'application/octet-stream', 'X-File-Name': encodeURIComponent(file.name), 'X-File-Type': file.type || 'application/octet-stream' }, body: file });
        if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || r.status);
        chat.pending = await r.json();
        endPick();
      } catch (e) { toast(`${T[lang()].uploadFailed}: ${e.message || e}`, 12000); }
    });
    f.click();
  }
  async function bookmarkMsg(m) {
    try { await addBookmark(messageItem(m, chat.open)); toast(T[lang()].bookmarked); logAct(m, 'bookmark'); } catch (e) { toast(T[lang()].failed); }
  }
  // The side panel: docked at the right of the window, one tab at a time. Bookmarks is built in, then the app's tools
  // (Links, Tree…, their own elements moved in while shown), plus any tab added with addPanelTab.
  const SIDE_KEY = 'sb-side';
  const TOOL_ICON = { bookmarks: 'mark', links: 'link', link: 'link', pins: 'pin', pinned: 'pin', tree: 'tree' };
  const labelOf = (x) => (typeof x.label === 'function' ? x.label() : x.label);
  const utilEl = (u) => (u ? (typeof u.el === 'function' ? u.el() : u.el) : null);
  const remember = (id) => { try { localStorage.setItem(SIDE_KEY, id || ''); } catch (e) { /* private window */ } };
  // (on a phone the panel covers the screen, so a page there always starts with it closed)
  // Nothing remembered yet: the Chat tab, so the chat is open on a first visit. Closing remembers '-' (closed).
  // The person's choice in the hub's Settings (kept here from the last time it was read): 'open' = the default (Toshe,
  // 3 Dec): on a computer the panel starts open on every site, on the tab left open last (Chat the first time);
  // 'hub' = open on the hub only; 'shut' = always shut. (On a phone a page always starts shut.)
  const PANEL_PREF = 'sb-panel-pref';
  const panelPref = () => { try { return localStorage.getItem(PANEL_PREF) || 'open'; } catch (e) { return 'open'; } };
  function syncPanelPref() { // for the next page: read from the hub in the background
    if (!user) return;
    hubApi('prefs').then((p) => { try { if (p?.panel) localStorage.setItem(PANEL_PREF, p.panel); } catch (e) { /* private window */ } }).catch(() => {});
  }
  const remembered = () => {
    if (window.matchMedia('(max-width: 640px)').matches) return '';
    const pref = panelPref();
    if (pref === 'shut') return '';
    if (pref !== 'open' && current !== 'hub') return ''; // projects, atlas, codes open with the panel shut; ANDi opens it
    let v = null;
    try { v = localStorage.getItem(SIDE_KEY); } catch (e) { /* private window */ }
    return v === null || v === '' ? 'chat' : v === '-' ? '' : v;
  };
  function sideTabs() {
    const bm = { id: 'bookmarks', label: () => T[lang()].bookmarks, accent: '#a77ed6', render: renderSideBookmarks };
    return [...extraTabs.filter((x) => x.first), bm, ...utils, ...extraTabs.filter((x) => !x.first)];
  }
  const findTab = (id) => sideTabs().find((x) => x.id === id);
  const iconOf = (x) => x.icon || ICON[TOOL_ICON[x.id]] || ICON.tool;
  function putUtilBack() {
    if (!sideShown) return;
    const { el, mark } = sideShown;
    if (mark.parentNode) mark.replaceWith(el); else el.remove();
    sideShown = null;
  }
  function renderUtils() {
    if (utils.some((u) => u.el)) document.documentElement.classList.add('sb-tools'); // only adds, as sb-search
    if (!tbar) return;
    tbar.innerHTML = sideTabs().map((x) => `<button type="button" class="sb-icon" data-tab="${esc(x.id)}" aria-pressed="${sideCur === x.id}" title="${esc(labelOf(x))}" aria-label="${esc(labelOf(x))}" style="--sb-accent:${esc(x.accent || '#e1e1e1')}">${iconOf(x)}</button>`).join('');
    if (sideCur) paintSideHead();
  }
  function paintSideHead() {
    const t = T[lang()], tabs = sideTabs().filter((x) => x.el || x.render);
    side.style.setProperty('--sb-accent', findTab(sideCur)?.accent || '#555');
    sideTabsEl.innerHTML = tabs.map((x) => `<button type="button" class="sb-stab" role="tab" data-tab="${esc(x.id)}" aria-selected="${sideCur === x.id}" style="--sb-accent:${esc(x.accent || '#e1e1e1')}"><span class="sb-stab-i" aria-hidden="true">${iconOf(x)}</span>${esc(labelOf(x))}</button>`).join('');
    const x = side.querySelector('[data-act="sclose"]');
    x.title = t.close; x.setAttribute('aria-label', t.close);
  }
  // ANDi's box lives in the panel while it is open (its last row), and goes back beside ANDi when it closes. While a
  // conversation is open in the chat tab its own text box is the one, so the dock hides (unless the task form is up).
  let dock = null;
  function paintDock() {
    if (!side || !bub || !andi) return;
    const inSide = !!sideCur;
    if (inSide && bub.parentNode !== dock) dock.appendChild(bub);
    if (!inSide && bub.parentNode !== andi) andi.prepend(bub);
    dock.hidden = !inSide || (sideCur === 'chat' && !!chat.open && !bub.classList.contains('sb-tmode'));
    side.classList.toggle('sb-full', sideCur === 'chat' && !!chat.open); // a conversation fills the phone's screen (CSS)
  }
  // The change between ANDi's box and the panel: the box folds flat and into a dot, the panel opens out of the dot
  // (flat first, then up); closing runs it backwards.
  const calm = () => !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const touch = () => !!window.matchMedia?.('(pointer: coarse)').matches;
  function ghostOf(el) {
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) return null;
    const g = el.cloneNode(true);
    g.classList.add('sb-ghost');
    g.removeAttribute('id');
    g.querySelectorAll('[id]').forEach((x) => x.removeAttribute('id'));
    Object.assign(g.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px', right: 'auto', bottom: 'auto', transformOrigin: '50% 50%' });
    document.body.appendChild(g);
    return { g, r };
  }
  function foldAway(el) { // the box: flat, then a dot; gives the dot's centre
    if (calm() || !el.animate) return null;
    const gh = ghostOf(el);
    if (!gh) return null;
    const { g, r } = gh;
    const a = g.animate([{ transform: 'scale(1,1)', opacity: 1, easing: 'cubic-bezier(.4,0,.2,1)' }, { transform: 'scale(1,.06)', easing: 'cubic-bezier(.4,0,.2,1)', opacity: 1, offset: .55 }, { transform: 'scale(.02,.06)', opacity: .9 }],
      { duration: 240, fill: 'forwards' });
    a.finished.then(() => g.remove(), () => g.remove());
    return { x: r.left + r.width / 2, y: r.top + r.height / 2, done: a.finished.catch(() => {}) };
  }
  function clipAt(el, x, y) { // clip-path steps from a dot at (x, y) to the whole box: dot, a flat line, then all of it
    const r = el.getBoundingClientRect();
    const dx = Math.min(Math.max(x - r.left, 6), r.width - 6), dy = Math.min(Math.max(y - r.top, 6), r.height - 6);
    const dot = `inset(${dy - 3}px ${r.width - dx - 3}px ${r.height - dy - 3}px ${dx - 3}px round 50%)`;
    const line = `inset(${dy - 2}px 0px ${r.height - dy - 2}px 0px round 2px)`;
    const e = 'cubic-bezier(.4,0,.2,1)';
    return [{ clipPath: dot, easing: e }, { clipPath: line, offset: .35, easing: e }, { clipPath: 'inset(0px 0px 0px 0px round 14px)' }];
  }
  function animateOpen(f) { // f: the folded box's dot, else the panel opens out of ANDi
    if (calm() || !side.animate) return;
    const r = andi?.querySelector('.sb-andi-btn')?.getBoundingClientRect();
    const x = f ? f.x : r ? r.left + r.width / 2 : innerWidth - 40, y = f ? f.y : r ? r.top + r.height / 2 : innerHeight - 40;
    side.animate(clipAt(side, x, y), { duration: 420, delay: f ? 200 : 0, fill: 'backwards' });
  }
  function animateClose() {
    if (calm() || !side?.animate || side.hidden) return;
    const gh = ghostOf(side);
    if (!gh) return;
    const x = gh.r.left + gh.r.width * .6, y = gh.r.bottom - 30; // towards where ANDi's box comes back
    const steps = clipAt(side, x, y).reverse().map((k, i, all) => ({ clipPath: k.clipPath, offset: i === 1 ? .65 : i / (all.length - 1), easing: 'cubic-bezier(.4,0,.2,1)' }));
    const a = gh.g.animate(steps, { duration: 320, fill: 'forwards' });
    a.finished.then(() => gh.g.remove(), () => gh.g.remove());
    return a.finished.catch(() => {});
  }
  function unfoldBox(after) { // the box back beside ANDi, opening out of a dot
    if (!bub || calm() || !bub.animate) return;
    const show = () => { if (!bub.getBoundingClientRect().width) return; bub.animate([{ transform: 'scale(.02,.06)', opacity: .9, easing: 'cubic-bezier(.4,0,.2,1)' }, { transform: 'scale(1,.06)', opacity: 1, offset: .45, easing: 'cubic-bezier(.4,0,.2,1)' }, { transform: 'scale(1,1)', opacity: 1 }], { duration: 280, fill: 'backwards' }); };
    if (after) { bub.style.visibility = 'hidden'; after.then(() => { bub.style.visibility = ''; show(); }); } else show();
  }
  function openSide(id) {
    const tab = findTab(id);
    if (!tab) return false;
    if (!tab.el && !tab.render) { if (tab.onClick) { tab.onClick(); return true; } return false; }
    const el = tab.el ? utilEl(tab) : null;
    if (tab.el && !el) return false;
    if (!side) mountSide();
    const opening = side.hidden;
    const boxShown = opening && bub && bub.parentNode === andi && bub.getBoundingClientRect().width > 0 ? bub : null;
    if (!sideShown || sideShown.el !== el) putUtilBack();
    sideCur = id;
    sideBody.replaceChildren();
    if (el) {
      const mark = document.createComment('studio-bar: ' + id);
      el.before(mark);
      sideShown = { el, mark };
      sideBody.appendChild(el);
      el.inert = false;
      el.hidden = false;
    } else {
      try { tab.render(sideBody); } catch (e) { /* the tab's own */ }
    }
    const folded = boxShown ? foldAway(boxShown) : null;
    side.hidden = false;
    document.documentElement.classList.add('sb-side-on');
    remember(id);
    renderUtils();
    if (andi) schedule();
    lastTab = id;
    paintDock();
    if (opening) animateOpen(folded);
    if (andi && !andi.classList.contains('sb-on')) setOpen(true, true); // the box widens with the panel
    try { tab.onShow?.(); } catch (e) { /* the app's own */ }
    return true;
  }
  function closeSide(keep) {
    if (!side || !sideCur) return;
    const folded = keep ? null : animateClose();
    putUtilBack();
    sideCur = null;
    side.hidden = true;
    sideBody.replaceChildren();
    document.documentElement.classList.remove('sb-side-on');
    if (!keep) remember('-');
    renderUtils();
    if (andi) schedule();
    paintDock();
    if (andi && !keep && !input.value && !target) setOpen(false); // and narrows with it
    if (folded) unfoldBox(folded);
  }
  // ANDi's button: the panel and the wide box open together, and close together.
  let lastTab = '';
  function toggleAndi(on, quiet) {
    if (on === undefined) on = !(sideCur || andi?.classList.contains('sb-on'));
    if (!on) { closeSide(); if (andi) setOpen(false); return; }
    const id = [lastTab, chatHere() ? 'chat' : '', 'bookmarks'].find((x) => x && findTab(x));
    if (!sideCur && id) openSide(id);
    if (andi) setOpen(true, quiet);
  }
  // Keyboard shortcuts, outside text boxes and without Ctrl/Alt/Cmd (those stay the browser's): see T.keys.
  const KEY_TAB = { c: 'chat', b: 'bookmarks', l: 'links', t: 'tree' };
  let keysBox = null;
  function toggleKeys(on) {
    if (!keysBox) {
      keysBox = document.createElement('div');
      keysBox.className = 'sb-keys';
      keysBox.setAttribute('role', 'dialog');
      keysBox.hidden = true;
      document.body.appendChild(keysBox);
      document.addEventListener('click', (e) => { if (!keysBox.hidden && !keysBox.contains(e.target)) keysBox.hidden = true; });
    }
    if (on === undefined) on = keysBox.hidden;
    if (on) {
      const t = T[lang()];
      const kbd = (k) => k.split(/\s+/).map((x) => `<kbd>${esc(x)}</kbd>`).join(' ');
      keysBox.setAttribute('aria-label', t.keysTitle);
      keysBox.innerHTML = `<b>${esc(t.keysTitle)}</b><p>${esc(t.keysNote)}</p><dl>${t.keys.filter(([, , id]) => !id || findTab(id)).map(([k, d]) => `<dt>${kbd(k)}</dt><dd>${esc(d)}</dd>`).join('')}</dl>`;
    }
    keysBox.hidden = !on;
  }
  function onShortcut(e) {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
    const el = e.target;
    if (el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))) return;
    if (e.key === 'Escape' && keysBox && !keysBox.hidden) { keysBox.hidden = true; return; }
    if (document.documentElement.classList.contains('sb-modal') || dlg?.open) return;
    const k = e.key;
    if (k === 'Escape' && sideCur) { toggleAndi(false); return; }
    if (k === '?') { e.preventDefault(); toggleKeys(); return; }
    if (e.shiftKey) return;
    if (k === 'a' && andi) { toggleAndi(undefined, true); } // without focus, so the other keys keep working; / writes
    else if (KEY_TAB[k] && findTab(KEY_TAB[k])) {
      const id = KEY_TAB[k];
      if (sideCur === id) toggleAndi(false); else { openSide(id); }
    } else if ((k === '[' || k === ']') && sideCur) {
      const tabs = sideTabs().filter((x) => x.el || x.render), i = tabs.findIndex((x) => x.id === sideCur);
      openSide(tabs[(i + (k === ']' ? 1 : tabs.length - 1)) % tabs.length].id);
    } else return;
    e.preventDefault();
  }
  function mountSide() {
    side = document.createElement('aside');
    side.className = 'sb-side';
    side.hidden = true;
    side.innerHTML = `<div class="sb-sh"><div class="sb-stabs" role="tablist"></div><button type="button" class="sb-ib" data-act="sclose">${ICON.x}</button></div><div class="sb-sbody" role="tabpanel"></div><div class="sb-dock" hidden></div>`;
    sideTabsEl = side.querySelector('.sb-stabs');
    sideBody = side.querySelector('.sb-sbody');
    dock = side.querySelector('.sb-dock');
    document.body.appendChild(side);
    side.querySelector('.sb-sh').addEventListener('click', (e) => {
      if (e.target.closest('[data-act="sclose"]')) return closeSide();
      const b = e.target.closest('[data-tab]');
      if (b && b.dataset.tab !== sideCur) openSide(b.dataset.tab);
    });
    sideBody.addEventListener('click', (e) => {
      if (sideCur !== 'bookmarks') return; // an app's tool: the app's own
      const lb = e.target.closest('[data-linkbm]');
      if (lb) { const b = (bmList || []).find((x) => String(x.id) === lb.dataset.linkbm); if (b) linkToProject(b.item); return; }
      const unmark = e.target.closest('[data-unmark]');
      if (unmark) removeBookmark(unmark.dataset.unmark).catch(() => {});
      if (e.target.closest('[data-act="bmcopy"]')) copyBookmarks();
    });
    side.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !e.defaultPrevented) { e.stopPropagation(); closeSide(); tbar?.querySelector('[aria-pressed]')?.focus(); } });
  }
  // Bookmarks: in the hub per person; on the public codes site (no hub) in this browser's localStorage.
  const BM_LOCAL = 'sb-bookmarks';
  const bmHere = () => !chatHere();
  let bmList = null, bmText = null;
  const bmSubs = [];
  const bmRead = () => { try { const l = JSON.parse(localStorage.getItem(BM_LOCAL) || '[]'); return Array.isArray(l) ? l : []; } catch (e) { return []; } };
  const bmWrite = (l) => { try { localStorage.setItem(BM_LOCAL, JSON.stringify(l.slice(0, 200))); } catch (e) { /* private window */ } };
  function bmChanged() {
    for (const fn of bmSubs) { try { fn(bmList || []); } catch (e) { /* the app's own */ } }
    if (sideCur === 'bookmarks' && sideBody) renderSideBookmarks(sideBody, true);
  }
  let bmLoading = null;
  function loadBookmarks(force) {
    if (bmList && !force) return Promise.resolve(bmList);
    if (bmHere()) { bmList = bmRead(); return Promise.resolve(bmList); }
    if (!bmLoading) bmLoading = hubApi('bookmarks').then((l) => { bmList = l; return l; }).finally(() => { bmLoading = null; });
    return bmLoading;
  }
  const bmSame = (a, b) => !!a && !!b && a.url === b.url;
  async function addBookmark(item) {
    if (bmHere()) {
      bmList = [{ id: 'l' + Date.now().toString(36), created_at: new Date().toISOString(), item }, ...bmRead().filter((b) => !bmSame(b.item, item))];
      bmWrite(bmList);
    } else {
      await hubApi('bookmarks', { item });
      await loadBookmarks(true);
    }
    bmChanged();
  }
  async function removeBookmark(id) {
    if (bmHere()) { bmList = bmRead().filter((b) => String(b.id) !== String(id)); bmWrite(bmList); }
    else { await hubApi(`bookmarks/${id}/delete`, {}); await loadBookmarks(true); }
    bmChanged();
  }
  async function toggleBookmark(item) {
    const l = await loadBookmarks();
    const had = l.filter((b) => bmSame(b.item, item));
    if (had.length) { for (const b of had) await removeBookmark(b.id); toast(T[lang()].unbookmarked); return false; }
    await addBookmark(item);
    toast(T[lang()].bookmarked);
    return true;
  }
  async function copyBookmarks() {
    const list = bmList || [];
    const parts = [];
    for (const b of list) {
      let text = null;
      try { text = bmText ? await bmText(b.item) : null; } catch (e) { text = null; }
      parts.push(text || [b.item.title, b.item.subtitle, b.item.url].filter(Boolean).join('\n'));
    }
    try { await navigator.clipboard.writeText(parts.join('\n\n')); toast(T[lang()].copied(list.length)); } catch (e) { toast(T[lang()].failed); }
  }
  async function renderSideBookmarks(body, fresh) {
    const t = T[lang()];
    if (!fresh) body.innerHTML = `<div class="sb-pl"><p class="sb-pnote">…</p></div>`;
    let list;
    try { list = fresh ? bmList || [] : await loadBookmarks(true); } catch (e) {
      if (sideCur === 'bookmarks') body.innerHTML = `<div class="sb-pl"><p class="sb-pnote">${esc(t.noHub)} · <a href="${HUB_URL}/" target="_blank" rel="noopener">${esc(t.openHub)}</a></p></div>`;
      return;
    }
    if (sideCur !== 'bookmarks') return;
    body.innerHTML = `<div class="sb-pl">${list.length ? `<div class="sb-bmh">${bmHere() ? `<span>${esc(t.bmHere)}</span>` : '<span></span>'}<button type="button" data-act="bmcopy">${esc(t.copyAll)}</button></div>` : ''}${list.length ? list.map((b) => `<div class="sb-bm">${itemCard(b.item)}<button type="button" class="sb-ib" data-linkbm="${b.id}" title="${esc(t.linkProject)}" aria-label="${esc(t.linkProject)}">${ICON.link}</button><button type="button" class="sb-ib" data-unmark="${b.id}" title="${esc(t.remove)}" aria-label="${esc(t.remove)}">${ICON.x}</button></div>`).join('')
      : `<p class="sb-pnote">${esc(t.noBookmarks)}</p>`}</div>`;
  }
  // The chat panel above ANDi only ever shows the chat now; the old tool views fall back to it.
  function showView(v) {
    chat.view = 'chat';
    chat.pick = null;
    if (chat.open) renderConv(true);
    else renderList();
  }

  function mountPanel() {
    const stack = document.createElement('div');
    stack.className = 'sb-stack';
    stack.innerHTML = '<section class="sb-panel" aria-live="polite"></section>';
    andi.appendChild(stack);
    panel = stack.querySelector('.sb-panel');
    badge = document.createElement('span');
    badge.className = 'sb-andi-n';
    badge.hidden = true;
    andi.querySelector('.sb-andi-btn').appendChild(badge);
    // The chat lives in the side panel, as its first tab (open by default); ANDi keeps the bubble.
    if (chatHere()) {
      extraTabs = extraTabs.filter((x) => x.id !== 'chat');
      extraTabs.unshift({ id: 'chat', label: () => T[lang()].chat, accent: '#f0c84b', icon: ICON.chat, el: () => panel, first: true,
        onShow: () => { if (chat.open) renderConv(true); else { renderList(); loadConvs().then(() => { if (sideCur === 'chat' && !chat.open) renderList(); }); } } });
    }
    renderUtils();
    panel.addEventListener('click', (e) => {
      if (e.target.closest?.('.sb-ubody')) return; // inside an app's tool: the app's own
      const fav = e.target.closest('[data-fav]');
      if (fav) {
        e.stopPropagation();
        const row = fav.closest('.sb-row');
        return toggleFav(Number(row.dataset.conv) || null, row.dataset.email, fav.dataset.fav === '1');
      }
      const mact = e.target.closest('[data-mact]');
      if (mact) {
        const id = Number(mact.dataset.m);
        const m = chat.msgs.find((x) => x.id === id) || (chat.thread && (chat.thread.root.id === id ? chat.thread.root : chat.thread.replies.find((x) => x.id === id)));
        if (m && mact.dataset.mact === 'mark') bookmarkMsg(m);
        if (m && mact.dataset.mact === 'task') openTaskBox(m, chat.open);
        if (m && mact.dataset.mact === 'edit') startEdit(m);
        return;
      }
      const eh = e.target.closest('[data-edits]');
      if (eh) return showHist(Number(eh.dataset.edits));
      const ap = e.target.closest('[data-apply]');
      if (ap) {
        const id = Number(ap.dataset.apply);
        const m = chat.msgs.find((x) => x.id === id);
        if (!m || ap.disabled) return;
        ap.disabled = true; ap.textContent = T[lang()].applying;
        applyChanges(id, m.item).then((r) => { mergeEdit(r); renderConv(true); }, () => { ap.disabled = false; ap.textContent = T[lang()].apply; toast(T[lang()].failed); });
        return;
      }
      const dr = e.target.closest('[data-draft]');
      if (dr) {
        e.preventDefault();
        let d = null;
        try { d = JSON.parse(dr.dataset.draft); } catch (err) { return; }
        return openTaskBox({ id: 0, conv_id: 0, body: d.title || '', prefill: d }, null);
      }
      const thr = e.target.closest('[data-thread]');
      if (thr) return openThread(Number(thr.dataset.thread));
      const prow = e.target.closest('[data-pi]');
      if (prow) return choosePick(Number(prow.dataset.pi));
      const act = e.target.closest('[data-act]')?.dataset.act;
      if (act === 'attach') return startPick('attach');
      if (act === 'pickback') return endPick();
      if (act === 'unattach') { chat.pending = null; renderConv(true); return; }
      if (act === 'file') return attachFile();
      if (act === 'tochat') return showView('chat');
      if (act === 'back') return closeConv();
      if (act === 'unedit') return stopEdit();
      if (act === 'histback') { chat.hist = null; renderConv(true); return; }
      if (act === 'popout') { popout(chat.open?.id); return; }
      if (act === 'fav' && chat.open) return toggleFav(chat.open.id, null, !chat.open.fav);
      const row = e.target.closest('.sb-row');
      if (row) openConv(Number(row.dataset.conv) || null, row.dataset.email);
    });
    panel.addEventListener('keydown', (e) => {
      if (e.target.closest?.('.sb-ubody')) return; // inside an app's tool: the app's own
      const row = e.target.closest?.('.sb-row');
      if (row && (e.key === 'Enter' || e.key === ' ') && e.target === row) { e.preventDefault(); openConv(Number(row.dataset.conv) || null, row.dataset.email); }
      const prow = e.target.closest?.('[data-pi]');
      if (prow && (e.key === 'Enter' || e.key === ' ') && e.target === prow) { e.preventDefault(); choosePick(Number(prow.dataset.pi)); }
      if (e.target.classList?.contains('sb-pq')) {
        if (e.key === 'Enter') { e.preventDefault(); choosePick(0); }
        if (e.key === 'Escape') { e.stopPropagation(); endPick(); }
      }
      if (e.target.classList?.contains('sb-ttl') && e.key === 'Enter') { e.preventDefault(); panel.querySelector('textarea')?.focus(); }
      if (e.target.tagName === 'TEXTAREA') {
        if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && matchMedia('(pointer: fine)').matches) { e.preventDefault(); sendMsg(e.target.form); } // on a phone Enter is a new line; Send sends
        if (e.key === 'Escape') { e.stopPropagation(); if (chat.editing) stopEdit(); else closeConv(); }
      }
    });
    panel.addEventListener('input', (e) => {
      if (e.target.closest?.('.sb-ubody')) return; // inside an app's tool: the app's own
      if (e.target.classList.contains('sb-pq') && chat.pick) {
        chat.pick.q = e.target.value;
        clearTimeout(pickTimer);
        pickTimer = setTimeout(loadPick, 200);
        return;
      }
      if (e.target.classList.contains('sb-ttl')) { e.target.classList.remove('sb-need'); return; }
      if (e.target.tagName !== 'TEXTAREA') return;
      paintPanelRot();
      fitTa(e.target);
    });
    panel.addEventListener('submit', (e) => { if (e.target.closest('.sb-ubody')) return; e.preventDefault(); sendMsg(e.target); });
    // the unread count on ANDi, kept fresh while the page is in front
    const tick = () => { if (document.visibilityState === 'visible' && !chatShown()) loadConvs(); };
    setTimeout(loadConvs, 1200);
    chat.badgeTimer = setInterval(tick, 60000);
    document.addEventListener('visibilitychange', tick);
  }

  // <html class="sb-search">: ANDi's bubble searches this app, so the app can hide its own search bar
  // (it only ever adds: the app's index.html may start with the class, so the old search bar never flashes on load)
  function paintSearchClass() { if (searchFn && andi) document.documentElement.classList.add('sb-search'); }
  function setOpen(on, quiet) {
    andi.classList.toggle('sb-on', on);
    andi.querySelector('.sb-andi-btn').setAttribute('aria-expanded', String(on));
    if (on) {
      if (chat.open) renderConv(true); else { renderList(); loadConvs().then(renderList); }
      if (!quiet && !chat.open && chat.view === 'chat' && !touch()) input.focus(); // on a phone: no keyboard until a tap in the box
    } else { sug.hidden = true; andi.classList.remove('sb-sugon'); input.blur(); }
    schedule();
  }
  function mountAndi() {
    if (me?.dataset.andi === '0') return;
    andi = document.createElement('div');
    andi.className = 'sb-andi';
    andi.innerHTML = `<div class="sb-bub"><ul class="sb-sug" role="listbox" hidden></ul><div class="sb-bub-box"><span class="sb-bub-to" hidden></span><span class="sb-tw"><input class="sb-bub-in" type="text" autocomplete="off" spellcheck="false" enterkeyhint="send">${rotHtml('')}</span></div></div>`
      + `<button type="button" class="sb-andi-btn" aria-expanded="false">${ANDI}</button>`;
    document.body.appendChild(andi);
    mountPanel();
    bub = andi.querySelector('.sb-bub'); input = andi.querySelector('.sb-bub-in'); sug = andi.querySelector('.sb-sug'); toChip = andi.querySelector('.sb-bub-to');
    const btn = andi.querySelector('.sb-andi-btn');
    const paintBtn = () => { btn.title = T[lang()].andi; btn.setAttribute('aria-label', T[lang()].andi); input.setAttribute('aria-label', input.placeholder); };
    btn.addEventListener('click', () => toggleAndi());
    input.addEventListener('focus', () => andi.classList.add('sb-on'));
    input.addEventListener('input', () => { sel = 0; paintBubRot(); suggest(); });
    setInterval(() => { if (!document.hidden) rollHints(); }, 3200);
    input.addEventListener('keydown', (e) => {
      if (!sug.hidden && shown.length && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
        e.preventDefault(); sel = (sel + (e.key === 'ArrowDown' ? 1 : shown.length - 1)) % shown.length; suggest(); return;
      }
      if (e.key === 'Enter' && /^\/\w+\s/.test(input.value) && shown[0]?.kind !== 'result') { e.preventDefault(); submit(); return; }
      if ((e.key === 'Enter' || e.key === 'Tab') && !sug.hidden && shown.length) { e.preventDefault(); pick(sel); return; }
      if (e.key === 'Enter') { e.preventDefault(); submit(); return; }
      if (e.key === 'Backspace' && !input.value && target) { target = null; paintTarget(); return; }
      if (e.key === 'Escape') { e.stopPropagation(); if (!sug.hidden) { sug.hidden = true; andi.classList.remove('sb-sugon'); } else { toggleAndi(false); andi.querySelector('.sb-andi-btn').focus(); } }
    });
    sug.addEventListener('mousedown', (e) => { const li = e.target.closest('li[data-i]'); if (li) { e.preventDefault(); pick(Number(li.dataset.i)); } });
    toChip.addEventListener('click', () => { target = null; paintTarget(); input.focus(); });
    document.addEventListener('click', (e) => {
      if (!andi.contains(e.target) && !sideCur && !tf && e.target.isConnected && !dlg?.open && andi.classList.contains('sb-on') && !input.value && !target && !panel.querySelector('textarea')?.value) setOpen(false);
    });
    // Ctrl/Cmd+K: ANDi's search
    document.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 'k') { e.preventDefault(); setOpen(true); input.focus(); input.select(); }
    }, true);
    // "/" from anywhere that isn't a text field opens the bubble
    document.addEventListener('keydown', (e) => {
      if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return;
      const t = e.target;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      e.preventDefault(); setOpen(true);
    });
    new MutationObserver(() => { paintTarget(); paintBtn(); renderUtils(); if (chatShown()) (chat.open ? renderConv(true) : renderList()); }).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
    paintDock(); // the panel may have opened before the box was here
    paintTarget(); paintBtn(); paintSearchClass();
    // Out of the way of the app's modals (projects' task drawer + scrim, any open <dialog>), so their buttons stay free.
    const MODAL = '.scrim, dialog[open]:not(.sb-dlg), [aria-modal="true"]:not([hidden])';
    let modalQ = 0;
    const paintModal = () => { modalQ = 0; document.documentElement.classList.toggle('sb-modal', !!document.querySelector(MODAL)); };
    new MutationObserver(() => { if (!modalQ) modalQ = requestAnimationFrame(paintModal); })
      .observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['open', 'hidden', 'aria-modal'] });
    paintModal();
  }

  function mount() {
    const style = document.createElement('style');
    style.textContent = css;
    document.head.appendChild(style);
    // Phone keyboards: where the keyboard only covers the page (iPhone, and Android without resizes-content), the
    // visible part (visualViewport) shrinks but fixed boxes stay put. While a keyboard is up the side panel and the
    // chat popup are fitted to what is visible, so the text box stays above the keyboard.
    const vv = window.visualViewport;
    if (vv) {
      let kbQ = 0;
      const fitKb = () => {
        kbQ = 0;
        const r = document.documentElement;
        const kb = innerHeight - vv.height > 120;
        r.classList.toggle('sb-kb', kb);
        if (kb) { r.style.setProperty('--sb-vvt', Math.max(0, vv.offsetTop) + 'px'); r.style.setProperty('--sb-vvh', vv.height + 'px'); r.style.setProperty('--sb-kbb', Math.max(0, innerHeight - vv.offsetTop - vv.height) + 'px'); }
      };
      const kbSoon = () => { if (!kbQ) kbQ = requestAnimationFrame(fitKb); };
      vv.addEventListener('resize', kbSoon);
      vv.addEventListener('scroll', kbSoon);
      fitKb();
    }

    const brandSlot = document.querySelector('[data-studio-brand]');
    if (brandSlot) {
      // One button that shows the language in use and switches to the other, as on andhitektura.com.
      const lb = document.createElement('button');
      lb.type = 'button';
      lb.className = 'sb-lang';
      const paintLang = () => { lb.textContent = lang().toUpperCase(); lb.title = `${lang().toUpperCase()} → ${T[lang()].lang}`; lb.setAttribute('aria-label', T[lang()].lang); };
      lb.addEventListener('click', () => setLang(lang() === 'mk' ? 'en' : 'mk'));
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

    // The globe used to sit here; the studio's website is now the last entry in the logo's menu.
    document.querySelector('[data-studio-switch]')?.remove();

    const profSlot = document.querySelector('[data-studio-profile]');
    if (profSlot) {
      prof = document.createElement('button');
      prof.type = 'button';
      prof.className = 'sb-prof';
      popProf = document.createElement('div');
      popProf.className = 'sb-pop';
      popProf.hidden = true;
      // the side panel's tabs, as icons left of the profile
      tbar = document.createElement('span');
      tbar.className = 'sb-tbar';
      tbar.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-tab]');
        if (!btn) return;
        if (sideCur === btn.dataset.tab) closeSide(); else openSide(btn.dataset.tab);
      });
      profSlot.replaceWith(tbar, prof);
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
    renderUtils();
    document.addEventListener('keydown', onShortcut);
    if (remembered() && findTab(remembered())) openSide(remembered()); // the tab left open on the last page
    new MutationObserver(() => { renderSwitch(); renderProfile(); fit(); renderUtils(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
    loadLangPref();
  }

  // Primary language: one choice per person, kept in the hub (GET / POST /api/chat/prefs {lang}), so it follows them
  // to every studio site and device. Each page starts in it; the EN/MK button and the hub's Settings page change it.
  // Names follow too: every page shows a person's name for its language (name_en / name_mk).
  let langPrefDone = false;
  function switchLang(l) { // the page switches (the app's own handler, which re-renders); without one only <html lang>
    if ((l !== 'en' && l !== 'mk') || l === lang()) return;
    if (langFn) langFn(); else document.documentElement.lang = l;
  }
  function setLang(l) {
    if (l !== 'en' && l !== 'mk') return;
    switchLang(l);
    langPrefDone = true; // a choice made on this page wins over a preference still loading
    hubApi('prefs', { lang: l }).catch(() => {}); // signed out of the hub, or offline: the page still switches
  }
  function loadLangPref() {
    const apply = () => hubApi('prefs').then((r) => { if (!langPrefDone && r && r.lang) switchLang(r.lang); langPrefDone = true; }).catch(() => {});
    // the apps hand over their language handler (onLang) when the page has loaded
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(apply, 0));
    else setTimeout(apply, 0);
  }

  window.studioBar = {
    setUser(u) { user = u && (u.name || u.name_en || u.name_mk || u.email) ? { name: u.name || '', name_en: u.name_en || '', name_mk: u.name_mk || '', email: u.email || '' } : null; renderProfile(); fit(); },
    personName: (p) => pn(p),
    setMenu(list) { items = Array.isArray(list) ? list.filter((x) => x && x.label) : []; renderProfile(); },
    setStaff(v) { staff = !!v; renderSwitch(); renderProfile(); },
    onLang(fn) { langFn = typeof fn === 'function' ? fn : null; },
    setLang, // the hub's Settings page: change the primary language (saved for the person, and this page switches)
    onSearch(fn) { searchFn = typeof fn === 'function' ? fn : null; if (input) placeholder(); paintSearchClass(); },
    formatMessage,
    itemCard,
    applyChanges,
    setUtilities(list) {
      utils = Array.isArray(list) ? list.filter((u) => u && u.label) : [];
      if (sideCur && !findTab(sideCur)) closeSide(true);
      renderUtils();
      if (!sideCur && remembered() && findTab(remembered())) openSide(remembered()); // the tab left open on the last page
    },
    showUtility(id) { return openSide(id); },
    linkToProject,
    toggleBookmark,
    addBookmark,
    isBookmarked(url) { return !!(bmList || []).some((b) => b.item?.url === url); },
    onBookmarks(fn) {
      if (typeof fn !== 'function') return;
      bmSubs.push(fn);
      loadBookmarks().then(() => fn(bmList || []), () => {});
    },
    setBookmarkText(fn) { bmText = typeof fn === 'function' ? fn : null; },
    addPanelTab(tab, opts) {
      if (!tab || !tab.id || !tab.label) return;
      extraTabs = extraTabs.filter((x) => x.id !== tab.id).concat({ ...tab, first: !!opts?.first });
      renderUtils();
      if (!sideCur && remembered() === tab.id) openSide(tab.id);
    },
    openPanel(id) { return openSide(id); },
    closePanel() { closeSide(); },
    panelTab() { return sideCur; },
  };
  window.studioSwitch = window.studioBar; // the old name, for apps not yet updated
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount);
  else mount();
})();
