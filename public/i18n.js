// Translations. To add a language: add a block here with the same keys, and its code to LANGS.
// Missing keys fall back to English.
export const LANGS = { en: 'English', es: 'Español' };
const D = {
  en: {
    homeTitle: 'Timedstage: keep every speaker on time', h1: 'Keep every speaker on time.',
    lead: 'One countdown, shown on every screen: the stage monitor, the crew, the control desk. Works in any browser. No signup.',
    cta: 'Start a free timer', creating: 'Creating...', ctaHint: 'Takes 5 seconds. You get a private control link and a screen link for the stage.',
    demoMsg: 'Please wrap up',
    s1: '1. Create a room', s1d: 'One click. Add your talks and how long each one gets.',
    s2: '2. Open the stage screen', s2d: 'Put it fullscreen on the monitor the speaker can see.',
    s3: '3. Press Start', s3d: 'Change the time, send a message ("2 minutes left"), or jump to the next talk, from your phone or laptop.',
    agenda: 'Agenda', agendaHint: 'What is on now and what comes next. Updates live.', now: 'NOW', control: 'Control panel',
    notCtl: 'This is not a control link', notCtlD: 'The control link has a secret key at the end (<code>?key=...</code>). Open the one you saved when you created the room, or create a new room from the home page.', goHome: 'Go to home',
    eventName: 'Event name', copy: 'Copy', copied: 'Copied ✓', open: 'Open',
    shareT: 'Share screens', shareS: 'Stage screen for the speaker, agenda for the crew',
    stageScreen: 'Stage screen', stageD: 'Open it fullscreen on the speaker monitor. Viewers cannot change anything.',
    agendaD: 'List of talks with the current one highlighted.',
    ctlLink: 'Your control link (private)', ctlD: 'This page. Anyone with it can control the timer. Save it: it is the only way back in.',
    opts: 'Stage screen options', howT: 'How this works', howS: '30 seconds',
    how1: 'Open the <b>stage screen</b> on the speaker\'s monitor (see Share screens, press F11 for fullscreen).',
    how2: 'Press <b>Start</b>. The stage screen counts down by itself.', how3: 'Type a <b>message</b> for the speaker, press Show.', how4: '<b>Next talk</b> moves to the following one.',
    pause: '⏸ Pause', start: '▶ Start', next: 'Next talk ⏭', more: 'More', prev: '⏮ Previous talk', reset: '↺ Restart this talk', plus1: '+1 min', minus1: '−1 min',
    schedule: 'Schedule', runTalk: 'Run this talk now', talkTitle: 'Talk title', speaker: 'Speaker', timeLbl: 'Time, minutes:seconds', timeTip: 'Minutes:seconds', talkOpts: 'Talk options',
    type: 'Type', auto: 'Start next automatically', schedStart: 'Schedule start time', up: '↑ Move up', down: '↓ Move down', del: 'Delete talk', addTalk: '+ Add a talk',
    timeHelp: 'Time is minutes:seconds (10:00 or 5:30; a plain number means minutes).', schedAt: 'Scheduled start', cancel: 'cancel',
    msgT: 'Message to the speaker', msgPh: 'e.g. "2 minutes left"', showStage: 'Show on stage', update: 'Update', hide: 'Hide', msgOpt: 'Color, flash and quick messages',
    cWhite: 'White', cGreen: 'Green: all good', cYellow: 'Yellow: warning', cRed: 'Red: stop', flash: 'Flash',
    q5: '5 min left', q2: '2 min left', q1: '1 min left', qWrap: 'Wrap up',
    keys: 'Keyboard: Space start/pause, N next, P previous, R restart, ↑/↓ ±1 min.', demoNote: 'Timedstage demo: rooms are kept only while the server is awake.',
    tCountdown: 'Countdown', tCountup: 'Count up', tClock: 'Clock (time of day)',
    idle: 'Nothing running yet. Press <b>Start</b> to run the first talk.', running: 'Running', paused: 'Paused', over: 'OVER TIME',
    delAsk: 'Delete this talk?', schedAsk: 'Start this talk at what time today? Use 24h, like 14:30. Leave empty to cancel a scheduled start.', schedBad: 'Please use the format 14:30', durBad: 'Use minutes:seconds, like 10:00 or 5:30',
    startsAt: 'Event starts at', startsHelp: 'Set a start time to see when each talk begins and ends.', total: 'Total', endsAt: 'Ends at',
    csv: 'CSV import / export', csvExport: 'Download talks as CSV', csvImport: 'Add talks from a CSV file', csvHelp: 'Columns: title, speaker, time (like 10:00). Works with Excel and Google Sheets.', csvBad: 'Could not read that file. Use columns: title, speaker, time (minutes:seconds, like 10:00).',
    defName: 'Untitled event', defT1: 'Opening', defT2: 'Keynote', defSp: 'Speaker',
    section: 'Section name', addSection: '+ Add a section', newSection: 'New section', delSec: 'Delete section',
    logIn: 'Log in', signUp: 'Create account', logOut: 'Log out', email: 'Email', password: 'Password', pwHint: 'At least 8 characters.', noAccount: 'No account yet?', haveAccount: 'Already have an account?',
    err_bad: 'Wrong email or password', err_exists: 'That email already has an account', err_email: 'Enter a valid email', err_password: 'The password needs at least 8 characters', err_rate: 'Too many attempts. Try again in a few minutes.',
    myEvents: 'My events', newEvent: '+ New event', noEvents: 'No events yet. Create your first one.', talksN: 'talks', openCtl: 'Open control panel', duplicate: 'Duplicate', delEvent: 'Delete event', delEventAsk: 'Delete this event and its links for good?',
    askT: 'Audience questions', askD: 'Give this link or QR to the audience so they can send questions.', modT: 'Moderator (private)', modD: 'Read the questions and send the good ones to the stage screen. Keep this link private.',
    askHint: 'Send a question to the organizers.', yourQ: 'Your question', yourName: 'Your name (optional)', sendQ: 'Send question', sentQ: 'Sent. Thank you!', err_q: 'Could not send. Check the text and try again.', err_rate2: 'Wait a few seconds before sending another.',
    qPending: 'Waiting', qDone: 'Handled', noQ: 'No questions yet. They show up here by themselves.', qShown: 'sent to stage', qDismissed: 'dismissed', dismiss: 'Dismiss', restore: 'Back to waiting',
    opT: 'Operator (private)', opD: 'Simple controls for whoever calls the show: Start, Next and the talk list. Keep this link private.',
    newTalk: 'New talk', language: 'Language'
  },
  es: {
    homeTitle: 'Timedstage: que cada orador termine a tiempo', h1: 'Que cada orador termine a tiempo.',
    lead: 'Una sola cuenta regresiva, en todas las pantallas: el monitor del escenario, el equipo y la mesa de control. Funciona en cualquier navegador. Sin registro.',
    cta: 'Crear un timer gratis', creating: 'Creando...', ctaHint: 'Tarda 5 segundos. Recibís un link privado de control y un link de pantalla para el escenario.',
    demoMsg: 'Por favor, cerrá',
    s1: '1. Creá una sala', s1d: 'Un clic. Agregá tus charlas y cuánto dura cada una.',
    s2: '2. Abrí la pantalla del escenario', s2d: 'Ponela en pantalla completa en el monitor que ve el orador.',
    s3: '3. Apretá Start', s3d: 'Cambiá el tiempo, mandá un mensaje ("faltan 2 minutos") o pasá a la siguiente charla, desde tu celular o notebook.',
    agenda: 'Agenda', agendaHint: 'Qué está pasando ahora y qué sigue. Se actualiza solo.', now: 'AHORA', control: 'Panel de control',
    notCtl: 'Este no es un link de control', notCtlD: 'El link de control tiene una clave secreta al final (<code>?key=...</code>). Abrí el que guardaste al crear la sala, o creá una sala nueva desde el inicio.', goHome: 'Ir al inicio',
    eventName: 'Nombre del evento', copy: 'Copiar', copied: 'Copiado ✓', open: 'Abrir',
    shareT: 'Compartir pantallas', shareS: 'Pantalla del escenario para el orador, agenda para el equipo',
    stageScreen: 'Pantalla del escenario', stageD: 'Abrila en pantalla completa en el monitor del orador. Quien la mira no puede cambiar nada.',
    agendaD: 'Lista de charlas con la actual resaltada.',
    ctlLink: 'Tu link de control (privado)', ctlD: 'Esta página. Quien tenga el link puede controlar el timer. Guardalo: es la única forma de volver.',
    opts: 'Opciones de la pantalla', howT: 'Cómo funciona', howS: '30 segundos',
    how1: 'Abrí la <b>pantalla del escenario</b> en el monitor del orador (en Compartir pantallas; F11 para pantalla completa).',
    how2: 'Apretá <b>Start</b>. La pantalla del escenario cuenta sola.', how3: 'Escribí un <b>mensaje</b> para el orador y apretá Mostrar.', how4: '<b>Siguiente</b> pasa a la charla que sigue.',
    pause: '⏸ Pausa', start: '▶ Start', next: 'Siguiente ⏭', more: 'Más', prev: '⏮ Charla anterior', reset: '↺ Reiniciar esta charla', plus1: '+1 min', minus1: '−1 min',
    schedule: 'Programa', runTalk: 'Iniciar esta charla ahora', talkTitle: 'Título de la charla', speaker: 'Orador', timeLbl: 'Tiempo, minutos:segundos', timeTip: 'Minutos:segundos', talkOpts: 'Opciones de la charla',
    type: 'Tipo', auto: 'Iniciar la siguiente automáticamente', schedStart: 'Programar hora de inicio', up: '↑ Subir', down: '↓ Bajar', del: 'Borrar charla', addTalk: '+ Agregar charla',
    timeHelp: 'El tiempo va en minutos:segundos (10:00 o 5:30; un número solo son minutos).', schedAt: 'Inicio programado', cancel: 'cancelar',
    msgT: 'Mensaje para el orador', msgPh: 'ej. "faltan 2 minutos"', showStage: 'Mostrar en pantalla', update: 'Actualizar', hide: 'Ocultar', msgOpt: 'Color, parpadeo y mensajes rápidos',
    cWhite: 'Blanco', cGreen: 'Verde: todo bien', cYellow: 'Amarillo: aviso', cRed: 'Rojo: parar', flash: 'Parpadeo',
    q5: 'Faltan 5 min', q2: 'Faltan 2 min', q1: 'Falta 1 min', qWrap: 'Cerrá ya',
    keys: 'Teclado: Espacio inicia/pausa, N siguiente, P anterior, R reiniciar, ↑/↓ ±1 min.', demoNote: 'Demo de Timedstage: las salas se conservan solo mientras el servidor está activo.',
    tCountdown: 'Cuenta regresiva', tCountup: 'Cuenta progresiva', tClock: 'Reloj (hora del día)',
    idle: 'Todavía no corre nada. Apretá <b>Start</b> para iniciar la primera charla.', running: 'En curso', paused: 'En pausa', over: 'TIEMPO EXCEDIDO',
    delAsk: '¿Borrar esta charla?', schedAsk: '¿A qué hora de hoy empieza esta charla? Usá 24 h, por ejemplo 14:30. Dejá vacío para cancelar.', schedBad: 'Usá el formato 14:30', durBad: 'Usá minutos:segundos, por ejemplo 10:00 o 5:30',
    startsAt: 'El evento empieza a las', startsHelp: 'Poné una hora de inicio para ver cuándo empieza y termina cada charla.', total: 'Total', endsAt: 'Termina a las',
    csv: 'Importar / exportar CSV', csvExport: 'Descargar charlas en CSV', csvImport: 'Agregar charlas desde un CSV', csvHelp: 'Columnas: título, orador, tiempo (como 10:00). Funciona con Excel y Google Sheets.', csvBad: 'No pude leer ese archivo. Usá columnas: título, orador, tiempo (minutos:segundos, como 10:00).',
    defName: 'Evento sin nombre', defT1: 'Apertura', defT2: 'Charla principal', defSp: 'Orador',
    section: 'Nombre de la sección', addSection: '+ Agregar sección', newSection: 'Nueva sección', delSec: 'Borrar sección',
    logIn: 'Iniciar sesión', signUp: 'Crear cuenta', logOut: 'Cerrar sesión', email: 'Email', password: 'Contraseña', pwHint: 'Al menos 8 caracteres.', noAccount: '¿Todavía no tenés cuenta?', haveAccount: '¿Ya tenés cuenta?',
    err_bad: 'Email o contraseña incorrectos', err_exists: 'Ese email ya tiene una cuenta', err_email: 'Ingresá un email válido', err_password: 'La contraseña necesita al menos 8 caracteres', err_rate: 'Demasiados intentos. Probá de nuevo en unos minutos.',
    myEvents: 'Mis eventos', newEvent: '+ Nuevo evento', noEvents: 'Todavía no hay eventos. Creá el primero.', talksN: 'charlas', openCtl: 'Abrir panel de control', duplicate: 'Duplicar', delEvent: 'Borrar evento', delEventAsk: '¿Borrar este evento y sus links para siempre?',
    askT: 'Preguntas del público', askD: 'Pasá este link al público para que mande preguntas.', modT: 'Moderador (privado)', modD: 'Leé las preguntas y mandá las buenas a la pantalla del escenario. Mantené este link privado.',
    askHint: 'Mandá una pregunta a los organizadores.', yourQ: 'Tu pregunta', yourName: 'Tu nombre (opcional)', sendQ: 'Enviar pregunta', sentQ: '¡Enviada, gracias!', err_q: 'No se pudo enviar. Revisá el texto e intentá de nuevo.', err_rate2: 'Esperá unos segundos antes de mandar otra.',
    qPending: 'En espera', qDone: 'Atendidas', noQ: 'Todavía no hay preguntas. Aparecen acá solas.', qShown: 'enviada al escenario', qDismissed: 'descartada', dismiss: 'Descartar', restore: 'Volver a espera',
    opT: 'Operador (privado)', opD: 'Controles simples para quien dirige el show: Start, Siguiente y la lista de charlas. Mantené este link privado.',
    newTalk: 'Nueva charla', language: 'Idioma'
  }
};
export let lang = 'en';
export function initLang(qs) {
  const c = qs.get('lang') || (() => { try { return localStorage.getItem('lang'); } catch { return null; } })();
  lang = c && D[c] ? c : 'en';
  if (qs.get('lang') && D[qs.get('lang')]) try { localStorage.setItem('lang', lang); } catch {}
  document.documentElement.lang = lang;
}
export function setLang(l) { try { localStorage.setItem('lang', l); } catch {} location.reload(); }
export const t = k => D[lang][k] ?? D.en[k] ?? k;
