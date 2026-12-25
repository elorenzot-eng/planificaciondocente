# EducAntay Android

Identificador permanente: `cl.educantay.app`. La app consume EducAntay desde `https://educantay.cl`, con HTTPS y sin contenido mixto. No se modifica la base de datos ni se cambia la clave de firma.

## Versión candidata 1.0.1
- versionCode 2, versionName 1.0.1.
- Capacitor 8.0.0, Node 22 y Java 21.
- API objetivo 36; el workflow comprueba el manifiesto del APK.
- El símbolo oficial de `public/educantay-logo.svg` reemplaza el icono genérico.
- Se desactiva la copia de seguridad Android de datos locales.
- `EducAntayAndroid/1.0.1` identifica los requests del cliente móvil.

El workflow `Build EducAntay Android` genera APK y AAB y valida la firma usando la clave existente en GitHub Actions. Los artefactos de la rama `android/play-release-prep` son candidatos, no publicación.

## Antes de enviar a Google Play Console
1. Probar el APK en un dispositivo real: inicio de sesión, planificación, evaluación, recursos, descarga/compartir, salir y reconectar.
2. Verificar variantes Android de las páginas y que no ofrezcan checkout Flow, enlaces de compra ni ventas dentro de la app; mantener Flow en la web. No habilitar pagos móviles hasta que se implemente una solución conforme a Google Play.
3. Revisar seguridad de datos, acceso de revisores, privacidad y eliminación de cuenta (`/privacidad`, `/eliminar-cuenta`).
4. Confirmar verificación de Antutech SpA y realizar prueba interna desde Play Console con el AAB validado.
5. No enviar a producción hasta aprobar pruebas y la revisión de políticas.

## Compilación local
Instalar Node 22, JDK 21, Android SDK 36 y las herramientas de compilación; instalar librsvg2-bin o Inkscape para la marca.

```sh
npm install --no-save --package-lock=false --ignore-scripts @capacitor/core@8.0.0 @capacitor/cli@8.0.0 @capacitor/android@8.0.0
npx --no-install cap add android
npx --no-install cap sync android
python3 scripts/android-branding.py
cd android
./gradlew assembleDebug
```

Para APK/AAB firmados utilizar el workflow de GitHub Actions; nunca incluir el almacén de claves ni contraseñas en el repositorio.
