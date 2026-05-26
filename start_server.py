"""
start_server.py — Lokaler HTTP-Server für das Catcher Game

Starte dieses Skript mit:  python start_server.py
Dann öffnet sich der Browser automatisch und du siehst die
Netzwerk-URL, die du auf dein Handy übertragen kannst.

Voraussetzung: Python 3 installiert (python --version)
"""

import http.server
import socketserver
import socket
import webbrowser
import threading
import os
import sys

PORT = 8080


def get_local_ip():
    """Ermittelt die lokale IP-Adresse im Netzwerk (nicht 127.0.0.1)."""
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        # Verbindet nicht wirklich, gibt aber die richtige Netzwerkschnittstelle zurück
        s.connect(('8.8.8.8', 80))
        return s.getsockname()[0]
    except Exception:
        return '127.0.0.1'
    finally:
        s.close()


def main():
    # Wechsle ins Projektverzeichnis (damit alle Dateien gefunden werden)
    script_dir = os.path.dirname(os.path.abspath(__file__))
    os.chdir(script_dir)

    local_ip  = get_local_ip()
    local_url = f'http://localhost:{PORT}'
    net_url   = f'http://{local_ip}:{PORT}'

    sep = '=' * 54

    print(f'\n{sep}')
    print(f'  🎯  Catcher Game — lokaler Server')
    print(sep)
    print(f'  Am PC öffnen:     {local_url}')
    print(f'  Auf dem Handy:    {net_url}')
    print(f'\n  ➡  Im Spiel auf "📱 Play on Phone" klicken')
    print(f'     und den QR-Code mit dem Handy scannen.')
    print(f'\n  Beide Geräte müssen im selben WLAN sein!')
    print(f'{sep}')
    print(f'  Server läuft... Ctrl+C zum Beenden.\n')

    # Browser nach kurzer Verzögerung öffnen
    threading.Timer(0.8, lambda: webbrowser.open(local_url)).start()

    handler = http.server.SimpleHTTPRequestHandler
    # Unterdrücke die Request-Logs im Terminal (optional: auskommentieren zum Debuggen)
    handler.log_message = lambda *args: None

    try:
        with socketserver.TCPServer(('', PORT), handler) as httpd:
            httpd.serve_forever()
    except OSError as e:
        print(f'\n⚠️  Port {PORT} ist bereits belegt.')
        print(f'   Schliesse andere Server oder ändere PORT in dieser Datei.\n')
        sys.exit(1)
    except KeyboardInterrupt:
        print('\nServer gestoppt. Tschüss! 👋\n')


if __name__ == '__main__':
    main()
