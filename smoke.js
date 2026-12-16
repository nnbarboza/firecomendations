/* Tests de FIREcomendations.
   npm i jsdom   (una vez)
   node smoke.js

   A) FRONTEND — index.html en jsdom con el backend simulado.
   B) CONTRATO — las funciones REALES de apps-script.gs contra un Sheet simulado.
      Es el bloque que más vale: front y backend pueden estar bien por separado
      y aun así no entenderse. */

const fs = require('fs');
const vm = require('vm');
const { JSDOM } = require('jsdom');

const now = Date.now();
const iso = ms => new Date(ms).toISOString();

let pasan = 0, fallan = 0;
const ok = (n, c, extra) => c ? pasan++ : (fallan++, console.log('  ✗ ' + n + (extra !== undefined ? ' → ' + extra : '')));

const DATA = {
  ok: true,
  usuarios: [
    { username: 'nico', nombre: 'Nico', color: '#FF8A80', avatar: '', admin: 'TRUE', activo: 'TRUE', fav_pelicula: 'Pizza, birra, faso', fav_frase: 'Que la fuerza te acompañe' },
    { username: 'ana', nombre: 'Ana', color: '#6BA4FF', avatar: '', admin: '', activo: 'TRUE' },
    { username: 'leo', nombre: 'Leo', color: '#B99AE6', avatar: '', admin: '', activo: 'TRUE' },
    { username: 'sol', nombre: 'Sol', color: '#FFC857', avatar: '', admin: '', activo: 'TRUE' },
  ],
  recomendaciones: [
    { id: 'r1', timestamp: iso(now - 2 * 3600e3), autor: 'ana', categoria: 'peliculas', titulo: 'Peli de Ana', dirigido_a: 'nico', estado_enriquecimiento: 'ok' },
    { id: 'r2', timestamp: iso(now - 30 * 24 * 3600e3), autor: 'ana', categoria: 'series', titulo: 'Serie vieja', estado_enriquecimiento: 'ok' },
    { id: 'r3', timestamp: iso(now - 3 * 24 * 3600e3), autor: 'nico', categoria: 'musica', subcategoria: 'cancion', titulo: 'Tema mio', estado_enriquecimiento: 'ok' },
    { id: 'r4', timestamp: iso(now - 5 * 24 * 3600e3), autor: 'ana', categoria: 'peliculas', titulo: 'Peli en el Plex', estado_enriquecimiento: 'ok', robflix: 'TRUE', tmdb_id: '4444' },
    { id: 'r5', timestamp: iso(now - 6 * 24 * 3600e3), autor: 'leo', categoria: 'peliculas', titulo: 'Peli de Leo', estado_enriquecimiento: 'ok' },
    { id: 'r6', timestamp: iso(now - 8 * 24 * 3600e3), autor: 'nico', categoria: 'peliculas', titulo: 'Peli de Nico', estado_enriquecimiento: 'ok' },
  ],
  valoraciones: [], reacciones: [], consumido: [], intereses: [],
  colecciones: [
    { id: 'c1', titulo: 'Pelis argentinas', categoria: 'peliculas', creador: 'ana', estado: 'abierta', timestamp: iso(now - 4 * 24 * 3600e3), ganadora_rec_id: '', cerrada_timestamp: '' },
    { id: 'c2', titulo: 'Pelis de terror', categoria: 'peliculas', creador: 'nico', estado: 'abierta', timestamp: iso(now - 9 * 24 * 3600e3), ganadora_rec_id: '', cerrada_timestamp: '' },
    { id: 'c3', titulo: 'Series noventeras', categoria: 'series', creador: 'leo', estado: 'cerrada', timestamp: iso(now - 40 * 24 * 3600e3), ganadora_rec_id: 'r2', cerrada_timestamp: iso(now - 20 * 24 * 3600e3) },
  ],
  coleccionItems: [
    { id: 'i1', coleccion_id: 'c1', rec_id: 'r1', usuario: 'ana', timestamp: iso(now - 4 * 24 * 3600e3) },
    { id: 'i2', coleccion_id: 'c1', rec_id: 'r5', usuario: 'leo', timestamp: iso(now - 3 * 24 * 3600e3) },
    { id: 'i3', coleccion_id: 'c2', rec_id: 'r4', usuario: 'ana', timestamp: iso(now - 9 * 24 * 3600e3) },
    { id: 'i4', coleccion_id: 'c2', rec_id: 'r5', usuario: 'leo', timestamp: iso(now - 9 * 24 * 3600e3) },
    { id: 'i5', coleccion_id: 'c2', rec_id: 'r6', usuario: 'nico', timestamp: iso(now - 8 * 24 * 3600e3) },
    { id: 'i6', coleccion_id: 'c3', rec_id: 'r2', usuario: 'ana', timestamp: iso(now - 40 * 24 * 3600e3) },
  ],
  coleccionVotos: [],
  catalogo: [
    { plex_key: '7',  tipo: 'pelicula', tmdb_id: '603',  titulo: 'Matrix', 'año': '1999', duracion: 136,
      añadida_en: iso(now - 3 * 24 * 3600e3), poster: 'https://image.tmdb.org/t/p/w500/m.jpg',
      sinopsis: 'Un hacker descubre la verdad', generos: 'Acción', nota_tmdb: '8.2' },
    { plex_key: '1',  tipo: 'pelicula', tmdb_id: '170',  titulo: '28 Days Later', 'año': '2002', duracion: 113,
      añadida_en: iso(now - 200 * 24 * 3600e3), poster: '', sinopsis: '', generos: '', nota_tmdb: '7.2' },
    { plex_key: '99', tipo: 'pelicula', tmdb_id: '4444', titulo: 'Peli de Ana en el Plex', 'año': '2020',
      añadida_en: iso(now - 400 * 24 * 3600e3), poster: '', sinopsis: '', generos: '', nota_tmdb: '' },
    { plex_key: '500', tipo: 'serie', tmdb_id: '1438', titulo: 'The Wire', 'año': '2002',
      añadida_en: iso(now - 500 * 24 * 3600e3), poster: '', sinopsis: '', generos: '', nota_tmdb: '9.3' },
  ],
  pedidos: [
    { id: 'pd1', tmdb_id: '777', tipo: 'pelicula', titulo: 'Paris, Texas', 'año': '1984', poster: '',
      solicitante: 'ana', comentario: 'Me la recomendaron', estado: 'abierto', timestamp: iso(now - 2 * 24 * 3600e3) },
    { id: 'pd2', tmdb_id: '888', tipo: 'pelicula', titulo: 'Otra pedida', 'año': '2010', poster: '',
      solicitante: 'nico', comentario: '', estado: 'abierto', timestamp: iso(now - 5 * 24 * 3600e3) },
    { id: 'pd3', tmdb_id: '603', tipo: 'pelicula', titulo: 'Matrix', 'año': '1999', poster: '',
      solicitante: 'leo', estado: 'cerrado', cerrado_por: 'auto', cerrado_en: iso(now - 24 * 3600e3) },
  ],
  pedidoApoyos: [
    { id: 'pa1', pedido_id: 'pd1', usuario: 'leo', timestamp: iso(now - 24 * 3600e3) },
    { id: 'pa2', pedido_id: 'pd1', usuario: 'nico', timestamp: iso(now - 24 * 3600e3) },
  ],
};

const dom = new JSDOM(fs.readFileSync('index.html', 'utf8'), {
  runScripts: 'dangerously', url: 'https://x.test/', pretendToBeVisual: true,
  beforeParse(w) {
    w.__calls = [];
    w.fetch = (url) => {
      w.__calls.push(String(url));
      return Promise.resolve({ ok: true, status: 200, text: () => Promise.resolve(JSON.stringify(DATA)) });
    };
    w.scrollTo = () => {};
    w.open = () => {};
    Object.defineProperty(w.navigator, 'serviceWorker', { value: undefined, configurable: true });
    w.localStorage.setItem('br_user', 'nico');
  },
});
const w = dom.window, d = w.document;
const espera = ms => new Promise(r => setTimeout(r, ms));
const ir = async (hash, ms = 180) => { w.location.hash = hash; await espera(ms); };
const txt = id => (d.getElementById(id) || { textContent: '' }).textContent;

(async () => {
  await espera(600);

  /* ---------- arranque ---------- */
  ok('el splash se fue', !d.getElementById('splash') || d.getElementById('splash').classList.contains('hide'));
  ok('la cabecera trae lupa, campana y foto',
     !!d.getElementById('bBuscar') && !!d.getElementById('bCampana') && !!d.getElementById('bYo'));
  ok('sin foto, la cabecera no muestra imagen',
     d.getElementById('yoFoto').style.display === 'none',
     d.getElementById('yoFoto').outerHTML.slice(0, 90));
  w.getUserBy('nico').avatar = 'nico.webp';
  w.renderHome();
  ok('con foto, la cabecera la muestra',
     d.getElementById('yoFoto').src.includes('nico.webp'),
     d.getElementById('yoFoto').src);
  w.getUserBy('nico').avatar = '';
  w.renderHome();
  ok('hay botón de actualizar', !!d.getElementById('homeRefresh'));

  const navScreens = [...d.querySelectorAll('.nav-item')].map(a => a.dataset.screen);
  ok('el nav tiene colecciones', navScreens.includes('colecciones'), navScreens.join(','));
  ok('el nav ya no tiene repertorios', !navScreens.includes('repertorios'));

  /* ---------- novedades ---------- */
  // Ajenas y de menos de 7 días: r1 (Ana), r4 (Ana), r5 (Leo). r6 es mía, r2 es vieja.
  await ir('#/novedades');
  ok('Recos lista también lo viejo', txt('novedadesList').includes('Serie vieja'));
  d.querySelector('#novedades-alcance [data-alcance="semana"]').dispatchEvent(new w.Event('click', { bubbles: true }));
  await espera(60);
  ok('el filtro de la semana deja fuera lo de hace 30 días',
     !txt('novedadesList').includes('Serie vieja'), txt('novedadesList').replace(/\s+/g,' ').slice(0,140));
  d.querySelector('#novedades-alcance [data-alcance="todas"]').dispatchEvent(new w.Event('click', { bubbles: true }));
  await espera(60);
  await espera(80);

  /* ---------- robflix ---------- */
  ok('isRobflix lee TRUE', w.isRobflix({ categoria: 'peliculas', robflix: 'TRUE' }));
  ok('isRobflix también vale para series', w.isRobflix({ categoria: 'series', robflix: 'TRUE' }));
  ok('isRobflix ignora música', !w.isRobflix({ categoria: 'musica', robflix: 'TRUE' }));
  await ir('#/rec/r4');
  ok('la peli que está en Robflix no ofrece pedirla', !d.getElementById('pedirParaRobflix'));
  await ir('#/rec/r1');
  ok('la peli que no está ofrece pedirla a Robert',
     !!d.getElementById('pedirParaRobflix') || txt('recDetailContent').includes('Ya está pedida'),
     txt('recDetailContent').replace(/\s+/g,' ').slice(0,160));
  await ir('#/rec/r3');
  ok('en música no se ofrece pedir nada', !d.getElementById('pedirParaRobflix'));

  /* ---------- cabecera: buscador, avisos y menú ---------- */
  await ir('#/');
  d.getElementById('bBuscar').dispatchEvent(new w.Event('click', { bubbles: true }));
  await espera(60);
  ok('la lupa se abre', d.getElementById('lupa').classList.contains('show'));
  d.getElementById('qTodo').value = 'matrix';
  w.renderBusqueda();
  const res = txt('lupaRes');
  ok('el buscador encuentra en el catálogo', res.includes('En Robflix'), res.replace(/\s+/g,' ').slice(0,160));
  d.getElementById('qTodo').value = 'peli de';
  w.renderBusqueda();
  ok('y también en las recos', txt('lupaRes').includes('En las recos'),
     txt('lupaRes').replace(/\s+/g,' ').slice(0,160));
  d.getElementById('qTodo').value = 'nico';
  w.renderBusqueda();
  ok('y entre los socios', txt('lupaRes').includes('Socios'));
  d.getElementById('qTodo').value = 'zzzzzz';
  w.renderBusqueda();
  ok('sin resultados ofrece pedirla', txt('lupaRes').includes('pedís'));
  d.getElementById('cerrarLupa').dispatchEvent(new w.Event('click', { bubbles: true }));
  await espera(40);
  ok('la lupa se cierra', !d.getElementById('lupa').classList.contains('show'));

  d.getElementById('bYo').dispatchEvent(new w.Event('click', { bubbles: true }));
  await espera(60);
  const menu = txt('hojaSocio');
  ok('el menú trae las cinco opciones',
     ['Mi carnet','Mi lista','Socios','Ayuda','Cambiar de socio'].every(x => menu.includes(x)), menu);
  ok('Ayuda abre un correo',
     (d.querySelector('#hojaSocio a[href^="mailto:"]') || {}).href !== undefined);
  d.getElementById('veloHoja').dispatchEvent(new w.Event('click', { bubbles: true }));
  await espera(40);
  ok('el menú se cierra', !d.getElementById('hojaSocio').classList.contains('show'));

  d.getElementById('bCampana').dispatchEvent(new w.Event('click', { bubbles: true }));
  await espera(60);
  ok('los avisos se abren', d.getElementById('avisos').classList.contains('show'));
  ok('y hay algo que contar', d.querySelectorAll('#avisosLista .aviso').length > 0,
     txt('avisosLista').replace(/\s+/g,' ').slice(0,160));
  d.getElementById('cerrarAvisos').dispatchEvent(new w.Event('click', { bubbles: true }));
  await espera(40);
  ok('al cerrarlos se apaga el punto del nav',
     d.getElementById('navDot').style.display === 'none');

  /* ---------- Mi lista ---------- */
  await ir('#/milista');
  const antes = d.querySelectorAll('#miListaContent .reco-fila').length;
  await w.toggleInteresaCatalogo('603');
  w.renderMiLista();
  ok('una peli de Robflix entra en Mi lista',
     d.querySelectorAll('#miListaContent .reco-fila').length === antes + 1,
     txt('miListaContent').replace(/\s+/g,' ').slice(0,140));
  ok('y se nota que es del catálogo', txt('miListaContent').includes('En Robflix'));
  ok('interesaCatalogo la reconoce', w.interesaCatalogo('603'));
  ok('y no confunde otra', !w.interesaCatalogo('999'));

  /* ---------- pedidos: el encargado de Robflix ---------- */
  await ir('#/pedidos');
  ok('sin encargado, cualquiera puede responder',
     !!d.querySelector('#pedidosContent [data-responder]'));
  w.getUserBy('leo').rol = 'robflix';
  const yoAdmin = w.getUserBy('nico').admin;
  w.getUserBy('nico').admin = '';       // sin ser admin, Nico es un socio más
  w.renderPedidos();
  ok('con encargado, el resto no responde',
     !d.querySelector('#pedidosContent [data-responder]'),
     (txt('pedidosContent').match(/Ya está|En ello|No puedo/g) || []).join('|'));
  ok('pero sí puede sumarse', !!d.querySelector('#pedidosContent [data-apoyar]'));
  ok('el pie dice a quién se espera', txt('pedidosSubtitle').includes('Leo'), txt('pedidosSubtitle'));
  ok('el encargado sí manda', w.esEncargadoRobflix('leo'));
  w.getUserBy('nico').admin = yoAdmin;
  ok('y el admin también', w.esEncargadoRobflix('nico'));
  w.getUserBy('leo').rol = '';

  /* ---------- colecciones: estados ---------- */
  ok('c1 está abierta (2 recs)', w.estadoColeccion(DATA.colecciones[0]) === 'abierta');
  ok('c2 está en votación (3 recs)', w.estadoColeccion(DATA.colecciones[1]) === 'votacion');
  ok('c3 está cerrada', w.estadoColeccion(DATA.colecciones[2]) === 'cerrada');

  await ir('#/colecciones');
  const lista = txt('coleccionesContent');
  ok('lista las tres colecciones', lista.includes('Pelis argentinas') && lista.includes('Pelis de terror') && lista.includes('Series noventeras'));
  ok('hay tabla de puntos', lista.includes('Quién gana'));
  ok('el punto va a Ana (propuso la ganadora de c3)', w.tablaPuntos()[0].username === 'ana', JSON.stringify(w.tablaPuntos()[0]));
  ok('botón de nueva colección', !!d.getElementById('nuevaColeccionBtn'));

  /* ---------- pendientes / punto del nav ---------- */
  const pend = w.coleccionesPendientes().map(c => c.id);
  ok('c1 pendiente (no puse la mía)', pend.includes('c1'), pend.join(','));
  ok('c2 pendiente (puse rec, falta votar)', pend.includes('c2'));
  ok('c3 no pendiente (cerrada)', !pend.includes('c3'));
  // El punto del nav lo enciende ahora la campana, no las colecciones sueltas.
  w.localStorage.removeItem('br_avisos_nico');
  w.updateBell();
  ok('el punto del nav se enciende con los avisos sin ver',
     d.getElementById('navDot').style.display === 'block');
  const avisos = w.listaAvisos().map(a => a.txt).join(' | ');
  ok('las listas pendientes salen en los avisos',
     avisos.includes('Pelis argentinas') || avisos.includes('Pelis de terror'), avisos.slice(0, 180));

  /* ---------- filtros de colecciones ---------- */
  ok('hay chips de categoría', !!d.getElementById('colecciones-filter'));
  ok('hay segmentado de estado', !!d.getElementById('col-estado-seg'));

  const clicSeg = k => { d.querySelector(`#col-estado-seg [data-estado="${k}"]`).dispatchEvent(new w.Event('click', { bubbles: true })); };
  clicSeg('cerradas');
  await espera(60);
  let vis = txt('coleccionesContent');
  ok('filtro Cerradas deja solo la cerrada', vis.includes('Series noventeras') && !vis.includes('Pelis de terror'), vis.slice(0, 90));

  clicSeg('recomendar');
  await espera(60);
  vis = txt('coleccionesContent');
  ok('Falta mi rec: c1 sí, c2 no', vis.includes('Pelis argentinas') && !vis.includes('Pelis de terror'));

  clicSeg('votar');
  await espera(60);
  vis = txt('coleccionesContent');
  ok('Falta mi voto: c2 sí, c1 no', vis.includes('Pelis de terror') && !vis.includes('Pelis argentinas'));

  // Los dos criterios se cruzan
  d.querySelector('#colecciones-filter [data-cat="series"]').dispatchEvent(new w.Event('click', { bubbles: true }));
  await espera(60);
  ok('cruzando series + falta mi voto no queda nada', txt('coleccionesContent').includes('No tenés ninguna votación pendiente'));
  clicSeg('cerradas');
  await espera(60);
  ok('series + cerradas deja la de series', txt('coleccionesContent').includes('Series noventeras'));
  d.querySelector('#colecciones-filter [data-cat="all"]').dispatchEvent(new w.Event('click', { bubbles: true }));
  clicSeg('all');
  await espera(60);

  /* ---------- detalle: abierta ---------- */
  await ir('#/coleccion/c1');
  const c1 = txt('coleccionContent');
  ok('c1 dice cuántas faltan', c1.includes('Falta'), c1.slice(0, 70));
  ok('c1 no deja votar todavía', !d.querySelector('#coleccionContent [data-votar]'));
  ok('c1 ofrece poner la mía', c1.includes('Poner mi recomendación'));
  ok('c1 tiene botón de WhatsApp', !!d.querySelector('#coleccionContent [data-wa]'));

  /* ---------- detalle: votación ---------- */
  await ir('#/coleccion/c2');
  const c2 = txt('coleccionContent');
  ok('c2 invita a votar', c2.includes('Ya podés votar'), c2.slice(0, 70));
  const votables = [...d.querySelectorAll('#coleccionContent [data-votar]')].map(e => e.dataset.votar);
  ok('hay 2 opciones votables', votables.length === 2, votables.join(','));
  ok('mi propia rec no es votable', !votables.includes('r6'));
  ok('con 0 votos no se ve el marcador', !d.querySelector('#coleccionContent .opt-votes'));

  // Sin await: el repintado optimista tiene que ser síncrono, antes de tocar la red.
  d.querySelector('#coleccionContent [data-votar="r4"]').dispatchEvent(new w.Event('click', { bubbles: true }));
  ok('el voto se pinta al instante, sin esperar al backend', txt('coleccionContent').includes('Tu voto'));
  await espera(80);
  ok('llama a voteColeccion', w.__calls.some(u => u.includes('action=voteColeccion')));

  /* ---------- recomendar desde una colección: categoría impuesta ---------- */
  await ir('#/coleccion/c1');
  d.getElementById('addRecColBtn').dispatchEvent(new w.Event('click', { bubbles: true }));
  await espera(60);
  d.getElementById('colNuevaRec').dispatchEvent(new w.Event('click', { bubbles: true }));
  await espera(200);
  ok('el formulario avisa de la colección', txt('colCtxBanner').includes('Pelis argentinas'), txt('colCtxBanner'));
  ok('el selector de categoría está oculto', d.getElementById('catPickerGroup').style.display === 'none');
  ok('la categoría queda fijada en películas',
     d.querySelector('#catPicker .cat-pick-btn[data-cat="peliculas"]').getAttribute('aria-pressed') === 'true');
  ok('y el check de Robflix aparece solo', d.getElementById('robflixGroup').style.display === 'block');
  // Salir del formulario tiene que soltar el contexto de la colección.
  await ir('#/coleccion/c1');
  await ir('#/recomendar');
  ok('recomendar suelto vuelve a mostrar el selector', d.getElementById('catPickerGroup').style.display === 'block');
  ok('y sin banner de colección', d.getElementById('colCtxBanner').style.display === 'none');

  /* ---------- deep link con usuario sin elegir ---------- */
  // Simular un móvil que nunca abrió la app: sin usuario guardado.
  w.localStorage.removeItem('br_user');
  w.eval('state.currentUser = null');
  w.localStorage.removeItem('br_bienvenida');
  await ir('#/coleccion/c3');
  ok('la primera vez sale la bienvenida', d.getElementById('bienvenida').classList.contains('show'));
  ok('la bienvenida trae pasos de instalación', d.querySelectorAll('#bvPasosLista li').length >= 3,
     d.querySelectorAll('#bvPasosLista li').length);
  d.getElementById('bvEntrar').dispatchEvent(new w.Event('click', { bubbles: true }));
  await espera(80);
  ok('tras la bienvenida sale el selector', d.getElementById('userPicker').classList.contains('show'));
  ok('la bienvenida no vuelve a salir', w.localStorage.getItem('br_bienvenida') === '1');
  ok('el selector lista a los socios', d.querySelectorAll('#userGrid .socio-card').length >= 2,
     d.querySelectorAll('#userGrid .socio-card').length);
  d.querySelector('#userGrid [data-username="nico"]').dispatchEvent(new w.Event('click', { bubbles: true }));
  await espera(200);
  ok('tras elegir usuario aterriza en la colección', d.getElementById('screen-coleccion').classList.contains('active'), w.location.hash);
  ok('y es la del link', txt('coleccionTitle') === 'Series noventeras', txt('coleccionTitle'));

  /* ---------- colecciones dentro de la categoría ---------- */
  await ir('#/categoria/series');
  ok('la cerrada aparece en su categoría', txt('catList').includes('Series noventeras'));
  await ir('#/categoria/musica');
  ok('no aparece en otra categoría', !txt('catList').includes('Series noventeras'));

  /* ---------- favoritos ---------- */
  await ir('#/perfil');
  ok('el carnet muestra el perfil artístico', txt('perfilContent').includes('Perfil artístico'));
  ok('el carnet trae el número de socio', txt('perfilContent').includes('Nº de carnet'));
  ok('muestra la peli favorita', txt('perfilContent').includes('Pizza, birra, faso'));
  ok('la frase va entrecomillada', txt('perfilContent').includes('«Que la fuerza te acompañe»'));
  ok('hay botón de editar', !!d.getElementById('editFavsBtn'));
  d.getElementById('editFavsBtn').dispatchEvent(new w.Event('click', { bubbles: true }));
  await espera(60);
  ok('el modal trae el valor actual', d.getElementById('fav_fav_pelicula').value === 'Pizza, birra, faso');
  d.getElementById('modalClose').dispatchEvent(new w.Event('click', { bubbles: true }));

  await ir('#/bromendator/ana');
  ok('Ana sin favoritos: no se pinta la tarjeta', !txt('bromendatorContent').includes('Mis cosas'));
  await ir('#/bromendator/nico');
  ok('en la ficha de Nico sí se ven', txt('bromendatorContent').includes('Pizza, birra, faso'));
  ok('sin botón de editar en ficha ajena', !d.querySelector('#bromendatorContent #editFavsBtn'));

  /* ---------- robflix: listado ---------- */
  const navs = [...d.querySelectorAll('.nav-item')].map(a => a.dataset.screen);
  ok('ROBFLIX: está en el nav', navs.includes('robflix'), navs.join(','));
  ok('ROBFLIX: Amigos salió del nav', !navs.includes('bromendators'));
  ok('ROBFLIX: el inicio enlaza al catálogo', !!d.querySelector('#screen-home a[href="#/robflix"]'));

  await ir('#/robflix');
  const rfx = txt('robflixContent');
  ok('ROBFLIX: dice cuántos títulos hay', txt('robflixSubtitle').includes('4'), txt('robflixSubtitle'));
  ok('ROBFLIX: pinta la rejilla', d.querySelectorAll('#robflixContent .rejilla .vhs').length === 4,
     d.querySelectorAll('#robflixContent .rejilla .vhs').length);
  ok('ROBFLIX: hay buscador', !!d.getElementById('rfxQuery'));
  ok('ROBFLIX: hay acceso a pedidos', !!d.querySelector('#robflixContent a[href="#/pedidos"]'));
  ok('ROBFLIX: cuenta los pedidos abiertos', rfx.includes('2 pedidos en cola'), rfx.replace(/\s+/g,' ').slice(0, 160));
  ok('ROBFLIX: marca la recién añadida', rfx.includes('Nueva'));
  ok('ROBFLIX: marca la que además está recomendada', rfx.includes('Recomendada'));

  // Filtros
  const clicF = k => d.querySelector(`#rfx-filtros [data-f="${k}"]`).dispatchEvent(new w.Event('click', { bubbles: true }));
  clicF('series');
  await espera(60);
  ok('ROBFLIX: filtro Series deja solo la serie', txt('robflixContent').includes('The Wire') && !txt('robflixContent').includes('Matrix'));
  clicF('nuevas');
  await espera(60);
  ok('ROBFLIX: filtro Nuevas deja la de hace 3 días', txt('robflixContent').includes('Matrix') && !txt('robflixContent').includes('The Wire'));
  clicF('todas');
  await espera(60);

  // Buscador
  const input = d.getElementById('rfxQuery');
  input.value = 'matrix';
  input.dispatchEvent(new w.Event('input', { bubbles: true }));
  await espera(320);
  ok('ROBFLIX: el buscador filtra', txt('robflixContent').includes('Matrix') && !txt('robflixContent').includes('The Wire'));
  ok('ROBFLIX: el buscador no pierde el foco', d.activeElement && d.activeElement.id === 'rfxQuery',
     d.activeElement && d.activeElement.id);
  const input2 = d.getElementById('rfxQuery');
  input2.value = 'zzzz';
  input2.dispatchEvent(new w.Event('input', { bubbles: true }));
  await espera(320);
  ok('ROBFLIX: sin resultados lo dice y ofrece pedirla',
     txt('robflixContent').includes('Nada con') && !!d.querySelector('#robflixContent a[href="#/pedidos"]'));
  d.getElementById('rfxClear').dispatchEvent(new w.Event('click', { bubbles: true }));
  await espera(60);

  /* ---------- robflix: ficha ---------- */
  await ir('#/peli/603');
  const peli = txt('peliContent');
  ok('FICHA: título', !!d.querySelector('#peliContent .hoja h1') &&
     d.querySelector('#peliContent .hoja h1').textContent.trim() === 'Matrix');
  ok('FICHA: meta con año y género', peli.includes('1999') && peli.includes('Acción'), peli.slice(0, 120));
  ok('FICHA: sinopsis', peli.includes('Un hacker descubre'));
  ok('FICHA: nota de TMDb', peli.includes('8.2'));
  ok('FICHA: dice que nadie la valoró', peli.includes('Nadie la valoró'));
  ok('FICHA: ya no manda a Plex', !d.querySelector('#peliContent a[href*="app.plex.tv"]'));
  ok('FICHA: hay estrellas para valorar', d.querySelectorAll('#catStars [data-star]').length === 5);

  // Valorar
  d.querySelector('#catStars [data-star="4"]').dispatchEvent(new w.Event('click', { bubbles: true }));
  d.getElementById('catComment').value = 'Un clásico';
  // Sin await: el repintado optimista es síncrono, antes de tocar la red.
  d.getElementById('catSave').dispatchEvent(new w.Event('click', { bubbles: true }));
  ok('FICHA: la valoración se ve al instante', txt('peliContent').includes('Tu voto'));
  ok('FICHA: y aparece la nota del grupo al momento', txt('peliContent').includes('del grupo'));
  await espera(80);
  ok('FICHA: usa el id plex_<tmdb>', w.__calls.some(u => u.includes('recId=plex_603')),
     w.__calls.filter(u => u.includes('rateRec'))[0]);

  // Una peli del catálogo que además está recomendada enlaza con su ficha
  await ir('#/peli/4444');
  ok('FICHA: enlaza con la recomendación si existe', !!d.querySelector('#peliContent a[href="#/rec/r4"]'));
  await ir('#/peli/1438');
  ok('FICHA: una serie no enlaza con nada', !d.querySelector('#peliContent a[href^="#/rec/"]'));

  /* ---------- pedidos ---------- */
  await ir('#/pedidos');
  const ped = txt('pedidosContent');
  ok('PEDIDOS: cuenta los abiertos', txt('pedidosSubtitle').includes('2'), txt('pedidosSubtitle'));
  ok('PEDIDOS: lista los abiertos', ped.includes('Paris, Texas') && ped.includes('Otra pedida'));
  ok('PEDIDOS: separa los ya cumplidos', ped.includes('Ya están') && ped.includes('Matrix'));
  ok('PEDIDOS: el cerrado enlaza a la ficha', !!d.querySelector('#pedidosContent a[href="#/peli/603"]'));
  ok('PEDIDOS: hay botón de pedir', !!d.getElementById('nuevoPedidoBtn'));

  // El más apoyado va primero
  const titulos = [...d.querySelectorAll('#pedidosContent .pedido .t')].map(e => e.textContent.trim());
  ok('PEDIDOS: ordena por apoyos', titulos[0].includes('Paris, Texas'), titulos.join(' | '));

  // Apoyar es toggle y optimista
  const btnApoyo = d.querySelector('#pedidosContent [data-apoyar="pd1"]');
  ok('PEDIDOS: mi apoyo aparece marcado', btnApoyo.getAttribute('aria-pressed') === 'true');
  btnApoyo.dispatchEvent(new w.Event('click', { bubbles: true }));
  ok('PEDIDOS: quitar el apoyo se ve al instante',
     d.querySelector('#pedidosContent [data-apoyar="pd1"]').getAttribute('aria-pressed') === 'false');
  await espera(80);
  ok('PEDIDOS: llama a apoyarPedido', w.__calls.some(u => u.includes('action=apoyarPedido')));

  ok('PEDIDOS: ningún abierto se pinta como cerrado',
     !txt('pedidosContent').split('Ya están')[0].includes('Rob la bajó'),
     txt('pedidosContent').replace(/\s+/g, ' ').slice(0, 160));

  // Solo el dueño (o admin) puede quitar; nico es admin en los datos de prueba
  ok('PEDIDOS: el dueño puede quitarlo', !!d.querySelector('#pedidosContent [data-borrar-pedido="pd2"]'),
     txt('pedidosContent').replace(/\s+/g, ' ').slice(0, 160));

  /* ---------- home ---------- */
  await ir('#/');
  ok('HOME: carrusel de Robflix', d.querySelectorAll('#rfxRow .vhs').length >= 4,
     d.querySelectorAll('#rfxRow .vhs').length);
  ok('HOME: lo más nuevo primero', d.querySelector('#rfxRow .vhs').getAttribute('href') === '#/peli/603',
     d.querySelector('#rfxRow .vhs') && d.querySelector('#rfxRow .vhs').getAttribute('href'));
  ok('HOME: hay hero', !!d.querySelector('#hero .hero-marco'));
  ok('HOME: hay fichas de recos', d.querySelectorAll('#recsRow .ficha').length > 0,
     d.querySelectorAll('#recsRow .ficha').length);
  ok('HOME: hay chimentos', d.querySelectorAll('#chimentos .act').length > 0,
     d.querySelectorAll('#chimentos .act').length);
  ok('HOME: los chimentos no me incluyen a mí',
     !txt('chimentos').includes('Nico'), txt('chimentos').replace(/\s+/g,' ').slice(0,120));
  ok('HOME: el cupón tiene dos filas', d.querySelectorAll('#cupon .cupon-fila').length === 2);

  /* ---------- ruta muerta ---------- */
  await ir('#/repertorios');
  ok('ruta vieja de repertorios va al inicio', d.getElementById('screen-home').classList.contains('active'));

  contrato();
})();

/* ═════════════════ B) CONTRATO ═════════════════ */

/* El backend no vive en el repo (se pega en Apps Script), así que lo buscamos
   junto al repo o un nivel más arriba. */
function rutaBackend() {
  const path = require('path');
  const candidatos = [
    path.join(__dirname, 'apps-script.gs'),
    path.join(__dirname, '..', 'apps-script.gs'),
  ];
  const hallado = candidatos.find(f => fs.existsSync(f));
  if (!hallado) throw new Error('No encuentro apps-script.gs en: ' + candidatos.join(' | '));
  return hallado;
}

function hojaFalsa(headers, filas) {
  const rows = [headers.slice()].concat((filas || []).map(f => headers.map(h => (f[h] === undefined ? '' : f[h]))));
  const sh = {
    getLastRow: () => rows.length,
    getLastColumn: () => rows[0].length,
    appendRow: r => { rows.push(r.slice()); return sh; },
    deleteRow: i => { rows.splice(i - 1, 1); return sh; },
    getDataRange: () => ({ getValues: () => rows.map(r => r.slice()) }),
    getRange: (r, c, nr, nc) => ({
      getValues: () => {
        const out = [];
        for (let i = 0; i < (nr || 1); i++) {
          const fila = rows[r - 1 + i] || [], trozo = [];
          for (let j = 0; j < (nc || 1); j++) trozo.push(fila[c - 1 + j] === undefined ? '' : fila[c - 1 + j]);
          out.push(trozo);
        }
        return out;
      },
      setValue: v => { if (!rows[r - 1]) rows[r - 1] = []; rows[r - 1][c - 1] = v; return sh; },
      setValues: v => {
        v.forEach((fila, i) => {
          if (!rows[r - 1 + i]) rows[r - 1 + i] = [];
          fila.forEach((val, j) => { rows[r - 1 + i][c - 1 + j] = val; });
        });
        return sh;
      },
    }),
    _rows: rows,
  };
  return sh;
}

function contrato() {
  const iso2 = ms => new Date(ms).toISOString();
  const n = Date.now();

  const hojas = {
    /* A propósito en un orden DISTINTO al que usa el código: si algo escribe por
       posición en vez de por nombre de cabecera, aquí salta. */
    Recomendaciones: hojaFalsa(
      ['id', 'autor', 'titulo', 'timestamp', 'categoria', 'subcategoria', 'comentario_autor', 'estado_enriquecimiento', 'dirigido_a', 'robflix'],
      [{ id: 'r4', autor: 'ana', titulo: 'Peli en el Plex', categoria: 'peliculas', robflix: 'TRUE' },
       { id: 'r5', autor: 'leo', titulo: 'Peli de Leo', categoria: 'peliculas' },
       { id: 'r6', autor: 'nico', titulo: 'Peli de Nico', categoria: 'peliculas' }]),
    Valoraciones: hojaFalsa(['id', 'recomendacion_id', 'usuario', 'estrellas', 'comentario', 'timestamp']),
    Reacciones: hojaFalsa(['id', 'recomendacion_id', 'usuario', 'tipo', 'timestamp']),
    Consumido: hojaFalsa(['id', 'recomendacion_id', 'usuario', 'timestamp']),
    Usuarios: hojaFalsa(['username', 'nombre', 'color', 'avatar', 'admin', 'activo', 'fav_pelicula', 'fav_frase'],
      [{ username: 'nico', nombre: 'Nico', admin: 'TRUE', activo: 'TRUE' },
       { username: 'ana', nombre: 'Ana', activo: 'TRUE' },
       { username: 'leo', nombre: 'Leo', activo: 'TRUE' },
       { username: 'sol', nombre: 'Sol', activo: 'TRUE' }]),
    Intereses: hojaFalsa(['id', 'recomendacion_id', 'usuario', 'timestamp']),
    Colecciones: hojaFalsa(['id', 'titulo', 'categoria', 'creador', 'estado', 'timestamp', 'ganadora_rec_id', 'cerrada_timestamp'],
      [{ id: 'c2', titulo: 'Pelis de terror', categoria: 'peliculas', creador: 'nico', estado: 'abierta', timestamp: iso2(n - 2 * 3600e3) }]),
    ColeccionItems: hojaFalsa(['id', 'coleccion_id', 'rec_id', 'usuario', 'timestamp'],
      [{ id: 'i3', coleccion_id: 'c2', rec_id: 'r4', usuario: 'ana', timestamp: iso2(n - 2 * 3600e3) },
       { id: 'i4', coleccion_id: 'c2', rec_id: 'r5', usuario: 'leo', timestamp: iso2(n - 2 * 3600e3) },
       { id: 'i5', coleccion_id: 'c2', rec_id: 'r6', usuario: 'nico', timestamp: iso2(n - 2 * 3600e3) }]),
    ColeccionVotos: hojaFalsa(['id', 'coleccion_id', 'rec_id', 'usuario', 'timestamp']),
    Respuestas: hojaFalsa(['valoracion_id', 'texto', 'id', 'timestamp', 'usuario']),
    ReaccionesComentario: hojaFalsa(['usuario', 'emoji', 'comentario_id', 'id', 'timestamp']),
  };

  const ctx = {
    console,
    SpreadsheetApp: { openById: () => ({ getSheetByName: x => hojas[x] || null }) },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: t => ({ setMimeType: () => ({ getContent: () => t }) }) },
    LockService: { getScriptLock: () => ({ waitLock: () => true, releaseLock() {} }) },
    PropertiesService: { getScriptProperties: () => ({ getProperty: () => null, setProperty() {} }) },
    UrlFetchApp: { fetch: () => { throw new Error('sin red en los tests'); } },
    Logger: { log: () => {} },
    Utilities: { getUuid: () => 'u' + Math.random().toString(36).slice(2, 10) },
  };
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(rutaBackend(), 'utf8'), ctx);
  const llamar = params => JSON.parse(ctx.doGet({ parameter: params }).getContent());

  ok('CONTRATO: ping responde', llamar({ action: 'ping' }).ok === true);
  ok('CONTRATO: acción inventada avisa', llamar({ action: 'noExiste' }).ok === false);

  /* createRec escribe por nombre de cabecera, no por posición */
  const cr = llamar({ action: 'createRec', autor: 'nico', categoria: 'peliculas', titulo: 'Nueva peli', comentario: 'buena', robflix: 'TRUE' });
  ok('CONTRATO: createRec ok', cr.ok === true, cr.error);
  const rowsR = hojas.Recomendaciones._rows, H = rowsR[0];
  const ultima = () => hojas.Recomendaciones._rows[hojas.Recomendaciones._rows.length - 1];
  const val = k => ultima()[H.indexOf(k)];
  ok('CONTRATO: el id va en su columna', String(val('id')).indexOf('rec_') === 0, val('id'));
  ok('CONTRATO: el autor va en su columna', val('autor') === 'nico', val('autor'));
  ok('CONTRATO: el título va en su columna', val('titulo') === 'Nueva peli', val('titulo'));
  ok('CONTRATO: robflix se guarda', val('robflix') === 'TRUE', val('robflix'));
  // El enriquecimiento corre justo después y mueve el estado; lo que se comprueba
  // aquí es que la columna se escribe por nombre, no que valga 'pendiente'.
  ok('CONTRATO: el estado se escribe en su columna', String(val('estado_enriquecimiento')).length > 0, val('estado_enriquecimiento'));

  llamar({ action: 'createRec', autor: 'nico', categoria: 'series', titulo: 'Serie', robflix: 'TRUE' });
  ok('CONTRATO: robflix se ignora en series', val('robflix') === '', val('robflix'));

  const sr = llamar({ action: 'setRobflix', recId: 'r5', valor: 'TRUE' });
  ok('CONTRATO: setRobflix ok', sr.ok === true, sr.error);
  const filaR5 = hojas.Recomendaciones._rows.find(x => x[H.indexOf('id')] === 'r5');
  ok('CONTRATO: r5 quedó marcada', filaR5[H.indexOf('robflix')] === 'TRUE');

  /* Votación */
  const vSinRec = llamar({ action: 'voteColeccion', coleccionId: 'c2', recId: 'r4', usuario: 'sol' });
  ok('CONTRATO: sin proponer no se vota', vSinRec.ok === false && /recomendación primero/i.test(vSinRec.error), vSinRec.error);

  const vAuto = llamar({ action: 'voteColeccion', coleccionId: 'c2', recId: 'r6', usuario: 'nico' });
  ok('CONTRATO: no se puede votar a uno mismo', vAuto.ok === false && /vos mismo/i.test(vAuto.error), vAuto.error);

  ok('CONTRATO: voto de nico ok', llamar({ action: 'voteColeccion', coleccionId: 'c2', recId: 'r4', usuario: 'nico' }).ok);
  ok('CONTRATO: voto de ana ok', llamar({ action: 'voteColeccion', coleccionId: 'c2', recId: 'r5', usuario: 'ana' }).ok);
  const v3 = llamar({ action: 'voteColeccion', coleccionId: 'c2', recId: 'r4', usuario: 'leo' });
  ok('CONTRATO: con 3 de 4 votos NO cierra', v3.ok === true && v3.cerrada === false, JSON.stringify(v3));

  const antes = hojas.ColeccionVotos._rows.length;
  llamar({ action: 'voteColeccion', coleccionId: 'c2', recId: 'r5', usuario: 'leo' });
  ok('CONTRATO: cambiar el voto no duplica filas', hojas.ColeccionVotos._rows.length === antes, hojas.ColeccionVotos._rows.length + ' vs ' + antes);
  llamar({ action: 'voteColeccion', coleccionId: 'c2', recId: 'r4', usuario: 'leo' });

  const inexistente = llamar({ action: 'addToColeccion', coleccionId: 'c2', recId: 'rZZ', usuario: 'sol' });
  ok('CONTRATO: una rec que no existe falla limpio', inexistente.ok === false, inexistente.error);

  llamar({ action: 'createRec', autor: 'sol', categoria: 'peliculas', titulo: 'Peli de Sol' });
  const idSol = val('id');
  ok('CONTRATO: sol añade la suya', llamar({ action: 'addToColeccion', coleccionId: 'c2', recId: idSol, usuario: 'sol' }).ok);
  const vFinal = llamar({ action: 'voteColeccion', coleccionId: 'c2', recId: 'r4', usuario: 'sol' });
  ok('CONTRATO: con todos los votos cierra', vFinal.cerrada === true, JSON.stringify(vFinal));

  const HC = hojas.Colecciones._rows[0];
  const c2row = hojas.Colecciones._rows.find(x => x[HC.indexOf('id')] === 'c2');
  ok('CONTRATO: queda cerrada', c2row[HC.indexOf('estado')] === 'cerrada');
  ok('CONTRATO: guarda la ganadora', c2row[HC.indexOf('ganadora_rec_id')] === 'r4', c2row[HC.indexOf('ganadora_rec_id')]);
  ok('CONTRATO: guarda la fecha de cierre', String(c2row[HC.indexOf('cerrada_timestamp')]).length > 0);

  ok('CONTRATO: cerrada no admite votos', llamar({ action: 'voteColeccion', coleccionId: 'c2', recId: 'r5', usuario: 'ana' }).ok === false);
  ok('CONTRATO: cerrada no admite recs', llamar({ action: 'addToColeccion', coleccionId: 'c2', recId: 'r5', usuario: 'ana' }).ok === false);

  /* Empate */
  hojas.Colecciones.appendRow(['c9', 'Empatada', 'peliculas', 'nico', 'abierta', iso2(n), '', '']);
  hojas.ColeccionItems.appendRow(['i9a', 'c9', 'r4', 'ana', iso2(n)]);
  hojas.ColeccionItems.appendRow(['i9b', 'c9', 'r5', 'leo', iso2(n)]);
  hojas.ColeccionItems.appendRow(['i9c', 'c9', 'r6', 'nico', iso2(n)]);
  hojas.ColeccionItems.appendRow(['i9d', 'c9', idSol, 'sol', iso2(n)]);
  llamar({ action: 'voteColeccion', coleccionId: 'c9', recId: 'r4', usuario: 'nico' });
  llamar({ action: 'voteColeccion', coleccionId: 'c9', recId: 'r4', usuario: 'leo' });
  llamar({ action: 'voteColeccion', coleccionId: 'c9', recId: 'r5', usuario: 'ana' });
  const emp = llamar({ action: 'voteColeccion', coleccionId: 'c9', recId: 'r5', usuario: 'sol' });
  ok('CONTRATO: 2-2 con todos los votos NO cierra', emp.cerrada === false, JSON.stringify(emp));
  const c9 = hojas.Colecciones._rows.find(x => x[HC.indexOf('id')] === 'c9');
  ok('CONTRATO: la empatada sigue abierta', c9[HC.indexOf('estado')] !== 'cerrada');
  const des = llamar({ action: 'voteColeccion', coleccionId: 'c9', recId: 'r4', usuario: 'sol' });
  ok('CONTRATO: al desempatar cierra', des.cerrada === true, JSON.stringify(des));

  /* Una rec por persona */
  hojas.Colecciones.appendRow(['c8', 'Otra', 'peliculas', 'nico', 'abierta', iso2(n), '', '']);
  llamar({ action: 'addToColeccion', coleccionId: 'c8', recId: 'r6', usuario: 'nico' });
  llamar({ action: 'addToColeccion', coleccionId: 'c8', recId: 'r5', usuario: 'nico' });
  const misEnC8 = hojas.ColeccionItems._rows.filter(x => x[1] === 'c8' && x[3] === 'nico');
  ok('CONTRATO: una rec por persona (se sustituye)', misEnC8.length === 1, misEnC8.length);
  ok('CONTRATO: queda la nueva', misEnC8[0][2] === 'r5', misEnC8[0][2]);

  llamar({ action: 'createRec', autor: 'ana', categoria: 'series', titulo: 'Serie suelta' });
  const mix = llamar({ action: 'addToColeccion', coleccionId: 'c8', recId: val('id'), usuario: 'ana' });
  ok('CONTRATO: no entra una rec de otra categoría', mix.ok === false && /categoría/i.test(mix.error), mix.error);

  /* Borrado */
  ok('CONTRATO: no la borra quien no es creador', llamar({ action: 'deleteColeccion', id: 'c8', usuario: 'ana' }).ok === false);
  ok('CONTRATO: el creador sí la borra', llamar({ action: 'deleteColeccion', id: 'c8', usuario: 'nico' }).ok === true);
  ok('CONTRATO: se lleva sus items', hojas.ColeccionItems._rows.filter(x => x[1] === 'c8').length === 0);

  /* Respuestas a las reviews */
  llamar({ action: 'rateRec', recId: 'r4', usuario: 'ana', estrellas: 4, comentario: 'Lentísima' });
  const HV = hojas.Valoraciones._rows[0];
  const valAna = hojas.Valoraciones._rows.find(x => x[HV.indexOf('recomendacion_id')] === 'r4'
                                                 && x[HV.indexOf('usuario')] === 'ana');
  const valId = valAna[HV.indexOf('id')];
  const r1 = llamar({ action: 'createRespuesta', valoracionId: valId, usuario: 'nico', texto: 'Contemplativa' });
  ok('CONTRATO: se responde a una review', r1.ok === true && !!r1.id, JSON.stringify(r1));
  const HR = hojas.Respuestas._rows[0];
  const respsDe = (vid) => hojas.Respuestas._rows.slice(1)
    .filter(x => x[HR.indexOf('valoracion_id')] === vid);
  ok('CONTRATO: la respuesta queda colgada de la review', respsDe(valId).length === 1);
  ok('CONTRATO: escribe por nombre de columna, no por posición',
     respsDe(valId)[0][HR.indexOf('texto')] === 'Contemplativa'
     && respsDe(valId)[0][HR.indexOf('usuario')] === 'nico',
     JSON.stringify(respsDe(valId)[0]));

  ok('CONTRATO: no se responde vacío',
     llamar({ action: 'createRespuesta', valoracionId: valId, usuario: 'nico', texto: '   ' }).ok === false);
  ok('CONTRATO: no responde un usuario desconocido',
     llamar({ action: 'createRespuesta', valoracionId: valId, usuario: 'intruso', texto: 'hola' }).ok === false);
  ok('CONTRATO: no se responde a una review que no existe',
     llamar({ action: 'createRespuesta', valoracionId: 'val-fantasma', usuario: 'nico', texto: 'hola' }).ok === false);
  ok('CONTRATO: no se pasa de largo',
     llamar({ action: 'createRespuesta', valoracionId: valId, usuario: 'nico', texto: 'x'.repeat(501) }).ok === false);

  ok('CONTRATO: no borra la respuesta de otro',
     llamar({ action: 'deleteRespuesta', id: r1.id, usuario: 'ana' }).ok === false);
  ok('CONTRATO: el autor sí la borra',
     llamar({ action: 'deleteRespuesta', id: r1.id, usuario: 'nico' }).ok === true);
  ok('CONTRATO: y desaparece de la hoja', respsDe(valId).length === 0);
  ok('CONTRATO: borrar una que ya no está no es un error',
     llamar({ action: 'deleteRespuesta', id: r1.id, usuario: 'nico' }).ok === true);

  /* Reacciones de emoji en los comentarios */
  const HRC = hojas.ReaccionesComentario._rows[0];
  const reacsDe = (cid) => hojas.ReaccionesComentario._rows.slice(1)
    .filter(x => x[HRC.indexOf('comentario_id')] === cid);
  const rc1 = llamar({ action: 'reaccionarComentario', comentarioId: valId, usuario: 'nico', emoji: '😂' });
  ok('CONTRATO: se reacciona a un comentario', rc1.ok === true && rc1.estado === 'puesta', JSON.stringify(rc1));
  ok('CONTRATO: escribe por nombre de columna',
     reacsDe(valId)[0][HRC.indexOf('emoji')] === '😂'
     && reacsDe(valId)[0][HRC.indexOf('usuario')] === 'nico',
     JSON.stringify(reacsDe(valId)[0]));

  const rc2 = llamar({ action: 'reaccionarComentario', comentarioId: valId, usuario: 'nico', emoji: '🔥' });
  ok('CONTRATO: otra emoji sustituye, no suma', rc2.estado === 'cambiada' && reacsDe(valId).length === 1,
     JSON.stringify({ e: rc2.estado, n: reacsDe(valId).length }));
  ok('CONTRATO: y queda la nueva', reacsDe(valId)[0][HRC.indexOf('emoji')] === '🔥');

  const rc3 = llamar({ action: 'reaccionarComentario', comentarioId: valId, usuario: 'nico', emoji: '🔥' });
  ok('CONTRATO: la misma emoji la quita', rc3.estado === 'quitada' && reacsDe(valId).length === 0,
     JSON.stringify({ e: rc3.estado, n: reacsDe(valId).length }));

  llamar({ action: 'reaccionarComentario', comentarioId: valId, usuario: 'nico', emoji: '😂' });
  llamar({ action: 'reaccionarComentario', comentarioId: valId, usuario: 'ana', emoji: '😂' });
  ok('CONTRATO: cada uno la suya', reacsDe(valId).length === 2);

  ok('CONTRATO: no entra una emoji fuera de la lista',
     llamar({ action: 'reaccionarComentario', comentarioId: valId, usuario: 'nico', emoji: '<img src=x>' }).ok === false);
  ok('CONTRATO: no reacciona un usuario desconocido',
     llamar({ action: 'reaccionarComentario', comentarioId: valId, usuario: 'intruso', emoji: '😂' }).ok === false);

  /* Perfil */
  const up = llamar({ action: 'updateProfile', username: 'nico', fav_pelicula: 'Pizza, birra, faso', fav_frase: 'Hasta la vista' });
  ok('CONTRATO: updateProfile ok', up.ok === true && up.campos === 2, JSON.stringify(up));
  const HU = hojas.Usuarios._rows[0];
  const filaNico = hojas.Usuarios._rows.find(x => x[HU.indexOf('username')] === 'nico');
  ok('CONTRATO: guarda la peli favorita', filaNico[HU.indexOf('fav_pelicula')] === 'Pizza, birra, faso');
  const up2 = llamar({ action: 'updateProfile', username: 'nico', fav_actor: 'Darín' });
  ok('CONTRATO: una columna que no existe no rompe', up2.ok === true && up2.campos === 0, JSON.stringify(up2));

  console.log('\n' + (fallan ? '✗' : '✓') + '  ' + pasan + ' pasan, ' + fallan + ' fallan');
  process.exit(fallan ? 1 : 0);
}
