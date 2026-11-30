# Servidor local para jugar online

Con este servidor se juega online dentro de tu casa (mismo Wi-Fi o cable) sin usar ningún servicio de internet. Todo queda entre los dispositivos de tu red.

> **No es obligatorio.** El modo **Online** también funciona desde la página de GitHub sin instalar nada: el que crea la sala hace de host desde su propio celular o compu. Este servidor es para cuando querés que no pase nada por internet, o cuando el Wi-Fi bloquea las conexiones directas.

## Qué necesitás

- Una compu (Windows, Mac o Linux) con [Node.js](https://nodejs.org) instalado (versión 18 o más nueva).
- Que los celulares o compus de tus amigos estén conectados al **mismo Wi-Fi** que esa compu.

## Cómo se prende

1. Descargá el repositorio completo: botón verde **Code → Download ZIP** en GitHub, y descomprimilo.
2. Entrá a la carpeta `server`.
3. Abrí el script según tu sistema:
   - **Windows:** doble clic en `iniciar-servidor.bat`.
   - **Mac o Linux:** doble clic en `iniciar-servidor.command`, o en la terminal:
     ```bash
     cd server
     ./iniciar-servidor.command
     ```
   La primera vez instala lo que necesita y tarda un minuto.
4. En la ventana aparece algo así:
   ```
   En esta compu:                      http://localhost:8080
   En los celus y compus de tu Wi-Fi:  http://192.168.0.15:8080
   ```
5. Todos abren **esa dirección** en el navegador, no la de GitHub. Después:
   - Uno toca **Online → Crear sala** y le pasa el código de 4 números a los demás.
   - Los demás tocan **Online → Unirse** y ponen el código.

## Problemas comunes

- **No abre en el celular:** fijate que el celular esté en el mismo Wi-Fi que la compu, no en datos móviles.
- **Windows pregunta por el firewall:** aceptá **Redes privadas**. Si no, los celulares no ven la compu.
- **"El puerto 8080 está ocupado":** usá otro puerto.
  - En Mac o Linux:
    ```bash
    PORT=8090 node servidor.js
    ```
  - En Windows:
    ```bat
    set PORT=8090 && node servidor.js
    ```
- **Para apagarlo:** cerrá la ventana o apretá Ctrl+C.

## Cómo funciona

El servidor hace dos cosas:

1. Sirve el juego (`index.html`) a los dispositivos de tu red.
2. Pone en contacto a los jugadores con [PeerJS](https://peerjs.com). Después, la carrera viaja directo entre los dispositivos (WebRTC).

El que crea la sala hace de host: simula la IA, el clima, el semáforo y el Safety Car. Cada jugador simula su propio auto, así el manejo no tiene demora.
