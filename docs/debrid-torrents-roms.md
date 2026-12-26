# Debrid, torrents y ROMs

Tres funciones nuevas de esta rama. Ninguna manda nada fuera de la consola salvo a la API del
servicio que el jugador configuró, con su propia clave.

## Cuentas debrid

**Ajustes → Cuentas debrid**. Se admite Real-Debrid, TorBox y Premiumize. La clave (o el
token) se guarda en `settings.json`, fuera de la imagen de la app, así que sobrevive a cerrar,
reiniciar y actualizar. También se puede vincular la cuenta desde el teléfono en Real-Debrid y
TorBox: la consola muestra un código y la dirección, se aprueba en el teléfono y la pantalla se
cierra sola. El token de Real-Debrid que llega por ahí se renueva solo antes de vencer.

Cada clave guardada se comprueba al abrir la sección y se dice el plan: uno gratuito se ve antes
de que una descarga intente convertir por él.

## Conversión automática de enlaces del catálogo

Cuando una descarga del catálogo arranca, el enlace del host pasa primero por la cuenta:

1. Real-Debrid, si hay token;
2. TorBox, si Real-Debrid no está configurado, no soporta el host, está caído o no puede;
3. si ninguno puede, la fuente original sigue su camino de siempre (página del host, y el
   navegador cuando hace falta).

La lista de hosts de cada servicio se cachea cinco minutos. Un enlace que la cuenta convierte se
descarga del CDN del servicio con dieciséis conexiones y rangos grandes, porque esos nodos cuentan
conexiones por cuenta. La fila de la cola dice con qué servicio se está preparando y su porcentaje.

Se respetan la identidad del catálogo, el tamaño esperado, el sha256 y la contraseña de archivo.
Un enlace pegado a mano, un enlace capturado del navegador o un manifiesto partido conservan su
ruta propia y no se convierten.

## Torrents

**Torrents** en la barra lateral. Busca en el índice público de The Pirate Bay (categoría
PlayStation, solo releases marcadas PS4 o PS5) y ordena por semillas. Al elegir un resultado, el
magnet va a la cuenta debrid, que lo baja en sus servidores y devuelve un enlace directo; el
archivo más grande de la release es el que se encola. También se puede pegar un magnet a mano.

La tienda no trae cliente de torrents: sin una cuenta configurada la pestaña lo dice y ofrece ir a
Ajustes. Una release que la cuenta no pueda preparar se informa con el motivo del servicio.

## ROMs

**ROMs** en la barra lateral. Navega colecciones de Archive.org por consola (N64, PlayStation,
Super Nintendo, Game Boy, Game Boy Advance, Mega Drive) y guarda el juego en la carpeta que lee el
emulador:

| Plataforma | Carpeta |
| --- | --- |
| N64 | `/data/mupen64plus/roms` (o `/data/roms/n64`) |
| PlayStation | `/data/roms/ps1` |
| Super Nintendo | `/data/roms/snes` |
| Game Boy | `/data/roms/gb` |
| Game Boy Advance | `/data/roms/gba` |
| Mega Drive | `/data/roms/md` |

El zip de PS1 y el 7z de Mega Drive se descomprimen en el camino. Los metadatos de la colección se
cachean seis horas; la descarga en sí es un trabajo normal de la cola, con pausa, reanudación y
borrado. Un título recompilado (Conker, SM64, Banjo) quiere su propia ROM copiada dentro de su
carpeta: la pestaña guarda en la carpeta del emulador y el archivo se puede mover desde **Archivos**.

## Archivos nuevos

- `app/state/link-download.js`, `download-services.js`, `realdebrid.js`, `torbox.js`,
  `premiumize.js`, `device-login.js`, `catalog-realdebrid.js`, `catalog-torbox.js`,
  `download-connections.js`, `torrent-search.js`, `torrent-download.js`, `roms.js`
- `app/ui/DebridSection.jsx`, `app/torrents/TorrentsScreen.jsx`, `app/roms/RomsScreen.jsx`

Los clientes de servicio y los resolvers del catálogo vienen del proyecto Overdrive, del que
Padrino Store salió, portados a esta estructura con sus tests.
