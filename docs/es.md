# Firmata

Controle desde Gladys placas Arduino con Firmata: interruptores, salidas PWM, entradas digitales y entradas analógicas. Todo permanece en su red local.

## Instalación

1. En Gladys, abra **Integraciones** y luego la tienda de integraciones externas.
2. Busque **Firmata** y haga clic en **Instalar**.
3. Espere a que el contenedor arranque: la integración aparece en la lista.

## Preparar la placa

La integración habla Firmata por **TCP** (puerto 3030 por defecto). Cargue en la placa el ejemplo `StandardFirmataEthernet` o `StandardFirmataWiFi` de la [biblioteca Firmata](https://github.com/firmata/arduino). Una placa conectada por USB no es accesible directamente (la integración se ejecuta en un entorno aislado sin acceso a los puertos serie): publíquela en la red con un puente serie-TCP como `ser2net` o `socat`. Una placa solo acepta una conexión a la vez: cierre los demás clientes Firmata.

## Configuración

Abra la pestaña **Configuración** y complete:

- **Dirección de la placa** y **puerto TCP**;
- **Interruptores**: pines digitales controlados en encendido/apagado (p. ej. `13, 7`);
- **Salidas PWM**: pines con PWM, controlados como nivel de 0 a 100 %;
- **Entradas digitales**: pines a vigilar (botones, contactos), con pull-up interno opcional;
- **Entradas analógicas**: números de canal (`0` para A0), leídos de 0 a 1023.

Un pin presente en varias listas conserva su primer rol (interruptor, luego PWM, luego entrada). **Probar la conexión** comprueba que la placa responde. Guarde y añada los pines desde la pestaña **Descubrimiento**: forman un único dispositivo, «Firmata board», con una característica por pin. Solo se admite una placa por instalación.

## Uso

Los interruptores y las salidas PWM se controlan desde paneles y escenas. Las entradas se actualizan en tiempo real; una lectura analógica se envía cuando varía más de 2 puntos (como máximo una vez por segundo y al menos una vez por minuto mientras cambie). Si la placa se desconecta, la integración reintenta cada 5 a 60 segundos y reaplica los pines.

## Escenas y paneles

- **Disparadores**: _Entrada digital modificada_ (filtro por pin y nuevo nivel; variables `pin` y `state`) y _Conexión de la placa modificada_ (variable `state`: `connected` o `disconnected`).
- **Acciones**: _Controlar una salida digital_, _Ajustar un nivel PWM_ (0-100 %) y _Reconectar la placa_; cada una devuelve `done`.
- **Widget** _Placa Firmata_: conexión y firmware, mosaicos en directo de los primeros pines y un botón **Reconectar**.

## Ayuda

¿Una pregunta o un problema? Pregúntelo en el [foro de la comunidad Gladys](https://community.gladysassistant.com) o abra una issue en el [repositorio de GitHub](https://github.com/gboulvin/gladys-firmata/issues).
