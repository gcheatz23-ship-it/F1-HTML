#!/bin/bash
# Mac / Linux: doble clic (o ./iniciar-servidor.command en la terminal)
cd "$(dirname "$0")"
command -v node >/dev/null || { echo "Falta instalar Node.js: https://nodejs.org"; read -r; exit 1; }
[ -d node_modules ] || { echo "Instalando por única vez..."; npm install --omit=dev; }
node servidor.js
