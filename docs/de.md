# Firmata

Steuern Sie Arduino-Boards mit Firmata aus Gladys: Schalter, PWM-Ausgänge, digitale und analoge Eingänge. Alles bleibt in Ihrem lokalen Netzwerk.

## Installation

1. Öffnen Sie in Gladys **Integrationen** und dann den Store für externe Integrationen.
2. Suchen Sie **Firmata** und klicken Sie auf **Installieren**.
3. Warten Sie, bis der Container gestartet ist: Die Integration erscheint in der Liste.

## Board vorbereiten

Die Integration spricht Firmata über **TCP** (Standardport 3030). Laden Sie das Beispiel `StandardFirmataEthernet` oder `StandardFirmataWiFi` der [Firmata-Bibliothek](https://github.com/firmata/arduino) auf das Board. Ein per USB angeschlossenes Board ist nicht direkt erreichbar (die Integration läuft in einer Sandbox ohne Zugriff auf serielle Ports): Stellen Sie es mit einer Seriell-TCP-Brücke wie `ser2net` oder `socat` im Netzwerk bereit. Ein Board akzeptiert nur eine Verbindung gleichzeitig: Schließen Sie andere Firmata-Clients.

## Konfiguration

Öffnen Sie den Tab **Konfiguration** und füllen Sie aus:

- **Adresse des Boards** und **TCP-Port**;
- **Schalter**: digitale Pins zum Ein-/Ausschalten (z. B. `13, 7`);
- **PWM-Ausgänge**: PWM-fähige Pins, gesteuert als Pegel von 0 bis 100 %;
- **Digitale Eingänge**: zu überwachende Pins (Taster, Kontakte), optional mit internem Pull-up;
- **Analoge Eingänge**: Kanalnummern (`0` für A0), gelesen von 0 bis 1023.

Ein Pin in mehreren Listen behält seine erste Rolle (Schalter, dann PWM, dann Eingang). **Verbindung testen** prüft, ob das Board antwortet. Speichern Sie und fügen Sie die Pins im Tab **Erkennung** hinzu: Sie bilden ein einziges Gerät, „Firmata board“, mit einer Funktion pro Pin. Pro Installation wird ein Board unterstützt.

## Verwendung

Schalter und PWM-Ausgänge lassen sich über Dashboards und Szenen steuern. Eingänge werden in Echtzeit aktualisiert; ein analoger Wert wird gesendet, wenn er sich um mehr als 2 Punkte ändert (höchstens einmal pro Sekunde, mindestens einmal pro Minute, solange er sich ändert). Bricht die Verbindung ab, versucht die Integration es alle 5 bis 60 Sekunden erneut und wendet die Pins wieder an.

## Szenen und Dashboards

- **Auslöser**: _Digitaler Eingang geändert_ (Filter nach Pin und neuem Pegel; Variablen `pin` und `state`) und _Boardverbindung geändert_ (Variable `state`: `connected` oder `disconnected`).
- **Aktionen**: _Digitalen Ausgang schalten_, _PWM-Pegel einstellen_ (0-100 %) und _Board neu verbinden_; jede liefert `done`.
- **Widget** _Firmata-Board_: Verbindung und Firmware, Live-Kacheln der ersten Pins und eine Taste **Neu verbinden**.

## Hilfe

Eine Frage oder ein Problem? Fragen Sie im [Gladys-Community-Forum](https://community.gladysassistant.com) oder eröffnen Sie ein Issue im [GitHub-Repository](https://github.com/gboulvin/gladys-firmata/issues).
